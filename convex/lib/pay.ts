/* How a client is told to pay: the methods a new invoice starts with, and an
 * invoice's own copy of them as the public API gives it (convex/publicApi.ts).
 *
 * The kinds, titles and labels are the desk's (PaymentBlock and TYPES in
 * public/app/involets-payments.jsx): what is printed on the invoice.
 */
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { randomToken } from "./access";
import { businessOf } from "../recurring";

type Method = Record<string, unknown>;
const listOf = (v: unknown): Method[] =>
  (Array.isArray(v) ? v : []).filter((m): m is Method => !!m && typeof m === "object" && !Array.isArray(m));
const words = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");

/* The two methods an empty desk shows as an example (PAY_SEED in
   involets-desktop.jsx). Nobody's, so never on an invoice, even where an old
   desk saved them as its own. */
const isSample = (m: Method) =>
  words(m.iban).replace(/\s/g, "") === "DE89370400440532013000" || /wise\.com\/pay\/mira-alvarez\/?$/i.test(words(m.link));

/* What New invoice starts with on the desk: the space's default methods, as a
   copy that later edits to them don't reach (IVPAY.snapshot). A company's are
   on its business record; a person's own are in their desk's saved state. */
export async function freshPay(ctx: MutationCtx, space: { userId: Id<"users">; teamId?: Id<"teams"> }): Promise<Method[]> {
  let saved: unknown;
  if (space.teamId) saved = (await businessOf(ctx, space))?.payMethods;
  else {
    const desk = await ctx.db.query("desktopState").withIndex("by_user", (q) => q.eq("userId", space.userId)).first();
    /* a state that says it is somebody else's is left alone */
    const owner = desk?.state?.__account;
    saved = owner && owner !== space.userId ? undefined : desk?.state?.payMethods;
  }
  return listOf(saved).filter((m) => m.default && !isSample(m)).map(({ save: _save, ...m }) => ({ ...m, id: m.id || "p" + randomToken(6) }));
}

const NAMES = new Map([["bank", "Bank transfer"], ["payoneer", "Payoneer"], ["stripe", "Stripe"], ["paypal", "PayPal"], ["wise", "Wise"]]);
const ACCOUNT: [string, string][] = [
  ["bank", "Bank"], ["holder", "Account holder"], ["number", "Account"], ["iban", "IBAN"],
  ["swift", "SWIFT"], ["routing", "Routing"], ["sort", "Sort code"], ["branch", "Branch"],
];

/* A web address, always https, or null. The desk takes links typed without
   it. A name or password in it could dress one site up as another. */
export function webLink(typed: unknown): string | null {
  const s = words(typed);
  if (!s || /[\s\p{C}\\]/u.test(s)) return null;
  try {
    const u = new URL("https://" + s.replace(/^https?:\/\//i, ""));
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

export function payOut(pay: unknown) {
  return listOf(pay).map((m) => {
    const type = words(m.type);
    const kind = NAMES.has(type) ? type : "other";
    const note = [kind === "other" ? words(m.note) : "", words(m.extra)].filter(Boolean).join("\n");
    return {
      kind,
      name: NAMES.get(type) ?? (words(m.name) || "Other"),
      link: webLink(m.link),
      email: words(m.email) || null,
      /* in full: the desk shows four digits of the account number, which
         nobody can pay to */
      details: kind === "bank" || kind === "wise"
        ? ACCOUNT.flatMap(([k, label]) => (words(m[k]) ? [{ label, value: words(m[k]) }] : [])) : [],
      note: note || null,
    };
  });
}
