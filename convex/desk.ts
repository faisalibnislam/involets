/* The desk's data: one live read, and writes of what changed.
 *
 * ON SUPABASE the desk read everything once at sign-in, pushed its WHOLE
 * state after every edit, deleted what it no longer held, and read again
 * whenever the tab came back into focus — because nothing told it that the
 * Mac app or the extension had changed something. Most of the sync bugs of
 * September 2026 lived in the gaps between those three.
 *
 * HERE `load` is a live query: the desk subscribes to it, and Convex sends a
 * new answer whenever anything it read changes, from any device. `save`
 * takes only the rows the desk changed and the ids it deleted, so two
 * surfaces editing different records no longer overwrite each other's work
 * with a stale copy of the whole.
 *
 * Rows travel in the table's own shape minus userId: the account is always
 * the caller's, never a field a request can name.
 *
 * SPACES (October 2026). Both take an optional team: absent, they read and
 * write the caller's own rows, exactly as before; named, the team's rows,
 * once convex/teams.ts has confirmed the caller is in it. Personal rows are
 * the ones with no teamId, so a team's work never leaks into a member's own
 * desk or the other way round.
 */
import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireTrusted } from "./lib/access";
import { requireMember, teamActive, membership } from "./teams";
import { schedulesFor } from "./recurring";
import { contactOf } from "./lib/contact";
import { picture } from "./lib/uploads";
import { bury, keepBefore } from "./lib/graveyard";
import { saveInvoice, revOf } from "./lib/invoiceSave";

const clientRow = v.object({
  id: v.string(),
  name: v.string(),
  contact: v.string(),
  email: v.string(),
  address: v.string(),
  logo: v.optional(v.string()),
  archived: v.optional(v.boolean()),
  phone: v.optional(v.string()),
  website: v.optional(v.string()),
  currency: v.optional(v.string()),
});

const projectRow = v.object({
  id: v.string(),
  name: v.string(),
  clientId: v.optional(v.string()),
  tint: v.string(),
  model: v.union(v.literal("hourly"), v.literal("fixed"), v.literal("recurring")),
  rate: v.number(),
  price: v.number(),
  billed: v.number(),
  billedMinutes: v.number(),
  historyMinutes: v.number(),
  archived: v.boolean(),
  /* in a team's space: the member who owns it (their user id) */
  owner: v.optional(v.string()),
});

const entryRow = v.object({
  id: v.string(),
  projectId: v.optional(v.string()),
  description: v.string(),
  day: v.string(),
  entryDate: v.optional(v.string()),
  startTime: v.string(),
  minutes: v.number(),
  billable: v.boolean(),
  billed: v.boolean(),
  running: v.boolean(),
  startedAt: v.optional(v.number()),
  note: v.optional(v.string()),
  share: v.boolean(),
  /* in a team's space, who tracked it: read-only, the server's own record */
  by: v.optional(v.string()),
});

const invoiceRow = v.object({
  id: v.string(),
  clientId: v.optional(v.string()),
  projectId: v.optional(v.string()),
  project: v.string(),
  status: v.union(v.literal("draft"), v.literal("sent"), v.literal("paid"), v.literal("overdue"), v.literal("void")),
  currency: v.string(),
  issued: v.optional(v.string()),
  due: v.optional(v.string()),
  amount: v.number(),
  subtotal: v.number(),
  tax: v.number(),
  total: v.number(),
  lines: v.any(),
  pay: v.any(),
  paidAt: v.optional(v.number()),
  sentAt: v.optional(v.number()),
  entryIds: v.array(v.string()),
  posted: v.optional(v.any()),
  /* What the client should read with it: printed above the payment block. */
  notes: v.optional(v.string()),
  /* drafted by a recurring project's schedule (convex/recurring.ts) */
  schedule: v.optional(v.object({ project: v.string(), period: v.string(), until: v.string() })),
  contact: v.optional(v.object({ id: v.string(), name: v.string(), title: v.string(), email: v.string(), phone: v.string() })),
});

const trashRow = v.object({
  id: v.string(),
  kind: v.string(),
  payload: v.any(),
  removedAt: v.number(),
});

const businessRow = v.object({
  name: v.string(),
  ownerName: v.string(),
  occupation: v.string(),
  contactName: v.string(),
  contactTitle: v.string(),
  address: v.string(),
  email: v.string(),
  phone: v.string(),
  accent: v.string(),
  currency: v.string(),
  currencyCode: v.optional(v.string()),
  taxLabel: v.string(),
  taxRate: v.number(),
  payment: v.string(),
  footer: v.string(),
  timeZone: v.string(),
  invoicePrefix: v.string(),
  invoiceNext: v.number(),
  paymentTerms: v.string(),
  website: v.optional(v.string()),
  taxId: v.optional(v.string()),
  regNumber: v.optional(v.string()),
  brand: v.optional(v.any()),
  payMethods: v.optional(v.any()),
});

type Owned = "clients" | "projects" | "entries" | "invoices" | "trash";

/* Everything the desk draws, in one answer, for one space: the caller's own
   (no team named) or a team they are in. Project totals are worked out here,
   as project_totals was: history plus every entry, and the unbilled value
   from what is billable and not yet billed.

   A team's rows come back with `by`, the member who wrote them, and the
   answer carries the team and its people, so the desk can show who tracked
   what and offer the members as project owners. */
export const load = query({
  args: { team: v.optional(v.id("teams")) },
  handler: async (ctx, { team: teamId }) => {
    let space: { id: Id<"teams">; name: string; mark: string | null; role: string; active: boolean } | null = null;
    let people: { id: string; name: string; avatar: string | null; avatarPhoto: string | null; role: string; title: string; email: string; phone: string }[] = [];
    let rowsOf: <T extends Owned>(table: T) => Promise<any[]>;
    let business;
    let me: Id<"users">;
    let mailRecurring = true;
    if (teamId) {
      const { team, member, userId: uid, user } = await requireMember(ctx, teamId);
      me = uid; mailRecurring = user.mailRecurring !== false;
      space = { id: team._id, name: team.name, mark: team.mark ?? null, role: member.role, active: await teamActive(ctx, team) };
      const ms = await ctx.db.query("teamMembers").withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
      for (const m of ms) {
        const u = await ctx.db.get(m.userId);
        /* with what an invoice prints when it names them (lib/contact.ts) */
        const c = await contactOf(ctx, m.userId);
        people.push({
          id: m.userId, name: c.name, avatar: u?.avatar ?? null, avatarPhoto: u?.avatarPhoto ?? null, role: m.role,
          title: c.title, email: c.email, phone: c.phone,
        });
      }
      rowsOf = (table) => ctx.db.query(table).withIndex("by_team", (q) => q.eq("teamId", teamId)).collect();
      business = await ctx.db.query("businessSettings").withIndex("by_team", (q) => q.eq("teamId", teamId)).first();
    } else {
      const { userId, user } = await requireTrusted(ctx);
      me = userId; mailRecurring = user.mailRecurring !== false;
      /* the caller's own rows: those they wrote outside any team */
      rowsOf = async (table) =>
        (await ctx.db.query(table).withIndex("by_user", (q) => q.eq("userId", userId)).collect()).filter((r) => !r.teamId);
      business = await ctx.db
        .query("businessSettings")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
    }
    const [clients, projects, entries, invoices, trash] = await Promise.all([
      rowsOf("clients"),
      rowsOf("projects"),
      rowsOf("entries"),
      rowsOf("invoices"),
      rowsOf("trash"),
    ]);

    const tracked: Record<string, number> = {};
    for (const e of entries) {
      if (e.projectId) tracked[e.projectId] = (tracked[e.projectId] ?? 0) + e.minutes;
    }
    /* What the server keeps for itself stays here: the Convex id, the
       owner, and the timestamps it stamps. A row the desk reads can then be
       sent straight back to `save` unchanged. */
    const strip = <R extends { _id: unknown; _creationTime: unknown; userId: unknown }>(r: R) => {
      const { _id, _creationTime, userId: _u, teamId: _t, createdAt: _c, updatedAt: _w, ...rest } =
        r as R & { teamId?: unknown; createdAt?: unknown; updatedAt?: unknown };
      return rest;
    };
    return {
      clients: clients.map(strip),
      projects: projects.map((p) => ({ ...strip(p), trackedMinutes: p.historyMinutes + (tracked[p.id] ?? 0) })),
      entries: entries.map((e) => (space ? { ...strip(e), by: String(e.userId) } : strip(e))),
      invoices: invoices.map((i) => { const { rev: _r, api: _a, ...rest } = strip(i) as Record<string, unknown>; return rest; }),
      /* each invoice's version, for `seen` in save. A list, because an
         invoice number can hold characters a field name can't. */
      revs: invoices.map((i) => ({ id: i.id, rev: revOf(i) })),
      trash: trash.map(strip),
      business: business ? strip(business) : null,
      team: space,
      people,
      /* recurring projects' schedules in this space (convex/recurring.ts) */
      schedules: await schedulesFor(ctx, teamId ? { userId: me, teamId } : { userId: me }),
      prefs: { mailRecurring },
    };
  },
});

/* Where a save lands: the caller's own rows, or a team's. */
type Scope = { userId: Id<"users">; teamId?: Id<"teams">; role?: string };

async function find<T extends Owned>(ctx: MutationCtx, table: T, scope: Scope, id: string) {
  if (scope.teamId) {
    const teamId = scope.teamId;
    return ctx.db.query(table).withIndex("by_team_id", (q) => q.eq("teamId", teamId).eq("id", id)).first();
  }
  return ctx.db
    .query(table)
    .withIndex("by_user_id", (q) => q.eq("userId", scope.userId).eq("id", id))
    .filter((q) => q.eq(q.field("teamId"), undefined))
    .first();
}

async function upsert<T extends Owned>(
  ctx: MutationCtx,
  table: T,
  scope: Scope,
  row: { id: string } & Record<string, unknown>,
) {
  /* `by` is read-only: who wrote a team's row is the server's record */
  const { by: _by, ...data } = row as typeof row & { by?: unknown };
  const found = await find(ctx, table, scope, row.id);
  const team = scope.teamId ? { teamId: scope.teamId } : {};
  /* a client's logo is a picture the desk cut (IVTEAM.squareImage), never
     an address: teammates who open the client would fetch it */
  if (table === "clients" && typeof data.logo === "string" && data.logo && !picture("square", data.logo)) {
    delete (data as Record<string, unknown>).logo;
  }
  /* a team project's owner must be somebody in the team: the field decides
     who may move the project out and whose details a recurring invoice
     prints, so an id from anywhere else keeps the owner it had */
  if (scope.teamId && table === "projects") {
    const had = (found as { owner?: string } | null)?.owner;
    /* And once the project exists, only the company's owner or an admin
       changes it. The owner may take the project out of the company with
       every teammate's entries and invoices (teams.moveProject), so a
       member who could name themselves owner could walk off with it. */
    if (found && scope.role === "member") {
      (data as Record<string, unknown>).owner = had;
    } else if (typeof data.owner === "string" && data.owner) {
      const ownerId = ctx.db.normalizeId("users", data.owner);
      if (!ownerId || !(await membership(ctx, scope.teamId, ownerId))) {
        (data as Record<string, unknown>).owner = had;
      }
    }
  }
  if (found) {
    /* the version it had, kept 30 days (convex/lib/graveyard.ts) */
    await keepBefore(ctx, table, row.id, found as never, scope.userId);
    /* a teammate editing a row does not take its authorship */
    const author = scope.teamId ? (found as { userId: Id<"users"> }).userId : scope.userId;
    await ctx.db.replace(found._id, { ...data, userId: author, ...team, createdAt: (found as { createdAt?: number }).createdAt } as never);
  } else {
    await ctx.db.insert(table, { ...data, userId: scope.userId, ...team, ...(table === "trash" ? {} : { createdAt: Date.now() }) } as never);
  }
}

/* Removed, but kept: the whole row goes to the graveyard first, so nothing
   a save deletes is beyond reach for 30 days. */
async function remove(ctx: MutationCtx, table: Owned, scope: Scope, id: string, by: Id<"users">) {
  const found = await find(ctx, table, scope, id);
  if (!found) return;
  await bury(ctx, table, id, found as never, by);
  await ctx.db.delete(found._id);
}

/* THE SAVE GUARD.
 *
 * A save is the difference between the desk's store and what the server
 * last sent it, so a desk whose store went empty for any reason (a bug, a
 * reset, a half-loaded page) would send a removal for everything it had,
 * and the server used to carry it out. That is how a space can lose every
 * project and invoice at once.
 *
 * Deliberate deletions have a shape: a project or a client goes to the
 * trash first, and leaves the server only when the trash is emptied, with
 * its trash item; an entry or an invoice is removed a few at a time. So a
 * removal is COVERED when a trash item (already stored, or arriving in this
 * save) holds that row, and anything else counts against a limit no single
 * act on the desk comes near. Over it, or taking a table's last rows with
 * nothing in the trash to show for it, the save is refused whole, and the
 * desk puts back what the server holds (involets-backend.js, mirror). */
const LIMIT: Record<string, number> = { projects: 2, clients: 2, invoices: 10, entries: 60 };

function idsIn(value: unknown, out: Set<string>, depth = 0) {
  if (!value || typeof value !== "object" || depth > 4) return;
  if (Array.isArray(value)) { for (const v of value) idsIn(v, out, depth + 1); return; }
  const o = value as Record<string, unknown>;
  if (typeof o.id === "string") out.add(o.id);
  for (const k of Object.keys(o)) if (o[k] && typeof o[k] === "object") idsIn(o[k], out, depth + 1);
}

async function guard(ctx: MutationCtx, scope: Scope, up: Record<string, unknown[] | undefined>, rm: Record<string, string[] | undefined>) {
  const covered = new Set<string>();
  for (const t of (up.trash ?? []) as { payload?: unknown }[]) idsIn(t.payload, covered);
  const stored = scope.teamId
    ? await ctx.db.query("trash").withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).collect()
    : (await ctx.db.query("trash").withIndex("by_user", (q) => q.eq("userId", scope.userId)).collect()).filter((t) => !t.teamId);
  for (const t of stored) idsIn(t.payload, covered);
  for (const table of ["projects", "clients", "invoices", "entries"] as const) {
    const ids = rm[table] ?? [];
    if (!ids.length) continue;
    const loose = ids.filter((id) => !covered.has(id));
    const rows = scope.teamId
      ? await ctx.db.query(table).withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).collect()
      : (await ctx.db.query(table).withIndex("by_user", (q) => q.eq("userId", scope.userId)).collect()).filter((r) => !r.teamId);
    const emptying = rows.length >= 3 && ids.length >= rows.length && loose.length > 0;
    if (loose.length > LIMIT[table] || emptying) {
      console.warn(`desk:save refused: ${loose.length} uncovered ${table} of ${rows.length} (${scope.teamId ? "team " + scope.teamId : "personal"})`);
      throw new ConvexError({
        code: "mass-delete",
        message: "That change would have removed " + ids.length + " " + table + " at once, so we didn't save it. Your work is as it was.",
      });
    }
  }
}

/* What changed on the desk since it last saved. Deletes run children first
   and upserts parents first, as the foreign keys demanded on Postgres —
   there are no foreign keys here, but a reader mid-save should never see an
   entry whose project has not arrived yet. One mutation is one transaction,
   so in fact it sees all of it or none. */
export const save = mutation({
  args: {
    upsert: v.object({
      clients: v.optional(v.array(clientRow)),
      projects: v.optional(v.array(projectRow)),
      entries: v.optional(v.array(entryRow)),
      invoices: v.optional(v.array(invoiceRow)),
      trash: v.optional(v.array(trashRow)),
    }),
    remove: v.object({
      clients: v.optional(v.array(v.string())),
      projects: v.optional(v.array(v.string())),
      entries: v.optional(v.array(v.string())),
      invoices: v.optional(v.array(v.string())),
      trash: v.optional(v.array(v.string())),
    }),
    business: v.optional(businessRow),
    /* the team's space this save belongs to; absent for the caller's own */
    team: v.optional(v.id("teams")),
    /* the version of each invoice this save started from (load's `revs`);
       phones and older desks send none */
    seen: v.optional(v.array(v.object({ id: v.string(), rev: v.number() }))),
  },
  handler: async (ctx, { upsert: up, remove: rm, business, team: teamId, seen }) => {
    let scope: Scope;
    let role = "owner";
    if (teamId) {
      const { userId, team, member } = await requireMember(ctx, teamId);
      if (!(await teamActive(ctx, team))) {
        throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended, so its space is read-only until its owner renews it." });
      }
      scope = { userId, teamId, role: member.role };
      role = member.role;
    } else {
      const { userId } = await requireTrusted(ctx);
      scope = { userId };
    }

    /* refused whole, before anything is written, when the removals look
       like a store that emptied rather than a person deleting */
    await guard(ctx, scope, up as never, rm as never);
    const known = seen ? new Map(seen.map((s) => [s.id, s.rev])) : null;
    const revs: { id: string; rev: number }[] = [];
    const kept: string[] = [];
    const moved: { id: string; to: string }[] = [];
    for (const table of ["clients", "projects", "entries", "invoices", "trash"] as const) {
      for (const row of up[table] ?? []) {
        if (table !== "invoices") { await upsert(ctx, table, scope, row as never); continue; }
        const r = await saveInvoice(ctx, scope, row as never, known);
        if (r.did === "kept") kept.push(r.id);
        else if (r.did === "moved") moved.push({ id: r.id, to: r.to });
        else revs.push({ id: r.id, rev: r.rev });
      }
    }
    /* A phone shows a refusal's message and reads everything again, so when
       this is all it sent, it is told. With other changes beside it those
       are worth more than the message, and it reads again anyway. */
    const alone = !known && kept.length === 1 && !business
      && Object.values(up).every((r) => (r ?? []).length === 0 || r === up.invoices) && (up.invoices ?? []).length === 1
      && Object.values(rm).every((r) => (r ?? []).length === 0);
    if (alone) {
      throw new ConvexError({ code: "changed-elsewhere", message: `${kept[0]} changed somewhere else, so we kept that version.` });
    }
    for (const table of ["trash", "entries", "invoices", "projects", "clients"] as const) {
      for (const id of rm[table] ?? []) await remove(ctx, table, scope, id, scope.userId);
    }
    if (business) {
      const found = scope.teamId
        ? await ctx.db.query("businessSettings").withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).first()
        : await ctx.db
            .query("businessSettings")
            .withIndex("by_user", (q) => q.eq("userId", scope.userId))
            .filter((q) => q.eq(q.field("teamId"), undefined))
            .first();
      const owner = found ? found.userId : scope.userId;
      /* the invoice logo, as convex/lib/uploads.ts allows it, or none */
      const brand = business.brand as { logoFile?: unknown } | undefined;
      if (brand && brand.logoFile && !picture("logo", brand.logoFile)) business = { ...business, brand: { ...brand, logo: "none", logoName: "", logoFile: "" } };
      let next: typeof business = business;
      if (scope.teamId && found) {
        const { _id, _creationTime, userId: _u, teamId: _t, updatedAt: _w, ...was } = found;
        /* A company's details are its owner's and admins' to change. A
           member's desk still numbers the invoices it makes, so from a
           member only the next number moves, and only forward. And the
           person's own name and occupation are never a company's: each
           member's desk shows its own there (fromBusiness in the backend). */
        next = role === "member"
          ? { ...was, invoiceNext: Math.max(was.invoiceNext, business.invoiceNext) }
          : { ...business, ownerName: was.ownerName, occupation: was.occupation };
      }
      const row = { ...next, userId: owner, ...(scope.teamId ? { teamId: scope.teamId } : {}), updatedAt: Date.now() };
      if (found) await ctx.db.replace(found._id, row);
      else await ctx.db.insert("businessSettings", row);
    }
    return { at: Date.now(), revs, kept, moved };
  },
});

/* The desk's own state and the store's settings: opaque blobs the desk
   merges itself (involets-backend.js, mergeDesk). */
export const state = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireTrusted(ctx);
    const desk = await ctx.db.query("desktopState").withIndex("by_user", (q) => q.eq("userId", userId)).first();
    const meta = await ctx.db.query("storeMeta").withIndex("by_user", (q) => q.eq("userId", userId)).first();
    return {
      desk: desk ? { state: desk.state, updatedAt: desk.updatedAt } : null,
      meta: meta ? { meta: meta.meta, updatedAt: meta.updatedAt } : null,
    };
  },
});

export const saveState = mutation({
  args: { desk: v.optional(v.any()), meta: v.optional(v.any()) },
  handler: async (ctx, { desk, meta }) => {
    const { userId } = await requireTrusted(ctx);
    const now = Date.now();
    if (desk !== undefined) {
      const found = await ctx.db.query("desktopState").withIndex("by_user", (q) => q.eq("userId", userId)).first();
      if (found) await ctx.db.patch(found._id, { state: desk, updatedAt: now });
      else await ctx.db.insert("desktopState", { userId, state: desk, updatedAt: now });
    }
    if (meta !== undefined) {
      const found = await ctx.db.query("storeMeta").withIndex("by_user", (q) => q.eq("userId", userId)).first();
      if (found) await ctx.db.patch(found._id, { meta, updatedAt: now });
      else await ctx.db.insert("storeMeta", { userId, meta, updatedAt: now });
    }
    return { at: now };
  },
});

/* Rows removed more than 30 days ago leave the graveyard, a batch at a time. */
export const clearGraveyard = internalMutation({
  args: {},
  handler: async (ctx) => {
    const before = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const old = await ctx.db.query("graveyard").withIndex("by_removed", (q) => q.lt("removedAt", before)).take(500);
    for (const r of old) await ctx.db.delete(r._id);
    return { cleared: old.length };
  },
});
