/* The move from Supabase: the landing side.
 *
 * Internal only — nothing here is callable from a browser. scripts/
 * move-from-supabase.mjs reads the old project and calls these with the
 * deployment's admin key.
 *
 * Every import is keyed on the Supabase id it came from (`legacyId`, and
 * the app's own ids per account), so running the move twice updates what
 * the first run wrote instead of doubling it. That is what makes a rehearsal
 * followed by the real thing safe: the second run only has to carry over
 * what changed in between.
 */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { role } from "./schema";

/* One account: the user, their password sign-in, and their profile.
   `passwordHash` is auth.users.encrypted_password — bcrypt, which
   convex/auth.ts checks as it is, so the password keeps working. */
export const importAccount = internalMutation({
  args: {
    legacyId: v.string(),
    email: v.string(),
    name: v.string(),
    passwordHash: v.optional(v.string()),
    emailConfirmedAt: v.optional(v.number()),
    createdAt: v.optional(v.number()),
    role: v.optional(role),
    avatar: v.optional(v.string()),
    avatarPhoto: v.optional(v.string()),
    twofaResetAt: v.optional(v.number()),
    onboardedAt: v.optional(v.number()),
    rootOwner: v.optional(v.boolean()),
    sections: v.optional(v.array(v.string())),
  },
  handler: async (ctx, a) => {
    const email = a.email.trim().toLowerCase();
    const fields = {
      email,
      name: a.name,
      emailVerificationTime: a.emailConfirmedAt,
      role: a.role ?? "user",
      avatar: a.avatar,
      avatarPhoto: a.avatarPhoto,
      twofaResetAt: a.twofaResetAt,
      onboardedAt: a.onboardedAt,
      rootOwner: a.rootOwner,
      sections: a.sections,
      createdAt: a.createdAt ?? Date.now(),
      legacyId: a.legacyId,
    };
    const existing = await ctx.db
      .query("users")
      .withIndex("legacyId", (q) => q.eq("legacyId", a.legacyId))
      .first();
    const userId = existing ? existing._id : await ctx.db.insert("users", fields);
    if (existing) await ctx.db.patch(userId, fields);

    if (a.passwordHash) {
      const account = await ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
        .first();
      const record = {
        userId,
        provider: "password",
        providerAccountId: email,
        secret: a.passwordHash,
        emailVerified: a.emailConfirmedAt ? email : undefined,
      };
      if (account) await ctx.db.patch(account._id, record);
      else await ctx.db.insert("authAccounts", record);
    }
    return userId;
  },
});
