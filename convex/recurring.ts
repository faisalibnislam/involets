/* Recurring projects: a set amount, invoiced on a schedule.
 *
 * A project whose model is "recurring" has one row in `schedules` (see the
 * schema for why it is not on the project row). On the first day of each
 * period the schedule drafts an invoice for that period, dated that day, and
 * nothing more: the invoice is a draft, for the person to read and send. It
 * is made here, on the server, because a desk that happened to be closed on
 * the first of the month would otherwise draft nothing.
 *
 * The rules, as agreed:
 *   - Invoices are dated in advance, on the period's first day.
 *   - Only the current period is drafted. A schedule that was paused, or a
 *     project restored from the trash, does not wake up and draft every
 *     period it slept through: it jumps to the current one, and the ones it
 *     missed are offered on the project ("Create the ones I missed").
 *   - Every period is invoiced at most once: `periods` records each one the
 *     schedule has drafted, and is checked before drafting, so neither the
 *     hourly job, a retry, nor a button pressed twice can bill a period
 *     twice. Deleting the draft does not make its period "missed".
 *   - The person is told twice by default: an email (users.mailRecurring,
 *     on unless switched off) and a notice on the desk, which the desk draws
 *     from the drafts it can see.
 *
 * In a team's space the schedule, its project and its invoices are the
 * team's; the number comes from the team's own numbering, and a team whose
 * plan has ended drafts nothing (its space is read-only).
 */
import { v, ConvexError } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireTrusted } from "./lib/access";
import { requireMember, teamActive, membership } from "./teams";
import { queueMail } from "./mail";
import { contactOf } from "./lib/contact";
import { freshPay } from "./lib/pay";
import { bury } from "./lib/graveyard";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 864e5;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/* How many missed periods one press of "Create the ones I missed" makes. */
const MISSED_CAP = 24;

type Timeline = { every: "week" | "month" | "days"; days?: number; start: string };

/* ------------------------------------------------------------ dates */

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);

/* The first day of period k (k = 0 is the first invoice). Monthly periods
   keep the start's day of the month, or the month's last day when it is
   shorter: a schedule starting on the 31st invoices on 30 April. */
export function periodStart(t: Timeline, k: number): string {
  if (t.every === "month") {
    const [y, m, d] = t.start.split("-").map(Number);
    const total = m - 1 + k;
    const yy = y + Math.floor(total / 12);
    const mm = ((total % 12) + 12) % 12 + 1;
    return isoOf(yy, mm, Math.min(d, daysIn(yy, mm)));
  }
  return addDays(t.start, (t.every === "week" ? 7 : stepOf(t)) * k);
}

const stepOf = (t: Timeline) => Math.max(1, Math.min(366, Math.round(t.days || 30)));

export const periodEnd = (t: Timeline, k: number) => addDays(periodStart(t, k + 1), -1);

/* The period `today` falls in, or -1 before the first one. */
export function indexOn(t: Timeline, today: string): number {
  if (today < t.start) return -1;
  if (t.every === "month") {
    const [y, m] = t.start.split("-").map(Number);
    const [ty, tm] = today.split("-").map(Number);
    let k = (ty - y) * 12 + (tm - m);
    while (k > 0 && periodStart(t, k) > today) k -= 1;
    while (periodStart(t, k + 1) <= today) k += 1;
    return k;
  }
  const step = t.every === "week" ? 7 : stepOf(t);
  return Math.floor((Date.parse(today + "T00:00:00Z") - Date.parse(t.start + "T00:00:00Z")) / DAY / step);
}

/* The person's date, in their own zone: a schedule that drafts on the first
   of the month drafts on THEIR first, not London's. */
export function localToday(zone: string, now = Date.now()): string {
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: zone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" });
    const s = f.format(new Date(now));
    if (ISO.test(s)) return s;
  } catch { /* an unknown zone: UTC */ }
  return new Date(now).toISOString().slice(0, 10);
}

const short = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]}`; };
const monthOf = (iso: string) => { const [y, m] = iso.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
export function periodLabel(from: string, until: string): string {
  const y1 = from.slice(0, 4), y2 = until.slice(0, 4);
  return y1 === y2 ? `${short(from)} – ${short(until)} ${y2}` : `${short(from)} ${y1} – ${short(until)} ${y2}`;
}

/* The invoice line: the project's own words, with {month} and {period}
   filled in for the period it bills. */
export function lineFor(template: string, from: string, until: string): string {
  const text = (template || "").trim() || "{project}, {month}";
  return text.replace(/\{month\}/g, monthOf(from)).replace(/\{period\}/g, periodLabel(from, until)).slice(0, 200);
}

/* ------------------------------------------------------------ the space */

type Scope = { userId: Id<"users">; teamId?: Id<"teams"> };

async function scopeOf(ctx: QueryCtx | MutationCtx, team: string | undefined, write: boolean): Promise<Scope> {
  if (!team) {
    const { userId } = await requireTrusted(ctx);
    return { userId };
  }
  const teamId = ctx.db.normalizeId("teams", team);
  if (!teamId) throw new ConvexError({ code: "not-found", message: "That company no longer exists." });
  const m = await requireMember(ctx, teamId);
  if (write && !(await teamActive(ctx, m.team))) {
    throw new ConvexError({ code: "team-inactive", message: "This company's plan has ended, so its space is read-only." });
  }
  return { userId: m.userId, teamId };
}

async function scheduleOf(ctx: QueryCtx | MutationCtx, scope: Scope, projectId: string) {
  return scope.teamId
    ? ctx.db.query("schedules").withIndex("by_team_project", (q) => q.eq("teamId", scope.teamId).eq("projectId", projectId)).first()
    : ctx.db.query("schedules").withIndex("by_user_project", (q) => q.eq("userId", scope.userId).eq("projectId", projectId))
      .filter((q) => q.eq(q.field("teamId"), undefined)).first();
}

/* One of the space's rows by the desk's own id. Written for projects and
   read for clients too: the three tables share the same indexes, which the
   type checker cannot see through a union of table names. */
async function rowIn(ctx: QueryCtx | MutationCtx, table: "projects" | "clients", scope: Scope, id: string): Promise<Doc<"projects"> | null> {
  const t = table as "projects";
  return scope.teamId
    ? ctx.db.query(t).withIndex("by_team_id", (q) => q.eq("teamId", scope.teamId).eq("id", id)).first()
    : ctx.db.query(t).withIndex("by_user_id", (q) => q.eq("userId", scope.userId).eq("id", id))
      .filter((q) => q.eq(q.field("teamId"), undefined)).first();
}

export async function businessOf(ctx: QueryCtx | MutationCtx, scope: Scope) {
  return scope.teamId
    ? ctx.db.query("businessSettings").withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).first()
    : ctx.db.query("businessSettings").withIndex("by_user", (q) => q.eq("userId", scope.userId))
      .filter((q) => q.eq(q.field("teamId"), undefined)).first();
}

async function invoicesOf(ctx: QueryCtx | MutationCtx, scope: Scope) {
  return scope.teamId
    ? ctx.db.query("invoices").withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).collect()
    : (await ctx.db.query("invoices").withIndex("by_user", (q) => q.eq("userId", scope.userId)).collect()).filter((i) => !i.teamId);
}

const scopeOfRow = (s: Doc<"schedules">): Scope => (s.teamId ? { userId: s.userId, teamId: s.teamId } : { userId: s.userId });

/* ------------------------------------------------------------ drafting */

/* The next invoice number in this space, reserved: the same rule as
   IVINV.nextNumber on the desk (the higher of Settings' next number and one
   past the highest used, at the width last used), and the counter moved past
   it in the same transaction, so the desk cannot hand it out as well. */
export async function reserveNumber(ctx: MutationCtx, scope: Scope, business: Doc<"businessSettings"> | null): Promise<string> {
  const prefix = business?.invoicePrefix || "INV-";
  const all = await invoicesOf(ctx, scope);
  const taken = new Set(all.map((i) => i.id));
  let best = 0, width = 4;
  for (const i of all) {
    if (!i.id.startsWith(prefix)) continue;
    const tail = i.id.slice(prefix.length);
    if (!/^\d+$/.test(tail)) continue;
    width = Math.max(width, tail.length);
    best = Math.max(best, parseInt(tail, 10));
  }
  let n = Math.max(business?.invoiceNext || 1, best + 1);
  while (taken.has(prefix + String(n).padStart(width, "0"))) n += 1;
  if (business) await ctx.db.patch(business._id, { invoiceNext: n + 1 });
  return prefix + String(n).padStart(width, "0");
}

const termsDays = (terms: string | undefined) => {
  const m = /(\d+)/.exec(String(terms || ""));
  return m ? parseInt(m[1], 10) : 0;
};
const money = (n: number) => Math.round(n * 100) / 100;

type Drafted = { id: string } | "made" | "unavailable";

/* Draft period k. "made" when it already has its invoice; "unavailable" when
   there is no recurring project to bill (deleted, archived, changed to
   another model) or its team is read-only, in which case nothing changes and
   the schedule simply waits. */
async function draft(ctx: MutationCtx, s: Doc<"schedules">, k: number, notify: boolean): Promise<Drafted> {
  const from = periodStart(s, k);
  if (s.periods.includes(from)) return "made";
  const scope = scopeOfRow(s);
  const project = await rowIn(ctx, "projects", scope, s.projectId);
  if (!project || project.archived || project.model !== "recurring") return "unavailable";
  if (scope.teamId) {
    const team = await ctx.db.get(scope.teamId);
    if (!team || !(await teamActive(ctx, team))) return "unavailable";
  }
  const until = periodEnd(s, k);
  const business = await businessOf(ctx, scope);
  const client = project.clientId ? await rowIn(ctx, "clients", scope, project.clientId) : null;
  const id = await reserveNumber(ctx, scope, business);
  const amount = money(s.amount);
  const rate = Number(business?.taxRate) || 0;
  const tax = rate > 0 ? money((amount * rate) / 100) : 0;
  const terms = s.terms ?? termsDays(business?.paymentTerms ?? "14 days");
  const description = lineFor(s.line.replace(/\{project\}/g, project.name), from, until);
  await ctx.db.insert("invoices", {
    userId: s.userId,
    ...(scope.teamId ? { teamId: scope.teamId } : {}),
    id,
    clientId: client ? client.id : project.clientId,
    projectId: project.id,
    project: project.name,
    status: "draft",
    currency: business?.currencyCode || "USD",
    issued: from,
    due: addDays(from, terms),
    amount: money(amount + tax),
    subtotal: amount,
    tax,
    total: money(amount + tax),
    lines: [{ description, detail: periodLabel(from, until), quantity: "1", rate: amount, amount }],
    pay: await freshPay(ctx, scope),
    entryIds: [],
    /* nothing taken off the project: a recurring project's billing is the
       sum of its invoices, read on the desk, never a running figure */
    posted: { minutes: 0, amount: 0 },
    schedule: { project: project.id, period: from, until },
    /* in a company, named for the project's owner (else whoever set the
       schedule up), as an invoice made on the desk would be */
    ...(scope.teamId ? { contact: await contactOf(ctx, (await ownerIn(ctx, project)) ?? s.userId) } : {}),
    createdAt: Date.now(),
  });
  s.periods = [...s.periods, from];
  await ctx.db.patch(s._id, { periods: s.periods, updatedAt: Date.now() });
  if (notify) await tell(ctx, s, project, id, s.every === "month" ? monthOf(from) : periodLabel(from, until), amount + tax, business?.currency || "$");
  return { id };
}

/* A team project's owner, while they are still in the team; otherwise null.
   The field is written by the desk, so it is checked before anybody's
   contact details are copied onto an invoice or an email goes to them. */
export async function ownerIn(ctx: QueryCtx, project: Doc<"projects">): Promise<Id<"users"> | null> {
  if (!project.teamId || !project.owner) return null;
  const ownerId = ctx.db.normalizeId("users", project.owner);
  return ownerId && (await membership(ctx, project.teamId, ownerId)) ? ownerId : null;
}

/* The email, to whoever owns the project (its owner in a team, or the
   person whose space it is), unless they have switched it off. */
async function tell(ctx: MutationCtx, s: Doc<"schedules">, project: Doc<"projects">, id: string, when: string, total: number, symbol: string) {
  const ownerId = await ownerIn(ctx, project);
  const person = await ctx.db.get(ownerId ?? s.userId);
  if (!person || !person.email || person.mailRecurring === false) return;
  const figure = symbol + total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  await queueMail(ctx, {
    to: person.email,
    name: person.name || "",
    subject: `${id} is ready to review: ${project.name}, ${when}`,
    kind: "notice",
    lines: [
      `We drafted the ${project.name} invoice for ${when}: ${id}, ${figure}.`,
      "Nothing has gone to your client yet. Read it over, then send it from Invoices.",
    ],
    action: { label: "Review the draft", kind: "invoices" },
  });
}

/* Bring a schedule up to date for `today`: when its next period has begun,
   jump to the current one (never drafting the ones in between) and draft
   it; then work out what comes next and whether the schedule has run out. */
async function catchUp(ctx: MutationCtx, s: Doc<"schedules">, today: string, notify = true) {
  if (s.paused || s.done) return null;
  const cur = indexOn(s, today);
  let next = s.next;
  let made: Drafted | null = null;
  if (cur >= next) {
    const k = Math.max(next, cur);
    if (!ended(s, k)) {
      made = await draft(ctx, s, k, notify);
      if (made === "unavailable") return null;
      next = k + 1;
    }
  }
  const done = ended(s, next);
  await ctx.db.patch(s._id, { next, done, due: done || s.paused ? undefined : periodStart(s, next), updatedAt: Date.now() });
  return made && made !== "made" ? made.id : null;
}

function ended(s: Pick<Doc<"schedules">, "every" | "days" | "start" | "periods" | "endAfter" | "endOn">, k: number) {
  if (s.endAfter && s.periods.length >= s.endAfter) return true;
  if (s.endOn && periodStart(s, k) > s.endOn) return true;
  return false;
}

/* Periods between the first and the next that have no invoice: what
   "Create the ones I missed" offers. */
export function missedOf(s: Doc<"schedules">): string[] {
  const out: string[] = [];
  for (let k = 0; k < s.next && out.length < MISSED_CAP; k += 1) {
    const from = periodStart(s, k);
    if (s.endOn && from > s.endOn) break;
    if (!s.periods.includes(from) && !(s.skipped ?? []).includes(from)) out.push(from);
  }
  return out;
}

/* What the desk reads about a schedule (desk:load). */
export function shapeOf(s: Doc<"schedules">) {
  return {
    project: s.projectId,
    every: s.every,
    days: s.days ?? null,
    amount: s.amount,
    start: s.start,
    next: s.done ? null : periodStart(s, s.next),
    endAfter: s.endAfter ?? null,
    endOn: s.endOn ?? null,
    terms: s.terms ?? null,
    line: s.line,
    paused: s.paused,
    done: s.done,
    made: s.periods.length,
    missed: missedOf(s),
  };
}

export async function schedulesFor(ctx: QueryCtx, scope: Scope) {
  const rows = scope.teamId
    ? await ctx.db.query("schedules").withIndex("by_team", (q) => q.eq("teamId", scope.teamId)).collect()
    : (await ctx.db.query("schedules").withIndex("by_user_project", (q) => q.eq("userId", scope.userId)).collect()).filter((s) => !s.teamId);
  return rows.map(shapeOf);
}

/* ------------------------------------------------------------ the desk's acts */

const where = { team: v.optional(v.string()), project: v.string() };

async function mine(ctx: MutationCtx, team: string | undefined, project: string) {
  const scope = await scopeOf(ctx, team, true);
  const s = await scheduleOf(ctx, scope, project);
  if (!s) throw new ConvexError({ code: "not-found", message: "That project has no schedule." });
  return { scope, s };
}

/* Set a project's schedule up, or change it. Changing the amount, the
   words, the terms or the end leaves the schedule where it is; changing
   when it repeats or when it starts begins it again from the period today
   falls in. Either way, a period that has begun and has no invoice yet is
   drafted now, so a schedule set up mid-month has this month's draft at
   once. */
export const save = mutation({
  args: {
    ...where,
    every: v.union(v.literal("week"), v.literal("month"), v.literal("days")),
    days: v.optional(v.number()),
    amount: v.number(),
    start: v.string(),
    endAfter: v.optional(v.number()),
    endOn: v.optional(v.string()),
    terms: v.optional(v.number()),
    line: v.string(),
    zone: v.string(),
  },
  handler: async (ctx, a) => {
    const scope = await scopeOf(ctx, a.team, true);
    if (!ISO.test(a.start)) throw new ConvexError({ code: "bad", message: "The first invoice needs a date." });
    if (!(a.amount > 0)) throw new ConvexError({ code: "bad", message: "Enter an amount above zero." });
    if (a.endOn !== undefined && !ISO.test(a.endOn)) throw new ConvexError({ code: "bad", message: "Enter a real end date." });
    const days = a.every === "days" ? Math.max(1, Math.min(366, Math.round(a.days || 30))) : undefined;
    const settings = {
      every: a.every, days, amount: money(a.amount), start: a.start,
      endAfter: a.endAfter && a.endAfter > 0 ? Math.round(a.endAfter) : undefined,
      endOn: a.endOn, terms: a.terms !== undefined && a.terms >= 0 ? Math.round(a.terms) : undefined,
      line: String(a.line || "").slice(0, 200), zone: String(a.zone || "UTC").slice(0, 64),
    };
    let s = await scheduleOf(ctx, scope, a.project);
    const today = localToday(settings.zone);
    if (s) {
      const moved = s.every !== settings.every || (s.days ?? null) !== (settings.days ?? null) || s.start !== settings.start;
      await ctx.db.patch(s._id, {
        ...settings,
        /* begun again: from the period today is in; the periods already
           drafted stay on record, so none of them is drafted twice */
        ...(moved ? { next: Math.max(0, indexOn({ ...s, ...settings }, today)) } : {}),
        done: false,
        updatedAt: Date.now(),
      });
    } else {
      const id = await ctx.db.insert("schedules", {
        userId: scope.userId, ...(scope.teamId ? { teamId: scope.teamId } : {}),
        projectId: a.project, ...settings,
        next: Math.max(0, indexOn(settings, today)), periods: [], paused: false, done: false, updatedAt: Date.now(),
      });
      s = await ctx.db.get(id);
    }
    const fresh = (await ctx.db.get(s!._id))!;
    const made = await catchUp(ctx, fresh, today);
    /* a schedule whose project has not reached the server yet (the desk
       saves on a short delay) waits for the hourly job */
    if (!made) {
      const after = (await ctx.db.get(fresh._id))!;
      if (!after.due && !after.done && !after.paused) await ctx.db.patch(after._id, { due: periodStart(after, after.next) });
    }
    return { drafted: made };
  },
});

export const pause = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const { s } = await mine(ctx, team, project);
    await ctx.db.patch(s._id, { paused: true, due: undefined, updatedAt: Date.now() });
    return { ok: true };
  },
});

/* Back on: from the period today is in. Whatever it slept through is
   offered as missed, never drafted on its own. */
export const resume = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const { s } = await mine(ctx, team, project);
    await ctx.db.patch(s._id, { paused: false, updatedAt: Date.now() });
    const made = await catchUp(ctx, (await ctx.db.get(s._id))!, localToday(s.zone));
    return { drafted: made };
  },
});

/* The next period is not invoiced: the one after it is next. */
export const skip = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const { s } = await mine(ctx, team, project);
    if (s.done) return { ok: false };
    const next = s.next + 1;
    const done = ended(s, next);
    await ctx.db.patch(s._id, {
      next, done, due: done || s.paused ? undefined : periodStart(s, next), updatedAt: Date.now(),
      skipped: [...(s.skipped ?? []), periodStart(s, s.next)],
    });
    return { ok: true };
  },
});

/* The next period's draft now, dated its own first day, rather than
   waiting for it. */
export const createNow = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const { s } = await mine(ctx, team, project);
    if (s.done || ended(s, s.next)) throw new ConvexError({ code: "done", message: "This schedule has finished." });
    const made = await draft(ctx, s, s.next, false);
    if (made === "unavailable") throw new ConvexError({ code: "unavailable", message: "This project cannot be invoiced right now." });
    const next = s.next + 1;
    const after = (await ctx.db.get(s._id))!;
    const done = ended(after, next);
    await ctx.db.patch(s._id, { next, done, due: done || s.paused ? undefined : periodStart(s, next), updatedAt: Date.now() });
    return { drafted: made === "made" ? null : made.id };
  },
});

/* Draft the periods the schedule passed over, oldest first. */
export const createMissed = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const { s } = await mine(ctx, team, project);
    const drafted: string[] = [];
    for (const from of missedOf(s)) {
      let k = indexOn(s, from);
      if (periodStart(s, k) !== from) continue;
      const made = await draft(ctx, s, k, false);
      if (made === "unavailable") throw new ConvexError({ code: "unavailable", message: "This project cannot be invoiced right now." });
      if (made !== "made") drafted.push(made.id);
      k += 1;
    }
    return { drafted };
  },
});

/* No longer recurring (the project changed model, or was deleted for
   good). The drafts it made stay, as invoices. */
export const remove = mutation({
  args: where,
  handler: async (ctx, { team, project }) => {
    const scope = await scopeOf(ctx, team, true);
    const s = await scheduleOf(ctx, scope, project);
    if (s) {
      await bury(ctx, "schedules", project, s as never, scope.userId);
      await ctx.db.delete(s._id);
    }
    return { ok: true };
  },
});

/* Settings -> Notifications -> By email. */
export const setMail = mutation({
  args: { on: v.boolean() },
  handler: async (ctx, { on }) => {
    const { userId } = await requireTrusted(ctx);
    await ctx.db.patch(userId, { mailRecurring: on });
    return { on };
  },
});

export const mailSetting = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireTrusted(ctx);
    return { on: user.mailRecurring !== false };
  },
});

/* ------------------------------------------------------------ the hourly job */

/* Every schedule whose next period could have begun somewhere on Earth by
   now (its date is no later than tomorrow in UTC), checked against its own
   zone's today. Paused and finished schedules carry no `due`, so they are
   never read. */
export const run = internalMutation({
  args: {},
  handler: async (ctx) => {
    const horizon = addDays(new Date().toISOString().slice(0, 10), 1);
    const due = await ctx.db.query("schedules").withIndex("by_due", (q) => q.gte("due", "0000-01-01").lte("due", horizon)).take(500);
    let drafted = 0;
    for (const s of due) {
      const today = localToday(s.zone);
      if (periodStart(s, s.next) > today) continue;
      if (await catchUp(ctx, s, today)) drafted += 1;
    }
    return { checked: due.length, drafted };
  },
});
