/* Teams: a shared space for up to 30 people.
 *
 * A team's clients, projects, time and invoices are the same owned tables
 * the desk has always used, with teamId set (convex/desk.ts reads and writes
 * them when the desk is in the team's space). This file is the membership
 * around them: who is in, who is invited, and who may change either.
 *
 * WHO PAYS. The Team plan is the owner's: $6 a month or $60 a year for the
 * whole team, through Stripe (convex/billing.ts), or given by staff
 * (admin:setPlan). Members join free. A team whose owner no longer holds the
 * plan stays readable and stops taking changes, so nothing anybody wrote is
 * lost while it is sorted out.
 *
 * ROLES. owner (one, the payer) · admin (invites and removes members) ·
 * member (works in the space). Everybody in the team sees all of its work:
 * that is what the space is for.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireTrusted, requireUser } from "./lib/access";
import { queueMail } from "./mail";

export const TEAM_MAX = 30;

type Ctx = QueryCtx | MutationCtx;

const clean = (s: string) => s.trim().toLowerCase();

/* The plan as the desk shows it. */
export function planOf(u: Doc<"users">) {
  const team = u.plan === "team";
  return {
    plan: team ? "team" : "personal",
    source: team ? (u.planSource ?? "gift") : null,
    interval: team ? (u.planInterval ?? null) : null,
    status: team ? (u.planStatus ?? "active") : null,
    renewsAt: team ? (u.planRenewsAt ?? null) : null,
    since: team ? (u.planSince ?? null) : null,
    canManageBilling: !!u.stripeCustomerId,
  };
}

/* A team takes changes while its owner holds the Team plan. */
export async function teamActive(ctx: Ctx, team: Doc<"teams">): Promise<boolean> {
  const owner = await ctx.db.get(team.ownerId);
  return !!owner && owner.plan === "team";
}

export async function membership(ctx: Ctx, teamId: Id<"teams">, userId: Id<"users">) {
  return ctx.db
    .query("teamMembers")
    .withIndex("by_team_user", (q) => q.eq("teamId", teamId).eq("userId", userId))
    .first();
}

/* The caller, in this team, or a refusal. */
export async function requireMember(ctx: Ctx, teamId: Id<"teams">, roles?: readonly string[]) {
  const who = await requireTrusted(ctx);
  const team = await ctx.db.get(teamId);
  if (!team) throw new ConvexError({ code: "not-found", message: "That team no longer exists." });
  const member = await membership(ctx, teamId, who.userId);
  if (!member) throw new ConvexError({ code: "forbidden", message: "You are not in that team." });
  if (roles && !roles.includes(member.role)) {
    throw new ConvexError({ code: "forbidden", message: "Only the team's owner or an admin can do that." });
  }
  return { ...who, team, member };
}

async function seats(ctx: Ctx, teamId: Id<"teams">) {
  const members = await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
  const invites = await ctx.db.query("teamInvites").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
  return { members, pending: invites.filter((i) => i.status === "pending") };
}

function personOf(u: Doc<"users"> | null, fallback = "Former member") {
  return {
    name: u?.name || u?.email?.split("@")[0] || fallback,
    email: u?.email ?? "",
    avatar: u?.avatar ?? null,
    avatarPhoto: u?.avatarPhoto ?? null,
  };
}

/* Everything the desk needs to draw the plan, the spaces and any invitation
   waiting for this address. Answers for an untrusted session too (null
   teams), so the sign-in screen can ask without failing. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireUser(ctx);
    const rows = await ctx.db.query("teamMembers").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    const teams = [];
    for (const m of rows) {
      const t = await ctx.db.get(m.teamId);
      if (!t) continue;
      const count = (await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", t._id)).collect()).length;
      const owner = await ctx.db.get(t.ownerId);
      teams.push({
        id: t._id, name: t.name, role: m.role, members: count,
        owner: personOf(owner).name, active: !!owner && owner.plan === "team",
      });
    }
    const email = clean(who.user.email ?? "");
    const waiting = email
      ? (await ctx.db.query("teamInvites").withIndex("by_email", (q) => q.eq("email", email)).collect()).filter((i) => i.status === "pending")
      : [];
    const invites = [];
    for (const i of waiting) {
      const t = await ctx.db.get(i.teamId);
      if (!t) continue;
      const by = await ctx.db.get(i.invitedBy);
      invites.push({ id: i._id, team: t.name, by: personOf(by).name, at: i.createdAt });
    }
    const owns = await ctx.db.query("teams").withIndex("by_owner", (q) => q.eq("ownerId", who.userId)).first();
    return { ...planOf(who.user), max: TEAM_MAX, owns: owns ? owns._id : null, teams, invites };
  },
});

/* The team's people: members and the invitations still open. */
export const members = query({
  args: { team: v.id("teams") },
  handler: async (ctx, { team: teamId }) => {
    const { team, member } = await requireMember(ctx, teamId);
    const { members, pending } = await seats(ctx, teamId);
    const people = [];
    for (const m of members) {
      const u = await ctx.db.get(m.userId);
      people.push({ id: m.userId, role: m.role, joinedAt: m.joinedAt, ...personOf(u) });
    }
    const order = { owner: 0, admin: 1, member: 2 } as const;
    people.sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name));
    const invites = [];
    for (const i of pending) {
      const by = await ctx.db.get(i.invitedBy);
      invites.push({ id: i._id, email: i.email, at: i.createdAt, by: personOf(by).name });
    }
    return {
      team: { id: team._id, name: team.name, active: await teamActive(ctx, team) },
      me: { role: member.role },
      max: TEAM_MAX,
      members: people,
      invites,
    };
  },
});

/* Start a team. One per Team plan: the plan pays for a team, not for each
   one somebody might make. The team gets its own letterhead and invoice
   numbering, started from the owner's. */
export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const { userId, user } = await requireTrusted(ctx);
    if (user.plan !== "team") {
      throw new ConvexError({ code: "needs-team-plan", message: "Creating a team needs the Team plan." });
    }
    const owns = await ctx.db.query("teams").withIndex("by_owner", (q) => q.eq("ownerId", userId)).first();
    if (owns) throw new ConvexError({ code: "one-team", message: "Your plan already has a team." });
    const title = name.trim().slice(0, 60);
    if (!title) throw new ConvexError("Give the team a name.");
    const now = Date.now();
    const teamId = await ctx.db.insert("teams", { name: title, ownerId: userId, createdAt: now });
    await ctx.db.insert("teamMembers", { teamId, userId, role: "owner", joinedAt: now });
    const mine = await ctx.db
      .query("businessSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("teamId"), undefined))
      .first();
    const { _id, _creationTime, ...base } = (mine ?? {
      userId, name: title, ownerName: user.name ?? "", occupation: "", contactName: "", contactTitle: "",
      address: "", email: user.email ?? "", phone: "", accent: "#4F5CB2", currency: "$", taxLabel: "VAT",
      taxRate: 0, payment: "", footer: "", timeZone: "", invoicePrefix: "INV-", invoiceNext: 1,
      paymentTerms: "14 days", updatedAt: now,
    }) as Doc<"businessSettings">;
    await ctx.db.insert("businessSettings", { ...base, name: title, invoiceNext: 1, teamId, userId, updatedAt: now });
    return teamId;
  },
});

export const rename = mutation({
  args: { team: v.id("teams"), name: v.string() },
  handler: async (ctx, { team: teamId, name }) => {
    await requireMember(ctx, teamId, ["owner", "admin"]);
    const title = name.trim().slice(0, 60);
    if (!title) throw new ConvexError("Give the team a name.");
    await ctx.db.patch(teamId, { name: title });
  },
});

/* Invite somebody by address. They see it on their desk the next time they
   sign in with it (or when they make an account with it), and an email says
   so. Up to 30 people, counting invitations still open. */
export const invite = mutation({
  args: { team: v.id("teams"), email: v.string() },
  handler: async (ctx, { team: teamId, email }) => {
    const { userId, user, team } = await requireMember(ctx, teamId, ["owner", "admin"]);
    if (!(await teamActive(ctx, team))) {
      throw new ConvexError({ code: "team-inactive", message: "This team's plan has ended. Its owner can renew it." });
    }
    const to = clean(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 200) throw new ConvexError("That does not look like an email address.");
    const { members, pending } = await seats(ctx, teamId);
    if (members.length + pending.length >= TEAM_MAX) {
      throw new ConvexError({ code: "team-full", message: `A team can have up to ${TEAM_MAX} people.` });
    }
    if (pending.some((i) => i.email === to)) throw new ConvexError("That address already has an invitation.");
    const existing = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", to)).first();
    if (existing && members.some((m) => m.userId === existing._id)) throw new ConvexError("They are already in the team.");
    const id = await ctx.db.insert("teamInvites", { teamId, email: to, invitedBy: userId, createdAt: Date.now(), status: "pending" });
    const from = user.name || user.email || "Somebody";
    await queueMail(ctx, {
      to, name: existing?.name ?? "", kind: "notice",
      subject: `${from} invited you to ${team.name} on Involets`,
      lines: [
        `${from} has invited you to join ${team.name}, a team space on Involets for tracking time and invoicing together.`,
        existing
          ? "Open Involets and accept the invitation from the space menu at the top of your desk."
          : "Make a free account with this address, and the invitation will be waiting on your desk.",
        "Joining is free. The team's owner pays for the team.",
      ],
      action: { label: "Open Involets", kind: "team" },
    });
    return id;
  },
});

export const revokeInvite = mutation({
  args: { invite: v.id("teamInvites") },
  handler: async (ctx, { invite }) => {
    const i = await ctx.db.get(invite);
    if (!i) return;
    await requireMember(ctx, i.teamId, ["owner", "admin"]);
    if (i.status === "pending") await ctx.db.patch(invite, { status: "revoked", answeredAt: Date.now() });
  },
});

/* Accept or decline an invitation sent to the caller's own address. */
export const respond = mutation({
  args: { invite: v.id("teamInvites"), accept: v.boolean() },
  handler: async (ctx, { invite, accept }) => {
    const { userId, user } = await requireTrusted(ctx);
    const i = await ctx.db.get(invite);
    if (!i || i.status !== "pending" || i.email !== clean(user.email ?? "")) {
      throw new ConvexError({ code: "not-found", message: "That invitation is no longer open." });
    }
    if (!accept) {
      await ctx.db.patch(invite, { status: "declined", answeredAt: Date.now() });
      return null;
    }
    const team = await ctx.db.get(i.teamId);
    if (!team) throw new ConvexError({ code: "not-found", message: "That team no longer exists." });
    if (!(await membership(ctx, i.teamId, userId))) {
      const { members } = await seats(ctx, i.teamId);
      if (members.length >= TEAM_MAX) throw new ConvexError({ code: "team-full", message: `${team.name} is full.` });
      await ctx.db.insert("teamMembers", { teamId: i.teamId, userId, role: "member", joinedAt: Date.now() });
    }
    await ctx.db.patch(invite, { status: "accepted", answeredAt: Date.now() });
    return i.teamId;
  },
});

/* The owner decides who else may invite and remove. */
export const setRole = mutation({
  args: { team: v.id("teams"), user: v.id("users"), role: v.union(v.literal("admin"), v.literal("member")) },
  handler: async (ctx, { team: teamId, user, role }) => {
    await requireMember(ctx, teamId, ["owner"]);
    const m = await membership(ctx, teamId, user);
    if (!m || m.role === "owner") throw new ConvexError("That person's role cannot be changed here.");
    await ctx.db.patch(m._id, { role });
  },
});

/* Take somebody out of the team. What they wrote stays with the team. */
export const removeMember = mutation({
  args: { team: v.id("teams"), user: v.id("users") },
  handler: async (ctx, { team: teamId, user }) => {
    const { member } = await requireMember(ctx, teamId, ["owner", "admin"]);
    const m = await membership(ctx, teamId, user);
    if (!m) return;
    if (m.role === "owner") throw new ConvexError("The team's owner cannot be removed.");
    if (m.role === "admin" && member.role !== "owner") throw new ConvexError("Only the owner can remove an admin.");
    await ctx.db.delete(m._id);
  },
});

export const leave = mutation({
  args: { team: v.id("teams") },
  handler: async (ctx, { team: teamId }) => {
    const { member } = await requireMember(ctx, teamId);
    if (member.role === "owner") throw new ConvexError("The owner cannot leave their own team.");
    await ctx.db.delete(member._id);
  },
});
