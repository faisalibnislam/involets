/* The move from Supabase: the landing side.
 *
 * Internal only — nothing here is callable from a browser. scripts/
 * move-from-supabase.mjs reads the old project and calls these with the
 * deployment's admin key.
 *
 * Every import is keyed on the Supabase id it came from (`legacyId`, and
 * the app's own ids per account), so running the move twice updates what
 * the first run wrote instead of doubling it. That is what makes a rehearsal
 * followed by the real thing safe: the second run only has to carry over
 * what changed in between.
 */
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { role } from "./schema";

/* One account: the user, their password sign-in, and their profile.
   `passwordHash` is auth.users.encrypted_password — bcrypt, which
   convex/auth.ts checks as it is, so the password keeps working. */
export const importAccount = internalMutation({
  args: {
    legacyId: v.string(),
    email: v.string(),
    name: v.string(),
    passwordHash: v.optional(v.string()),
    emailConfirmedAt: v.optional(v.number()),
    createdAt: v.optional(v.number()),
    role: v.optional(role),
    avatar: v.optional(v.string()),
    avatarPhoto: v.optional(v.string()),
    twofaResetAt: v.optional(v.number()),
    onboardedAt: v.optional(v.number()),
    rootOwner: v.optional(v.boolean()),
    sections: v.optional(v.array(v.string())),
  },
  handler: async (ctx, a) => {
    const email = a.email.trim().toLowerCase();
    const fields = {
      email,
      name: a.name,
      emailVerificationTime: a.emailConfirmedAt,
      role: a.role ?? "user",
      avatar: a.avatar,
      avatarPhoto: a.avatarPhoto,
      twofaResetAt: a.twofaResetAt,
      onboardedAt: a.onboardedAt,
      rootOwner: a.rootOwner,
      sections: a.sections,
      createdAt: a.createdAt ?? Date.now(),
      legacyId: a.legacyId,
    };
    const existing = await ctx.db
      .query("users")
      .withIndex("legacyId", (q) => q.eq("legacyId", a.legacyId))
      .first();
    const userId = existing ? existing._id : await ctx.db.insert("users", fields);
    if (existing) await ctx.db.patch(userId, fields);

    if (a.passwordHash) {
      const account = await ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
        .first();
      const record = {
        userId,
        provider: "password",
        providerAccountId: email,
        secret: a.passwordHash,
        emailVerified: a.emailConfirmedAt ? email : undefined,
      };
      if (account) await ctx.db.patch(account._id, record);
      else await ctx.db.insert("authAccounts", record);
    }
    return userId;
  },
});

/* ------------------------------------------------ everything else */

async function userFor(ctx: MutationCtx, legacyUserId: string): Promise<Id<"users">> {
  const u = await ctx.db.query("users").withIndex("legacyId", (q) => q.eq("legacyId", legacyUserId)).first();
  if (!u) throw new Error("import the account first: " + legacyUserId);
  return u._id;
}

type Owned = "clients" | "projects" | "entries" | "invoices" | "trash";

async function upsertOwned(ctx: MutationCtx, table: Owned, userId: Id<"users">, row: Record<string, unknown> & { id: string }) {
  const found = await ctx.db
    .query(table)
    .withIndex("by_user_id", (q) => q.eq("userId", userId).eq("id", row.id))
    .first();
  const doc = { ...row, userId } as never;
  if (found) await ctx.db.replace(found._id, doc);
  else await ctx.db.insert(table, doc);
}

/* One account's work, in whatever slices the script sends: every field is
   optional so a large account can arrive in several calls. Rows arrive in
   the Convex shape already — the script does the renaming — and carry the
   app's own ids, which is what makes a second run an update. */
export const importUserData = internalMutation({
  args: {
    legacyUserId: v.string(),
    business: v.optional(v.any()),
    clients: v.optional(v.array(v.any())),
    projects: v.optional(v.array(v.any())),
    entries: v.optional(v.array(v.any())),
    invoices: v.optional(v.array(v.any())),
    trash: v.optional(v.array(v.any())),
    desktopState: v.optional(v.any()),
    storeMeta: v.optional(v.any()),
    factor: v.optional(v.object({ secret: v.string(), createdAt: v.number(), verifiedAt: v.number() })),
    recoveryCodes: v.optional(v.array(v.object({ codeHash: v.string(), usedAt: v.optional(v.number()), createdAt: v.number() }))),
    deviceTrust: v.optional(v.array(v.object({ deviceId: v.string(), trustedUntil: v.number() }))),
    countries: v.optional(v.array(v.object({ countryCode: v.string(), lastSeen: v.number() }))),
  },
  handler: async (ctx, a) => {
    const userId = await userFor(ctx, a.legacyUserId);
    const n: Record<string, number> = {};
    for (const table of ["clients", "projects", "entries", "invoices", "trash"] as const) {
      for (const row of a[table] ?? []) await upsertOwned(ctx, table, userId, row);
      n[table] = (a[table] ?? []).length;
    }
    if (a.business) {
      const found = await ctx.db.query("businessSettings").withIndex("by_user", (q) => q.eq("userId", userId)).first();
      const doc = { ...a.business, userId };
      if (found) await ctx.db.replace(found._id, doc);
      else await ctx.db.insert("businessSettings", doc);
    }
    for (const [table, blob] of [["desktopState", a.desktopState], ["storeMeta", a.storeMeta]] as const) {
      if (!blob) continue;
      const found = await ctx.db.query(table).withIndex("by_user", (q) => q.eq("userId", userId)).first();
      const doc = table === "desktopState"
        ? { userId, state: blob.state, updatedAt: blob.updatedAt }
        : { userId, meta: blob.meta, updatedAt: blob.updatedAt };
      if (found) await ctx.db.replace(found._id, doc as never);
      else await ctx.db.insert(table, doc as never);
    }
    /* The authenticator comes across as it is, so the app on the phone goes
       on working; the recovery codes as their hashes. */
    if (a.factor) {
      const old = await ctx.db.query("mfaFactors").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
      for (const f of old) await ctx.db.delete(f._id);
      await ctx.db.insert("mfaFactors", { userId, secret: a.factor.secret, status: "verified", createdAt: a.factor.createdAt, verifiedAt: a.factor.verifiedAt });
      await ctx.db.patch(userId, { twofaOn: true, twofaSince: a.factor.verifiedAt });
    }
    if (a.recoveryCodes) {
      const old = await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
      for (const r of old) await ctx.db.delete(r._id);
      for (const r of a.recoveryCodes) await ctx.db.insert("recoveryCodes", { userId, ...r });
    }
    for (const d of a.deviceTrust ?? []) {
      const found = await ctx.db.query("deviceTrust").withIndex("by_user_device", (q) => q.eq("userId", userId).eq("deviceId", d.deviceId)).first();
      if (found) await ctx.db.patch(found._id, { trustedUntil: d.trustedUntil });
      else await ctx.db.insert("deviceTrust", { userId, ...d });
    }
    for (const c of a.countries ?? []) {
      const found = await ctx.db.query("countrySeen").withIndex("by_user_country", (q) => q.eq("userId", userId).eq("countryCode", c.countryCode)).first();
      if (found) await ctx.db.patch(found._id, { lastSeen: Math.max(found.lastSeen, c.lastSeen) });
      else await ctx.db.insert("countrySeen", { userId, ...c });
    }
    return n;
  },
});

/* Tickets name their requester by Supabase id; everything else is keyed on
   its own text id. */
export const importSupport = internalMutation({
  args: { tickets: v.array(v.any()), messages: v.array(v.any()), notes: v.array(v.any()) },
  handler: async (ctx, { tickets, messages, notes }) => {
    for (const t of tickets) {
      const userId = t.legacyUserId
        ? (await ctx.db.query("users").withIndex("legacyId", (q) => q.eq("legacyId", t.legacyUserId)).first())?._id
        : undefined;
      const { legacyUserId: _l, ...row } = t;
      const found = await ctx.db.query("supportTickets").withIndex("by_ticket", (q) => q.eq("id", row.id)).first();
      const doc = { ...row, userId };
      if (found) await ctx.db.replace(found._id, doc);
      else await ctx.db.insert("supportTickets", doc);
    }
    for (const m of messages) {
      const found = await ctx.db.query("supportMessages").withIndex("by_message", (q) => q.eq("id", m.id)).first();
      if (found) await ctx.db.replace(found._id, m);
      else await ctx.db.insert("supportMessages", m);
    }
    for (const n of notes) {
      const found = await ctx.db.query("supportNotes").withIndex("by_note", (q) => q.eq("id", n.id)).first();
      if (found) await ctx.db.replace(found._id, n);
      else await ctx.db.insert("supportNotes", n);
    }
    return { tickets: tickets.length, messages: messages.length, notes: notes.length };
  },
});

export const importMail = internalMutation({
  args: { rows: v.array(v.any()) },
  handler: async (ctx, { rows }) => {
    for (const r of rows) {
      const userId = r.legacyUserId
        ? (await ctx.db.query("users").withIndex("legacyId", (q) => q.eq("legacyId", r.legacyUserId)).first())?._id
        : undefined;
      const { legacyUserId: _l, ...row } = r;
      const found = await ctx.db.query("mailLog").withIndex("legacyId", (q) => q.eq("legacyId", row.legacyId)).first();
      const doc = { ...row, userId };
      if (found) await ctx.db.replace(found._id, doc);
      else await ctx.db.insert("mailLog", doc);
    }
    return rows.length;
  },
});

export const importConsole = internalMutation({
  args: {
    inbound: v.array(v.any()), announcements: v.array(v.any()), flags: v.array(v.any()), audit: v.array(v.any()),
    ticketSeq: v.optional(v.number()),
  },
  handler: async (ctx, a) => {
    for (const r of a.inbound) {
      const found = await ctx.db.query("inboundMail").withIndex("by_message", (q) => q.eq("messageId", r.messageId)).first();
      if (found) await ctx.db.replace(found._id, r);
      else await ctx.db.insert("inboundMail", r);
    }
    for (const r of a.announcements) {
      const found = await ctx.db.query("announcements").withIndex("legacyId", (q) => q.eq("legacyId", r.legacyId)).first();
      if (found) await ctx.db.replace(found._id, r);
      else await ctx.db.insert("announcements", r);
    }
    for (const r of a.flags) {
      const found = await ctx.db.query("featureFlags").withIndex("by_key", (q) => q.eq("key", r.key)).first();
      if (found) await ctx.db.replace(found._id, r);
      else await ctx.db.insert("featureFlags", r);
    }
    for (const r of a.audit) {
      const found = await ctx.db.query("auditLog").withIndex("legacyId", (q) => q.eq("legacyId", r.legacyId)).first();
      if (found) await ctx.db.replace(found._id, r);
      else await ctx.db.insert("auditLog", r);
    }
    /* The next ticket must never reuse a number already quoted to somebody. */
    if (a.ticketSeq !== undefined) {
      const c = await ctx.db.query("counters").withIndex("by_name", (q) => q.eq("name", "ticket")).first();
      const value = Math.max(a.ticketSeq, c?.value ?? 0);
      if (c) await ctx.db.patch(c._id, { value });
      else await ctx.db.insert("counters", { name: "ticket", value });
    }
    return { inbound: a.inbound.length, announcements: a.announcements.length, flags: a.flags.length, audit: a.audit.length };
  },
});

/* What arrived, per account — the script compares these with what it sent. */
export const counts = internalQuery({
  args: { legacyUserId: v.string() },
  handler: async (ctx, { legacyUserId }) => {
    const u = await ctx.db.query("users").withIndex("legacyId", (q) => q.eq("legacyId", legacyUserId)).first();
    if (!u) return null;
    const count = async (t: Owned) => (await ctx.db.query(t).withIndex("by_user", (q) => q.eq("userId", u._id)).collect()).length;
    return {
      clients: await count("clients"), projects: await count("projects"), entries: await count("entries"),
      invoices: await count("invoices"), trash: await count("trash"),
      factor: !!(await ctx.db.query("mfaFactors").withIndex("by_user", (q) => q.eq("userId", u._id)).first()),
      recoveryCodes: (await ctx.db.query("recoveryCodes").withIndex("by_user", (q) => q.eq("userId", u._id)).collect()).length,
    };
  },
});
