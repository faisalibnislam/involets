/* POST /api/v1/customers, /invoices and /invoices/{id}/status: what a key may
 * make when its switch in Settings -> Connections is on (off by default).
 *
 * One mutation per request, so the key, the limit, the Idempotency-Key and
 * the row are one transaction. Every check comes before the first write.
 * Nothing here deletes, emails or touches time or projects. docs/
 * API-WRITE-PLAN.md has the reasons.
 */
import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { randomToken } from "./lib/access";
import { keyWith, spaceOfKey, spendKey } from "./lib/keys";
import type { KeySpace } from "./lib/keys";
import { contactOf } from "./lib/contact";
import { keepBefore } from "./lib/graveyard";
import { findInvoice, nextRev, RANK, spaceKey } from "./lib/invoiceSave";
import { freshPay } from "./lib/pay";
import { decimalsOf, fromMinor, share } from "./lib/money";
import { businessOf, reserveNumber } from "./recurring";
import { teamActive } from "./teams";
import { invoiceFull } from "./publicApi";

type Reply = { status: number; body: Record<string, unknown> };
const no = (status: number, message: string, more: Record<string, unknown> = {}): Reply => ({ status, body: { message, ...more } });

const DAY = 24 * 3600 * 1000;
const MAX = 1e15;
const isDay = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const whole = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n < MAX;

/* Unknown fields are refused: a misspelt one would otherwise be ignored. */
function extra(b: Record<string, unknown>, known: string[]): string | undefined {
  return Object.keys(b).find((k) => !known.includes(k));
}

async function refTaken(ctx: MutationCtx, space: string, table: "clients" | "invoices", reference: unknown) {
  if (reference === undefined) return { reference: undefined };
  if (typeof reference !== "string" || !reference.trim() || reference.length > 200) return { reply: no(400, "`reference` is text of up to 200 characters.") };
  const had = await ctx.db.query("apiRefs").withIndex("by_ref", (q) => q.eq("space", space).eq("table", table).eq("reference", reference)).first();
  if (had) return { reply: no(409, "That reference is already used.", { [table === "clients" ? "customer_id" : "invoice_id"]: had.rowId }) };
  return { reference };
}

async function clientsOf(ctx: MutationCtx, space: KeySpace): Promise<Doc<"clients">[]> {
  return space.teamId
    ? ctx.db.query("clients").withIndex("by_team", (q) => q.eq("teamId", space.teamId)).collect()
    : (await ctx.db.query("clients").withIndex("by_user", (q) => q.eq("userId", space.userId)).collect()).filter((c) => !c.teamId);
}

const owned = (s: KeySpace) => ({ userId: s.userId, ...(s.teamId ? { teamId: s.teamId } : {}) });

async function makeCustomer(ctx: MutationCtx, space: KeySpace, b: Record<string, unknown>): Promise<Reply> {
  const odd = extra(b, ["name", "email", "reference"]);
  if (odd) return no(400, `We don't know the field \`${odd}\`.`);
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (!name || name.length > 200) return no(400, "`name` is needed, up to 200 characters.");
  if (b.email !== undefined && typeof b.email !== "string") return no(400, "`email` is text.");
  const email = String(b.email ?? "").trim();
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)) return no(400, "That doesn't look like an email address.");
  const ref = await refTaken(ctx, spaceKey(space), "clients", b.reference);
  if (ref.reply) return ref.reply;
  if (email) {
    const same = (await clientsOf(ctx, space)).filter((c) => c.email.trim().toLowerCase() === email.toLowerCase());
    if (same.length) return no(409, "A client already has that email.", same.length === 1 ? { customer_id: same[0].id } : { customer_ids: same.map((c) => c.id) });
  }
  const id = "c" + randomToken(9);
  await ctx.db.insert("clients", { ...owned(space), id, name, contact: "", email, address: "", createdAt: Date.now() });
  if (ref.reference) await ctx.db.insert("apiRefs", { space: spaceKey(space), table: "clients", reference: ref.reference, rowId: id, at: Date.now() });
  return { status: 201, body: { id, name, email: email || null, archived: false, reference: ref.reference ?? null } };
}

async function makeInvoice(ctx: MutationCtx, space: KeySpace, b: Record<string, unknown>): Promise<Reply> {
  const odd = extra(b, ["customer_id", "currency", "issued", "due", "project", "lines", "tax_percent", "expected_total", "reference"]);
  if (odd) return no(400, `We don't know the field \`${odd}\`.`);
  const currency = String(b.currency ?? "");
  const decimals = decimalsOf(currency);
  if (decimals === undefined) return no(400, "`currency` is a three-letter code we know, such as USD.");
  if (!isDay(b.issued) || !isDay(b.due)) return no(400, "`issued` and `due` are dates such as 2026-12-31.");
  if (b.due < b.issued) return no(400, "`due` can't be before `issued`.");
  if (b.project !== undefined && (typeof b.project !== "string" || b.project.length > 200)) return no(400, "`project` is text of up to 200 characters.");
  if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 100) return no(400, "`lines` holds 1 to 100 lines.");

  const lines = [];
  let subtotal = 0;
  for (const [n, raw] of b.lines.entries()) {
    const at = `Line ${n + 1}`;
    const l = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
    const oddLine = extra(l, ["label", "amount", "rate", "minutes"]);
    if (oddLine) return no(400, `${at}: we don't know the field \`${oddLine}\`.`);
    const label = typeof l.label === "string" ? l.label.trim() : "";
    if (!label || label.length > 500) return no(400, `${at}: \`label\` is needed, up to 500 characters.`);
    const hourly = l.rate !== undefined || l.minutes !== undefined;
    if (hourly === (l.amount !== undefined)) return no(400, `${at}: give either \`amount\`, or \`rate\` and \`minutes\`.`);
    if (hourly ? !(whole(l.rate) && whole(l.minutes) && l.minutes > 0 && l.minutes <= 1e6) : !whole(l.amount)) {
      return no(400, `${at}: amounts are whole numbers in the currency's smallest unit, and minutes are whole.`);
    }
    const amount = hourly ? share(l.rate as number, l.minutes as number, 60) : l.amount as number;
    subtotal += amount;
    if (subtotal >= MAX) return no(400, "The total is too large.");
    lines.push({
      description: label, detail: "", quantity: hourly ? ((l.minutes as number) / 60).toFixed(2) : "1",
      rate: fromMinor(hourly ? l.rate as number : amount, decimals), amount: fromMinor(amount, decimals),
    });
  }

  const business = await businessOf(ctx, space);
  /* The desk, the phones and the PDF print the rate from Settings beside the
     tax, so another one would print a percentage that is not true. */
  const percent = b.tax_percent ?? 0;
  const setting = Number(business?.taxRate) || 0;
  if (typeof percent !== "number" || !(percent >= 0 && percent <= 100)) return no(400, "`tax_percent` is a number from 0 to 100.");
  if (percent !== 0 && percent !== setting) {
    return no(422, `The tax rate in this space is ${setting}%. Use that, or change it in Involets under Settings, Invoicing.`, { tax_percent: setting });
  }
  const tax = share(subtotal, Math.round(percent * 10000), 1000000);
  const total = subtotal + tax;
  if (total >= MAX) return no(400, "The total is too large.");
  if (b.expected_total !== undefined && b.expected_total !== total) return no(422, "The total comes to something else, so we made nothing.", { total });

  const customer = typeof b.customer_id === "string" ? (await clientsOf(ctx, space)).find((c) => c.id === b.customer_id) : undefined;
  if (!customer) return no(404, "There is no client with that `customer_id`.");
  const ref = await refTaken(ctx, spaceKey(space), "invoices", b.reference);
  if (ref.reply) return ref.reply;

  const id = await reserveNumber(ctx, space, business);
  const mark = randomToken(12);
  const _id = await ctx.db.insert("invoices", {
    ...owned(space), id, clientId: customer.id, project: typeof b.project === "string" ? b.project.trim() : "", status: "draft", currency,
    issued: b.issued, due: b.due, lines, pay: await freshPay(ctx, space), entryIds: [],
    amount: fromMinor(total, decimals), subtotal: fromMinor(subtotal, decimals), tax: fromMinor(tax, decimals), total: fromMinor(total, decimals),
    /* it billed no time, so rolling it back gives none back; `api` is the
       mark a desk or a phone carries back (lib/invoiceSave.ts) */
    posted: { minutes: 0, amount: 0, api: mark }, api: { mark }, rev: nextRev(),
    ...(space.teamId ? { contact: await contactOf(ctx, space.userId) } : {}),
    createdAt: Date.now(),
  });
  if (ref.reference) await ctx.db.insert("apiRefs", { space: spaceKey(space), table: "invoices", reference: ref.reference, rowId: id, at: Date.now() });
  return { status: 201, body: await invoiceFull(ctx, space, (await ctx.db.get(_id))!) };
}

/* One step back, as "Mark as unpaid" and "Unmark sent" do on the desk. The
   request names the status it takes back rather than the one it wants, so a
   late or repeated one can't take back anything else. */
async function undo(ctx: MutationCtx, space: KeySpace, id: string, b: Record<string, unknown>): Promise<Reply> {
  if (Object.keys(b).length > 1) return no(400, "Send `undo` on its own.");
  const from = b.undo;
  if (from !== "sent" && from !== "paid") return no(400, "`undo` is sent or paid.");
  const i = await findInvoice(ctx, space, id);
  if (!i) return no(404, "There is no invoice with that number.");
  const now = i.status === "overdue" ? "sent" : i.status;
  if (now !== from) return no(409, `That invoice is ${now}, not ${from}.`, { status: now });
  await keepBefore(ctx, "invoices", i.id, i as never, space.userId);
  await ctx.db.patch(i._id, {
    /* paid without ever being sent goes back to a draft */
    ...(from === "paid" ? { status: i.sentAt ? "sent" as const : "draft" as const, paidAt: undefined } : { status: "draft" as const, sentAt: undefined }),
    /* no longer a status the API set, as when a desk undoes it (saveInvoice) */
    rev: nextRev(i), api: i.api?.mark ? { mark: i.api.mark } : undefined,
  });
  return { status: 200, body: await invoiceFull(ctx, space, (await ctx.db.get(i._id))!) };
}

async function setStatus(ctx: MutationCtx, space: KeySpace, id: string, b: Record<string, unknown>): Promise<Reply> {
  if (b.undo !== undefined) return undo(ctx, space, id, b);
  const odd = extra(b, ["status", "paid_on"]);
  if (odd) return no(400, `We don't know the field \`${odd}\`.`);
  const to = b.status;
  if (to !== "sent" && to !== "paid" && to !== "void") return no(400, "`status` is sent, paid or void.");
  if (b.paid_on !== undefined && (to !== "paid" || !isDay(b.paid_on) || Date.parse(b.paid_on) > Date.now() + DAY)) {
    return no(400, "`paid_on` is a date that isn't in the future, and only for paid.");
  }
  const i = await findInvoice(ctx, space, id);
  if (!i) return no(404, "There is no invoice with that number.");
  const now = i.status === "overdue" ? "sent" : i.status;
  if (now === to) return { status: 200, body: await invoiceFull(ctx, space, i) };
  if (RANK[to] < RANK[now]) return no(409, `That invoice is already ${now}.`, { status: now });
  await ctx.db.patch(i._id, {
    status: to, rev: nextRev(i), api: { ...i.api, status: to },
    ...(to === "sent" ? { sentAt: Date.now() } : {}),
    /* the middle of the day, so it is that day in every time zone near it */
    ...(to === "paid" ? { paidAt: b.paid_on ? Math.min(Date.parse(b.paid_on + "T12:00:00Z"), Date.now()) : Date.now() } : {}),
  });
  return { status: 200, body: await invoiceFull(ctx, space, (await ctx.db.get(i._id))!) };
}

export const post = internalMutation({
  args: { hash: v.string(), idem: v.string(), bodyHash: v.string(), what: v.union(v.literal("customer"), v.literal("invoice"), v.literal("status")), id: v.optional(v.string()), body: v.string() },
  handler: async (ctx, a): Promise<{ status: number; body: string } | null | "busy"> => {
    const key = await keyWith(ctx, a.hash);
    const space = key && (await spaceOfKey(ctx, key));
    if (!key || !space) return null;
    if (!(await spendKey(ctx, key))) return "busy";
    const say = (r: Reply) => ({ status: r.status, body: JSON.stringify(r.body) });
    if (!key.write) return say(no(403, key.app
      ? "This connection can only read. Connect again and leave creating clients and invoices ticked."
      : "This key can only read. Make one that can create clients and invoices, under Settings, Connections."));
    if (space.teamId) {
      const team = await ctx.db.get(space.teamId);
      if (!team || !(await teamActive(ctx, team))) return say(no(403, "This company's plan has ended, so its space is read-only until its owner renews it."));
    }
    const before = await ctx.db.query("apiReplies").withIndex("by_key", (q) => q.eq("keyId", key._id).eq("idem", a.idem)).first();
    if (before && before.at > Date.now() - DAY) {
      return before.hash === a.bodyHash ? { status: before.status, body: before.body } : say(no(409, "That Idempotency-Key was used for a different request."));
    }
    let b: unknown;
    try { b = JSON.parse(a.body); } catch { b = null; }
    if (!b || typeof b !== "object" || Array.isArray(b)) return say(no(400, "Send a JSON object."));
    const body = b as Record<string, unknown>;
    const r = a.what === "customer" ? await makeCustomer(ctx, space, body)
      : a.what === "invoice" ? await makeInvoice(ctx, space, body)
      : await setStatus(ctx, space, a.id ?? "", body);
    const out = say(r);
    /* only what was done: a refusal can be put right and sent again */
    if (r.status < 300) {
      if (before) await ctx.db.delete(before._id);
      await ctx.db.insert("apiReplies", { keyId: key._id, idem: a.idem, hash: a.bodyHash, ...out, at: Date.now() });
    }
    return out;
  },
});

export const clearReplies = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db.query("apiReplies").withIndex("by_at", (q) => q.lt("at", Date.now() - DAY)).take(500);
    for (const r of old) await ctx.db.delete(r._id);
    if (old.length === 500) await ctx.scheduler.runAfter(0, internal.publicWrite.clearReplies, {});
  },
});
