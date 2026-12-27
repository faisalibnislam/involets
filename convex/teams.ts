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
import { query, mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireTrusted, requireUser, isTrusted } from "./lib/access";
import { queueMail } from "./mail";
import { spend, LIMITS } from "./lib/limits";
import { picture } from "./lib/uploads";
import { dropKeysOf, dropKeysIn } from "./lib/keys";
import { moveRef, nextRev, spaceKey } from "./lib/invoiceSave";

export const TEAM_MAX = 30;
/* How many teams one person may own (October 2026: several, under one Team
   plan). Never shown to anybody: the desk just stops offering another. */
const OWN_MAX = 30;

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
export async function requireMember(ctx: Ctx, teamId: Id<"teams">, roles?: readonly string[], opts?: { timer?: boolean }) {
  const who = await requireTrusted(ctx, opts);
  const team = await ctx.db.get(teamId);
  if (!team) throw new ConvexError({ code: "not-found", message: "That company no longer exists." });
  const member = await membership(ctx, teamId, who.userId);
  if (!member) throw new ConvexError({ code: "forbidden", message: "You're not in that company." });
  if (roles && !roles.includes(member.role)) {
    throw new ConvexError({ code: "forbidden", message: "Only the company's owner or an admin can do that." });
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
   waiting for this address. Answers for an untrusted session too, with no
   companies and no invitations, so the sign-in screen can ask without
   failing and a password alone shows nothing of anybody's companies. The
   answer fills in by itself once the session passes its code. */
export const mine = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireUser(ctx);
    const trusted = await isTrusted(ctx, who);
    const rows = trusted
      ? await ctx.db.query("teamMembers").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect()
      : [];
    const teams = [];
    for (const m of rows) {
      const t = await ctx.db.get(m.teamId);
      if (!t) continue;
      const count = (await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", t._id)).collect()).length;
      const owner = await ctx.db.get(t.ownerId);
      teams.push({
        id: t._id, name: t.name, mark: t.mark ?? null, role: m.role, members: count,
        owner: personOf(owner).name, active: !!owner && owner.plan === "team",
      });
    }
    const email = clean(who.user.email ?? "");
    const waiting = email && trusted
      ? (await ctx.db.query("teamInvites").withIndex("by_email", (q) => q.eq("email", email)).collect()).filter((i) => i.status === "pending")
      : [];
    const invites = [];
    for (const i of waiting) {
      const t = await ctx.db.get(i.teamId);
      if (!t) continue;
      const by = await ctx.db.get(i.invitedBy);
      invites.push({ id: i._id, team: t.name, by: personOf(by).name, at: i.createdAt });
    }
    const owned = await ctx.db.query("teams").withIndex("by_owner", (q) => q.eq("ownerId", who.userId)).take(OWN_MAX);
    return {
      ...planOf(who.user), max: TEAM_MAX, owns: owned.length ? owned[0]._id : null,
      owned: owned.length, canCreate: who.user.plan === "team" && owned.length < OWN_MAX, teams, invites,
    };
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
      team: { id: team._id, name: team.name, mark: team.mark ?? null, active: await teamActive(ctx, team) },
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
      throw new ConvexError({ code: "needs-team-plan", message: "Creating a company needs the Company plan." });
    }
    /* One plan covers every team its holder runs. There is a ceiling, and it
       is not advertised: the desk simply stops offering another team. */
    const owned = await ctx.db.query("teams").withIndex("by_owner", (q) => q.eq("ownerId", userId)).take(OWN_MAX);
    if (owned.length >= OWN_MAX) throw new ConvexError({ code: "team-limit", message: "This account cannot create another company." });
    const title = name.trim().slice(0, 60);
    if (!title) throw new ConvexError("Give the company a name.");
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
    if (!title) throw new ConvexError("Give the company a name.");
    await ctx.db.patch(teamId, { name: title });
  },
});

/* The team's picture, or none (back to its letter). Owner or admin. A data
   URL of an image, kept small: the client cuts it to a 128px square. */
export const setMark = mutation({
  args: { team: v.id("teams"), mark: v.optional(v.string()) },
  handler: async (ctx, { team: teamId, mark }) => {
    await requireMember(ctx, teamId, ["owner", "admin"]);
    if (mark !== undefined) {
      if (!picture("square", mark)) throw new ConvexError("We couldn't read that picture, or it's too large. Try a smaller PNG or JPEG.");
    }
    await ctx.db.patch(teamId, { mark });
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
      throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended. Its owner can renew it." });
    }
    const to = clean(email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 200) throw new ConvexError("That does not look like an email address.");
    await spend(ctx, `invite:${userId}`, LIMITS.invite, "That is a lot of invitations in one hour. Try again a little later.");
    const { members, pending } = await seats(ctx, teamId);
    if (members.length + pending.length >= TEAM_MAX) {
      throw new ConvexError({ code: "team-full", message: `A company can have up to ${TEAM_MAX} people.` });
    }
    if (pending.some((i) => i.email === to)) throw new ConvexError("That address already has an invitation.");
    const existing = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", to)).first();
    if (existing && members.some((m) => m.userId === existing._id)) throw new ConvexError("They are already in the company.");
    const id = await ctx.db.insert("teamInvites", { teamId, email: to, invitedBy: userId, createdAt: Date.now(), status: "pending" });
    const from = user.name || user.email || "Somebody";
    await queueMail(ctx, {
      to, name: existing?.name ?? "", kind: "notice",
      subject: `${from} invited you to ${team.name} on Involets`,
      lines: [
        `${from} invited you to join ${team.name}, a shared company space on Involets for time tracking and invoicing.`,
        existing
          ? "Open Involets and accept the invitation from the space menu at the top of your desk."
          : "Create a free account with this address and the invitation will be waiting on your desk.",
        "Joining is free. The company's owner pays for the plan.",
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
    if (!team) throw new ConvexError({ code: "not-found", message: "That company no longer exists." });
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
    if (role === "member") await dropKeysOf(ctx, user, teamId);
  },
});

/* Take somebody out of the team. What they wrote stays with the team. */
export const removeMember = mutation({
  args: { team: v.id("teams"), user: v.id("users") },
  handler: async (ctx, { team: teamId, user }) => {
    const { member } = await requireMember(ctx, teamId, ["owner", "admin"]);
    const m = await membership(ctx, teamId, user);
    if (!m) return;
    if (m.role === "owner") throw new ConvexError("The company's owner cannot be removed.");
    if (m.role === "admin" && member.role !== "owner") throw new ConvexError("Only the owner can remove an admin.");
    await ctx.db.delete(m._id);
    await dropKeysOf(ctx, user, teamId);
  },
});

export const leave = mutation({
  args: { team: v.id("teams") },
  handler: async (ctx, { team: teamId }) => {
    const { member } = await requireMember(ctx, teamId);
    if (member.role === "owner") throw new ConvexError("The owner cannot leave their own company.");
    await ctx.db.delete(member._id);
    await dropKeysOf(ctx, member.userId, teamId);
  },
});

/* Deleting a company: its owner only, never an admin (October 2026). The
   company goes at once for everybody in it: its memberships, its open
   invitations and the company itself, so no desk can open its space again
   (a desk that is in it falls back to the personal space, as when someone is
   removed). Everything in its space is then removed in batches by
   purgeCompany. The others in it are told by a notice. */
export const destroy = mutation({
  args: { team: v.id("teams") },
  handler: async (ctx, { team: teamId }) => {
    const { team, member, user } = await requireMember(ctx, teamId);
    if (member.role !== "owner" || team.ownerId !== member.userId) {
      throw new ConvexError({ code: "forbidden", message: "Only the company's owner can delete it." });
    }
    const members = await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
    const from = user.name || user.email || "The owner";
    for (const m of members) {
      if (m.userId !== member.userId) {
        const u = await ctx.db.get(m.userId);
        if (u?.email) {
          await queueMail(ctx, {
            to: u.email, name: u.name ?? "", kind: "notice",
            subject: `${team.name} was deleted`,
            lines: [
              `${from} deleted ${team.name} on Involets. Its clients, projects, time and invoices are gone, and it's no longer in your space menu.`,
              "Your personal space and your other companies stay as they are.",
            ],
            action: { label: "Open Involets", kind: "team" },
          });
        }
      }
      await ctx.db.delete(m._id);
    }
    for (const i of await ctx.db.query("teamInvites").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect()) {
      await ctx.db.delete(i._id);
    }
    await dropKeysIn(ctx, teamId);
    /* the company itself goes to the graveyard too, so the whole of it can
       be put back within 30 days if this was a mistake */
    const { _id, _creationTime, ...row } = team;
    await ctx.db.insert("graveyard", { userId: member.userId, teamId, table: "teams", rowId: String(teamId), row, removedAt: Date.now(), by: member.userId });
    await ctx.db.delete(teamId);
    await ctx.scheduler.runAfter(0, internal.teams.purgeCompany, { team: teamId, by: member.userId });
  },
});

const PURGE_BATCH = 400;
/* Each row is copied whole to the graveyard before it goes (kept 30 days and
   cleared by desk:clearGraveyard, as every other removal is). */
export const purgeCompany = internalMutation({
  args: { team: v.id("teams"), by: v.id("users") },
  handler: async (ctx, { team: teamId, by }) => {
    let left = PURGE_BATCH;
    for (const table of ["entries", "invoices", "projects", "clients", "trash", "businessSettings", "schedules"] as const) {
      if (left <= 0) break;
      const rows = await (ctx.db.query(table) as any).withIndex("by_team", (q: any) => q.eq("teamId", teamId)).take(left);
      for (const r of rows) {
        const { _id, _creationTime, ...row } = r;
        await ctx.db.insert("graveyard", { userId: r.userId, teamId, table, rowId: String(r.id ?? _id), row, removedAt: Date.now(), by });
        await ctx.db.delete(_id);
        left -= 1;
      }
    }
    if (left > 0) {
      for (const r of await ctx.db.query("apiRefs").withIndex("by_ref", (q) => q.eq("space", String(teamId))).take(left)) {
        await ctx.db.delete(r._id);
        left -= 1;
      }
    }
    if (left <= 0) await ctx.scheduler.runAfter(0, internal.teams.purgeCompany, { team: teamId, by });
  },
});

/* ---------------------------------------------------------------------------
   Moving a project between spaces (October 2026): from your personal space
   into a team you are in, out of a team into your personal space, or from
   one team to another.

   The project travels with everything that is about it: its time entries
   and its invoices, so billed hours, rollbacks and the client's history stay
   whole. Its client is matched to one of the same name in the destination,
   or copied there (the original stays, it may have other projects). Ids are
   kept where they are free in the destination and renamed where they are
   not, and an invoice's entry list follows the renamed entries.

   Into a team: any member, while the team's plan is active. Out of a team:
   the project's owner, or the team's owner or an admin, so nobody can take
   shared work away from a team they merely belong to. A running timer has
   to be stopped first. */
type Space = { team: Id<"teams"> | null; userId: Id<"users"> };

type Moved = "clients" | "projects" | "entries" | "invoices";
async function rowsIn<T extends Moved>(ctx: MutationCtx, table: T, s: Space): Promise<Doc<T>[]> {
  const rows = s.team
    ? await ctx.db.query(table as Moved).withIndex("by_team", (q) => q.eq("teamId", s.team!)).collect()
    : (await ctx.db.query(table as Moved).withIndex("by_user", (q) => q.eq("userId", s.userId)).collect()).filter((r) => r.teamId === undefined);
  return rows as unknown as Doc<T>[];
}

export const moveProject = mutation({
  args: { project: v.string(), from: v.optional(v.id("teams")), to: v.optional(v.id("teams")) },
  handler: async (ctx, { project, from, to }) => {
    const who = await requireTrusted(ctx);
    if ((from ?? null) === (to ?? null)) throw new ConvexError({ code: "same", message: "The project is already there." });

    if (from) {
      const src = await requireMember(ctx, from);
      if (!(await teamActive(ctx, src.team))) throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended, so its space is read-only." });
    }
    let destName = "your personal space";
    if (to) {
      const dst = await requireMember(ctx, to);
      if (!(await teamActive(ctx, dst.team))) throw new ConvexError({ code: "team-inactive", message: "That company's plan has ended, so it cannot take new work." });
      destName = dst.team.name;
    }
    const src: Space = { team: from ?? null, userId: who.userId };
    const dst: Space = { team: to ?? null, userId: who.userId };

    const srcProjects = await rowsIn(ctx, "projects", src);
    const proj = srcProjects.find((p) => p.id === project);
    if (!proj) throw new ConvexError({ code: "not-found", message: "That project is not in this space." });
    if (from) {
      const m = await membership(ctx, from, who.userId);
      const mayTake = !!m && (m.role === "owner" || m.role === "admin" || proj.owner === String(who.userId));
      if (!mayTake) throw new ConvexError({ code: "forbidden", message: "Only the project's owner, or the company's owner or an admin, can move it out of the company." });
    }

    const entries = (await rowsIn(ctx, "entries", src)).filter((e) => e.projectId === project);
    if (entries.some((e) => e.running)) throw new ConvexError({ code: "running", message: "Stop the timer on this project before moving it." });
    const invoices = (await rowsIn(ctx, "invoices", src)).filter((i) => i.projectId === project
      || (!i.projectId && i.project === proj.name && (i.clientId ?? null) === (proj.clientId ?? null)));

    /* ids already used in the destination, per table */
    const taken = async (table: Moved) => new Set((await rowsIn(ctx, table, dst)).map((r) => r.id));
    const free = (used: Set<string>, id: string) => {
      let out = id, n = 1;
      while (used.has(out)) out = id + "-" + (n++);
      used.add(out);
      return out;
    };

    /* the client: matched by name, or copied */
    let clientId: string | undefined = proj.clientId;
    let client: "matched" | "copied" | null = null;
    if (proj.clientId) {
      const source = (await rowsIn(ctx, "clients", src)).find((c) => c.id === proj.clientId);
      if (source) {
        const there = (await rowsIn(ctx, "clients", dst)).find((c) => clean(c.name) === clean(source.name));
        if (there) { clientId = there.id; client = "matched"; }
        else {
          clientId = free(await taken("clients"), source.id);
          await ctx.db.insert("clients", {
            userId: who.userId, id: clientId, name: source.name, contact: source.contact, email: source.email,
            address: source.address, createdAt: Date.now(), ...(to ? { teamId: to } : {}),
          });
          client = "copied";
        }
      }
    }

    const owned = (row: { userId: Id<"users"> }) => (to ? row.userId : who.userId);
    const projectId = free(await taken("projects"), proj.id);
    await ctx.db.patch(proj._id, {
      id: projectId, clientId, teamId: to ?? undefined, userId: owned(proj),
      owner: to ? String(who.userId) : undefined,
    });

    const usedEntries = await taken("entries");
    const renamed: Record<string, string> = {};
    for (const e of entries) {
      const id = free(usedEntries, e.id);
      renamed[e.id] = id;
      await ctx.db.patch(e._id, { id, projectId, teamId: to ?? undefined, userId: owned(e) });
    }
    const usedInvoices = await taken("invoices");
    const spaces = [src, dst].map((s) => spaceKey({ userId: s.userId, ...(s.team ? { teamId: s.team } : {}) }));
    for (const i of invoices) {
      const id = free(usedInvoices, i.id);
      await moveRef(ctx, spaces[0], i.id, spaces[1], id);
      await ctx.db.patch(i._id, {
        id, rev: nextRev(i), projectId, clientId, teamId: to ?? undefined, userId: owned(i),
        entryIds: (i.entryIds || []).map((x) => renamed[x] || x),
      });
    }
    /* A recurring project's schedule goes with it, under its new id. */
    const schedule = from
      ? await ctx.db.query("schedules").withIndex("by_team_project", (q) => q.eq("teamId", from).eq("projectId", project)).first()
      : await ctx.db.query("schedules").withIndex("by_user_project", (q) => q.eq("userId", who.userId).eq("projectId", project))
        .filter((q) => q.eq(q.field("teamId"), undefined)).first();
    if (schedule) await ctx.db.patch(schedule._id, { projectId, teamId: to ?? undefined, userId: who.userId, updatedAt: Date.now() });
    return { project: projectId, name: proj.name, to: destName, entries: entries.length, invoices: invoices.length, client };
  },
});
