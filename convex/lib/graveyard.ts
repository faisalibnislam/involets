/* Nothing a person's records lose is beyond reach for 30 days.
 *
 * `bury` copies a row whole before it is deleted; `keepBefore` copies the
 * version a row had before it is overwritten (kind "replaced"), at most once
 * every ten minutes per row, so a burst of edits keeps the state it started
 * from without a copy per keystroke. Both are kept 30 days (desk:clearGraveyard).
 *
 * Until October 2026 only desk:save's removals were kept: an overwrite, an
 * entry deleted from the extension or the Mac app, or a recurring schedule
 * removed was gone at once. To restore, CLAUDE.md (The save guard).
 */
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

type Row = Record<string, unknown> & { _id: Id<any>; _creationTime: number; userId: Id<"users">; teamId?: Id<"teams"> };

const QUIET_MS = 10 * 60 * 1000;

function copy(found: Row) {
  const { _id, _creationTime, ...row } = found;
  return row;
}

export async function bury(ctx: MutationCtx, table: string, rowId: string, found: Row, by: Id<"users">) {
  await ctx.db.insert("graveyard", {
    userId: found.userId,
    ...(found.teamId ? { teamId: found.teamId } : {}),
    table, rowId, row: copy(found), removedAt: Date.now(), by,
  });
}

export async function keepBefore(ctx: MutationCtx, table: string, rowId: string, found: Row, by: Id<"users">) {
  const now = Date.now();
  const last = await ctx.db
    .query("graveyard")
    .withIndex("by_row", (q) => q.eq("userId", found.userId).eq("table", table).eq("rowId", rowId).gt("removedAt", now - QUIET_MS))
    .first();
  if (last) return;
  await ctx.db.insert("graveyard", {
    userId: found.userId,
    ...(found.teamId ? { teamId: found.teamId } : {}),
    table, rowId, row: copy(found), removedAt: now, by, kind: "replaced",
  });
}
