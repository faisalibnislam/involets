/* Carry an export of Supabase (scripts/supabase-export.sql) into Convex.
 *
 *   node scripts/move-from-supabase.mjs supabase-export.json            local deployment
 *   CONVEX_URL=… CONVEX_DEPLOY_KEY=… node scripts/move-from-supabase.mjs supabase-export.json
 *
 * Safe to run more than once: every import is keyed on the Supabase id, so a
 * rehearsal followed by the real move updates rather than doubles. It ends by
 * comparing, account by account, what arrived with what was sent, and exits
 * with an error if anything differs.
 *
 * It prints counts and never the rows: the export holds every password hash
 * and authenticator secret.
 */
import fs from "node:fs";
import { ConvexHttpClient } from "convex/browser";

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/move-from-supabase.mjs <export.json>");
  process.exit(2);
}
let url = process.env.CONVEX_URL;
let key = process.env.CONVEX_DEPLOY_KEY || process.env.CONVEX_ADMIN_KEY;
if (!url || !key) {
  /* The local deployment `npx convex dev` runs, when nothing else is named. */
  const local = JSON.parse(fs.readFileSync(".convex/local/default/config.json", "utf8"));
  url = url || `http://127.0.0.1:${local.ports.cloud}`;
  key = key || local.adminKey;
}
const convex = new ConvexHttpClient(url);
convex.setAdminAuth(key);

/* psql -At writes the document itself; the SQL editor's download wraps it
   as [{ "json_build_object": { … } }]. Either is accepted. */
const raw = JSON.parse(fs.readFileSync(file, "utf8"));
const first = Array.isArray(raw) ? raw[0] : raw;
const x = (first && first.json_build_object) || first || {};
if (!Array.isArray(x.users) || x.users.length === 0) {
  console.error("That export has no accounts in it — is it the right file?");
  process.exit(2);
}

/* ------------------------------------------------------------ shaping */

/* Convex has no null in an optional field — an absent value is absent. */
function clean(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined) out[k] = v;
  return out;
}
const ms = (v) => (v ? Date.parse(v) : undefined);
const num = (v) => (v === null || v === undefined ? 0 : Number(v));
const day = (v) => (v ? String(v).slice(0, 10) : undefined);
const byUser = (rows) => {
  const m = new Map();
  for (const r of rows || []) {
    if (!m.has(r.user_id)) m.set(r.user_id, []);
    m.get(r.user_id).push(r);
  }
  return m;
};
const ROLES = ["user", "staff", "support", "admin", "owner"];

const profiles = new Map((x.profiles || []).map((p) => [p.id, p]));
const account = (u) => {
  const p = profiles.get(u.id) || {};
  return clean({
    legacyId: u.id,
    email: u.email || p.email || "",
    name: p.name || u.metaName || "",
    passwordHash: u.passwordHash || undefined,
    emailConfirmedAt: ms(u.emailConfirmedAt),
    createdAt: ms(u.createdAt),
    role: ROLES.includes(p.role) ? p.role : "user",
    avatar: p.avatar,
    avatarPhoto: p.avatar_photo,
    twofaResetAt: ms(p.twofa_reset_at),
    onboardedAt: ms(p.onboarded_at),
    rootOwner: p.root_owner || undefined,
    sections: p.sections || undefined,
  });
};
const business = (b) => clean({
  name: b.name || "", ownerName: b.owner_name || "", occupation: b.occupation || "",
  contactName: b.contact_name || "", contactTitle: b.contact_title || "",
  address: b.address || "", email: b.email || "", phone: b.phone || "",
  accent: b.accent || "#4F5CB2", currency: b.currency || "$", currencyCode: b.currency_code || undefined,
  taxLabel: b.tax_label || "VAT", taxRate: num(b.tax_rate), payment: b.payment || "", footer: b.footer || "",
  timeZone: b.time_zone || "", invoicePrefix: b.invoice_prefix || "INV-",
  invoiceNext: Math.max(1, parseInt(b.invoice_next, 10) || 1), paymentTerms: b.payment_terms || "14 days",
  updatedAt: ms(b.updated_at) || Date.now(),
});
const client = (c) => clean({ id: c.id, name: c.name || "", contact: c.contact || "", email: c.email || "", address: c.address || "", createdAt: ms(c.created_at) });
const project = (p) => clean({
  id: p.id, name: p.name || "", clientId: p.client_id, tint: p.tint || "sky", model: p.model === "fixed" ? "fixed" : "hourly",
  rate: num(p.rate), price: num(p.price), billed: num(p.billed), billedMinutes: num(p.billed_minutes),
  historyMinutes: num(p.history_minutes), archived: !!p.archived, createdAt: ms(p.created_at),
});
const entry = (e) => clean({
  id: e.id, projectId: e.project_id, description: e.description || "", day: e.day || day(e.entry_date) || "today",
  entryDate: day(e.entry_date), startTime: e.start_time || "", minutes: num(e.minutes), billable: e.billable !== false,
  billed: !!e.billed, running: !!e.running, startedAt: e.running ? ms(e.started_at) : undefined, note: e.note,
  share: !!e.share, createdAt: ms(e.created_at),
});
const invoice = (i) => clean({
  id: i.id, clientId: i.client_id, projectId: i.project_id, project: i.project || "", status: i.status || "draft",
  currency: i.currency || "USD", issued: day(i.issued), due: day(i.due), amount: num(i.amount), subtotal: num(i.subtotal),
  tax: num(i.tax), total: num(i.total), lines: i.lines || [], pay: i.pay || [], paidAt: ms(i.paid_at), sentAt: ms(i.sent_at),
  entryIds: Array.isArray(i.entry_ids) ? i.entry_ids : [], posted: i.posted, createdAt: ms(i.created_at),
});
const trashItem = (t) => ({ id: t.id, kind: t.kind || "project", payload: t.payload || {}, removedAt: ms(t.removed_at) || Date.now() });

/* ------------------------------------------------------------ moving */

const sent = {};
const call = (fn, args) => convex.mutation(fn, args);
const users = x.users || [];
const factors = new Map((x.factors || []).map((f) => [f.userId, f]));
const perUser = {
  business: new Map((x.business_settings || []).map((b) => [b.user_id, b])),
  clients: byUser(x.clients), projects: byUser(x.projects), entries: byUser(x.entries),
  invoices: byUser(x.invoices), trash: byUser(x.trash),
  desk: new Map((x.desktop_state || []).map((d) => [d.user_id, d])),
  meta: new Map((x.store_meta || []).map((d) => [d.user_id, d])),
  codes: byUser(x.recovery_codes), trust: byUser(x.device_trust),
  countries: (() => { const m = new Map(); for (const c of x.countries || []) { if (!m.has(c.userId)) m.set(c.userId, []); m.get(c.userId).push(c); } return m; })(),
};

let factorless = 0;
for (const u of users) {
  await call("migrate:importAccount", account(u));
  const id = u.id;
  const rows = {
    clients: (perUser.clients.get(id) || []).map(client),
    projects: (perUser.projects.get(id) || []).map(project),
    entries: (perUser.entries.get(id) || []).map(entry),
    invoices: (perUser.invoices.get(id) || []).map(invoice),
    trash: (perUser.trash.get(id) || []).map(trashItem),
  };
  sent[id] = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.length]));

  const f = factors.get(id);
  /* A secret that did not come out readable cannot be carried; that account
     is asked to set its authenticator up again, as after 0029. */
  const factor = f && /^[A-Z2-7]+=*$/i.test(String(f.secret || "")) ? { secret: String(f.secret).toUpperCase().replace(/=+$/, ""), createdAt: ms(f.createdAt), verifiedAt: ms(f.updatedAt) || ms(f.createdAt) } : undefined;
  if (f && !factor) factorless += 1;
  sent[id].factor = !!factor;

  const b = perUser.business.get(id);
  const d = perUser.desk.get(id);
  const m = perUser.meta.get(id);
  const codes = (perUser.codes.get(id) || []).map((r) => clean({ codeHash: r.code_hash, usedAt: ms(r.used_at), createdAt: ms(r.created_at) || Date.now() }));
  sent[id].recoveryCodes = codes.length;
  await call("migrate:importUserData", clean({
    legacyUserId: id,
    business: b ? business(b) : undefined,
    clients: rows.clients, projects: rows.projects, invoices: rows.invoices, trash: rows.trash,
    desktopState: d ? { state: d.state || {}, updatedAt: ms(d.updated_at) || Date.now() } : undefined,
    storeMeta: m ? { meta: m.meta || {}, updatedAt: ms(m.updated_at) || Date.now() } : undefined,
    factor,
    recoveryCodes: codes,
    deviceTrust: (perUser.trust.get(id) || []).map((t) => ({ deviceId: t.device_id, trustedUntil: ms(t.trusted_until) })),
    countries: (perUser.countries.get(id) || []).map((c) => ({ countryCode: c.countryCode, lastSeen: ms(c.lastSeen) })),
  }));
  /* Entries in slices: one mutation writes a bounded number of documents. */
  for (let i = 0; i < rows.entries.length; i += 400) {
    await call("migrate:importUserData", { legacyUserId: id, entries: rows.entries.slice(i, i + 400) });
  }
  if (f && !factor) await call("migrate:importAccount", { ...account(u), twofaResetAt: Date.now() });
}

await call("migrate:importSupport", {
  tickets: (x.support_tickets || []).map((t) => clean({
    id: t.id, legacyUserId: t.user_id, subject: t.subject || "", status: t.status || "us", priority: t.priority || "normal",
    assignee: t.assignee, who: t.who || {}, context: t.context || {}, openedAt: ms(t.opened_at) || Date.now(),
    updatedAt: ms(t.updated_at) || Date.now(), readUser: ms(t.read_user), readStaff: ms(t.read_staff),
  })),
  messages: (x.support_messages || []).map((m) => clean({
    id: m.id, ticketId: m.ticket_id, side: m.side === "staff" ? "staff" : "user", author: m.author || "", body: m.body || "",
    attachments: m.attachments || [], via: m.via || "app", at: ms(m.at) || Date.now(),
  })),
  notes: (x.support_notes || []).map((n) => clean({ id: n.id, ticketId: n.ticket_id, author: n.author || "", body: n.body || "", at: ms(n.at) || Date.now() })),
});
const mail = (x.mail_log || []).map((r) => clean({
  legacyId: r.id, legacyUserId: r.user_id, to: r.to_address, name: r.name || "", subject: r.subject, kind: r.kind || "notice",
  lines: r.lines || [], action: r.action, ref: r.ref, providerId: r.provider_id, status: r.status || "sent", error: r.error,
  read: !!r.read, sentAt: ms(r.sent_at) || Date.now(),
}));
for (let i = 0; i < mail.length; i += 300) await call("migrate:importMail", { rows: mail.slice(i, i + 300) });
await call("migrate:importConsole", clean({
  inbound: (x.inbound_mail || []).map((r) => clean({ messageId: r.message_id, ticketId: r.ticket_id, from: r.from_address || "", subject: r.subject || "", outcome: r.outcome, at: ms(r.at) || Date.now() })),
  announcements: (x.announcements || []).map((a) => ({ legacyId: a.id, title: a.title, body: a.body || "", audience: a.audience || "Everyone", postedAt: ms(a.posted_at) || Date.now(), postedBy: a.posted_by || "", live: !!a.live })),
  flags: (x.feature_flags || []).map((f) => clean({ key: f.key, label: f.label, description: f.description || "", state: f.state || "off", pct: num(f.pct), updatedAt: ms(f.updated_at) || Date.now(), updatedBy: f.updated_by })),
  audit: (x.audit_log || []).map((a) => clean({ legacyId: a.id, at: ms(a.at) || Date.now(), actor: a.actor || "", actorRole: a.actor_role || "admin", icon: a.icon || "scroll-text", what: a.what, target: a.target })),
  ticketSeq: x.ticketSeq ? Number(x.ticketSeq) : undefined,
}));

/* ------------------------------------------------------------ checking */

let bad = 0;
for (const u of users) {
  const got = await convex.query("migrate:counts", { legacyUserId: u.id });
  const want = sent[u.id];
  const diff = Object.keys(want).filter((k) => (k === "factor" ? !!got?.[k] !== want[k] : got?.[k] !== want[k]));
  if (diff.length) {
    bad += 1;
    console.log(`MISMATCH ${u.email}: ` + diff.map((k) => `${k} sent ${want[k]}, found ${got?.[k]}`).join("; "));
  }
}
const total = (k) => Object.values(sent).reduce((s, r) => s + (typeof r[k] === "number" ? r[k] : r[k] ? 1 : 0), 0);
console.log(`accounts ${users.length} · clients ${total("clients")} · projects ${total("projects")} · entries ${total("entries")} · invoices ${total("invoices")} · trash ${total("trash")}`);
console.log(`authenticators carried ${total("factor")}${factorless ? ` · ${factorless} unreadable, asked to set up again` : ""} · recovery codes ${total("recoveryCodes")}`);
console.log(`tickets ${(x.support_tickets || []).length} · messages ${(x.support_messages || []).length} · mail ${mail.length}`);
console.log(bad ? `${bad} account(s) did not match — see above.` : "Every account matches what was sent.");
process.exit(bad ? 1 : 0);
