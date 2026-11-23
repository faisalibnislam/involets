/* A throwaway account with something on it, on a LOCAL backend only, for
 * trying the Android app on an emulator:
 *
 *   node android-native/scripts/seed-local.mjs [site] [convex-log]
 *
 * `site` is the dev server (default http://localhost:4330, which is where
 * build.sh points the emulator); `convex-log` is the file `npx convex dev`
 * writes, where a local backend prints sign-up codes (convex/auth.ts). It
 * refuses anything that is not localhost.
 *
 * It makes two people, a personal space with clients, projects (hourly,
 * fixed, recurring, one archived), two weeks of time and invoices in every
 * state, and a company (the Company plan is given through billing:apply, as
 * Stripe would) with both people in it. Run it again and it signs in and
 * adds nothing twice. The addresses and passwords below are test values for
 * the local backend and nothing else. */
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = process.argv[2] || 'http://localhost:4330';
const LOG = process.argv[3] || '/private/tmp/claude-501/involets-android-logs/convex.log';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(SITE)) throw new Error('A local dev server only.');

export const PEOPLE = [
  { email: 'android.tester@example.com', password: 'local-android-test-1', name: 'Sam Rivera' },
  { email: 'android.member@example.com', password: 'local-android-test-2', name: 'Lee Parker' },
];

const cfg = await (await fetch(SITE + '/api/config')).json();
const CONVEX = cfg.convexUrl;
if (!/^http:\/\/(localhost|127\.0\.0\.1)/.test(CONVEX || '')) throw new Error('The dev server is not on a local backend.');

async function convex(kind, fn, args, token) {
  const r = await fetch(`${CONVEX}/api/${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify({ path: fn, args, format: 'json' }),
  });
  const o = await r.json();
  if (o.status !== 'success') throw new Error(`${fn}: ${o.errorMessage || JSON.stringify(o.errorData)}`);
  return o.value;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function codeFor(email, since) {
  for (let i = 0; i < 40; i++) {
    const log = await readFile(LOG, 'utf8').catch(() => '');
    const hits = [...log.slice(since).matchAll(new RegExp(`code for ${email.replace(/\./g, '\\.')}: (\\w+)`, 'g'))];
    if (hits.length) return hits[hits.length - 1][1];
    await sleep(500);
  }
  throw new Error('No code in ' + LOG);
}

async function signIn(p) {
  try {
    const v = await convex('action', 'auth:signIn', { provider: 'password', params: { email: p.email, password: p.password, flow: 'signIn' } });
    if (v?.tokens?.token) return v.tokens.token;
  } catch { /* not there yet */ }
  const since = (await readFile(LOG, 'utf8').catch(() => '')).length;
  await convex('action', 'auth:signIn', { provider: 'password', params: { email: p.email, password: p.password, flow: 'signUp', name: p.name } });
  const code = await codeFor(p.email, since);
  const v = await convex('action', 'auth:signIn', { provider: 'password', params: { email: p.email, code, flow: 'email-verification' } });
  return v.tokens.token;
}

const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const at = (n) => Date.parse(day(n) + 'T10:00:00Z');

function business(name, owner, email) {
  return {
    name, ownerName: owner, occupation: 'Designer', contactName: owner, contactTitle: 'Founder', address: '14 Harbour Lane\nBristol BS1 4QA',
    email, phone: '+44 117 496 0000', accent: '#4F5CB2', currency: '$', currencyCode: 'USD', taxLabel: 'VAT', taxRate: 10,
    payment: 'Bank transfer within 14 days.', footer: 'Thank you for your business.', timeZone: 'Europe/London', invoicePrefix: 'INV-',
    invoiceNext: 4, paymentTerms: '14 days',
  };
}

const client = (id, name, extra = {}) => ({ id, name, contact: '', email: '', address: '', ...extra });
const project = (id, name, clientId, tint, model, extra = {}) => ({
  id, name, ...(clientId ? { clientId } : {}), tint, model, rate: 0, price: 0, billed: 0, billedMinutes: 0, historyMinutes: 0, archived: false, ...extra,
});
const entry = (id, projectId, description, n, minutes, start, extra = {}) => ({
  id, projectId, description, day: day(n), entryDate: day(n), startTime: start, minutes, billable: true, billed: false, running: false, share: false, ...extra,
});
const line = (description, hours, rate) => ({ description, quantity: hours.toFixed(2), rate, amount: hours * rate });
const invoice = (id, clientId, projectId, projectName, status, issued, due, lines, extra = {}) => {
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  return {
    id, clientId, projectId, project: projectName, status, currency: 'USD', issued: day(issued), due: day(due), amount: 0, subtotal,
    tax: subtotal * 0.1, total: subtotal * 1.1, lines, pay: [], entryIds: [], ...extra,
  };
};

const [sam, lee] = PEOPLE;
const samToken = await signIn(sam);
const leeToken = await signIn(lee);
await convex('mutation', 'users:update', { name: sam.name, avatar: 'av-05' }, samToken);
await convex('mutation', 'users:update', { name: lee.name, avatar: 'av-11' }, leeToken);
const me = await convex('query', 'users:me', {}, samToken);
const them = await convex('query', 'users:me', {}, leeToken);

const had = await convex('query', 'desk:load', {}, samToken);
if (!(had.projects || []).length) {
  await convex('mutation', 'desk:save', {
    upsert: {
      clients: [
        client('c1', 'Northgate Labs', { contact: 'Priya Shah', email: 'priya@northgate.example', phone: '+1 415 555 0100', website: 'northgate.example', currency: 'USD' }),
        client('c2', 'Lumen Studio', { contact: 'Tom Hale', email: 'tom@lumen.example' }),
        client('c3', 'Orbit Coffee', { contact: 'Ana Ruiz', email: 'ana@orbit.example' }),
        client('c4', 'Old Harbour', { archived: true }),
      ],
      projects: [
        project('p1', 'Website refresh', 'c1', 'sky', 'hourly', { rate: 120, billedMinutes: 300 }),
        project('p2', 'Brand guidelines', 'c2', 'butter', 'fixed', { price: 4800, billed: 1600 }),
        project('p3', 'Design retainer', 'c3', 'sage', 'recurring'),
        project('p4', 'App prototype', 'c1', 'lilac', 'hourly', { rate: 95 }),
        project('p5', 'Menu boards', 'c3', 'apricot', 'hourly', { rate: 80 }),
        project('p6', 'Signage', 'c4', 'cream', 'hourly', { rate: 70, archived: true }),
      ],
      entries: [
        entry('e1', 'p1', 'Homepage layout', -9, 150, '09:00', { billed: true }),
        entry('e2', 'p1', 'Navigation', -8, 150, '10:00', { billed: true }),
        entry('e3', 'p1', 'Pricing page', -6, 120, '09:30'),
        entry('e4', 'p4', 'Onboarding flow', -6, 90, '14:00'),
        entry('e5', 'p1', 'Content review', -5, 60, '11:00'),
        entry('e6', 'p5', 'First sketches', -5, 75, '15:00'),
        entry('e7', 'p4', 'Prototype in Figma', -3, 180, '09:00'),
        entry('e8', 'p1', 'Responsive fixes', -2, 105, '10:15'),
        entry('e9', 'p5', 'Print files', -2, 45, '16:00', { billable: false }),
        entry('e10', 'p4', 'Usability notes', -1, 70, '09:45'),
        entry('e11', 'p1', 'Client call', 0, 30, '09:00'),
        entry('e12', 'p4', 'Prototype polish', 0, 95, '10:00'),
      ],
      invoices: [
        invoice('INV-0001', 'c1', 'p1', 'Website refresh', 'paid', -20, -6, [line('Discovery and layout', 5, 120)], { entryIds: ['e1', 'e2'], sentAt: at(-20), paidAt: at(-4), posted: { minutes: 300, amount: 600 } }),
        invoice('INV-0002', 'c2', 'p2', 'Brand guidelines', 'sent', -24, -10, [{ description: 'Brand guidelines: part payment', detail: 'Fixed-price project', amount: 1600 }], { sentAt: at(-24), posted: { minutes: 0, amount: 1600 } }),
        invoice('INV-0003', 'c3', 'p5', 'Menu boards', 'draft', 0, 14, [line('Menu board concepts', 2, 80)]),
      ],
    },
    remove: {},
    business: business('Rivera Design', sam.name, sam.email),
  }, samToken);
  await convex('mutation', 'recurring:save', {
    project: 'p3', every: 'month', amount: 1200, start: day(-40), line: 'Design retainer', zone: 'Europe/London', terms: 14,
  }, samToken).catch((e) => console.log('schedule:', e.message));
}

/* the Company plan, as Stripe's webhook would give it */
execFileSync('npx', ['convex', 'run', 'billing:apply', JSON.stringify({
  eventId: 'local-seed-' + me.id, type: 'customer.subscription.updated', userId: me.id, status: 'active', interval: 'month',
  periodEnd: Math.floor(Date.now() / 1000) + 30 * 86400, at: Math.floor(Date.now() / 1000),
})], { cwd: ROOT, stdio: 'ignore' });

let mine = await convex('query', 'teams:mine', {}, samToken);
let team = (mine.teams || []).find((t) => t.name === 'Northwind Studio');
if (!team) {
  const id = await convex('mutation', 'teams:create', { name: 'Northwind Studio' }, samToken);
  await convex('mutation', 'desk:save', {
    team: id,
    upsert: {
      clients: [client('k1', 'Halcyon Hotels', { contact: 'Mira Chen' }), client('k2', 'Fernway Books')],
      projects: [
        project('q1', 'Hotel website', 'k1', 'lagoon', 'hourly', { rate: 140, owner: me.id }),
        project('q2', 'Catalogue design', 'k2', 'blush', 'hourly', { rate: 110, owner: them.id }),
      ],
      entries: [
        entry('f1', 'q1', 'Wireframes', -3, 120, '09:00'),
        entry('f2', 'q1', 'Booking flow', -1, 90, '13:00'),
        entry('f3', 'q2', 'Cover options', -2, 150, '10:00'),
      ],
      invoices: [],
    },
    remove: {},
  }, samToken);
  mine = await convex('query', 'teams:mine', {}, samToken);
  team = (mine.teams || []).find((t) => t.name === 'Northwind Studio');
}

/* the second person joins, once */
if (team) {
  let theirs = await convex('query', 'teams:mine', {}, leeToken);
  if (!(theirs.teams || []).some((t) => t.id === team.id)) {
    if (!(theirs.invites || []).some((i) => i.team === team.id)) {
      await convex('mutation', 'teams:invite', { team: team.id, email: lee.email }, samToken).catch((e) => console.log('invite:', e.message));
      theirs = await convex('query', 'teams:mine', {}, leeToken);
    }
    for (const inv of theirs.invites || []) await convex('mutation', 'teams:respond', { invite: inv.id, accept: true }, leeToken).catch((e) => console.log('respond:', e.message));
  }
}

console.log(`Seeded: ${sam.email} (personal space, and the company ${team ? team.name : '(none)'})`);
