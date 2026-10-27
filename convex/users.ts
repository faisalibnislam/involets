/* The person at the desk.
 *
 * `me` answers for any signed-in session, trusted or not — the sign-in
 * screen needs the name and whether an authenticator is on before it can
 * ask for a code, as profiles' read policy allowed (0029). Changing anything
 * needs a trusted session. Role and staff sections are never written here:
 * "no self-promotion" (0017) — they change only through convex/admin.ts.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import { caller, hasMfa, isTrusted, isStaff, requireTrusted } from "./lib/access";
import { planOf } from "./teams";
import { picture } from "./lib/uploads";

export const me = query({
  args: {},
  handler: async (ctx) => {
    const who = await caller(ctx);
    if (!who) return null;
    const u = who.user;
    const mfa = await hasMfa(ctx, who.userId);
    /* How this account signs in: Settings offers "Set a password" to an
       account that came in with Google and has none. */
    const doors = await ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", who.userId)).collect();
    return {
      id: who.userId,
      email: u.email ?? "",
      name: u.name ?? "",
      role: u.role ?? "user",
      avatar: u.avatar ?? null,
      avatarPhoto: u.avatarPhoto ?? null,
      emailConfirmedAt: u.emailVerificationTime ?? null,
      twofaOn: mfa,
      twofaSince: u.twofaSince ?? null,
      twofaResetAt: u.twofaResetAt ?? null,
      onboardedAt: u.onboardedAt ?? null,
      sections: u.sections ?? null,
      rootOwner: !!u.rootOwner,
      staff: isStaff(u),
      trusted: await isTrusted(ctx, who),
      sessionId: who.sessionId,
      plan: planOf(u),
      lastSpace: u.lastSpace ?? null,
      homeLayouts: u.homeLayouts ?? null,
      hasPassword: doors.some((a) => a.provider === "password"),
      google: doors.some((a) => a.provider === "google"),
    };
  },
});

/* Where the desk is, kept on the account (October 2026): a new sign-in, in
   any browser or on another machine, opens in the same space. The id is
   only remembered here; desk:load checks membership when it is opened, and
   a space the person has left falls back to their own. */
export const setLastSpace = mutation({
  args: { space: v.string() },
  handler: async (ctx, { space }) => {
    const { userId } = await requireTrusted(ctx);
    await ctx.db.patch(userId, { lastSpace: space.slice(0, 64) || undefined });
  },
});

/* A phone app's home screen as arranged (1.14.00): kept on the account so a
   new phone, or the same one after a fresh install, opens on the same home.
   Phones share one layout and tablets another; null forgets it, and the app
   goes back to its own arrangement. */
export const setHomeLayout = mutation({
  args: { kind: v.union(v.literal("phone"), v.literal("tablet")), layout: v.union(v.any(), v.null()) },
  handler: async (ctx, { kind, layout }) => {
    const { userId, user } = await requireTrusted(ctx);
    if (layout !== null && JSON.stringify(layout).length > 20000) {
      throw new ConvexError("That home screen is too large to keep.");
    }
    const was = user.homeLayouts ?? {};
    await ctx.db.patch(userId, { homeLayouts: { ...was, [kind]: layout ?? undefined } });
  },
});

/* An uploaded photo is a small data URL — the desk shrinks it to a 256px
   JPEG — or null for the drawn picture (0028's check, kept). */
export const update = mutation({
  args: {
    name: v.optional(v.string()),
    avatar: v.optional(v.union(v.string(), v.null())),
    avatarPhoto: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireTrusted(ctx);
    const patch: Record<string, unknown> = {};
    if (a.name !== undefined) patch.name = a.name.trim().slice(0, 80);
    if (a.avatar !== undefined) patch.avatar = a.avatar ?? undefined;
    if (a.avatarPhoto !== undefined) {
      const p = a.avatarPhoto;
      if (p !== null && !picture("avatar", p)) {
        throw new ConvexError("That picture is too large, or not a PNG, JPEG or WebP. Choose another.");
      }
      patch.avatarPhoto = p ?? undefined;
    }
    await ctx.db.patch(userId, patch);
  },
});

export const completeOnboarding = mutation({
  args: {},
  handler: async (ctx) => {
    const { userId, user } = await requireTrusted(ctx);
    if (!user.onboardedAt) await ctx.db.patch(userId, { onboardedAt: Date.now() });
  },
});
