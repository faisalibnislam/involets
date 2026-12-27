/* Settings -> Connections: the keys another app reads this space with.
 *
 * A key reads (convex/publicApi.ts), and makes clients and invoices only when
 * its switch was turned on as it was made (convex/publicWrite.ts). It is shown once, when it is made,
 * and kept as its hash. A company's keys are its owner's and admins' to see,
 * make and remove. Making one is for a session somebody signed in to: a key
 * outlives the sign-in that made it, so a connected device may not.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireTrusted, requireOwnSignIn, sha256, randomToken } from "./lib/access";
import { requireMember, teamActive } from "./teams";

const MAX_KEYS = 10;
const MANAGERS = ["owner", "admin"] as const;

async function keysOf(ctx: QueryCtx | MutationCtx, userId: Id<"users">, teamId?: Id<"teams">) {
  if (teamId) return ctx.db.query("apiKeys").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
  return (await ctx.db.query("apiKeys").withIndex("by_user", (q) => q.eq("userId", userId)).collect()).filter((k) => !k.teamId);
}

export const list = query({
  args: { team: v.optional(v.id("teams")) },
  handler: async (ctx, { team }) => {
    const { userId } = team ? await requireMember(ctx, team, MANAGERS) : await requireTrusted(ctx);
    const out = [];
    for (const k of await keysOf(ctx, userId, team)) {
      const by = await ctx.db.get(k.userId);
      out.push({
        id: k._id, name: k.name, ending: k.ending, write: !!k.write, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt ?? null,
        by: by?.name || by?.email?.split("@")[0] || "Former member", mine: k.userId === userId,
      });
    }
    return out.reverse();
  },
});

export const create = mutation({
  args: { name: v.string(), team: v.optional(v.id("teams")), write: v.optional(v.boolean()) },
  handler: async (ctx, { name, team: teamId, write }) => {
    let userId: Id<"users">;
    if (teamId) {
      const who = await requireMember(ctx, teamId, MANAGERS);
      await requireOwnSignIn(ctx, who);
      if (!(await teamActive(ctx, who.team))) {
        throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended. Its owner can renew it." });
      }
      userId = who.userId;
    } else {
      const who = await requireTrusted(ctx);
      await requireOwnSignIn(ctx, who);
      userId = who.userId;
    }
    const title = name.trim().slice(0, 60);
    if (!title) throw new ConvexError("Name the app this key is for.");
    if ((await keysOf(ctx, userId, teamId)).length >= MAX_KEYS) {
      throw new ConvexError({ code: "key-limit", message: `You can have up to ${MAX_KEYS} keys here. Remove one you no longer use.` });
    }
    const key = "ivk_" + randomToken(32);
    const id = await ctx.db.insert("apiKeys", {
      userId, ...(teamId ? { teamId } : {}), name: title, hash: await sha256(key), ending: key.slice(-4), ...(write ? { write: true } : {}), createdAt: Date.now(),
    });
    return { id, key };
  },
});

export const remove = mutation({
  args: { key: v.id("apiKeys") },
  handler: async (ctx, { key: id }) => {
    const { userId } = await requireTrusted(ctx);
    const key = await ctx.db.get(id);
    if (!key) return;
    if (key.teamId) await requireMember(ctx, key.teamId, MANAGERS);
    else if (key.userId !== userId) throw new ConvexError({ code: "forbidden", message: "That key isn't yours." });
    await ctx.db.delete(id);
  },
});
