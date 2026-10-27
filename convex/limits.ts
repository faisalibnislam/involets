/* The hourly limits' two server-side doors (convex/lib/limits.ts holds the
 * rule): `spend` for the actions that cannot write themselves (sign-in's
 * codes, mail:send), and `clear`, the daily job that removes the counts of
 * hours more than a day gone. */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { spend as spendOne, thisHour } from "./lib/limits";

export const spend = internalMutation({
  args: { name: v.string(), limit: v.number(), message: v.optional(v.string()) },
  handler: async (ctx, a) => {
    await spendOne(ctx, a.name, a.limit, a.message);
  },
});

/* A count's name ends in its hour (about 494000 in 2026). `ticket` and other
   counters that are numbers quoted to people end in no number and are never
   touched. Batches of 500, each scheduling the next. */
export const clear = internalMutation({
  args: { cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, { cursor }) => {
    const before = thisHour() - 24;
    const page = await ctx.db.query("counters").paginate({ cursor: cursor ?? null, numItems: 500 });
    for (const c of page.page) {
      const m = /:(\d{5,})$/.exec(c.name);
      if (m && Number(m[1]) < before) await ctx.db.delete(c._id);
    }
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.limits.clear, { cursor: page.continueCursor });
  },
});
