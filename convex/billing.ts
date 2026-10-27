/* The Team plan's billing, as Stripe reports it.
 *
 * Nothing here talks to Stripe. api/billing.js (?action=checkout) sends a person to
 * Stripe's own checkout page, and its ?action=webhook — after checking
 * Stripe's signature — hands each subscription event to `apply` below on the
 * server's own key. A card never comes near Involets.
 *
 * $6 a month or $60 a year, for the whole team (convex/teams.ts). A plan
 * given by staff (planSource "gift") is not taken away by Stripe: a gift
 * outlives a cancelled subscription, and only staff end it.
 */
import { v } from "convex/values";
import { query, internalMutation } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireTrusted } from "./lib/access";

/* What the checkout endpoint needs about the caller. */
export const identity = query({
  args: {},
  handler: async (ctx) => {
    const { userId, user } = await requireTrusted(ctx);
    return {
      id: userId,
      email: user.email ?? "",
      name: user.name ?? "",
      plan: user.plan ?? "personal",
      planSource: user.planSource ?? null,
      customer: user.stripeCustomerId ?? null,
    };
  },
});

const LIVE = ["active", "trialing", "past_due"];

/* One Stripe event about one subscription. Idempotent on the event id. */
export const apply = internalMutation({
  args: {
    eventId: v.string(),
    type: v.string(),
    userId: v.optional(v.string()),
    customer: v.optional(v.string()),
    subscription: v.optional(v.string()),
    status: v.optional(v.string()),
    interval: v.optional(v.string()),
    periodEnd: v.optional(v.number()),
    /* when Stripe made the event, in seconds (its `created`) */
    at: v.optional(v.number()),
  },
  handler: async (ctx, a) => {
    const seen = await ctx.db.query("billingEvents").withIndex("by_event", (q) => q.eq("eventId", a.eventId)).first();
    if (seen) return { applied: false, reason: "seen" };

    let user: Doc<"users"> | null = null;
    if (a.userId) user = await ctx.db.get(a.userId as never);
    if (!user && a.subscription) {
      user = await ctx.db.query("users").withIndex("by_stripe_subscription", (q) => q.eq("stripeSubscriptionId", a.subscription)).first();
    }
    if (!user && a.customer) {
      user = await ctx.db.query("users").withIndex("by_stripe_customer", (q) => q.eq("stripeCustomerId", a.customer)).first();
    }
    await ctx.db.insert("billingEvents", { eventId: a.eventId, type: a.type, at: Date.now() });
    if (!user) return { applied: false, reason: "no-user" };
    /* Stripe does not promise order. A "canceled" sent before an "active"
       but delivered after it (a retry, say) would end a plan that is
       paid for; an older event than the last one applied is recorded and
       ignored. Events from the same second are applied in arrival order. */
    if (a.at && user.planEventAt && a.at < user.planEventAt) return { applied: false, reason: "stale" };

    const patch: Partial<Doc<"users">> = {};
    if (a.at) patch.planEventAt = a.at;
    if (a.customer) patch.stripeCustomerId = a.customer;
    if (a.subscription) patch.stripeSubscriptionId = a.subscription;
    const status = a.status ?? "";
    if (LIVE.includes(status)) {
      patch.plan = "team";
      if (user.planSource !== "gift") patch.planSource = "stripe";
      patch.planStatus = status;
      if (a.interval === "month" || a.interval === "year") patch.planInterval = a.interval;
      if (a.periodEnd) patch.planRenewsAt = a.periodEnd * 1000;
      if (user.plan !== "team") patch.planSince = Date.now();
    } else if (status) {
      patch.planStatus = status;
      /* ended: back to Personal, unless staff gave the plan */
      if (user.planSource !== "gift") {
        patch.plan = "personal";
        patch.planSource = undefined;
        patch.planInterval = undefined;
        patch.planRenewsAt = undefined;
      }
    }
    await ctx.db.patch(user._id, patch);
    return { applied: true };
  },
});
