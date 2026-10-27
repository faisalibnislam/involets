/* Connecting the Mac app or the toolbar extension.
 *
 * What was handed over has changed three times. First the desk's own
 * tokens, which the desk and the device then spent between them until one
 * was told "already used" and signed out. Then (0032) a session the server
 * minted for the device — its own, but still a refresh token travelling
 * through a URL scheme any app on the Mac can claim.
 *
 * Now the desk hands over a CODE: random, single-use, good for five
 * minutes, stored only as its hash. The device spends it on the "device"
 * sign-in (convex/auth.ts), which is when its session is made — so the
 * tokens are issued to the device directly and never leave it, and a code
 * intercepted and spent by somebody else is a code the real device finds
 * already used, which it says.
 */
import { v } from "convex/values";
import { mutation, internalMutation } from "./_generated/server";
import { requireTrusted, requireOwnSignIn, sha256, randomToken } from "./lib/access";
import { SESSION_TOTAL_MS } from "./auth";

const CODE_LIFE_MS = 5 * 60 * 1000;

/* Called by the connect page, from a signed-in desk, and by Settings → Time
   tracking for a phone: the iPhone and Android apps scan the code from a QR
   (involets://connect?code=…) and spend it the same way. */
const LABEL = { mac: "Involets for Mac", extension: "Chrome extension", phone: "Involets on a phone" } as const;
export const mint = mutation({
  args: { kind: v.union(v.literal("mac"), v.literal("extension"), v.literal("phone")) },
  handler: async (ctx, { kind }) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    const code = randomToken(32);
    await ctx.db.insert("deviceCodes", {
      codeHash: await sha256(code),
      userId: who.userId,
      fromSession: who.sessionId,
      label: LABEL[kind],
      kind,
      expiresAt: Date.now() + CODE_LIFE_MS,
    });
    return { code, expiresAt: Date.now() + CODE_LIFE_MS };
  },
});

/* Called by the "device" provider while it signs the device in. Returns the
   session to issue tokens for, or null for a code that is wrong, spent or
   out of date — and null for one whose desk session has since been signed
   out, because the trust being handed across came from that session. */
export const spend = internalMutation({
  args: { code: v.string(), userAgent: v.optional(v.string()) },
  handler: async (ctx, { code, userAgent }) => {
    const hash = await sha256(code);
    const row = await ctx.db
      .query("deviceCodes")
      .withIndex("by_hash", (q) => q.eq("codeHash", hash))
      .first();
    const now = Date.now();
    if (!row || row.usedAt || row.expiresAt < now) return null;
    await ctx.db.patch(row._id, { usedAt: now });

    const desk = await ctx.db.get(row.fromSession);
    if (!desk || desk.userId !== row.userId || desk.expirationTime < now) return null;
    const deskMeta = await ctx.db
      .query("sessionMeta")
      .withIndex("by_session", (q) => q.eq("sessionId", row.fromSession))
      .first();

    /* The session the device will hold. Convex Auth issues its tokens once
       this is returned; its life is the same as any other sign-in's. */
    const sessionId = await ctx.db.insert("authSessions", {
      userId: row.userId,
      expirationTime: now + SESSION_TOTAL_MS,
    });
    /* Trusted because the desk that minted the code was, and placed where
       the desk is: the device was connected in the room the desk is in. */
    await ctx.db.insert("sessionMeta", {
      sessionId,
      userId: row.userId,
      label: row.label,
      kind: row.kind,
      userAgent,
      city: deskMeta?.city,
      country: deskMeta?.country,
      countryCode: deskMeta?.countryCode,
      verified: true,
      aal2: false,
      connected: row.kind,
      createdAt: now,
      lastSeen: now,
    });
    return { userId: row.userId, sessionId };
  },
});
