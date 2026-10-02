/* The timer and the week, for the Mac app and the toolbar extension.
 *
 * A port of api/timer.js, api/timer/{start,stop,trim}.js, api/entries.js and
 * api/extension.js. Those endpoints stay where they are — the apps call
 * www.involets.com/api/… as they always have — and now hand each request to
 * the function here with the caller's own token (api/_lib/convex.js).
 *
 * One rule these share with the desk: the running figure is COMPUTED, never
 * stored as it ticks — minutes banked plus whole minutes since startedAt —
 * so every surface that shows it shows the same number.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { requireTrusted } from "./lib/access";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const liveMinutes = (e: Doc<"entries">, now: number) =>
  !e.running ? e.minutes : e.minutes + Math.max(0, Math.floor((now - (e.startedAt ?? now)) / 60000));

async function runningOf(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  return ctx.db
    .query("entries")
    .withIndex("by_user_running", (q) => q.eq("userId", userId).eq("running", true))
    .first();
}

/* The person's date: what the caller says it is, believed within a day of
   the UTC date (as far as any time zone can be from it). */
function dayFor(now: number, said?: string): string {
  const utc = new Date(now).toISOString().slice(0, 10);
  if (!said || !ISO.test(said)) return utc;
  return Math.abs(Date.parse(said + "T00:00:00Z") - Date.parse(utc + "T00:00:00Z")) <= DAY_MS ? said : utc;
}

/* An act queued offline carries the moment it happened. Clamped to the last
   day and never to the future — the only thing between a mistyped timestamp
   and an entry that started in 1970. */
function momentOf(at: string | undefined, now: number, floor = now - DAY_MS): number {
  const asked = at ? Date.parse(at) : now;
  return Math.min(Math.max(Number.isFinite(asked) ? asked : now, floor), now);
}

function shape(e: Doc<"entries">, now: number) {
  return {
    id: e.id,
    project: e.projectId ?? null,
    description: e.description,
    startedAt: e.startedAt ? new Date(e.startedAt).toISOString() : null,
    minutes: liveMinutes(e, now),
    banked: e.minutes,
    billable: e.billable,
  };
}

export const running = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireTrusted(ctx);
    const e = await runningOf(ctx, userId);
    return { running: e ? shape(e, Date.now()) : null };
  },
});

/* Begin tracking, or pick a sitting back up. Only one timer runs per account:
   Postgres enforced that with a unique index; here the check and the write
   are one transaction, which is the same guarantee. A second start is
   answered with what is already running (409 at the endpoint). */
export const start = mutation({
  args: {
    project: v.optional(v.union(v.string(), v.null())),
    description: v.optional(v.string()),
    billable: v.optional(v.boolean()),
    entry: v.optional(v.string()),
    at: v.optional(v.string()),
    date: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireTrusted(ctx);
    const clock = Date.now();
    const now = momentOf(a.at, clock);
    const entryDate = dayFor(now, a.date);
    const live = await runningOf(ctx, userId);

    if (a.entry) {
      const found = await ctx.db
        .query("entries")
        .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", a.entry!))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
      /* Only today's sitting is picked back up. Another day's would file
         today's work under that day — the invoice would count it and every
         day view would miss it — so a new sitting starts instead. */
      if (found && found.entryDate === entryDate) {
        if (found.running) return { running: shape(found, clock) };
        if (live) return { conflict: true, running: shape(live, clock) };
        await ctx.db.patch(found._id, { running: true, startedAt: now });
        return { resumed: true, running: shape({ ...found, running: true, startedAt: now }, clock) };
      }
    }
    if (live) return { conflict: true, running: shape(live, clock) };

    if (a.project) {
      const p = await ctx.db
        .query("projects")
        .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", a.project!))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
      if (!p) throw new ConvexError({ code: "no-project", message: "No such project" });
    }
    const row = {
      userId,
      id: "t" + now.toString(36),
      projectId: a.project ?? undefined,
      description: String(a.description ?? "").slice(0, 200),
      day: entryDate,
      entryDate,
      startTime: new Date(now).toISOString().slice(11, 16),
      minutes: 0,
      billable: a.billable !== false,
      billed: false,
      running: true,
      startedAt: now,
      share: false,
      createdAt: clock,
    };
    await ctx.db.insert("entries", row);
    return { running: shape(row as Doc<"entries">, clock) };
  },
});

async function bank(ctx: MutationCtx, userId: Id<"users">, at: string | undefined) {
  const live = await runningOf(ctx, userId);
  if (!live) return null;
  const clock = Date.now();
  const since = live.startedAt ?? live.createdAt;
  const until = momentOf(at, clock, since);
  const minutes = live.minutes + Math.max(0, Math.round((until - since) / 60000));
  await ctx.db.patch(live._id, { running: false, startedAt: undefined, minutes });
  return { id: live.id, minutes, until };
}

export const stop = mutation({
  args: { at: v.optional(v.string()) },
  handler: async (ctx, { at }) => {
    const { userId } = await requireTrusted(ctx);
    const done = await bank(ctx, userId, at);
    return { running: null, stopped: done ? { id: done.id, minutes: done.minutes } : null };
  },
});

/* Stop, keeping only the time up to `until` — the idle prompt's "keep up to
   when I stepped away". */
export const trim = mutation({
  args: { until: v.optional(v.string()) },
  handler: async (ctx, { until }) => {
    const { userId } = await requireTrusted(ctx);
    const done = await bank(ctx, userId, until);
    return {
      running: null,
      stopped: done ? { id: done.id, minutes: done.minutes, trimmedTo: new Date(done.until).toISOString() } : null,
    };
  },
});

/* An entry written in the popup's sheet. An edit never stops the clock; on
   the running entry the typed figure is the new anchor. */
export const saveEntry = mutation({
  args: {
    id: v.optional(v.union(v.string(), v.null())),
    project: v.optional(v.union(v.string(), v.null())),
    description: v.optional(v.string()),
    minutes: v.optional(v.number()),
    billable: v.optional(v.boolean()),
    day: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const { userId } = await requireTrusted(ctx);
    const now = Date.now();
    const minutes = Math.max(0, Math.round(Number(a.minutes) || 0));
    const description = String(a.description ?? "").slice(0, 200);
    const billable = a.billable !== false;
    if (a.project) {
      const p = await ctx.db
        .query("projects")
        .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", a.project!))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
      if (!p) throw new ConvexError({ code: "no-project", message: "No such project" });
    }
    if (a.id) {
      const e = await ctx.db
        .query("entries")
        .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", a.id!))
        .filter((q) => q.eq(q.field("teamId"), undefined))
        .first();
      if (!e) throw new ConvexError({ code: "not-found", message: "No such entry" });
      const patch: Partial<Doc<"entries">> = { description, minutes, billable };
      if (a.project) patch.projectId = a.project;
      if (a.day && ISO.test(a.day)) { patch.day = a.day; patch.entryDate = a.day; }
      if (e.running) patch.startedAt = now;
      await ctx.db.patch(e._id, patch);
      const after = { ...e, ...patch } as Doc<"entries">;
      return { entry: { id: after.id, project: after.projectId ?? null, description, minutes, billable, day: after.entryDate ?? after.day, running: after.running } };
    }
    const date = a.day && ISO.test(a.day) ? a.day : new Date(now).toISOString().slice(0, 10);
    const id = "t" + now.toString(36) + Math.floor(Math.random() * 1296).toString(36);
    await ctx.db.insert("entries", {
      userId, id, projectId: a.project ?? undefined, description, day: date, entryDate: date,
      startTime: "", minutes, billable, billed: false, running: false, share: false, createdAt: now,
    });
    return { entry: { id, project: a.project ?? null, description, minutes, billable, day: date } };
  },
});

export const deleteEntry = mutation({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const { userId } = await requireTrusted(ctx);
    const e = await ctx.db
      .query("entries")
      .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", id))
        .filter((q) => q.eq(q.field("teamId"), undefined))
      .first();
    if (e) await ctx.db.delete(e._id);
    return { deleted: id };
  },
});

function mondayOf(isoDay: string): string {
  const t = new Date(isoDay + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

/* What the popup and the Mac's panel draw: who is signed in, what is
   running, the seven days of the week asked about (this one by default) and
   their entries, and the projects that can be tracked against. `today` is
   the caller's own date, because only the device knows its time zone. */
export const snapshot = query({
  args: { today: v.optional(v.string()), week: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const { userId, user } = await requireTrusted(ctx);
    const now = Date.now();
    const today = dayFor(now, a.today);
    const monday = mondayOf(a.week && ISO.test(a.week) ? a.week : today);
    const days = Array.from({ length: 7 }, (_, n) => {
      const d = new Date(monday + "T12:00:00Z");
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    });

    const [projects, entries, clients] = await Promise.all([
      ctx.db.query("projects").withIndex("by_user", (q) => q.eq("userId", userId)).filter((q) => q.eq(q.field("teamId"), undefined)).collect(),
      ctx.db.query("entries").withIndex("by_user", (q) => q.eq("userId", userId)).filter((q) => q.eq(q.field("teamId"), undefined)).collect(),
      ctx.db.query("clients").withIndex("by_user", (q) => q.eq("userId", userId)).filter((q) => q.eq(q.field("teamId"), undefined)).collect(),
    ]);
    const clientName: Record<string, string> = {};
    for (const c of clients) clientName[c.id] = c.name;
    const dateOf = (e: Doc<"entries">) => e.entryDate ?? (ISO.test(e.day) ? e.day : null);
    const week = entries.filter((e) => {
      const d = dateOf(e);
      return !!d && d >= days[0] && d <= days[6];
    });
    const onClock = entries.find((e) => e.running) ?? null;

    return {
      who: { name: user.name ?? "", email: user.email ?? "", avatar: user.avatar ?? "", photo: user.avatarPhoto ?? "" },
      today,
      running: onClock
        ? { ...shape(onClock, now), day: dateOf(onClock) }
        : null,
      week: days.map((d) => ({
        day: d,
        minutes: week.filter((e) => dateOf(e) === d).reduce((s, e) => s + liveMinutes(e, now), 0),
      })),
      projects: projects
        .filter((p) => !p.archived)
        .sort((x, y) => x.name.localeCompare(y.name))
        .map((p) => ({
          id: p.id, name: p.name, clientId: p.clientId ?? "", client: clientName[p.clientId ?? ""] ?? "",
          tint: p.tint, model: p.model, rate: p.rate, price: p.price, billed: p.billed,
          billedMinutes: p.billedMinutes, historyMinutes: p.historyMinutes,
        })),
      entries: week.map((e) => ({
        id: e.id, project: e.projectId ?? null, description: e.description, minutes: liveMinutes(e, now),
        day: dateOf(e), running: e.running, billable: e.billable,
      })),
    };
  },
});
