/* How many of a thing in one hour.
 *
 * Every limit here is a row in `counters` named for what it counts, who it
 * counts and the hour it counts in (`invite:<user>:<hour>`), so a new hour
 * is a new row and nothing has to be reset. The rows of past hours are
 * cleared daily (convex/limits.ts, clear).
 *
 * The limits, October 2026: per address, 5 sign-up or confirmation codes and
 * 5 password-reset codes; per person, 20 invitations, 10 support tickets and
 * 30 emails through mail:send. The support page's own limits (3 an hour per
 * address, 5 per connection) and a wrong current password (5 an hour) use
 * the same rows.
 */
import { ConvexError } from "convex/values";
import type { MutationCtx } from "../_generated/server";

export const HOUR_MS = 3600000;
export const thisHour = () => Math.floor(Date.now() / HOUR_MS);

export const LIMITS = {
  "auth-verify": 5,
  "auth-reset": 5,
  invite: 20,
  ticket: 10,
  mail: 30,
} as const;

const BUSY = "That is a lot in one hour. Try again a little later.";

/* Count one more, or refuse with code "rate" once `limit` is reached. A
   refusal is thrown, so it is never counted itself. */
export async function spend(ctx: MutationCtx, name: string, limit: number, message: string = BUSY) {
  const key = `${name}:${thisHour()}`;
  const c = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", key)).first();
  const value = (c?.value ?? 0) + 1;
  if (value > limit) throw new ConvexError({ code: "rate", message });
  if (c) await ctx.db.patch(c._id, { value });
  else await ctx.db.insert("counters", { name: key, value });
}
