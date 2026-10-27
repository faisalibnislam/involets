/* Where you are signed in, and whether a sign-in needs a code.
 *
 * The rule is 0029's session_register, unchanged: an account with two-factor
 * on is asked for a code only when a sign-in looks unusual — a device not
 * trusted in the last 30 days, or a country it has not been seen in for 90.
 * Everything else goes straight through.
 *
 * `register` is INTERNAL. The country comes from Vercel's edge (the
 * x-vercel-ip-country header), which no browser can write, so the one
 * caller is api/session.js holding the deployment's key. A browser that
 * could register itself could also name its own country.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { caller, hasMfa, requireTrusted, sawCountry, type Caller } from "./lib/access";

const COUNTRY_MS = 90 * 24 * 60 * 60 * 1000;

/* The session a token belongs to — how api/session.js learns who is asking
   before it registers them with the country it read. */
export const whoami = query({
  args: {},
  handler: async (ctx) => {
    const who = await caller(ctx);
    return who ? { userId: who.userId, sessionId: who.sessionId } : null;
  },
});

export const register = internalMutation({
  args: {
    userId: v.id("users"),
    sessionId: v.id("authSessions"),
    deviceId: v.optional(v.string()),
    label: v.optional(v.string()),
    kind: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const session = await ctx.db.get(a.sessionId);
    if (!session || session.userId !== a.userId) return { ok: false, reason: "no such session" };
    const now = Date.now();
    const mfa = await hasMfa(ctx, a.userId);
    const was = await ctx.db
      .query("sessionMeta")
      .withIndex("by_session", (q) => q.eq("sessionId", a.sessionId))
      .first();

    const deviceOk =
      !!a.deviceId &&
      !!(await ctx.db
        .query("deviceTrust")
        .withIndex("by_user_device", (q) => q.eq("userId", a.userId).eq("deviceId", a.deviceId!))
        .filter((q) => q.gt(q.field("trustedUntil"), now))
        .first());

    /* No country from the edge is no evidence either way. A country is
       known when a trusted sign-in of this account was seen there in the
       last 90 days (countrySeen — kept apart from the session rows, which
       go when a device signs out). */
    let countryOk = !a.countryCode;
    if (!countryOk) {
      const seen = await ctx.db
        .query("countrySeen")
        .withIndex("by_user_country", (q) => q.eq("userId", a.userId).eq("countryCode", a.countryCode!))
        .first();
      countryOk = !!seen && seen.lastSeen > now - COUNTRY_MS;
    }

    const verified = !!was?.verified || !mfa || !!was?.aal2 || (deviceOk && countryOk);
    const fields = {
      deviceId: a.deviceId?.slice(0, 80) ?? was?.deviceId,
      label: a.label?.slice(0, 80) ?? was?.label,
      kind: a.kind?.slice(0, 20) ?? was?.kind,
      userAgent: a.userAgent?.slice(0, 300) ?? was?.userAgent,
      city: a.city?.slice(0, 80) ?? was?.city,
      country: a.country?.slice(0, 80) ?? was?.country,
      countryCode: a.countryCode?.slice(0, 2) ?? was?.countryCode,
      verified,
      lastSeen: now,
    };
    if (was) await ctx.db.patch(was._id, fields);
    else await ctx.db.insert("sessionMeta", { sessionId: a.sessionId, userId: a.userId, aal2: false, createdAt: now, ...fields });
    if (verified) await sawCountry(ctx, a.userId, fields.countryCode);

    return {
      ok: true,
      verified,
      needs2fa: !verified,
      reason: verified ? null : !deviceOk ? "new device" : "new country",
    };
  },
});

/* Every live sign-in of the account, this one first, then the most recently
   used. Only a trusted session may see the list (0030): the devices and the
   places they were used are what somebody holding a stolen password should
   not be shown. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    const now = Date.now();
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", who.userId))
      .collect();
    const rows = [];
    for (const s of sessions) {
      if (s.expirationTime < now) continue;
      const m = await ctx.db.query("sessionMeta").withIndex("by_session", (q) => q.eq("sessionId", s._id)).first();
      rows.push({
        id: s._id,
        current: s._id === who.sessionId,
        label: m?.label ?? null,
        kind: m?.kind ?? null,
        userAgent: m?.userAgent ?? null,
        city: m?.city ?? null,
        country: m?.country ?? null,
        createdAt: s._creationTime,
        lastActive: Math.max(s._creationTime, m?.lastSeen ?? 0),
        verified: !!m?.verified,
      });
    }
    rows.sort((a, b) => Number(b.current) - Number(a.current) || b.lastActive - a.lastActive);
    return rows;
  },
});

/* A session ended here is gone on its next request: every public function
   checks that its session still exists (lib/access.ts), and its refresh
   tokens go with it, so it cannot get another. */
export async function endSession(ctx: MutationCtx, sessionId: Id<"authSessions">) {
  const tokens = await ctx.db
    .query("authRefreshTokens")
    .withIndex("sessionId", (q) => q.eq("sessionId", sessionId))
    .collect();
  for (const t of tokens) await ctx.db.delete(t._id);
  const meta = await ctx.db.query("sessionMeta").withIndex("by_session", (q) => q.eq("sessionId", sessionId)).collect();
  for (const m of meta) await ctx.db.delete(m._id);
  await ctx.db.delete(sessionId);
}

/* Every sign-in of this account but the one asking: after a new password,
   a new address or two-factor turned on, a session somebody else may hold
   must not outlive the change that was made to shut them out. */
export async function endOtherSessions(ctx: MutationCtx, who: Caller): Promise<number> {
  const sessions = await ctx.db
    .query("authSessions")
    .withIndex("userId", (q) => q.eq("userId", who.userId))
    .collect();
  let n = 0;
  for (const s of sessions) {
    if (s._id === who.sessionId) continue;
    await endSession(ctx, s._id);
    n += 1;
  }
  return n;
}

export const end = mutation({
  args: { sessionId: v.id("authSessions") },
  handler: async (ctx, { sessionId }) => {
    const who = await requireTrusted(ctx);
    if (sessionId === who.sessionId) throw new ConvexError("Use sign out for this device.");
    const s = await ctx.db.get(sessionId);
    if (!s || s.userId !== who.userId) return { ok: false };
    await endSession(ctx, sessionId);
    return { ok: true };
  },
});

export const endOthers = mutation({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    return { ended: await endOtherSessions(ctx, who) };
  },
});
