/* What Sign in with Apple keeps after signing in, and gives back on the way
 * out (convex/lib/apple.ts has the checks). One row per Apple sign-in that
 * produced a refresh token; shutAccess in convex/account.ts revokes and
 * removes them when an account is deleted, by its owner or by staff. */
import { v } from "convex/values";
import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { refreshTokenFor, revokeAppleToken } from "./lib/apple";

/* Scheduled by the sign-in, so Apple's token endpoint never slows it. */
export const keep = internalAction({
  args: { userId: v.id("users"), sub: v.string(), code: v.string() },
  handler: async (ctx, { userId, sub, code }) => {
    try {
      const refreshToken = await refreshTokenFor(code);
      if (refreshToken) await ctx.runMutation(internal.apple.store, { userId, sub, refreshToken });
    } catch (e) {
      console.log("apple refresh token not kept: " + String((e as Error).message || e));
    }
  },
});

export const store = internalMutation({
  args: { userId: v.id("users"), sub: v.string(), refreshToken: v.string() },
  handler: async (ctx, { userId, sub, refreshToken }) => {
    const was = await ctx.db.query("appleTokens").withIndex("by_sub", (q) => q.eq("sub", sub)).first();
    if (was) await ctx.db.patch(was._id, { userId, refreshToken, at: Date.now() });
    else await ctx.db.insert("appleTokens", { userId, sub, refreshToken, at: Date.now() });
  },
});

export const revoke = internalAction({
  args: { refreshToken: v.string() },
  handler: async (_ctx, { refreshToken }) => {
    try {
      await revokeAppleToken(refreshToken);
    } catch (e) {
      console.log("apple sign-in not revoked: " + String((e as Error).message || e));
    }
  },
});
