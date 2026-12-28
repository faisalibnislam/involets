/* Settings -> Connections: the keys another app reads this space with.
 *
 * A key reads (convex/publicApi.ts), and makes clients and invoices only when
 * its switch was turned on as it was made (convex/publicWrite.ts). It is shown once, when it is made,
 * and kept as its hash. A company's keys are its owner's and admins' to see,
 * make and remove. Making one is for a session somebody signed in to: a key
 * outlives the sign-in that made it, so a connected device may not.
 *
 * Apps connected with "Allow" (convex/oauth.ts) are rows here too, with `app`
 * on them. They are listed apart and removed the same way.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireTrusted, requireOwnSignIn, sha256, randomToken } from "./lib/access";
import { requireMember, teamActive } from "./teams";

const MAX_KEYS = 10;
const MANAGERS = ["owner", "admin"] as const;

export async function keysOf(ctx: QueryCtx | MutationCtx, userId: Id<"users">, teamId?: Id<"teams">) {
  if (teamId) return ctx.db.query("apiKeys").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
  return (await ctx.db.query("apiKeys").withIndex("by_user", (q) => q.eq("userId", userId)).collect()).filter((k) => !k.teamId);
}

async function listed(ctx: QueryCtx, team: Id<"teams"> | undefined, apps: boolean) {
  const { userId } = team ? await requireMember(ctx, team, MANAGERS) : await requireTrusted(ctx);
  const out = [];
  for (const k of await keysOf(ctx, userId, team)) {
    if (!!k.app !== apps) continue;
    const by = await ctx.db.get(k.userId);
    out.push({
      id: k._id, name: k.name, ending: k.ending, host: k.app?.host ?? null, write: !!k.write, lines: !!k.lines, pay: !!k.pay, createdAt: k.createdAt, lastUsedAt: k.lastUsedAt ?? null,
      by: by?.name || by?.email?.split("@")[0] || "Former member", mine: k.userId === userId,
    });
  }
  return out.reverse();
}

export const list = query({
  args: { team: v.optional(v.id("teams")) },
  handler: (ctx, { team }) => listed(ctx, team, false),
});

/* Its own query, so a desk from before it never shows an app as a key. */
export const apps = query({
  args: { team: v.optional(v.id("teams")) },
  handler: (ctx, { team }) => listed(ctx, team, true),
});

/* Who may open this space to another app, with a key or with Allow. */
export async function requireManager(ctx: MutationCtx, teamId?: Id<"teams">): Promise<Id<"users">> {
  if (!teamId) {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    return who.userId;
  }
  const who = await requireMember(ctx, teamId, MANAGERS);
  await requireOwnSignIn(ctx, who);
  if (!(await teamActive(ctx, who.team))) {
    throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended. Its owner can renew it." });
  }
  return who.userId;
}

export const create = mutation({
  args: { name: v.string(), team: v.optional(v.id("teams")), write: v.optional(v.boolean()), lines: v.optional(v.boolean()), pay: v.optional(v.boolean()) },
  handler: async (ctx, { name, team: teamId, write, lines, pay }) => {
    const userId = await requireManager(ctx, teamId);
    const title = name.trim().slice(0, 60);
    if (!title) throw new ConvexError("Name the app this key is for.");
    if ((await keysOf(ctx, userId, teamId)).filter((k) => !k.app).length >= MAX_KEYS) {
      throw new ConvexError({ code: "key-limit", message: `You can have up to ${MAX_KEYS} keys here. Remove one you no longer use.` });
    }
    const key = "ivk_" + randomToken(32);
    const id = await ctx.db.insert("apiKeys", {
      userId, ...(teamId ? { teamId } : {}), name: title, hash: await sha256(key), ending: key.slice(-4), ...(write ? { write: true } : {}), ...(lines ? { lines: true } : {}), ...(pay ? { pay: true } : {}), createdAt: Date.now(),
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
