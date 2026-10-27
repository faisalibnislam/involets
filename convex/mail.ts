/* The outbox: every message Involets sends, recorded before it is sent.
 *
 * The rule that makes `send` safe to expose (api/mail/send.js, unchanged):
 * a signed-in person may send to their own address and nobody else's; staff
 * may also write to the requester on a ticket they name. Without it an
 * account would be a free relay from a verified domain.
 *
 * A message is recorded first and delivered by an internal action, so one
 * that fails is visible in Emails → Outbox rather than silently missing.
 * Its row id is the idempotency key Resend sees: a retry sends once.
 */
import { v, ConvexError } from "convex/values";
import { query, mutation, action, internalQuery, internalMutation, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { requireUser, isTrusted, actsAsStaff } from "./lib/access";
import { getAuthUserId } from "@convex-dev/auth/server";
import { LIMITS } from "./lib/limits";
import { render, plain } from "../api/_lib/email.js";

const KINDS = ["ticket", "reply", "security", "notice"] as const;
const kind = v.union(v.literal("verify"), v.literal("ticket"), v.literal("reply"), v.literal("security"), v.literal("notice"));

/* support+T-1050@… — the + is ignored for delivery and comes back on the
   envelope, which is how an emailed reply names its own thread. */
function replyTo(ref?: string): string {
  const base = process.env.MAIL_REPLY_TO || "support@involets.com";
  if (!ref) return base;
  const at = base.lastIndexOf("@");
  const tag = String(ref).replace(/[^A-Za-z0-9-]/g, "");
  if (at < 1 || !tag) return base;
  return `${base.slice(0, at)}+${tag}${base.slice(at)}`;
}

function sanitiseAction(a: unknown) {
  if (!a || typeof a !== "object") return undefined;
  const o = a as Record<string, unknown>;
  const label = String(o.label ?? "").slice(0, 60);
  if (!label) return undefined;
  const out: Record<string, string> = { label };
  if (o.kind) out.kind = String(o.kind).slice(0, 20);
  if (o.ref) out.ref = String(o.ref).slice(0, 40);
  return out;
}

type Outgoing = {
  to: string; name: string; subject: string; kind: "verify" | "ticket" | "reply" | "security" | "notice";
  lines: string[]; action?: unknown; ref?: string;
};

/* Whose inbox a message lands in is decided from the address, here, never
   from the request. */
async function recordMail(ctx: MutationCtx, m: Outgoing): Promise<Id<"mailLog">> {
  const owner = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", m.to)).first();
  return await ctx.db.insert("mailLog", {
    userId: owner?._id, to: m.to, name: m.name, subject: m.subject, kind: m.kind,
    lines: m.lines, action: m.action, ref: m.ref, status: "queued", read: false, sentAt: Date.now(),
  });
}

const outgoing = {
  to: v.string(), name: v.string(), subject: v.string(), kind,
  lines: v.array(v.string()), action: v.optional(v.any()), ref: v.optional(v.string()),
};

export const record = internalMutation({
  args: outgoing,
  handler: async (ctx, m) => recordMail(ctx, m),
});

export const mark = internalMutation({
  args: { id: v.id("mailLog"), status: v.union(v.literal("sent"), v.literal("failed")), providerId: v.optional(v.string()), error: v.optional(v.string()) },
  handler: async (ctx, { id, ...patch }) => {
    await ctx.db.patch(id, patch);
  },
});

export const row = internalQuery({
  args: { id: v.id("mailLog") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const deliver = internalAction({
  args: { id: v.id("mailLog") },
  handler: async (ctx, { id }) => {
    const m = await ctx.runQuery(internal.mail.row, { id });
    if (!m || m.status !== "queued") return;
    const key = process.env.RESEND_API_KEY;
    if (!key) {
      console.log(`[local] mail to ${m.to}: ${m.subject}`);
      await ctx.runMutation(internal.mail.mark, { id, status: "sent", providerId: "local" });
      return;
    }
    /* Staging shares the domain; every recipient becomes Resend's test sink,
       with the intended one kept in the subject. */
    const staging = process.env.INVOLETS_ENV === "staging";
    const appUrl = process.env.APP_URL || "https://www.involets.com";
    const payload = { subject: m.subject, name: m.name, lines: m.lines as string[], action: m.action ?? null, appUrl };
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "content-type": "application/json", "Idempotency-Key": id },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || "Involets <notifications@involets.com>",
          to: [staging ? "delivered@resend.dev" : m.to],
          reply_to: replyTo(m.ref),
          subject: staging ? `[staging → ${m.to}] ${m.subject}` : m.subject,
          html: render(payload),
          text: plain(payload),
          tags: [{ name: "kind", value: m.kind }, { name: "env", value: staging ? "staging" : "production" }],
        }),
      });
      const out = (await r.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!r.ok) await ctx.runMutation(internal.mail.mark, { id, status: "failed", error: out.message || `Resend ${r.status}` });
      else await ctx.runMutation(internal.mail.mark, { id, status: "sent", providerId: out.id });
    } catch (e) {
      await ctx.runMutation(internal.mail.mark, { id, status: "failed", error: String((e as Error).message || e) });
    }
  },
});

/* Record, then schedule delivery — for the functions in this folder that
   send on the server's own account (support notifications). Exported as a
   helper because a mutation cannot call another mutation. */
export async function queueMail(ctx: MutationCtx, m: Outgoing): Promise<Id<"mailLog">> {
  const id = await recordMail(ctx, m);
  await ctx.scheduler.runAfter(0, internal.mail.deliver, { id });
  return id;
}

/* May the caller write to this address? */
export const allowed = internalQuery({
  args: { to: v.string(), ref: v.optional(v.string()) },
  handler: async (ctx, { to, ref }) => {
    const who = await requireUser(ctx);
    if (to === (who.user.email ?? "").toLowerCase()) return true;
    /* staff writing to a ticket's requester: a session that has passed its
       code, on an account that still has two-factor and the Support queue */
    if (ref && (await isTrusted(ctx, who)) && (await actsAsStaff(ctx, who, "support"))) {
      const t = await ctx.db.query("supportTickets").withIndex("by_ticket", (q) => q.eq("id", ref)).first();
      return String((t?.who as { email?: string } | undefined)?.email ?? "").toLowerCase() === to;
    }
    return false;
  },
});

/* IVMAIL.send, with a delivery behind it — the desk's argument shape. */
export const send = action({
  args: {
    to: v.string(), name: v.optional(v.string()), subject: v.string(), kind: v.optional(v.string()),
    lines: v.optional(v.array(v.string())), action: v.optional(v.any()), ref: v.optional(v.string()),
  },
  handler: async (ctx, a): Promise<{ id: Id<"mailLog">; status: string }> => {
    const to = a.to.trim().toLowerCase();
    const k = a.kind ?? "notice";
    if (!to || !a.subject.trim()) throw new ConvexError("A recipient and a subject are required");
    if (k === "verify") throw new ConvexError("Verification email is sent by sign-in, not this function");
    if (!(KINDS as readonly string[]).includes(k)) throw new ConvexError("Unknown kind");
    if (!(await ctx.runQuery(internal.mail.allowed, { to, ref: a.ref }))) {
      throw new ConvexError({ code: "forbidden", message: "You can only send to your own address" });
    }
    const sender = await getAuthUserId(ctx);
    await ctx.runMutation(internal.limits.spend, { name: `mail:${sender}`, limit: LIMITS.mail });
    const id: Id<"mailLog"> = await ctx.runMutation(internal.mail.record, {
      to, name: a.name ?? "", subject: a.subject.trim(), kind: k as (typeof KINDS)[number],
      lines: (a.lines ?? []).slice(0, 20).map(String), action: sanitiseAction(a.action), ref: a.ref,
    });
    await ctx.runAction(internal.mail.deliver, { id });
    const after = await ctx.runQuery(internal.mail.row, { id });
    return { id, status: after?.status ?? "queued" };
  },
});

/* The person's inbox preview (Support → Emails), or, for staff, the outbox:
   every customer's mail, so only for a staff session that has passed its
   code, on an account with two-factor on and the Email or Support section.
   Anyone else asking for everything gets their own inbox, as before; a
   session still waiting for a code sees an empty one. */
export const list = query({
  args: { all: v.optional(v.boolean()) },
  handler: async (ctx, { all: asked }) => {
    const who = await requireUser(ctx);
    if (!(await isTrusted(ctx, who))) return [];
    const all = !!asked && ((await actsAsStaff(ctx, who, "emails")) || (await actsAsStaff(ctx, who, "support")));
    const rows = all
      ? await ctx.db.query("mailLog").order("desc").take(500)
      : await ctx.db.query("mailLog").withIndex("by_user", (q) => q.eq("userId", who.userId)).order("desc").take(500);
    return rows.map(({ _creationTime, legacyId, userId, ...m }) => m);
  },
});

export const markRead = mutation({
  args: { id: v.id("mailLog") },
  handler: async (ctx, { id }) => {
    const who = await requireUser(ctx);
    const m = await ctx.db.get(id);
    if (m && m.userId === who.userId) await ctx.db.patch(id, { read: true });
  },
});
