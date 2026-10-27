/* The four jobs the endpoints under /api do as the server, not as a caller.
 *
 * Recording the country Vercel's edge read for a sign-in, applying a Stripe
 * event whose signature api/billing.js has checked, filing an emailed reply
 * whose signature api/mail/inbound.js has checked, and filing a message from
 * the support page for somebody who is not signed in. Each is an internal
 * function a browser can never call.
 *
 * Until October 2026 the endpoints reached them with the deployment's deploy
 * key, which can also replace every function and read every table: a leak of
 * Vercel's environment was a leak of the whole backend. Now they hold
 * SERVER_SECRET instead (the same value in Vercel's and this deployment's
 * environment), and this is all it opens: these four functions, with their
 * own argument checks. The deploy key lives in GitHub, which deploys this
 * folder (.github/workflows/convex.yml).
 *
 * The one public function here that does not start with requireTrusted,
 * requireUser or requireStaff: the secret is its check.
 */
import { v, ConvexError } from "convex/values";
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { sha256 } from "./lib/access";

const JOBS = {
  "sessions:register": internal.sessions.register,
  "billing:apply": internal.billing.apply,
  "support:ingestInbound": internal.support.ingestInbound,
  "support:openPublic": internal.support.openPublic,
} as const;

/* Equal, without the time taken saying how much of it was. Both sides are
   hashed first, so the comparison is always the same length. */
async function same(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0 && a.length === b.length;
}

export const call = mutation({
  args: {
    secret: v.string(),
    fn: v.union(
      v.literal("sessions:register"),
      v.literal("billing:apply"),
      v.literal("support:ingestInbound"),
      v.literal("support:openPublic"),
    ),
    args: v.any(),
  },
  handler: async (ctx, a): Promise<any> => {
    const expected = process.env.SERVER_SECRET || "";
    if (expected.length < 32 || !(await same(a.secret, expected))) {
      throw new ConvexError({ code: "forbidden", message: "Not allowed." });
    }
    return await ctx.runMutation(JOBS[a.fn] as any, a.args);
  },
});
