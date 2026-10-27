/* Two-factor, enforced by the server (migration 0029's policy, moved).
 *
 * The authenticator's secret lives in mfaFactors and leaves the server
 * once: when it is set up, for the QR code. Every code is checked here.
 * A session that passes one is marked aal2 on its sessionMeta — Convex's
 * tokens carry no assurance level of their own — and the device it is on
 * is trusted for 30 days.
 *
 * The acts that need a session that has passed a code: turning two-factor
 * off, making new recovery codes, and (convex/account.ts) changing the
 * password or the email address. Signing in asks only when the sign-in
 * looks unusual (convex/sessions.ts).
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireUser, requireTrusted, requireOwnSignIn, isStaff, sha256, sawCountry, type Caller } from "./lib/access";
import { newSecret, matchStep, otpauthUri } from "./lib/totp";
import { endOtherSessions } from "./sessions";

const TRUST_MS = 30 * 24 * 60 * 60 * 1000;
/* Wrong codes allowed in a row before the factor rests for LOCK_MS. Three
   steps are accepted, so an unlimited guesser with the password would find
   one in well under an hour; five every fifteen minutes takes years. */
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/* The shape the desk has always shown: XXXXX-XXXXX. */
function freshCodes(): string[] {
  const out: string[] = [];
  for (let n = 0; n < 10; n += 1) {
    const b = new Uint8Array(10);
    crypto.getRandomValues(b);
    let c = "";
    for (let i = 0; i < 10; i += 1) c += ALPHABET[b[i] % ALPHABET.length];
    out.push(c.slice(0, 5) + "-" + c.slice(5));
  }
  return out;
}

/* public.code_hash (0029): upper case, letters and digits only, SHA-256.
   Kept exactly, so codes people saved before the move still work. */
export function codeHash(code: string): Promise<string> {
  return sha256(String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, ""));
}

async function metaOf(ctx: MutationCtx, sessionId: Id<"authSessions">) {
  return ctx.db
    .query("sessionMeta")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .first();
}

/* This session has just passed a code. */
async function markPassed(ctx: MutationCtx, who: Caller) {
  const now = Date.now();
  const meta = await metaOf(ctx, who.sessionId);
  if (meta) {
    await ctx.db.patch(meta._id, { aal2: true, verified: true, lastSeen: now });
    await sawCountry(ctx, who.userId, meta.countryCode);
    if (meta.deviceId) {
      const trust = await ctx.db
        .query("deviceTrust")
        .withIndex("by_user_device", (q) => q.eq("userId", who.userId).eq("deviceId", meta.deviceId!))
        .first();
      if (trust) await ctx.db.patch(trust._id, { trustedUntil: now + TRUST_MS });
      else await ctx.db.insert("deviceTrust", { userId: who.userId, deviceId: meta.deviceId, trustedUntil: now + TRUST_MS });
    }
  } else {
    await ctx.db.insert("sessionMeta", {
      sessionId: who.sessionId,
      userId: who.userId,
      verified: true,
      aal2: true,
      createdAt: now,
      lastSeen: now,
    });
  }
}

async function passedCode(ctx: MutationCtx, who: Caller): Promise<boolean> {
  const meta = await metaOf(ctx, who.sessionId);
  return !!meta && meta.aal2;
}

async function verifiedFactor(ctx: MutationCtx, userId: Id<"users">) {
  return ctx.db
    .query("mfaFactors")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.eq(q.field("status"), "verified"))
    .first();
}

async function replaceCodes(ctx: MutationCtx, userId: Id<"users">): Promise<string[]> {
  const old = await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  for (const r of old) await ctx.db.delete(r._id);
  const codes = freshCodes();
  const now = Date.now();
  for (const c of codes) await ctx.db.insert("recoveryCodes", { userId, codeHash: await codeHash(c), createdAt: now });
  return codes;
}

/* What Settings shows. Never the secret. */
export const status = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireUser(ctx);
    const factor = await ctx.db
      .query("mfaFactors")
      .withIndex("by_user", (q) => q.eq("userId", who.userId))
      .filter((q) => q.eq(q.field("status"), "verified"))
      .first();
    const codes = await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    const meta = await ctx.db.query("sessionMeta").withIndex("by_session", (q) => q.eq("sessionId", who.sessionId)).first();
    return {
      on: !!factor,
      since: factor?.verifiedAt ?? null,
      codesLeft: codes.filter((c) => !c.usedAt).length,
      passedHere: !!meta?.aal2,
      resetNeeded: !!who.user.twofaResetAt && !factor,
    };
  },
});

/* Step one of setting it up: a secret, shown once. Replaces any set-up that
   was started and never finished. An account that already has one must pass
   a code to replace it — otherwise an unlocked desk could swap the phone. */
export const enroll = mutation({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    if ((await verifiedFactor(ctx, who.userId)) && !(await passedCode(ctx, who))) {
      throw new ConvexError({ code: "stepup", message: "Enter a code from your authenticator first." });
    }
    const pending = await ctx.db
      .query("mfaFactors")
      .withIndex("by_user", (q) => q.eq("userId", who.userId))
      .filter((q) => q.eq(q.field("status"), "unverified"))
      .collect();
    for (const f of pending) await ctx.db.delete(f._id);
    const secret = newSecret();
    const factorId = await ctx.db.insert("mfaFactors", {
      userId: who.userId,
      secret,
      status: "unverified",
      createdAt: Date.now(),
    });
    return { factorId, secret, uri: otpauthUri(secret, who.user.email ?? "") };
  },
});

/* Step two: the first code proves the phone has it. The factor is switched
   on, any older one retired, this session counts as having passed, and ten
   recovery codes are made — returned now and never again. */
export const confirm = mutation({
  args: { factorId: v.id("mfaFactors"), code: v.string() },
  handler: async (ctx, { factorId, code }) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    const f = await ctx.db.get(factorId);
    if (!f || f.userId !== who.userId || f.status !== "unverified") {
      throw new ConvexError("Start setting it up again.");
    }
    const now = Date.now();
    const step = await matchStep(f.secret, code, now);
    if (step === null) throw new ConvexError("That code is not right. Codes change every thirty seconds.");
    const others = await ctx.db.query("mfaFactors").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const o of others) if (o._id !== factorId) await ctx.db.delete(o._id);
    await ctx.db.patch(factorId, { status: "verified", verifiedAt: now, lastStep: step });
    await ctx.db.patch(who.userId, { twofaOn: true, twofaSince: now, twofaResetAt: undefined });
    await markPassed(ctx, who);
    /* Every session made before this was trusted because the account had
       no authenticator, and that trust is sticky (sessions.register keeps
       `verified`). Turning two-factor on is often the answer to "somebody
       else is in my account", so the other sessions end here, the Mac app's
       and the extension's included; they connect again from this desk. */
    await endOtherSessions(ctx, who);
    return { codes: await replaceCodes(ctx, who.userId) };
  },
});

/* A code, for a sign-in the server asked about or an act that needs one.
   Callable by a session that is NOT yet trusted — that is its purpose, and
   why wrong codes are counted. A wrong code is ANSWERED ({ ok: false }),
   not thrown: a throw would roll the count back with everything else. */
export const verify = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const who = await requireUser(ctx);
    const f = await verifiedFactor(ctx, who.userId);
    if (!f) throw new ConvexError("No authenticator is set up on this account.");
    const now = Date.now();
    if ((f.lockedUntil ?? 0) > now) {
      return { ok: false, error: "Too many wrong codes. Wait fifteen minutes, or use a recovery code." };
    }
    const step = await matchStep(f.secret, code, now, f.lastStep);
    if (step === null) {
      const fails = (f.fails ?? 0) + 1;
      await ctx.db.patch(f._id, fails >= MAX_FAILS ? { fails: 0, lockedUntil: now + LOCK_MS } : { fails });
      return {
        ok: false,
        error: fails >= MAX_FAILS
          ? "Too many wrong codes. Wait fifteen minutes, or use a recovery code."
          : "That code is not right. Codes change every thirty seconds.",
      };
    }
    await ctx.db.patch(f._id, { lastStep: step, fails: 0, lockedUntil: undefined });
    await markPassed(ctx, who);
    return { ok: true };
  },
});

/* A recovery code, for somebody whose phone is gone. Spent here; the lost
   authenticator is removed, which lets this sign-in through and asks for a
   new one to be set up (api/session.js ?action=recover, moved). */
export const recover = mutation({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const who = await requireUser(ctx);
    const hash = await codeHash(code);
    if (hash.length === 0 || String(code).replace(/[^A-Za-z0-9]/g, "").length < 8) {
      throw new ConvexError("That is not a recovery code.");
    }
    const row = await ctx.db
      .query("recoveryCodes")
      .withIndex("by_user_hash", (q) => q.eq("userId", who.userId).eq("codeHash", hash))
      .first();
    if (!row || row.usedAt) throw new ConvexError("That recovery code is not right, or it has been used.");
    await ctx.db.patch(row._id, { usedAt: Date.now() });
    const factors = await ctx.db.query("mfaFactors").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const f of factors) await ctx.db.delete(f._id);
    const codes = await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const c of codes) await ctx.db.delete(c._id);
    await ctx.db.patch(who.userId, { twofaOn: false, twofaSince: undefined, twofaResetAt: Date.now() });
    await markPassed(ctx, who);
    return { ok: true, resetup: true };
  },
});

export const newRecoveryCodes = mutation({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    if (!(await verifiedFactor(ctx, who.userId))) throw new ConvexError("Two-factor is not on.");
    if (!(await passedCode(ctx, who))) {
      throw new ConvexError({ code: "stepup", message: "Enter a code from your authenticator first." });
    }
    return { codes: await replaceCodes(ctx, who.userId) };
  },
});

export const disable = mutation({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    if (!(await passedCode(ctx, who))) {
      throw new ConvexError({ code: "stepup", message: "Enter a code from your authenticator first." });
    }
    /* The console is given only with two-factor on (admin.setRole) and
       refused without it (requireStaff); staff keep it on. */
    if (isStaff(who.user)) {
      throw new ConvexError({ code: "forbidden", message: "Staff keep two-factor on. Ask an owner to take you off the console first." });
    }
    const factors = await ctx.db.query("mfaFactors").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const f of factors) await ctx.db.delete(f._id);
    const codes = await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    for (const c of codes) await ctx.db.delete(c._id);
    await ctx.db.patch(who.userId, { twofaOn: false, twofaSince: undefined });
    return { ok: true };
  },
});
