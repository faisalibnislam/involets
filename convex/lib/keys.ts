/* A key for the public API (convex/publicApi.ts): which space it opens, and
 * whether it still may.
 *
 * A key belongs to one space, personal or a company's, and can do no more
 * than the person who made it. That is checked on every request rather than
 * trusted to the clean-up below: a company's key answers only while its
 * maker is the company's owner or an admin. The clean-up then deletes the
 * keys of somebody who left or lost the role, so that being made an admin
 * again later does not bring an old key back to life.
 */
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

export type KeySpace = { userId: Id<"users">; teamId?: Id<"teams">; name: string };

export async function spaceOfKey(ctx: QueryCtx | MutationCtx, key: Doc<"apiKeys">): Promise<KeySpace | null> {
  const user = await ctx.db.get(key.userId);
  if (!user) return null;
  if (key.teamId) {
    const teamId = key.teamId;
    const team = await ctx.db.get(teamId);
    const member = await ctx.db
      .query("teamMembers")
      .withIndex("by_team_user", (q) => q.eq("teamId", teamId).eq("userId", key.userId))
      .first();
    if (!team || !member || member.role === "member") return null;
    return { userId: key.userId, teamId, name: team.name };
  }
  const business = await ctx.db
    .query("businessSettings")
    .withIndex("by_user", (q) => q.eq("userId", key.userId))
    .filter((q) => q.eq(q.field("teamId"), undefined))
    .first();
  return { userId: key.userId, name: business?.name || user.name || "Personal" };
}

/* A person's keys for one company, or every key they made. */
export async function dropKeysOf(ctx: MutationCtx, userId: Id<"users">, teamId?: Id<"teams">) {
  const keys = await ctx.db.query("apiKeys").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  for (const k of keys) if (!teamId || k.teamId === teamId) await ctx.db.delete(k._id);
}

export async function dropKeysIn(ctx: MutationCtx, teamId: Id<"teams">) {
  for (const k of await ctx.db.query("apiKeys").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect()) {
    await ctx.db.delete(k._id);
  }
}
