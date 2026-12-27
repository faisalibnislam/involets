/* Saving one invoice from a desk or a phone (desk:save).
 *
 * They keep their own copy of everything and send whole rows, so an older
 * copy used to replace a newer one: a desk waking from sleep could mark a
 * paid invoice overdue again, and a number taken twice kept only the last.
 *
 * THE RULE: a save changes only the version of an invoice it has seen.
 *
 *  - `rev` is the version, kept by the server (revOf, nextRev). It only goes
 *    up, even for an invoice deleted and put back, because it is the time.
 *  - The desk sends `seen`: the versions it started from. An older one is
 *    not applied; its copy goes to the graveyard and the desk is told.
 *  - The API marks what it makes in `posted.api`, a field the desk and the
 *    phone apps carry back untouched. A row with the number but not the
 *    mark is a different invoice (convex/publicApi.ts).
 *  - Phones, and desks open since before this, send no `seen`. Only what the
 *    API did is guarded from them: a status it set can't go back, and the
 *    amounts of an invoice it made can't change once it has left draft. What
 *    a person set themselves they can still undo there.
 *
 * Nothing refused is lost: see the graveyard (convex/lib/graveyard.ts).
 */
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { keepBefore } from "./graveyard";
import { reserveNumber, businessOf } from "../recurring";

export type InvoiceScope = { userId: Id<"users">; teamId?: Id<"teams"> };
type Row = { id: string; status: Doc<"invoices">["status"] } & Record<string, unknown>;
type Stored = Doc<"invoices">;

export const revOf = (i: Stored) => i.rev ?? Math.floor(i._creationTime);
export const nextRev = (i?: Stored | null) => Math.max(Date.now(), i ? revOf(i) + 1 : 0);

/* Forward only: draft, sent (or late), paid, void. */
export const RANK = { draft: 0, sent: 1, overdue: 1, paid: 2, void: 3 } as const;

export async function findInvoice(ctx: MutationCtx | QueryCtx, scope: InvoiceScope, id: string): Promise<Stored | null> {
  return scope.teamId
    ? ctx.db.query("invoices").withIndex("by_team_id", (q) => q.eq("teamId", scope.teamId).eq("id", id)).first()
    : ctx.db.query("invoices").withIndex("by_user_id", (q) => q.eq("userId", scope.userId).eq("id", id))
      .filter((q) => q.eq(q.field("teamId"), undefined)).first();
}

export const spaceKey = (s: InvoiceScope) => String(s.teamId ?? s.userId);

/* The reference another app gave an invoice follows its number. */
export async function moveRef(ctx: MutationCtx, from: string, id: string, to: string, newId: string, table: "invoices" | "clients" = "invoices") {
  const ref = await ctx.db.query("apiRefs").withIndex("by_row", (q) => q.eq("space", from).eq("table", table).eq("rowId", id)).first();
  if (ref) await ctx.db.patch(ref._id, { space: to, rowId: newId });
}

const markOf = (posted: unknown): string | undefined => {
  const m = posted && typeof posted === "object" ? (posted as { api?: unknown }).api : undefined;
  return typeof m === "string" ? m : undefined;
};

/* Equal whatever order the fields are in. */
function text(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(text).join() + "]";
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return "{" + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + text(o[k])).join() + "}";
  }
  return JSON.stringify(v) ?? "null";
}
function content(i: Stored) {
  const { _id, _creationTime, userId, teamId, createdAt, rev, api, ...rest } = i;
  return text(rest);
}
const amounts = (i: Record<string, unknown>) => text([i.currency, i.amount, i.subtotal, i.tax, i.total, i.lines]);

/* The same document, going by what an edit doesn't change. Only for an
   invoice with no mark, when the desk says it never saw the one stored: its
   first save may have arrived with the answer lost on the way back. */
const alike = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  (a.projectId ?? null) === (b.projectId ?? null) && (a.clientId ?? null) === (b.clientId ?? null) && text(a.entryIds) === text(b.entryIds);

export type Saved =
  | { did: "saved"; id: string; rev: number }
  | { did: "kept"; id: string; why: string }
  | { did: "moved"; id: string; to: string; rev: number };

export async function saveInvoice(ctx: MutationCtx, scope: InvoiceScope, row: Row, seen: Map<string, number> | null): Promise<Saved> {
  const { by: _by, ...data } = row as Row & { by?: unknown };
  const mark = markOf(data.posted);
  const place = async (id: string): Promise<number> => {
    const rev = nextRev();
    await ctx.db.insert("invoices", {
      ...data, id, userId: scope.userId, ...(scope.teamId ? { teamId: scope.teamId } : {}), createdAt: Date.now(), rev,
      ...(mark ? { api: { mark } } : {}),
    } as never);
    return rev;
  };
  const found = await findInvoice(ctx, scope, row.id);
  if (!found) return { did: "saved", id: row.id, rev: await place(row.id) };
  if (content(found) === text(data)) return { did: "saved", id: row.id, rev: revOf(found) };

  const unseen = !!seen && !seen.has(row.id);
  const made = found.api?.mark;
  const different = made ? mark !== made : !!mark || (unseen && !alike(found, data));
  if (different) {
    const number = async () => reserveNumber(ctx, scope, await businessOf(ctx, scope));
    /* The API's draft moves, never the person's invoice: theirs may have
       been downloaded and sent already without being marked. */
    if (made && found.status === "draft") {
      const to = await number();
      await ctx.db.patch(found._id, { id: to, rev: nextRev(found) });
      await moveRef(ctx, spaceKey(scope), found.id, spaceKey(scope), to);
      return { did: "saved", id: row.id, rev: await place(row.id) };
    }
    const to = await number();
    return { did: "moved", id: row.id, to, rev: await place(to) };
  }

  const back = !!found.api?.status && RANK[row.status] < RANK[found.api.status];
  const stale = seen
    ? (seen.has(row.id) ? seen.get(row.id)! < revOf(found) : !!made)
    : back || (!!made && found.status !== "draft" && amounts(found) !== amounts(data));
  if (stale) {
    await ctx.db.insert("graveyard", {
      userId: found.userId, ...(found.teamId ? { teamId: found.teamId } : {}),
      table: "invoices", rowId: row.id, row: data, removedAt: Date.now(), by: scope.userId, kind: "refused",
    });
    return {
      did: "kept", id: row.id,
      why: back
        ? `${row.id} is already ${found.status === "overdue" ? "sent" : found.status}, so we kept it that way. To change that, open your desk on the web.`
        : `${row.id} changed somewhere else, so we kept that version.`,
    };
  }

  await keepBefore(ctx, "invoices", row.id, found as never, scope.userId);
  const rev = nextRev(found);
  await ctx.db.replace(found._id, {
    ...data, createdAt: found.createdAt, rev, ...(found.api ? { api: back ? { mark: found.api.mark } : found.api } : {}),
    /* a teammate editing a row does not take its authorship */
    userId: scope.teamId ? found.userId : scope.userId, ...(scope.teamId ? { teamId: scope.teamId } : {}),
  } as never);
  return { did: "saved", id: row.id, rev };
}
