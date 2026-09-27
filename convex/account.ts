/* Changing the password or the email address.
 *
 * Both are acts that cannot be taken back by the person they are done to,
 * so on an account with two-factor they need a session that has passed a
 * code — the rule api/session.js ?action=password kept, because Auth's own
 * update did not ask.
 *
 * The email moves only once a code sent to the NEW address comes back,
 * which is what Supabase's link did: a typo, or an address somebody else
 * owns, changes nothing.
 */
import { v, ConvexError } from "convex/values";
import { mutation, action, internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import bcrypt from "bcryptjs";
import { requireTrusted, hasMfa, sha256, type Caller } from "./lib/access";
import { sendMail } from "./lib/mail";

const CHANGE_LIFE_MS = 60 * 60 * 1000;

async function requireStepUp(ctx: MutationCtx, who: Caller) {
  if (!(await hasMfa(ctx, who.userId))) return;
  const meta = await ctx.db
    .query("sessionMeta")
    .withIndex("by_session", (q) => q.eq("sessionId", who.sessionId))
    .first();
  if (!meta?.aal2) throw new ConvexError({ code: "stepup", message: "Enter a code from your authenticator first." });
}

export const changePassword = mutation({
  args: { password: v.string() },
  handler: async (ctx, { password }) => {
    const who = await requireTrusted(ctx);
    if (password.length < 8) throw new ConvexError("Use at least 8 characters.");
    await requireStepUp(ctx, who);
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", who.userId).eq("provider", "password"))
      .first();
    if (!account) throw new ConvexError("This account does not sign in with a password.");
    /* Sync, as in convex/auth.ts: a mutation may not wait on setTimeout. */
    await ctx.db.patch(account._id, { secret: bcrypt.hashSync(password, 10) });
    return { ok: true };
  },
});

function eightDigits(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 100000000).padStart(8, "0");
}

/* Checks and records the change, as the caller. */
export const stageEmailChange = internalMutation({
  args: { newEmail: v.string(), codeHash: v.string() },
  handler: async (ctx, { newEmail, codeHash }) => {
    const who = await requireTrusted(ctx);
    await requireStepUp(ctx, who);
    const want = newEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(want)) throw new ConvexError("That does not look like an email address.");
    if (want === (who.user.email ?? "").toLowerCase()) throw new ConvexError("That is already your address.");
    const taken = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", want)).first();
    if (taken) throw new ConvexError("That address belongs to another account.");
    const old = await ctx.db.query("emailChanges").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const o of old) await ctx.db.delete(o._id);
    await ctx.db.insert("emailChanges", { userId: who.userId, newEmail: want, codeHash, expiresAt: Date.now() + CHANGE_LIFE_MS, tries: 0 });
    return { name: who.user.name ?? "", email: want };
  },
});

/* An action, because sending mail reaches the network. The code is made
   here, only its hash is stored, and it goes to the new address. */
export const requestEmailChange = action({
  args: { newEmail: v.string() },
  handler: async (ctx, { newEmail }): Promise<{ sent: string }> => {
    const code = eightDigits();
    const staged: { name: string; email: string } = await ctx.runMutation(internal.account.stageEmailChange, {
      newEmail,
      codeHash: await sha256(code),
    });
    await sendMail({
      to: staged.email,
      name: staged.name,
      subject: "Confirm your new email address",
      lines: ["Type this code into Involets to move your sign-in to this address.", "It works for an hour. Until then, nothing about your account changes."],
      code,
    });
    return { sent: staged.email };
  },
});

export const confirmEmailChange = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const who = await requireTrusted(ctx);
    const pending = await ctx.db.query("emailChanges").withIndex("by_user", (q) => q.eq("userId", who.userId)).first();
    if (!pending || pending.expiresAt < Date.now()) throw new ConvexError("That code has expired. Ask for a new one.");
    if (pending.tries >= 5) {
      await ctx.db.delete(pending._id);
      throw new ConvexError("Too many tries. Ask for a new code.");
    }
    if ((await sha256(code.replace(/\D/g, ""))) !== pending.codeHash) {
      await ctx.db.patch(pending._id, { tries: pending.tries + 1 });
      throw new ConvexError("That code is wrong. Check the message, or ask for a new one.");
    }
    const taken = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", pending.newEmail)).first();
    if (taken && taken._id !== who.userId) throw new ConvexError("That address belongs to another account.");
    const now = Date.now();
    await ctx.db.patch(who.userId, { email: pending.newEmail, emailVerificationTime: now });
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", who.userId).eq("provider", "password"))
      .first();
    if (account) await ctx.db.patch(account._id, { providerAccountId: pending.newEmail, emailVerified: pending.newEmail });
    const biz = await ctx.db.query("businessSettings").withIndex("by_user", (q) => q.eq("userId", who.userId)).first();
    if (biz && biz.email.toLowerCase() === (who.user.email ?? "").toLowerCase()) {
      await ctx.db.patch(biz._id, { email: pending.newEmail, updatedAt: now });
    }
    await ctx.db.delete(pending._id);
    return { email: pending.newEmail };
  },
});
