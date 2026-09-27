/* TEMPORARY — the move from Supabase. Removed once the data is across.
 *
 * Supabase posts its export (scripts/supabase-export.sql, run inside the
 * database with the `http` extension) straight here, server to server, so
 * the file that holds every password hash and authenticator secret never
 * passes through anybody's clipboard or terminal. It is stored as a file;
 * scripts/move-from-supabase.mjs fetches it with the deployment's key and
 * imports it.
 *
 * Guarded by MOVE_TOKEN, a random value set on the deployment for the move
 * and unset after it. With no token set, this refuses everything. */
import { v } from "convex/values";
import { httpAction, internalQuery, internalMutation } from "./_generated/server";

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const receive = httpAction(async (ctx, req) => {
  const want = process.env.MOVE_TOKEN || "";
  const given = req.headers.get("x-move-token") || "";
  if (want.length < 32 || !same(given, want)) return new Response("no", { status: 403 });
  const body = await req.blob();
  if (body.size < 2) return new Response("empty", { status: 400 });
  const storageId = await ctx.storage.store(body);
  return new Response(JSON.stringify({ storageId, bytes: body.size }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
});

export const fileUrl = internalQuery({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => ctx.storage.getUrl(storageId),
});

export const discard = internalMutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    await ctx.storage.delete(storageId);
  },
});

/* What has arrived, newest first: ids, sizes and times only. */
export const uploads = internalQuery({
  args: {},
  handler: async (ctx) => {
    const files = await ctx.db.system.query("_storage").order("desc").take(10);
    return files.map((f) => ({ storageId: f._id, bytes: f.size, at: new Date(f._creationTime).toISOString() }));
  },
});
