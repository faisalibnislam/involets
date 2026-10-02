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
 */
import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireTrusted } from "./lib/access";

const clientRow = v.object({
  id: v.string(),
  name: v.string(),
  contact: v.string(),
  email: v.string(),
  address: v.string(),
});

const projectRow = v.object({
  id: v.string(),
  name: v.string(),
  clientId: v.optional(v.string()),
  tint: v.string(),
  model: v.union(v.literal("hourly"), v.literal("fixed")),
  rate: v.number(),
  price: v.number(),
  billed: v.number(),
  billedMinutes: v.number(),
  historyMinutes: v.number(),
  archived: v.boolean(),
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
});

type Owned = "clients" | "projects" | "entries" | "invoices" | "trash";

/* Everything the desk draws, in one answer. Project totals are worked out
   here, as project_totals was: history plus every entry, and the unbilled
   value from what is billable and not yet billed. */
export const load = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireTrusted(ctx);
    const mine = <T extends Owned>(table: T) =>
      ctx.db.query(table).withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    const [clients, projects, entries, invoices, trash] = await Promise.all([
      mine("clients"),
      mine("projects"),
      mine("entries"),
      mine("invoices"),
      mine("trash"),
    ]);
    const business = await ctx.db
      .query("businessSettings")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    const tracked: Record<string, number> = {};
    for (const e of entries) {
      if (e.projectId) tracked[e.projectId] = (tracked[e.projectId] ?? 0) + e.minutes;
    }
    /* What the server keeps for itself stays here: the Convex id, the
       owner, and the timestamps it stamps. A row the desk reads can then be
       sent straight back to `save` unchanged. */
    const strip = <R extends { _id: unknown; _creationTime: unknown; userId: unknown }>(r: R) => {
      const { _id, _creationTime, userId: _u, createdAt: _c, updatedAt: _w, ...rest } =
        r as R & { createdAt?: unknown; updatedAt?: unknown };
      return rest;
    };
    return {
      clients: clients.map(strip),
      projects: projects.map((p) => ({ ...strip(p), trackedMinutes: p.historyMinutes + (tracked[p.id] ?? 0) })),
      entries: entries.map(strip),
      invoices: invoices.map(strip),
      trash: trash.map(strip),
      business: business ? strip(business) : null,
    };
  },
});

async function upsert<T extends Owned>(
  ctx: MutationCtx,
  table: T,
  userId: Id<"users">,
  row: { id: string } & Record<string, unknown>,
) {
  const found = await ctx.db
    .query(table)
    .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", row.id))
    .first();
  if (found) {
    await ctx.db.replace(found._id, { ...row, userId, createdAt: (found as { createdAt?: number }).createdAt } as never);
  } else {
    await ctx.db.insert(table, { ...row, userId, ...(table === "trash" ? {} : { createdAt: Date.now() }) } as never);
  }
}

async function remove(ctx: MutationCtx, table: Owned, userId: Id<"users">, id: string) {
  const found = await ctx.db
    .query(table)
    .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", id))
    .first();
  if (found) await ctx.db.delete(found._id);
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
  },
  handler: async (ctx, { upsert: up, remove: rm, business }) => {
    const { userId } = await requireTrusted(ctx);

    for (const table of ["clients", "projects", "entries", "invoices", "trash"] as const) {
      for (const row of up[table] ?? []) await upsert(ctx, table, userId, row as never);
    }
    for (const table of ["trash", "entries", "invoices", "projects", "clients"] as const) {
      for (const id of rm[table] ?? []) await remove(ctx, table, userId, id);
    }
    if (business) {
      const found = await ctx.db
        .query("businessSettings")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      const row = { ...business, userId, updatedAt: Date.now() };
      if (found) await ctx.db.replace(found._id, row);
      else await ctx.db.insert("businessSettings", row);
    }
    return { at: Date.now() };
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
