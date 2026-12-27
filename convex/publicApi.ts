/* GET /api/v1/me and GET /api/v1/invoices: what another app may read with a
 * key from Settings -> Connections (convex/apiKeys.ts). Reading only.
 *
 * www.involets.com/api/v1/* is passed here by vercel.json, and by
 * scripts/dev-server.mjs on this Mac.
 *
 * An invoice goes out as the few fields written below, by name, never as the
 * row: its lines, notes, bank details and time entries stay in Involets, and
 * so does any field added to the table later.
 */
import { v, ConvexError } from "convex/values";
import type { PublicHttpAction } from "convex/server";
import { httpAction, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { sha256 } from "./lib/access";
import { spaceOfKey } from "./lib/keys";
import type { KeySpace } from "./lib/keys";
import { spend, HOUR_MS } from "./lib/limits";
import { toMinor } from "./lib/money";

const PAGE = 100;
const PER_HOUR = 600;
const MINUTE = 60000;

type Opened = null | "busy" | { keyId: Id<"apiKeys">; me: { id: string; name: string; kind: "personal" | "company" } };

/* The key, if it still opens anything, counted against its hour. */
export const open = internalMutation({
  args: { hash: v.string() },
  handler: async (ctx, { hash }): Promise<Opened> => {
    const key = await ctx.db.query("apiKeys").withIndex("by_hash", (q) => q.eq("hash", hash)).first();
    const space = key && (await spaceOfKey(ctx, key));
    if (!key || !space) return null;
    try {
      await spend(ctx, `api:${key._id}`, PER_HOUR);
    } catch (e) {
      if (e instanceof ConvexError && (e.data as { code?: string }).code === "rate") return "busy";
      throw e;
    }
    const now = Date.now();
    if (!key.lastUsedAt || now - key.lastUsedAt > MINUTE) await ctx.db.patch(key._id, { lastUsedAt: now });
    return { keyId: key._id, me: { id: space.teamId ?? space.userId, name: space.name, kind: space.teamId ? "company" : "personal" } };
  },
});

async function customerOf(ctx: QueryCtx, space: KeySpace, id: string) {
  const row = space.teamId
    ? await ctx.db.query("clients").withIndex("by_team_id", (q) => q.eq("teamId", space.teamId).eq("id", id)).first()
    : await ctx.db
        .query("clients")
        .withIndex("by_user_id", (q) => q.eq("userId", space.userId).eq("id", id))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
  /* a deleted client: the id is still what the invoice says */
  return { id, name: row?.name || null, email: row?.email || null };
}

type Page = { data: ReturnType<typeof invoiceOut>[]; next_cursor: string | null };

function invoiceOut(i: Doc<"invoices">, customer: Awaited<ReturnType<typeof customerOf>> | null) {
  const total = toMinor(i.total, i.currency);
  return {
    id: i.id,
    /* late is worked out from `due` by whoever reads it */
    status: i.status === "overdue" ? "sent" : i.status,
    currency: i.currency,
    total: total.value,
    ...(total.value === null ? { problem: total.problem } : {}),
    issued: i.issued || null,
    due: i.due || null,
    sent_at: i.sentAt ?? null,
    paid_at: i.paidAt ?? null,
    project: i.project || null,
    customer,
  };
}

/* A page, oldest first, so an invoice made while somebody is reading lands
   on a later page and never moves one across a boundary. The key is checked
   again: this is a second transaction. */
export const invoices = internalQuery({
  args: { keyId: v.id("apiKeys"), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { keyId, cursor }): Promise<Page | null> => {
    const key = await ctx.db.get(keyId);
    const space = key && (await spaceOfKey(ctx, key));
    if (!space) return null;
    const rows = space.teamId
      ? ctx.db.query("invoices").withIndex("by_team", (q) => q.eq("teamId", space.teamId))
      : ctx.db.query("invoices").withIndex("by_user_team", (q) => q.eq("userId", space.userId).eq("teamId", undefined));
    const page = await rows.paginate({ cursor, numItems: PAGE });
    const customers = new Map<string, Awaited<ReturnType<typeof customerOf>>>();
    const data = [];
    for (const i of page.page) {
      if (i.clientId && !customers.has(i.clientId)) customers.set(i.clientId, await customerOf(ctx, space, i.clientId));
      data.push(invoiceOut(i, i.clientId ? customers.get(i.clientId)! : null));
    }
    return { data, next_cursor: page.isDone ? null : page.continueCursor };
  },
});

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

const refused = () => json(401, { message: "This key doesn't work. Make a new one in Involets, under Settings, Connections." }, { "www-authenticate": "Bearer" });

const withKey = (answer: (ctx: ActionCtx, req: Request, key: Exclude<Opened, null | "busy">) => Promise<Response>): PublicHttpAction =>
  httpAction(async (ctx, req) => {
    const token = /^Bearer\s+(ivk_[\w-]{20,100})$/i.exec((req.headers.get("authorization") ?? "").trim())?.[1];
    if (!token) return refused();
    const key: Opened = await ctx.runMutation(internal.publicApi.open, { hash: await sha256(token) });
    if (!key) return refused();
    if (key === "busy") {
      const wait = Math.ceil((HOUR_MS - (Date.now() % HOUR_MS)) / 1000);
      return json(429, { message: "Too many requests this hour. Try again later." }, { "retry-after": String(wait) });
    }
    return answer(ctx, req, key);
  });

export const getMe = withKey(async (_ctx, _req, key) => json(200, key.me));

export const getInvoices = withKey(async (ctx, req, key) => {
  const cursor = new URL(req.url).searchParams.get("cursor") || null;
  let page: Page | null;
  try {
    page = await ctx.runQuery(internal.publicApi.invoices, { keyId: key.keyId, cursor });
  } catch (e) {
    /* A cursor we did not give, or one from before a deploy, throws inside
       paginate with nothing to tell it by. Without a cursor it is ours. */
    if (!cursor) throw e;
    console.warn("api/v1/invoices with a cursor: " + String((e as Error).message || e));
    return json(400, { message: "That cursor doesn't work. Start again from the first page." });
  }
  return page ? json(200, page) : refused();
});

export const notFound = httpAction(async () => json(404, { message: "There is nothing at this address." }));
