/* Support: one thread, two surfaces (involets-support.jsx draws both).
 *
 * The rules of the row policies, kept:
 *   - a person reads and writes their own tickets; staff read and write all;
 *   - internal notes are staff-only;
 *   - status is written from the reader's point of view — `us` when the ball
 *     is with Involets, `you` when it is with the person, `closed`;
 *   - each side keeps its own read mark, which is what the badges count.
 * One thing is new: the email a ticket event sends is sent HERE, by the
 * server, instead of by whichever screen made the change remembering to.
 * The console's realtime channel is gone too — `list` is a live query.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { requireTrusted, requireSection, actsAsStaff, randomToken, type Caller } from "./lib/access";
import { queueMail } from "./mail";

const STAFF_NAME = "Involets support";
type Who = { name?: string; email?: string };

async function ticketOf(ctx: MutationCtx, id: string) {
  return ctx.db.query("supportTickets").withIndex("by_ticket", (q) => q.eq("id", id)).first();
}

/* A ticket this caller may touch, or a refusal. Staff here means a staff
   role with two-factor on and the Support queue among its sections
   (actsAsStaff); the role alone used to open every ticket. */
async function visible(ctx: MutationCtx, who: Caller, id: string): Promise<Doc<"supportTickets">> {
  const t = await ticketOf(ctx, id);
  if (!t || (t.userId !== who.userId && !(await actsAsStaff(ctx, who, "support")))) {
    throw new ConvexError({ code: "not-found", message: "No such ticket" });
  }
  return t;
}

/* T-1050 onward (public.ticket_seq). Quoted to staff, so never reused. */
async function nextTicketId(ctx: MutationCtx): Promise<string> {
  const c = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", "ticket")).first();
  const value = c ? c.value + 1 : 1050;
  if (c) await ctx.db.patch(c._id, { value });
  else await ctx.db.insert("counters", { name: "ticket", value });
  return "T-" + value;
}

const mid = (p: string) => p + randomToken(9);

export const list = query({
  args: {},
  handler: async (ctx) => {
    const who = await requireTrusted(ctx);
    const staff = await actsAsStaff(ctx, who, "support");
    const tickets = staff
      ? await ctx.db.query("supportTickets").collect()
      : await ctx.db.query("supportTickets").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect();
    const out = [];
    for (const t of tickets) {
      const messages = await ctx.db.query("supportMessages").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).collect();
      const notes = staff
        ? await ctx.db.query("supportNotes").withIndex("by_ticket", (q) => q.eq("ticketId", t.id)).collect()
        : [];
      out.push({
        id: t.id, subject: t.subject, status: t.status, priority: t.priority, assignee: t.assignee ?? null,
        who: t.who, context: t.context, openedAt: t.openedAt, updatedAt: t.updatedAt,
        readUser: t.readUser ?? 0, readStaff: t.readStaff ?? 0,
        messages: messages
          .sort((a, b) => a.at - b.at)
          .map((m) => ({ id: m.id, side: m.side, author: m.author, body: m.body, attachments: m.attachments, via: m.via, at: m.at })),
        notes: notes.sort((a, b) => a.at - b.at).map((n) => ({ id: n.id, author: n.author, body: n.body, at: n.at })),
      });
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt);
  },
});

/* Attachments as the desk makes them (involets-support.jsx, take): at most
   four, each a name, a size and a type, and a picture only as a data URL.
   Anything else in `src` — an address on another server, say — is dropped,
   so opening a thread never fetches from somewhere a writer chose. */
function cleanFiles(list: unknown): { name: string; size: number; type: string; src?: string }[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 4).map((f) => {
    const x = (f ?? {}) as { name?: unknown; size?: unknown; type?: unknown; src?: unknown };
    const src = typeof x.src === "string" && /^data:image\/(png|jpeg|gif|webp);base64,/.test(x.src) ? x.src : undefined;
    return {
      name: String(x.name ?? "file").slice(0, 200),
      size: Number(x.size) || 0,
      type: String(x.type ?? "").slice(0, 100),
      ...(src ? { src } : {}),
    };
  });
}

export const open = mutation({
  args: {
    subject: v.optional(v.string()), body: v.optional(v.string()),
    priority: v.optional(v.union(v.literal("low"), v.literal("normal"), v.literal("high"))),
    context: v.optional(v.any()), attachments: v.optional(v.any()), who: v.optional(v.any()),
  },
  handler: async (ctx, a) => {
    const me = await requireTrusted(ctx);
    /* A person opens tickets as themselves; staff may open one for someone. */
    const who: Who = a.who && (await actsAsStaff(ctx, me, "support")) ? a.who : { name: me.user.name ?? "", email: me.user.email ?? "" };
    const id = await nextTicketId(ctx);
    const now = Date.now();
    const subject = (a.subject ?? "").trim() || "A question about Involets";
    await ctx.db.insert("supportTickets", {
      id, userId: me.userId, subject, status: "us", priority: a.priority ?? "normal",
      who, context: a.context ?? {}, openedAt: now, updatedAt: now, readUser: now,
    });
    await ctx.db.insert("supportMessages", {
      id: mid("g"), ticketId: id, side: "user", author: who.name ?? "", body: (a.body ?? "").trim(),
      attachments: cleanFiles(a.attachments), via: "app", at: now,
    });
    if (who.email) {
      await queueMail(ctx, {
        to: who.email.toLowerCase(), name: who.name ?? "", kind: "ticket", ref: id,
        subject: "We have your message · " + id,
        lines: [
          `Thank you for writing in. Your ticket is ${id}: “${subject}”.`,
          "You will get an email when we reply, and the thread lives in the Support app on your desk.",
        ],
        action: { label: "Open the ticket", kind: "ticket", ref: id },
      });
    }
    return { id };
  },
});

export const reply = mutation({
  args: {
    id: v.string(), side: v.union(v.literal("user"), v.literal("staff")),
    body: v.optional(v.string()), attachments: v.optional(v.any()), author: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const me = await requireTrusted(ctx);
    const t = await visible(ctx, me, a.id);
    /* Only staff speak for Involets. */
    if (a.side === "staff" && !(await actsAsStaff(ctx, me, "support"))) throw new ConvexError({ code: "forbidden", message: "That is for staff." });
    const text = (a.body ?? "").trim();
    const files = cleanFiles(a.attachments);
    if (!text && !files.length) return { id: t.id };
    const now = Date.now();
    const who = t.who as Who;
    const author = a.author || (a.side === "staff" ? STAFF_NAME : who.name ?? "");
    await ctx.db.insert("supportMessages", {
      id: mid("g"), ticketId: t.id, side: a.side, author, body: text, attachments: files, via: "app", at: now,
    });
    await ctx.db.patch(t._id, {
      status: a.side === "staff" ? "you" : "us",
      updatedAt: now,
      ...(a.side === "staff" ? { readStaff: now } : { readUser: now }),
    });
    if (a.side === "staff" && who.email) {
      await queueMail(ctx, {
        to: who.email.toLowerCase(), name: who.name ?? "", kind: "reply", ref: t.id,
        subject: "Involets replied · " + t.id,
        lines: [`${author} answered your ticket “${t.subject}”.`, text.length > 220 ? text.slice(0, 217) + "…" : text],
        action: { label: "Read the reply", kind: "ticket", ref: t.id },
      });
    }
    return { id: t.id };
  },
});

export const setStatus = mutation({
  args: { id: v.string(), status: v.union(v.literal("us"), v.literal("you"), v.literal("closed")) },
  handler: async (ctx, { id, status }) => {
    const me = await requireTrusted(ctx);
    const t = await visible(ctx, me, id);
    await ctx.db.patch(t._id, { status, updatedAt: Date.now() });
    const who = t.who as Who;
    if (status === "closed" && who.email && (await actsAsStaff(ctx, me, "support"))) {
      await queueMail(ctx, {
        to: who.email.toLowerCase(), name: who.name ?? "", kind: "ticket", ref: t.id,
        subject: "Ticket closed · " + t.id,
        lines: [`“${t.subject}” is marked as settled.`, "If it comes back, reopen the ticket and it lands straight back with us."],
        action: { label: "Open the ticket", kind: "ticket", ref: t.id },
      });
    }
  },
});

export const setPriority = mutation({
  args: { id: v.string(), priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")) },
  handler: async (ctx, { id, priority }) => {
    await requireSection(ctx, "support");
    const t = await ticketOf(ctx, id);
    if (t) await ctx.db.patch(t._id, { priority });
  },
});

export const assign = mutation({
  args: { id: v.string(), assignee: v.union(v.string(), v.null()) },
  handler: async (ctx, { id, assignee }) => {
    await requireSection(ctx, "support");
    const t = await ticketOf(ctx, id);
    if (t) await ctx.db.patch(t._id, { assignee: assignee ?? undefined });
  },
});

export const markRead = mutation({
  args: { id: v.string(), side: v.union(v.literal("user"), v.literal("staff")) },
  handler: async (ctx, { id, side }) => {
    const me = await requireTrusted(ctx);
    const t = await visible(ctx, me, id);
    if (side === "staff" && !(await actsAsStaff(ctx, me, "support"))) return;
    await ctx.db.patch(t._id, side === "staff" ? { readStaff: Date.now() } : { readUser: Date.now() });
  },
});

export const addNote = mutation({
  args: { id: v.string(), body: v.string(), author: v.optional(v.string()) },
  handler: async (ctx, { id, body, author }) => {
    const me = await requireSection(ctx, "support");
    const t = await ticketOf(ctx, id);
    if (!t || !body.trim()) return;
    await ctx.db.insert("supportNotes", {
      id: mid("n"), ticketId: t.id, author: author || me.user.name || STAFF_NAME, body: body.trim(), at: Date.now(),
    });
  },
});

/* An emailed reply, handed over by api/mail/inbound.js after it has checked
   Resend's signature. THE FROM HEADER IS NOT AN IDENTITY: it only ever
   narrows — the reply must name a thread (support+T-1050@…) AND come from
   that thread's requester, or it is recorded and dropped where staff can see
   it. Keyed on the delivery's id, so a retry files it once. */
export const ingestInbound = internalMutation({
  args: { messageId: v.string(), from: v.string(), subject: v.string(), body: v.string(), ticket: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const seen = await ctx.db.query("inboundMail").withIndex("by_message", (q) => q.eq("messageId", a.messageId)).first();
    if (seen) return { outcome: seen.outcome, duplicate: true };
    const from = a.from.trim().toLowerCase();
    const body = a.body.trim();
    const now = Date.now();
    const log = (outcome: string, ticketId?: string) =>
      ctx.db.insert("inboundMail", { messageId: a.messageId, ticketId, from, subject: a.subject.slice(0, 300), outcome, at: now });
    if (!body) { await log("empty"); return { outcome: "empty" }; }
    const t = a.ticket ? await ticketOf(ctx, a.ticket) : null;
    const owner = String((t?.who as Who | undefined)?.email ?? "").toLowerCase();
    if (!t || !from || owner !== from) {
      const outcome = t ? "wrong-sender" : "no-thread";
      await log(outcome, t?.id);
      return { outcome };
    }
    await ctx.db.insert("supportMessages", {
      id: mid("g-in-"), ticketId: t.id, side: "user", author: (t.who as Who).name || from, body, attachments: [], via: "email", at: now,
    });
    /* Somebody writing back is the definition of not finished: a closed
       ticket reopens, and staff's read mark stays put so the bell counts it. */
    await ctx.db.patch(t._id, { status: "us", updatedAt: now, readUser: now });
    await log("filed", t.id);
    return { outcome: "filed", ticket: t.id };
  },
});

/* THE SUPPORT PAGE, SIGNED OUT. Somebody who cannot get into their desk
   still has to be able to ask for help, so involets.com/support files a
   ticket without a session, through api/support.js and the deployment key.

   What makes that safe to leave open:
   - the address is only what the person typed, so the ticket is never
     joined to an account (that would let anyone write into somebody else's
     Support app as them) and says so in its context for staff;
   - at most three tickets an hour per address and five per connection,
     counted in `counters`, so the form cannot be used to flood the queue;
   - the acknowledgement does not repeat anything the person typed, so it
     cannot be used to send somebody else a message of your choosing. */
const PUBLIC_PER_EMAIL = 3;
const PUBLIC_PER_ORIGIN = 5;

async function spend(ctx: MutationCtx, name: string, limit: number) {
  const c = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", name)).first();
  const value = (c?.value ?? 0) + 1;
  if (value > limit) {
    throw new ConvexError({ code: "rate", message: "That is a lot of messages in one hour. Try again a little later." });
  }
  if (c) await ctx.db.patch(c._id, { value });
  else await ctx.db.insert("counters", { name, value });
}

export const openPublic = internalMutation({
  args: {
    email: v.string(), name: v.optional(v.string()),
    subject: v.string(), body: v.string(),
    topic: v.optional(v.string()), origin: v.optional(v.string()),
  },
  handler: async (ctx, a) => {
    const email = a.email.trim().toLowerCase().slice(0, 200);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new ConvexError({ code: "bad-email", message: "That does not look like an email address." });
    }
    const subject = a.subject.trim().slice(0, 200) || "A question about Involets";
    const body = a.body.trim().slice(0, 8000);
    if (!body) throw new ConvexError({ code: "empty", message: "Say what happened, and we will take it from there." });

    const hour = Math.floor(Date.now() / 3600000);
    await spend(ctx, `public-mail:${email}:${hour}`, PUBLIC_PER_EMAIL);
    if (a.origin) await spend(ctx, `public-origin:${a.origin}:${hour}`, PUBLIC_PER_ORIGIN);

    const name = (a.name ?? "").trim().slice(0, 120) || email.split("@")[0];
    const id = await nextTicketId(ctx);
    const now = Date.now();
    await ctx.db.insert("supportTickets", {
      id, subject, status: "us", priority: "normal",
      who: { name, email },
      context: { app: "Support page" + (a.topic ? " · " + a.topic.slice(0, 60) : ""), source: "support page, not signed in", verified: false },
      openedAt: now, updatedAt: now, readUser: now,
    });
    await ctx.db.insert("supportMessages", {
      id: mid("g"), ticketId: id, side: "user", author: name, body, attachments: [], via: "web", at: now,
    });
    /* no name either: "Hello <first word>," would carry a word of the
       sender's choosing to an address that may not be theirs */
    await queueMail(ctx, {
      to: email, name: "", kind: "ticket", ref: id,
      subject: "We have your message · " + id,
      lines: [
        `Thank you for writing in. Your ticket number is ${id}.`,
        "A person will answer by email, usually within a working day. Reply to this message to add anything.",
      ],
    });
    return { id };
  },
});
