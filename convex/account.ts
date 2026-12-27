/* Changing the password or the email address.
 *
 * Both are acts that cannot be taken back by the person they are done to,
 * so on an account with two-factor they need a session that has passed a
 * code — the rule api/session.js ?action=password kept, because Auth's own
 * update did not ask. And on every account with a password, they need the
 * current one (October 2026): without it, anybody holding a session — a
 * borrowed laptop, a stolen token — could set a password of their own and
 * keep the account for good. Either change then ends every other sign-in and
 * tells the person by email, from here, not from the desk that asked.
 *
 * The email moves only once a code sent to the NEW address comes back,
 * which is what Supabase's link did: a typo, or an address somebody else
 * owns, changes nothing.
 */
import { v, ConvexError } from "convex/values";
import { mutation, action, internalMutation, internalAction } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import bcrypt from "bcryptjs";
import { requireTrusted, requireOwnSignIn, hasMfa, sha256, type Caller } from "./lib/access";
import { sendMail } from "./lib/mail";
import { dropKeysOf } from "./lib/keys";
import { endOtherSessions } from "./sessions";
import { queueMail } from "./mail";
import { AUTH_MAIL } from "../api/_lib/auth-mail.js";

const CHANGE_LIFE_MS = 60 * 60 * 1000;
/* Codes sent to new addresses, per account per hour: each one is a message
   to an address the requester typed, so it is not left unlimited. */
const CHANGES_PER_HOUR = 5;
/* Wrong current passwords, per account per hour. A session is already
   signed in, but the password is what this check protects, so guessing it
   from a held session is not left open either. */
const WRONG_CURRENT_PER_HOUR = 5;

/* The current password, where the account has one. Null when it is right
   or there is none to ask for (an account that came in with Google sets its
   first password here); otherwise what to say. A wrong one is COUNTED and
   answered, not thrown, so the caller must commit the count: a throw would
   roll it back and the limit never arrive. A missing one is thrown, which
   is also what a phone app too old to send it hears. */
async function checkCurrent(ctx: MutationCtx, who: Caller, current: string | undefined): Promise<string | null> {
  const account = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", who.userId).eq("provider", "password"))
    .first();
  if (!account) return null;
  if (!current) throw new ConvexError({ code: "current", message: "Enter your current password." });
  const name = `wrong-current:${who.userId}:${Math.floor(Date.now() / 3600000)}`;
  const wrong = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", name)).first();
  if ((wrong?.value ?? 0) >= WRONG_CURRENT_PER_HOUR) {
    return "Too many wrong passwords. Try again in an hour, or reset it from the sign-in screen.";
  }
  if (account.secret && bcrypt.compareSync(current, account.secret)) return null;
  if (wrong) await ctx.db.patch(wrong._id, { value: wrong.value + 1 });
  else await ctx.db.insert("counters", { name, value: 1 });
  return "That is not your current password.";
}

/* Told by the server, to the address the account had: an attacker's desk
   would simply not send it. */
async function tellOwner(ctx: MutationCtx, who: Caller, to: string, subject: string, lines: string[]) {
  if (!to) return;
  await queueMail(ctx, { to: to.toLowerCase(), name: who.user.name ?? "", kind: "security", subject, lines });
}

async function requireStepUp(ctx: MutationCtx, who: Caller) {
  await requireOwnSignIn(ctx, who);
  if (!(await hasMfa(ctx, who.userId))) return;
  const meta = await ctx.db
    .query("sessionMeta")
    .withIndex("by_session", (q) => q.eq("sessionId", who.sessionId))
    .first();
  if (!meta?.aal2) throw new ConvexError({ code: "stepup", message: "Enter a code from your authenticator first." });
}

export const changePassword = mutation({
  args: { password: v.string(), current: v.optional(v.string()) },
  handler: async (ctx, { password, current }) => {
    const who = await requireTrusted(ctx);
    if (password.length < 8) throw new ConvexError("Use at least 8 characters.");
    await requireStepUp(ctx, who);
    const wrong = await checkCurrent(ctx, who, current);
    if (wrong) return { ok: false, error: wrong };
    const ended = await endOtherSessions(ctx, who);
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", who.userId).eq("provider", "password"))
      .first();
    /* Sync, as in convex/auth.ts: a mutation may not wait on setTimeout. */
    const secret = bcrypt.hashSync(password, 10);
    if (account) {
      await ctx.db.patch(account._id, { secret });
      await tellOwner(ctx, who, who.user.email ?? "", "Your password was changed", [
        "Your Involets password was just changed" + (ended ? ", and we signed out every other device." : "."),
        "If this wasn't you, reset your password from the sign-in screen now and write to support.",
      ]);
      return { ok: true };
    }
    /* An account that came in with Google has no password yet: this makes
       one, as Convex Auth's password sign-up would have, keyed on the
       account's address, so the email and password sign in from now on too. */
    const email = (who.user.email ?? "").toLowerCase();
    if (!email) throw new ConvexError("This account has no email address to sign in with.");
    const taken = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", email))
      .first();
    if (taken) throw new ConvexError("Another account already signs in with this address.");
    await ctx.db.insert("authAccounts", { userId: who.userId, provider: "password", providerAccountId: email, secret, emailVerified: email });
    await tellOwner(ctx, who, email, "A password was added to your account", [
      "You can now sign in to Involets with your email address and a password, as well as with Google.",
      "If this wasn't you, reset the password from the sign-in screen now and write to support.",
    ]);
    return { ok: true, created: true };
  },
});

function eightDigits(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 100000000).padStart(8, "0");
}

/* Checks and records the change, as the caller. */
export const stageEmailChange = internalMutation({
  args: { newEmail: v.string(), codeHash: v.string(), current: v.optional(v.string()) },
  handler: async (ctx, { newEmail, codeHash, current }): Promise<{ name: string; email: string } | { error: string }> => {
    const who = await requireTrusted(ctx);
    await requireStepUp(ctx, who);
    const wrong = await checkCurrent(ctx, who, current);
    if (wrong) return { error: wrong };
    const want = newEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(want)) throw new ConvexError("That does not look like an email address.");
    if (want === (who.user.email ?? "").toLowerCase()) throw new ConvexError("That is already your address.");
    const taken = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", want)).first();
    if (taken) throw new ConvexError("That address belongs to another account.");
    const counter = `email-change:${who.userId}:${Math.floor(Date.now() / 3600000)}`;
    const sent = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", counter)).first();
    if ((sent?.value ?? 0) >= CHANGES_PER_HOUR) {
      throw new ConvexError({ code: "rate", message: "That's a lot of codes for one hour. Try again a little later." });
    }
    if (sent) await ctx.db.patch(sent._id, { value: sent.value + 1 });
    else await ctx.db.insert("counters", { name: counter, value: 1 });
    const old = await ctx.db.query("emailChanges").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const o of old) await ctx.db.delete(o._id);
    await ctx.db.insert("emailChanges", { userId: who.userId, newEmail: want, codeHash, expiresAt: Date.now() + CHANGE_LIFE_MS, tries: 0 });
    return { name: who.user.name ?? "", email: want };
  },
});

/* An action, because sending mail reaches the network. The code is made
   here, only its hash is stored, and it goes to the new address. */
export const requestEmailChange = action({
  args: { newEmail: v.string(), current: v.optional(v.string()) },
  handler: async (ctx, { newEmail, current }): Promise<{ sent: string }> => {
    const code = eightDigits();
    const staged: { name: string; email: string } | { error: string } = await ctx.runMutation(internal.account.stageEmailChange, {
      newEmail,
      codeHash: await sha256(code),
      current,
    });
    /* thrown here, after the mutation has kept its count of wrong ones */
    if ("error" in staged) throw new ConvexError({ code: "current", message: staged.error });
    await sendMail({
      to: staged.email,
      name: staged.name,
      subject: AUTH_MAIL.emailChange.subject,
      lines: AUTH_MAIL.emailChange.lines,
      code,
    });
    return { sent: staged.email };
  },
});

/* A wrong code is answered ({ error }) rather than thrown, so the count of
   tries is kept: a throw would roll it back, and the limit never arrive. */
export const confirmEmailChange = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const who = await requireTrusted(ctx);
    const pending = await ctx.db.query("emailChanges").withIndex("by_user", (q) => q.eq("userId", who.userId)).first();
    if (!pending || pending.expiresAt < Date.now()) throw new ConvexError("That code has expired. Ask for a new one.");
    if ((await sha256(code.replace(/\D/g, ""))) !== pending.codeHash) {
      if (pending.tries + 1 >= 5) {
        await ctx.db.delete(pending._id);
        return { email: null, error: "Too many tries. Ask for a new code." };
      }
      await ctx.db.patch(pending._id, { tries: pending.tries + 1 });
      return { email: null, error: "That code is wrong. Check the message, or ask for a new one." };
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
    const biz = await ctx.db
      .query("businessSettings")
      .withIndex("by_user", (q) => q.eq("userId", who.userId))
      .filter((q) => q.eq(q.field("teamId"), undefined))
      .first();
    if (biz && biz.email.toLowerCase() === (who.user.email ?? "").toLowerCase()) {
      await ctx.db.patch(biz._id, { email: pending.newEmail, updatedAt: now });
    }
    await ctx.db.delete(pending._id);
    const ended = await endOtherSessions(ctx, who);
    await tellOwner(ctx, who, who.user.email ?? "", "Your sign-in address was changed", [
      `Your Involets account now signs in as ${pending.newEmail}` + (ended ? ", and we signed out every other device." : "."),
      "If this wasn't you, write to support from this address straight away.",
    ]);
    return { email: pending.newEmail };
  },
});

/* CLOSING THE ACCOUNT. Settings has offered this since the first desk and,
   until now, only ever showed a toast that said it had been scheduled.

   It is the one act here that cannot be undone, so it asks three things:
   a trusted session, a code from the authenticator on a 2FA account (the
   same step-up as a password change), and the account's own email address
   typed back, so a stray click or a script holding a token cannot do it.
   The permanent owner of the console cannot be deleted from Settings.

   The order matters. Everything that lets anybody back in goes first, in
   this mutation: the sign-in methods and every session, the Mac app's and
   the extension's included. The account is shut from that moment. Its
   records then go in batches (purge, below), because a freelancer with
   years of entries is more than one mutation may write, and the user row
   goes last so a purge that is interrupted can always find its way back. */
/* Everything that lets anybody back into an account: its sign-in methods
   and every session, the Mac app's and the extension's included. Shared by
   deleting your own account and by staff deleting one (admin.deleteUser). */
export async function shutAccess(ctx: MutationCtx, userId: Id<"users">) {
  const accounts = await ctx.db
    .query("authAccounts")
    .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
    .collect();
  /* Sign in with Apple: Apple is told this app no longer holds the sign-in. */
  for (const t of await ctx.db.query("appleTokens").withIndex("by_user", (q) => q.eq("userId", userId)).collect()) {
    await ctx.scheduler.runAfter(0, internal.apple.revoke, { refreshToken: t.refreshToken, client: t.client });
    await ctx.db.delete(t._id);
  }
  for (const a of accounts) {
    const codes = await ctx.db.query("authVerificationCodes").withIndex("accountId", (q) => q.eq("accountId", a._id)).collect();
    for (const c of codes) await ctx.db.delete(c._id);
    await ctx.db.delete(a._id);
  }
  await dropKeysOf(ctx, userId);
  const sessions = await ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", userId)).collect();
  for (const s of sessions) {
    const tokens = await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", s._id)).collect();
    for (const t of tokens) await ctx.db.delete(t._id);
    await ctx.db.delete(s._id);
  }
}

export const deleteAccount = mutation({
  args: { confirm: v.string() },
  handler: async (ctx, { confirm }) => {
    const who = await requireTrusted(ctx);
    await requireStepUp(ctx, who);
    const email = (who.user.email ?? "").toLowerCase();
    if (!email || confirm.trim().toLowerCase() !== email) {
      throw new ConvexError({ code: "confirm", message: "Type your email address exactly as it is on the account." });
    }
    if (who.user.rootOwner) {
      throw new ConvexError({ code: "forbidden", message: "The console's permanent owner can't be deleted from Settings." });
    }

    await shutAccess(ctx, who.userId);

    await ctx.db.insert("auditLog", {
      at: Date.now(), actor: "the account holder", actorRole: who.user.role ?? "user",
      icon: "user-x", what: "Deleted their own account from Settings",
    });
    await ctx.scheduler.runAfter(0, internal.account.sayGoodbye, { to: email, name: who.user.name ?? "" });
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId: who.userId });
    return { ok: true };
  },
});

/* The last email: sent straight from here rather than through the outbox,
   whose rows belong to the account and are about to go with it. */
export const sayGoodbye = internalAction({
  args: { to: v.string(), name: v.string() },
  handler: async (_ctx, { to, name }) => {
    try {
      await sendMail({
        to, name,
        subject: "Your Involets account is deleted",
        lines: [
          "We deleted your account and everything in it: projects, clients, time, invoices, settings and support tickets.",
          "If you didn't do this, reply to this email straight away.",
        ],
      });
    } catch (e) {
      console.log("goodbye mail not sent: " + String((e as Error).message || e));
    }
  },
});

/* Everything the account owned, a batch at a time. Each table is a query by
   the account's own index; deviceCodes has none (a code is looked up by its
   hash) and is small and short-lived, so it is filtered. */
const BATCH = 400;

export const purge = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    let left = BATCH;
    const drop = async (rows: { _id: Id<any> }[]) => {
      for (const r of rows) { await ctx.db.delete(r._id); left -= 1; }
    };

    /* Teams first. A team this account owned passes to its longest-standing
       admin, or member, and waits read-only for its new owner to take up the
       plan; with nobody else in it, it goes, with everything in its space.
       In other people's teams the account's memberships go and its work
       stays: it is the team's record. */
    for (const t of await ctx.db.query("teams").withIndex("by_owner", (q) => q.eq("ownerId", userId)).take(50)) {
      const ms = (await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", t._id)).collect())
        .filter((m) => m.userId !== userId)
        .sort((a, b) => (a.role === "admin" ? 0 : 1) - (b.role === "admin" ? 0 : 1) || a.joinedAt - b.joinedAt);
      if (ms.length) {
        await ctx.db.patch(t._id, { ownerId: ms[0].userId });
        await ctx.db.patch(ms[0]._id, { role: "owner" });
        continue;
      }
      for (const table of ["entries", "invoices", "projects", "clients", "trash", "businessSettings", "schedules"] as const) {
        if (left <= 0) break;
        await drop(await (ctx.db.query(table) as any).withIndex("by_team", (q: any) => q.eq("teamId", t._id)).take(left));
      }
      if (left <= 0) break;
      await drop(await ctx.db.query("teamInvites").withIndex("by_team", (q) => q.eq("teamId", t._id)).take(left));
      if (left <= 0) break;
      await drop(await ctx.db.query("apiRefs").withIndex("by_ref", (q) => q.eq("space", String(t._id))).take(left));
      if (left <= 0) break;
      if (!(await ctx.db.query("entries").withIndex("by_team", (q) => q.eq("teamId", t._id)).first())) {
        await drop(await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", t._id)).collect());
        await ctx.db.delete(t._id); left -= 1;
      }
    }
    if (left > 0) await drop(await ctx.db.query("teamMembers").withIndex("by_user", (q) => q.eq("userId", userId)).take(left));

    /* The account's own rows: those with no team. */
    const byUser = [
      "entries", "invoices", "projects", "clients", "trash", "businessSettings", "desktopState", "storeMeta",
      "emailChanges", "sessionMeta", "mfaFactors", "recoveryCodes", "mailLog",
    ] as const;
    const teamed = new Set(["entries", "invoices", "projects", "clients", "trash", "businessSettings"]);
    for (const table of byUser) {
      if (left <= 0) break;
      let q = (ctx.db.query(table) as any).withIndex("by_user", (q: any) => q.eq("userId", userId));
      if (teamed.has(table)) q = q.filter((f: any) => f.eq(f.field("teamId"), undefined));
      await drop(await q.take(left));
    }
    /* recurring schedules, which are keyed by person and project */
    if (left > 0) await drop((await ctx.db.query("schedules").withIndex("by_user_project", (q) => q.eq("userId", userId)).take(left)).filter((s) => !s.teamId));
    if (left > 0) await drop(await ctx.db.query("apiRefs").withIndex("by_ref", (q) => q.eq("space", String(userId))).take(left));
    if (left > 0) await drop(await ctx.db.query("countrySeen").withIndex("by_user_country", (q) => q.eq("userId", userId)).take(left));
    if (left > 0) await drop(await ctx.db.query("deviceTrust").withIndex("by_user_device", (q) => q.eq("userId", userId)).take(left));
    if (left > 0) await drop(await ctx.db.query("deviceCodes").filter((q) => q.eq(q.field("userId"), userId)).take(left));

    /* Support threads are the account's too: the ticket, every message and
       every staff note on it. */
    if (left > 0) {
      const tickets = await ctx.db.query("supportTickets").withIndex("by_user", (q) => q.eq("userId", userId)).take(20);
      for (const t of tickets) {
        if (left <= 0) break;
        const messages = await ctx.db.query("supportMessages").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).take(left);
        await drop(messages);
        if (left <= 0) break;
        const notes = await ctx.db.query("supportNotes").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).take(left);
        await drop(notes);
        if (left <= 0) break;
        const rest = await ctx.db.query("supportMessages").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).first();
        const restNote = await ctx.db.query("supportNotes").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).first();
        if (!rest && !restNote) { await ctx.db.delete(t._id); left -= 1; }
      }
    }

    if (left <= 0) {
      await ctx.scheduler.runAfter(0, internal.account.purge, { userId });
      return { done: false };
    }
    const user = await ctx.db.get(userId);
    if (user) await ctx.db.delete(userId);
    return { done: true };
  },
});
