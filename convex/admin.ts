/* The staff console's reach into accounts (0009, 0010, 0017, 0018).
 *
 * The same rules, in the same words where they were written as errors:
 *   - staff read the lists; only OWNERS change who is staff and what they see;
 *   - the permanent owner (rootOwner) cannot be changed — without that rule
 *     the console can be emptied of owners and the only way back in is by
 *     hand against the database;
 *   - a console role needs two-factor on (0018).
 * Flags and live announcements are readable by anybody signed in (the desk
 * reads them); staff change them. The audit log is staff-only and append-only.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { shutAccess } from "./account";
import type { Id } from "./_generated/dataModel";
import { requireStaff, requireSection, requireUser, isStaff, hasMfa, type Caller } from "./lib/access";
import type { MutationCtx } from "./_generated/server";

const OWNER = ["owner"] as const;
const ROLE_ORDER: Record<string, number> = { owner: 0, admin: 1, support: 2 };
const ADMINS = ["owner", "admin"] as const;

/* A line in the audit log, written by the server in the same transaction as
   the change, so the record and the change cannot part. The console used to
   write these lines itself, after the fact, and a console that skipped one
   left no trace. */
async function logged(ctx: MutationCtx, who: Caller, icon: string, what: string, target?: string) {
  await ctx.db.insert("auditLog", {
    at: Date.now(), actor: who.user.name || who.user.email || "", actorRole: who.user.role ?? "admin",
    icon, what, target,
  });
}

export const staffList = query({
  args: {},
  handler: async (ctx) => {
    await requireStaff(ctx);
    const users = await ctx.db.query("users").collect();
    return users
      .filter((u) => ["owner", "admin", "support"].includes(u.role ?? ""))
      .sort((a, b) =>
        (ROLE_ORDER[a.role!] - ROLE_ORDER[b.role!]) ||
        (a.name ?? "").localeCompare(b.name ?? "") ||
        (a.email ?? "").localeCompare(b.email ?? ""))
      .map((u) => ({
        id: u._id, email: u.email ?? "", name: u.name ?? "", role: u.role,
        sections: u.sections ?? null, rootOwner: !!u.rootOwner, createdAt: u.createdAt ?? u._creationTime,
      }));
  },
});

export const findAccount = query({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    await requireSection(ctx, "administrative", OWNER);
    const u = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email.trim().toLowerCase()))
      .first();
    return u ? { id: u._id, email: u.email ?? "", name: u.name ?? "", role: u.role ?? "user" } : null;
  },
});

export const setRole = mutation({
  args: { id: v.id("users"), role: v.union(v.literal("user"), v.literal("support"), v.literal("admin"), v.literal("owner")) },
  handler: async (ctx, { id, role }) => {
    const who = await requireSection(ctx, "administrative", OWNER);
    const u = await ctx.db.get(id);
    if (!u) throw new ConvexError("no such account");
    if (u.rootOwner) throw new ConvexError("the permanent owner cannot be changed");
    if (role !== "user" && !(await hasMfa(ctx, id))) {
      throw new ConvexError(`Two-factor is not on for ${u.email}. They need to turn it on in Settings before they can be given the console.`);
    }
    if ((u.role ?? "user") === role) return;
    await ctx.db.patch(id, { role });
    const name = u.name || u.email || "an account";
    await logged(ctx, who, "shield", role === "user" ? `${name} removed from the console` : `${name} is now ${role}`, String(id));
  },
});

export const setSections = mutation({
  args: { id: v.id("users"), sections: v.union(v.array(v.string()), v.null()) },
  handler: async (ctx, { id, sections }) => {
    const who = await requireSection(ctx, "administrative", OWNER);
    const u = await ctx.db.get(id);
    if (!u) throw new ConvexError("no such account");
    if (u.rootOwner) throw new ConvexError("the permanent owner sees every section");
    await ctx.db.patch(id, { sections: sections ?? undefined });
    const name = u.name || u.email || "an account";
    await logged(ctx, who, "shield",
      sections && sections.length ? `Sections changed for ${name}: ${sections.join(", ")}` : `Sections for ${name} back to the ${u.role ?? "role"} default`,
      String(id));
  },
});

/* Every account, newest first, with how much it holds and when it last did
   anything — the console's Users pane. */
export const userList = query({
  args: {},
  handler: async (ctx) => {
    await requireSection(ctx, "users");
    const users = await ctx.db.query("users").collect();
    const rows = [];
    for (const u of users) {
      const count = async (table: "projects" | "invoices" | "entries") => {
        const all = await ctx.db.query(table).withIndex("by_user", (q) => q.eq("userId", u._id as Id<"users">)).collect();
        return { n: all.length, last: all.reduce((m, r) => Math.max(m, r.createdAt), 0) };
      };
      const [p, i, e] = await Promise.all([count("projects"), count("invoices"), count("entries")]);
      const created = u.createdAt ?? u._creationTime;
      rows.push({
        id: u._id, email: u.email ?? "", name: u.name ?? "", role: u.role ?? "user",
        createdAt: created, onboarded: !!u.onboardedAt, twofaOn: await hasMfa(ctx, u._id),
        projectCount: p.n, invoiceCount: i.n, entryCount: e.n,
        lastActivity: Math.max(created, e.last, i.last),
        plan: u.plan === "team" ? "team" : "personal",
        planSource: u.plan === "team" ? (u.planSource ?? "gift") : null,
        planInterval: u.planInterval ?? null,
      });
    }
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});

/* ------------------------------------------------------------- flags */

export const flags = query({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    const all = await ctx.db.query("featureFlags").collect();
    return all
      .sort((a, b) => a.label.localeCompare(b.label))
      .map(({ _id, _creationTime, ...f }) => f);
  },
});

export const setFlag = mutation({
  args: {
    key: v.string(),
    patch: v.object({
      label: v.optional(v.string()),
      description: v.optional(v.string()),
      state: v.optional(v.union(v.literal("off"), v.literal("partial"), v.literal("on"))),
      pct: v.optional(v.number()),
    }),
  },
  handler: async (ctx, { key, patch }) => {
    const who = await requireSection(ctx, "flags", ADMINS);
    if (patch.pct !== undefined && (patch.pct < 0 || patch.pct > 100)) throw new ConvexError("A percentage is 0 to 100.");
    const f = await ctx.db.query("featureFlags").withIndex("by_key", (q) => q.eq("key", key)).first();
    const stamp = { updatedAt: Date.now(), updatedBy: who.user.email ?? "" };
    if (f) await ctx.db.patch(f._id, { ...patch, ...stamp });
    else await ctx.db.insert("featureFlags", {
      key, label: patch.label ?? key, description: patch.description ?? "",
      state: patch.state ?? "off", pct: patch.pct ?? 0, ...stamp,
    });
    const said = [patch.state, patch.pct !== undefined ? patch.pct + "%" : undefined].filter(Boolean).join(", ");
    await logged(ctx, who, "toggle-right", `Feature flag ${key}${said ? " set to " + said : " edited"}`, key);
  },
});

/* ----------------------------------------------------- announcements */

export const announcements = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireUser(ctx);
    const staff = isStaff(who.user);
    const all = await ctx.db.query("announcements").collect();
    return all
      .filter((a) => a.live || staff)
      .sort((a, b) => b.postedAt - a.postedAt)
      .map(({ _creationTime, legacyId, ...a }) => a);
  },
});

export const postAnnouncement = mutation({
  args: { title: v.string(), body: v.optional(v.string()), audience: v.optional(v.string()), live: v.optional(v.boolean()) },
  handler: async (ctx, a) => {
    const who = await requireSection(ctx, "announce");
    const live = a.live ?? true;
    if (live && !(ADMINS as readonly string[]).includes(who.user.role ?? "")) {
      throw new ConvexError({ code: "forbidden", message: "Publishing is for owners and admins. Save it as a draft instead." });
    }
    const id = await ctx.db.insert("announcements", {
      title: a.title, body: a.body ?? "", audience: a.audience ?? "Everyone",
      postedAt: Date.now(), postedBy: who.user.name || who.user.email || "", live,
    });
    await logged(ctx, who, "megaphone", `${live ? "Published" : "Drafted"} \u201c${a.title}\u201d to ${(a.audience ?? "Everyone").toLowerCase()}`, "announcement");
    return id;
  },
});

export const setAnnouncement = mutation({
  args: { id: v.id("announcements"), live: v.optional(v.boolean()), title: v.optional(v.string()), body: v.optional(v.string()) },
  handler: async (ctx, { id, ...patch }) => {
    const who = await requireSection(ctx, "announce");
    const was = await ctx.db.get(id);
    if (!was) throw new ConvexError("That announcement is gone.");
    if ((was.live || patch.live) && !(ADMINS as readonly string[]).includes(who.user.role ?? "")) {
      throw new ConvexError({ code: "forbidden", message: "Only owners and admins can change what's live." });
    }
    await ctx.db.patch(id, patch);
    const what = patch.live === true && !was.live ? "Put live" : patch.live === false && was.live ? "Took down" : "Edited";
    await logged(ctx, who, "megaphone", `${what} \u201c${patch.title ?? was.title}\u201d`, "announcement");
  },
});

/* ------------------------------------------------------------- audit */

export const audit = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    await requireSection(ctx, "audit");
    const rows = await ctx.db.query("auditLog").withIndex("by_at").order("desc").take(Math.min(limit ?? 200, 1000));
    return rows.map(({ _creationTime, ...r }) => r);
  },
});

export const recordAudit = mutation({
  args: { what: v.string(), icon: v.optional(v.string()), target: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const who = await requireStaff(ctx);
    await ctx.db.insert("auditLog", {
      at: Date.now(), actor: who.user.name || who.user.email || "", actorRole: who.user.role ?? "admin",
      icon: a.icon ?? "scroll-text", what: a.what, target: a.target,
    });
  },
});

/* Give somebody the Team plan free, or take a given one back (October 2026).
   A plan they pay for through Stripe is theirs to cancel, not ours: staff
   can add a gift on top of it, which keeps the plan if the subscription
   ends, but cannot end a paid one from here. Written to the audit log in the
   same transaction, so the record and the change cannot part. */
export const setPlan = mutation({
  args: { id: v.id("users"), plan: v.union(v.literal("team"), v.literal("personal")) },
  handler: async (ctx, { id, plan }) => {
    const who = await requireSection(ctx, "users", ADMINS);
    const u = await ctx.db.get(id);
    if (!u) throw new ConvexError("No such account");
    const name = u.name || u.email || "an account";
    if (plan === "team") {
      await ctx.db.patch(id, {
        plan: "team", planSource: "gift", planGiftedBy: who.user.name || who.user.email || "staff",
        planStatus: "active", ...(u.plan === "team" ? {} : { planSince: Date.now() }),
      });
    } else {
      if (u.plan !== "team") return;
      if (u.planSource === "stripe") {
        throw new ConvexError("This plan is paid through Stripe. The person cancels it from Settings → Plan.");
      }
      const paying = u.stripeSubscriptionId && ["active", "trialing", "past_due"].includes(u.planStatus ?? "");
      await ctx.db.patch(id, paying
        ? { planSource: "stripe", planGiftedBy: undefined }
        : { plan: "personal", planSource: undefined, planGiftedBy: undefined, planInterval: undefined, planRenewsAt: undefined });
    }
    await ctx.db.insert("auditLog", {
      at: Date.now(), actor: who.user.name || who.user.email || "", actorRole: who.user.role ?? "admin",
      icon: plan === "team" ? "gift" : "undo-2",
      what: plan === "team" ? `Gave ${name} the Team plan free` : `Ended the free Team plan for ${name}`,
      target: String(id),
    });
  },
});

/* Delete somebody's account, as staff: the same thing deleting it from
   Settings does (every sign-in ends at once, then account.purge removes the
   rest in batches and hands any team on), asked of an owner or admin who
   types the account's email back. The permanent owner, and your own account,
   cannot be deleted from here. Written to the audit log in the same
   transaction. */
export const deleteUser = mutation({
  args: { id: v.id("users"), confirm: v.string() },
  handler: async (ctx, { id, confirm }) => {
    const who = await requireSection(ctx, "users", ADMINS);
    const u = await ctx.db.get(id);
    if (!u) throw new ConvexError("That account is already gone.");
    if (u.rootOwner) throw new ConvexError("The console's permanent owner cannot be deleted.");
    /* An admin may not remove an owner: an admin cannot make or unmake
       owners (setRole is owner-only), and deleting one would do both. */
    if (u.role === "owner" && who.user.role !== "owner") {
      throw new ConvexError({ code: "forbidden", message: "Only an owner can delete an owner's account." });
    }
    if (id === who.userId) throw new ConvexError("Delete your own account from Settings → Account.");
    const email = (u.email ?? "").toLowerCase();
    if (!email || confirm.trim().toLowerCase() !== email) {
      throw new ConvexError("Type the account's email address exactly to confirm.");
    }
    await shutAccess(ctx, id);
    await ctx.db.insert("auditLog", {
      at: Date.now(), actor: who.user.name || who.user.email || "", actorRole: who.user.role ?? "admin",
      icon: "trash-2", what: `Deleted ${u.name || email}\u2019s account`, target: String(id),
    });
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId: id });
    return { ok: true };
  },
});
