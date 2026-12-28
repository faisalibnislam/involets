/* The public API: what another app may read with a key from Settings ->
 * Connections (convex/apiKeys.ts) or the access token of an app somebody
 * allowed (convex/oauth.ts), and the way in for what it may make
 * (convex/publicWrite.ts).
 *
 * www.involets.com/api/v1/* is passed here by vercel.json, and by
 * scripts/dev-server.mjs on this Mac.
 *
 * An invoice goes out as the few fields written below, by name, never as the
 * row: its notes and time entries stay in Involets, and so does any field
 * added to the table later. One invoice asked for by number also has its
 * lines, and every one how it says to pay, bank details included, each only
 * if whoever let the app in was told so (`lines` and `pay` on the key).
 */
import { v } from "convex/values";
import type { FunctionReference, PublicHttpAction } from "convex/server";
import { httpAction, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { sha256 } from "./lib/access";
import { keyWith, spaceOfKey, spendKey } from "./lib/keys";
import { businessOf, ownerIn } from "./recurring";
import { contactOf } from "./lib/contact";
import type { KeySpace } from "./lib/keys";
import { HOUR_MS } from "./lib/limits";
import { findInvoice, revOf, spaceKey } from "./lib/invoiceSave";
import { toMinor } from "./lib/money";
import { payOut } from "./lib/pay";
import { SITE } from "./lib/site";

const PAGE = 100;

type Opened = null | "busy" | { keyId: Id<"apiKeys">; me: { id: string; name: string; kind: "personal" | "company"; can: string[]; tax_percent: number } };

/* The key, if it still opens anything, counted against its hour. */
export const open = internalMutation({
  args: { hash: v.string() },
  handler: async (ctx, { hash }): Promise<Opened> => {
    const key = await keyWith(ctx, hash);
    const space = key && (await spaceOfKey(ctx, key));
    if (!key || !space) return null;
    if (!(await spendKey(ctx, key))) return "busy";
    return { keyId: key._id, me: { id: space.teamId ?? space.userId, name: space.name, kind: space.teamId ? "company" : "personal", can: ["read", ...(key.write ? ["write"] : []), ...(key.lines ? ["lines"] : []), ...(key.pay ? ["pay"] : [])],
      /* the only rate an invoice made here may carry (publicWrite.ts) */
      tax_percent: Number((await businessOf(ctx, space))?.taxRate) || 0 } };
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

/* Whose project an invoice is for, in a company: the rule the desk shows it
   by (invoicePerson in involets-team.jsx), without the invoice's own contact
   person, who can be somebody else. An invoice from before they kept their
   project is matched by its name when exactly one project has it. */
function ownersIn(ctx: QueryCtx, space: KeySpace) {
  const projects = space.teamId ? ctx.db.query("projects").withIndex("by_team", (q) => q.eq("teamId", space.teamId)).collect() : null;
  const known = new Map<string, { id: string; name: string } | null>();
  return async (i: Doc<"invoices">): Promise<{ id: string; name: string } | null> => {
    if (!projects) return null;
    const all = await projects;
    const named = i.projectId ? all.filter((p) => p.id === i.projectId) : all.filter((p) => i.project && p.name === i.project);
    if (named.length !== 1) return null;
    const p = named[0];
    if (!known.has(p.id)) {
      const owner = await ownerIn(ctx, p);
      known.set(p.id, owner && { id: owner, name: (await contactOf(ctx, owner)).name });
    }
    return known.get(p.id)!;
  };
}

async function refOf(ctx: QueryCtx, space: KeySpace, table: "clients" | "invoices", id: string) {
  const r = await ctx.db.query("apiRefs").withIndex("by_row", (q) => q.eq("space", spaceKey(space)).eq("table", table).eq("rowId", id)).first();
  return r?.reference ?? null;
}

export async function customerOut(ctx: QueryCtx, space: KeySpace, c: Doc<"clients">) {
  return { id: c.id, name: c.name, email: c.email || null, archived: !!c.archived, reference: await refOf(ctx, space, "clients", c.id) };
}

export async function invoiceFull(ctx: QueryCtx, space: KeySpace, i: Doc<"invoices">) {
  return { ...invoiceOut(space, i, i.clientId ? await customerOf(ctx, space, i.clientId) : null), reference: await refOf(ctx, space, "invoices", i.id),
    owner: await ownersIn(ctx, space)(i),
    ...(space.lines ? linesOut(i) : {}) };
}

/* What is printed on it, each amount rounded as it is printed: an invoice
   made on the desk keeps fractions of a cent, so its rounded lines can come
   to a little more or less than its subtotal. */
function linesOut(i: Doc<"invoices">) {
  const minor = (n: unknown) => (n === undefined || n === null || n === "" ? null : toMinor(Number(n), i.currency).value);
  const words = (s: unknown) => (typeof s === "string" && s ? s : null);
  return {
    subtotal: minor(i.subtotal),
    tax: minor(i.tax),
    lines: (Array.isArray(i.lines) ? i.lines : []).map((l: Record<string, unknown> | null) => {
      const hours = l?.quantity === undefined || l.quantity === null || l.quantity === "" ? NaN : Number(l.quantity);
      return { label: words(l?.description), detail: words(l?.detail), quantity: Number.isFinite(hours) ? hours : null, rate: minor(l?.rate), amount: minor(l?.amount) };
    }),
  };
}

type Page = { data: Record<string, unknown>[]; next_cursor: string | null };

/* Opens this invoice on the desk (takeLink in involets-backend.js). It names
   the space, by the id /me gives, because two spaces can both have an
   INV-0001; the desk still checks that whoever opens it belongs there. */
const urlOf = (space: KeySpace, id: string) =>
  `${SITE}/app?app=invoices&invoice=${encodeURIComponent(id)}&space=${space.teamId ?? space.userId}`;

function invoiceOut(space: KeySpace, i: Doc<"invoices">, customer: Awaited<ReturnType<typeof customerOf>> | null) {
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
    /* goes up with every change */
    rev: revOf(i),
    url: urlOf(space, i.id),
    /* the invoice's own copy, never the settings; [] when it has none */
    ...(space.pay ? { pay: payOut(i.pay) } : {}),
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
    const ownerOf = ownersIn(ctx, space);
    const customers = new Map<string, Awaited<ReturnType<typeof customerOf>>>();
    const data = [];
    for (const i of page.page) {
      if (i.clientId && !customers.has(i.clientId)) customers.set(i.clientId, await customerOf(ctx, space, i.clientId));
      data.push({ ...invoiceOut(space, i, i.clientId ? customers.get(i.clientId)! : null), reference: await refOf(ctx, space, "invoices", i.id), owner: await ownerOf(i) });
    }
    return { data, next_cursor: page.isDone ? null : page.continueCursor };
  },
});

export const customers = internalQuery({
  args: { keyId: v.id("apiKeys"), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { keyId, cursor }): Promise<Page | null> => {
    const key = await ctx.db.get(keyId);
    const space = key && (await spaceOfKey(ctx, key));
    if (!space) return null;
    const rows = space.teamId
      ? ctx.db.query("clients").withIndex("by_team", (q) => q.eq("teamId", space.teamId))
      : ctx.db.query("clients").withIndex("by_user_team", (q) => q.eq("userId", space.userId).eq("teamId", undefined));
    const page = await rows.paginate({ cursor, numItems: PAGE });
    return { data: await Promise.all(page.page.map((c) => customerOut(ctx, space, c))), next_cursor: page.isDone ? null : page.continueCursor };
  },
});

export const invoice = internalQuery({
  args: { keyId: v.id("apiKeys"), id: v.string() },
  handler: async (ctx, { keyId, id }): Promise<Record<string, unknown> | "none" | null> => {
    const key = await ctx.db.get(keyId);
    const space = key && (await spaceOfKey(ctx, key));
    if (!space) return null;
    const i = await findInvoice(ctx, space, id);
    return i ? invoiceFull(ctx, space, i) : "none";
  },
});

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

const refused = (token?: string) => token?.startsWith("iva_")
  ? json(401, { message: "This connection has ended or needs renewing." }, { "www-authenticate": 'Bearer error="invalid_token"' })
  : json(401, { message: "This key doesn't work. Make a new one in Involets, under Settings, Connections." }, { "www-authenticate": "Bearer" });

const busy = () => json(429, { message: "Too many requests this hour. Try again later." },
  { "retry-after": String(Math.ceil((HOUR_MS - (Date.now() % HOUR_MS)) / 1000)) });
const TOKEN = /^Bearer\s+(iv[ka]_[\w-]{20,100})$/i;

const withKey = (answer: (ctx: ActionCtx, req: Request, key: Exclude<Opened, null | "busy">) => Promise<Response>): PublicHttpAction =>
  httpAction(async (ctx, req) => {
    const token = TOKEN.exec((req.headers.get("authorization") ?? "").trim())?.[1];
    if (!token) return refused();
    const key: Opened = await ctx.runMutation(internal.publicApi.open, { hash: await sha256(token) });
    if (!key) return refused(token);
    if (key === "busy") return busy();
    return answer(ctx, req, key);
  });

export const getMe = withKey(async (_ctx, _req, key) => json(200, key.me));

type List = FunctionReference<"query", "internal", { keyId: Id<"apiKeys">; cursor: string | null }, Page | null>;
const paged = (list: List, name: string): PublicHttpAction => withKey(async (ctx, req, key) => {
  const cursor = new URL(req.url).searchParams.get("cursor") || null;
  let page: Page | null;
  try {
    page = await ctx.runQuery(list, { keyId: key.keyId, cursor });
  } catch (e) {
    /* A cursor we did not give, or one from before a deploy, throws inside
       paginate with nothing to tell it by. Without a cursor it is ours. */
    if (!cursor) throw e;
    console.warn(`api/v1/${name} with a cursor: ` + String((e as Error).message || e));
    return json(400, { message: "That cursor doesn't work. Start again from the first page." });
  }
  return page ? json(200, page) : refused();
});
export const getInvoices = paged(internal.publicApi.invoices, "invoices");
export const getCustomers = paged(internal.publicApi.customers, "customers");

/* /api/v1/invoices/{id} and /api/v1/invoices/{id}/status. A number can hold
   any character, so it is read from the address as it was escaped. */
function numberIn(req: Request, tail = ""): string | null {
  const m = /^\/api\/v1\/invoices\/([^/]+)(\/status)?$/.exec(new URL(req.url).pathname);
  if (!m || (m[2] ?? "") !== tail) return null;
  try { return decodeURIComponent(m[1]); } catch { return null; }
}

export const getInvoice = withKey(async (ctx, req, key) => {
  const id = numberIn(req);
  const i = id === null ? "none" : await ctx.runQuery(internal.publicApi.invoice, { keyId: key.keyId, id });
  return i === null ? refused() : i === "none" ? json(404, { message: "There is no invoice with that number." }) : json(200, i);
});

const BODY_MAX = 200000;
const making = (what: "customer" | "invoice" | "status"): PublicHttpAction => httpAction(async (ctx, req) => {
  const token = TOKEN.exec((req.headers.get("authorization") ?? "").trim())?.[1];
  if (!token) return refused();
  const id = what === "status" ? numberIn(req, "/status") : undefined;
  if (id === null) return json(404, { message: "There is nothing at this address." });
  const idem = (req.headers.get("idempotency-key") ?? "").trim();
  if (!idem || idem.length > 200) return json(400, { message: "Send an Idempotency-Key header of up to 200 characters, a new one for each thing you make." });
  const body = await req.text();
  if (body.length > BODY_MAX) return json(413, { message: "That is too much for one request." });
  const r: { status: number; body: string } | null | "busy" = await ctx.runMutation(internal.publicWrite.post, {
    hash: await sha256(token), idem, bodyHash: await sha256([what, id ?? "", body].join("\n")), what, ...(id !== undefined ? { id } : {}), body,
  });
  return r === null ? refused(token) : r === "busy" ? busy() : json(r.status, JSON.parse(r.body));
});
export const postCustomer = making("customer");
export const postInvoice = making("invoice");
export const postStatus = making("status");

export const notFound = httpAction(async () => json(404, { message: "There is nothing at this address." }));
