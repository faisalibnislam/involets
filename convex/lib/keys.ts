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
import { ConvexError } from "convex/values";
import { spend } from "./limits";

/* `lines` and `pay`: whether this key also reads what is on an invoice, and
   how it says to pay. */
export type KeySpace = { userId: Id<"users">; teamId?: Id<"teams">; name: string; lines: boolean; pay: boolean };

/* The key or the connected app's access token with this hash, unless the
   token's hour is over. */
export async function keyWith(ctx: QueryCtx | MutationCtx, hash: string): Promise<Doc<"apiKeys"> | null> {
  const key = await ctx.db.query("apiKeys").withIndex("by_hash", (q) => q.eq("hash", hash)).first();
  return key?.app && key.app.accessUntil <= Date.now() ? null : key;
}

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
    return { userId: key.userId, teamId, name: team.name, lines: !!key.lines, pay: !!key.pay };
  }
  const business = await ctx.db
    .query("businessSettings")
    .withIndex("by_user", (q) => q.eq("userId", key.userId))
    .filter((q) => q.eq(q.field("teamId"), undefined))
    .first();
  return { userId: key.userId, name: business?.name || user.name || "Personal", lines: !!key.lines, pay: !!key.pay };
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

const PER_HOUR = 600;

/* One request against the key's hour, or false when it is used up. */
export async function spendKey(ctx: MutationCtx, key: Doc<"apiKeys">): Promise<boolean> {
  try {
    await spend(ctx, `api:${key._id}`, PER_HOUR);
  } catch (e) {
    if (e instanceof ConvexError && (e.data as { code?: string }).code === "rate") return false;
    throw e;
  }
  const now = Date.now();
  if (!key.lastUsedAt || now - key.lastUsedAt > 60000) await ctx.db.patch(key._id, { lastUsedAt: now });
  return true;
}
