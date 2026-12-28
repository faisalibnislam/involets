/* The read-only API and its keys (convex/publicApi.ts, convex/apiKeys.ts). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadConvex } from './lib/convex-test.mjs';

const { start, api, money, done } = await loadConvex();
after(done);

const FAR = Date.now() + 9e9;
async function person(t, name) {
  const { userId, sessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: name.toLowerCase() + '@made-up.example', plan: 'team' });
    return { userId, sessionId: await ctx.db.insert('authSessions', { userId, expirationTime: FAR }) };
  });
  return { userId, sessionId, as: t.withIdentity({ subject: userId + '|' + sessionId }) };
}
const row = (id, more = {}) => ({
  id, clientId: 'c12', project: 'Website', status: 'sent', currency: 'USD', issued: '2026-12-01', due: '2026-12-15',
  amount: 8400, subtotal: 8400, tax: 0, total: 8400, lines: [{ description: 'SECRET line' }], pay: [{ iban: 'SECRET bank' }],
  notes: 'SECRET note', entryIds: ['SECRET entry'], sentAt: 1796083200000, createdAt: 1, ...more,
});
const client = (more = {}) => ({ id: 'c12', name: 'Halden Bakery', contact: 'SECRET', email: 'jonas@halden.example', address: 'SECRET', createdAt: 1, ...more });
const put = (t, table, ...rows) => t.run(async (ctx) => { for (const r of rows) await ctx.db.insert(table, r); });
async function get(t, path, key) {
  const r = await t.fetch('/api/v1/' + path, { headers: key ? { authorization: 'Bearer ' + key } : {} });
  return { status: r.status, body: await r.json(), headers: r.headers };
}
const refuses = (p, code) => assert.rejects(p, (e) => { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; assert.equal(d.code, code); return true; });

test('one invoice, exactly', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'Crossway' });
  await put(t, 'clients', { ...client(), userId: mira.userId });
  await put(t, 'invoices', { ...row('INV-0042'), userId: mira.userId });
  const { status, body, headers } = await get(t, 'invoices', key);
  assert.equal(status, 200);
  assert.equal(headers.get('cache-control'), 'no-store');
  const { rev } = body.data[0];
  assert.ok(Number.isInteger(rev));
  assert.deepEqual(body, { data: [{
    id: 'INV-0042', status: 'sent', currency: 'USD', total: 840000, issued: '2026-12-01', due: '2026-12-15',
    sent_at: 1796083200000, paid_at: null, project: 'Website',
    customer: { id: 'c12', name: 'Halden Bakery', email: 'jonas@halden.example' }, rev, reference: null, owner: null,
    url: `https://www.involets.com/app?app=invoices&invoice=INV-0042&space=${mira.userId}`,
  }], next_cursor: null });
  assert.ok(!JSON.stringify(body).includes('SECRET'));
});

test('statuses, missing details and unusual totals', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'Crossway' });
  await put(t, 'invoices', ...[
    row('A', { status: 'overdue' }), row('B', { status: 'draft', sentAt: undefined, issued: undefined, due: undefined, project: '', clientId: undefined }),
    row('C', { status: 'paid', paidAt: 5 }), row('D', { status: 'void' }), row('E', { total: 113.33333333333333 }), row('F', { currency: '$' }),
  ].map((r) => ({ ...r, userId: mira.userId })));
  const { body } = await get(t, 'invoices', key);
  const by = Object.fromEntries(body.data.map((i) => [i.id, i]));
  assert.deepEqual(body.data.map((i) => i.status), ['sent', 'draft', 'paid', 'void', 'sent', 'sent']);
  assert.deepEqual(by.B, { id: 'B', status: 'draft', currency: 'USD', total: 840000, issued: null, due: null, sent_at: null, paid_at: null, project: null, customer: null, rev: by.B.rev, reference: null, owner: null,
    url: `https://www.involets.com/app?app=invoices&invoice=B&space=${mira.userId}` });
  assert.equal(by.C.paid_at, 5);
  assert.deepEqual(by.A.customer, { id: 'c12', name: null, email: null });
  assert.equal(by.E.total, 11333);
  assert.ok(!('problem' in by.E));
  assert.equal(by.F.total, null);
  assert.match(by.F.problem, /currency/);
  assert.ok(!('problem' in by.A));
});

test('personal and company spaces never mix, nor do two people', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const sam = await person(t, 'Sam');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  await put(t, 'clients', { ...client(), userId: mira.userId }, { ...client({ name: 'Company client' }), userId: mira.userId, teamId: team });
  await put(t, 'invoices',
    { ...row('MINE'), userId: mira.userId }, { ...row('TEAM'), userId: mira.userId, teamId: team }, { ...row('SAM'), userId: sam.userId });
  const own = (await mira.as.mutation(api.apiKeys.create, { name: 'a' })).key;
  const co = (await mira.as.mutation(api.apiKeys.create, { name: 'b', team })).key;
  const his = (await sam.as.mutation(api.apiKeys.create, { name: 'c' })).key;
  const ids = async (k) => (await get(t, 'invoices', k)).body.data.map((i) => i.id + ':' + i.customer.name);
  assert.deepEqual(await ids(own), ['MINE:Halden Bakery']);
  assert.deepEqual(await ids(co), ['TEAM:Company client']);
  assert.deepEqual(await ids(his), ['SAM:null']);
  /* each link names its own space, and a number with odd characters survives */
  assert.equal((await get(t, 'invoices', co)).body.data[0].url, `https://www.involets.com/app?app=invoices&invoice=TEAM&space=${team}`);
  await put(t, 'invoices', { ...row('A/7 & b#é'), userId: sam.userId });
  const odd = new URL((await get(t, 'invoices/' + encodeURIComponent('A/7 & b#é'), his)).body.url);
  assert.deepEqual(Object.fromEntries(odd.searchParams), { app: 'invoices', invoice: 'A/7 & b#é', space: sam.userId });
  assert.deepEqual((await get(t, 'me', own)).body, { id: mira.userId, name: 'Mira', kind: 'personal', can: ['read'], tax_percent: 0 });
  assert.deepEqual((await get(t, 'me', co)).body, { id: team, name: 'Airly Studio', kind: 'company', can: ['read'], tax_percent: 0 });
  await refuses(sam.as.mutation(api.apiKeys.create, { name: 'x', team }), 'forbidden');
  await refuses(sam.as.query(api.apiKeys.list, { team }), 'forbidden');
  for (const k of [...await mira.as.query(api.apiKeys.list, {}), ...await mira.as.query(api.apiKeys.list, { team })]) {
    await refuses(sam.as.mutation(api.apiKeys.remove, { key: k.id }), 'forbidden');
  }
});

test('whose project an invoice is for, by name only, in a company', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const nafis = await person(t, 'Nafis');
  const gone = await person(t, 'Gone');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  await put(t, 'teamMembers', { teamId: team, userId: nafis.userId, role: 'member', joinedAt: 1 });
  await put(t, 'businessSettings', {
    userId: nafis.userId, name: '', ownerName: 'Nafis Iqbal', occupation: '', contactName: '', contactTitle: '', address: '', email: '', phone: '', accent: '', currency: 'USD',
    taxLabel: '', taxRate: 0, payment: '', footer: '', timeZone: '', invoicePrefix: 'INV-', invoiceNext: 1, paymentTerms: '', updatedAt: 1,
  });
  const project = (id, name, owner, teamId = team) => ({
    id, name, userId: mira.userId, ...(teamId ? { teamId } : {}), tint: 'sky', model: 'hourly', rate: 1, price: 0, billed: 0, billedMinutes: 0, historyMinutes: 0, archived: false, createdAt: 1, ...(owner ? { owner } : {}),
  });
  await put(t, 'projects', project('p1', 'Shop', nafis.userId), project('p2', 'Nobody', undefined), project('p3', 'Left', gone.userId),
    project('p4', 'Twice', nafis.userId), project('p5', 'Twice', mira.userId), project('p6', 'Odd', 'not-an-id'), project('p7', 'Mine', nafis.userId, null));
  const mine = { userId: mira.userId, teamId: team };
  await put(t, 'invoices',
    { ...row('BY-ID', { projectId: 'p1', project: 'Old name' }), ...mine }, { ...row('BY-NAME', { project: 'Shop' }), ...mine },
    { ...row('NO-OWNER', { projectId: 'p2' }), ...mine }, { ...row('LEFT', { projectId: 'p3' }), ...mine }, { ...row('TWICE', { project: 'Twice' }), ...mine },
    { ...row('ODD', { projectId: 'p6' }), ...mine }, { ...row('GONE', { projectId: 'p99', project: 'Shop' }), ...mine }, { ...row('NONE', { project: '' }), ...mine },
    { ...row('PERSONAL', { projectId: 'p7' }), userId: mira.userId });
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'b', team });
  const list = (await get(t, 'invoices', key)).body.data;
  const who = { id: nafis.userId, name: 'Nafis Iqbal' };
  assert.deepEqual(Object.fromEntries(list.map((i) => [i.id, i.owner])),
    { 'BY-ID': who, 'BY-NAME': who, 'NO-OWNER': null, LEFT: null, TWICE: null, ODD: null, GONE: null, NONE: null });
  for (const i of list) assert.deepEqual((await get(t, 'invoices/' + i.id, key)).body.owner, i.owner);
  assert.ok(!JSON.stringify(list).includes('nafis@'));
  const own = (await mira.as.mutation(api.apiKeys.create, { name: 'a' })).key;
  assert.deepEqual((await get(t, 'invoices', own)).body.data.map((i) => [i.id, i.owner]), [['PERSONAL', null]]);
});

test('every page once', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'Crossway' });
  const all = Array.from({ length: 230 }, (_, n) => 'INV-' + n);
  await put(t, 'invoices', ...all.map((id) => ({ ...row(id), userId: mira.userId })));
  const seen = [];
  let cursor = null;
  do {
    const { body } = await get(t, 'invoices' + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''), key);
    assert.ok(body.data.length <= 100);
    seen.push(...body.data.map((i) => i.id));
    cursor = body.next_cursor;
  } while (cursor);
  assert.deepEqual(seen, all);
});

test('wrong, missing and removed keys', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { id, key } = await mira.as.mutation(api.apiKeys.create, { name: 'Crossway' });
  for (const path of ['me', 'invoices']) {
    for (const k of [undefined, 'nonsense', key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A')]) {
      const r = await get(t, path, k);
      assert.equal(r.status, 401);
      assert.equal(typeof r.body.message, 'string');
    }
  }
  assert.equal((await get(t, 'me', key)).status, 200);
  assert.equal((await get(t, 'nothing', key)).status, 404);
  await mira.as.mutation(api.apiKeys.remove, { key: id });
  assert.equal((await get(t, 'me', key)).status, 401);
  assert.equal((await get(t, 'invoices', key)).status, 401);
});

test('the key is shown once and kept as a hash', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: ' Crossway ' });
  assert.match(key, /^ivk_[\w-]{43}$/);
  const stored = await t.run((ctx) => ctx.db.query('apiKeys').collect());
  assert.ok(!JSON.stringify(stored).includes(key));
  let [shown] = await mira.as.query(api.apiKeys.list, {});
  assert.deepEqual({ name: shown.name, ending: shown.ending, lastUsedAt: shown.lastUsedAt, by: shown.by, mine: shown.mine },
    { name: 'Crossway', ending: key.slice(-4), lastUsedAt: null, by: 'Mira', mine: true });
  assert.ok(!('hash' in shown));
  await get(t, 'me', key);
  [shown] = await mira.as.query(api.apiKeys.list, {});
  assert.ok(Date.now() - shown.lastUsedAt < 5000);
});

test('a company key ends with its maker\'s role, and stays ended', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const ann = await person(t, 'Ann');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  await put(t, 'teamMembers', { teamId: team, userId: ann.userId, role: 'member', joinedAt: 1 });
  await refuses(ann.as.mutation(api.apiKeys.create, { name: 'x', team }), 'forbidden');
  const role = (r) => mira.as.mutation(api.teams.setRole, { team, user: ann.userId, role: r });
  const status = async (k) => (await get(t, 'invoices', k)).status;

  await role('admin');
  const own = (await ann.as.mutation(api.apiKeys.create, { name: 'own' })).key;
  let key = (await ann.as.mutation(api.apiKeys.create, { name: 'x', team })).key;
  assert.equal(await status(key), 200);
  await role('member');
  assert.equal(await status(key), 401);
  await role('admin');
  assert.equal(await status(key), 401);

  key = (await ann.as.mutation(api.apiKeys.create, { name: 'x', team })).key;
  await mira.as.mutation(api.teams.removeMember, { team, user: ann.userId });
  assert.equal(await status(key), 401);
  assert.equal(await status(own), 200);

  /* the request itself refuses, with the clean-up out of the way */
  const mine = (await mira.as.mutation(api.apiKeys.create, { name: 'x', team })).key;
  await t.run(async (ctx) => { for (const m of await ctx.db.query('teamMembers').collect()) await ctx.db.patch(m._id, { role: 'member' }); });
  assert.equal(await status(mine), 401);
});

test('deleting a company, or an account, ends its keys', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  const co = (await mira.as.mutation(api.apiKeys.create, { name: 'x', team })).key;
  const own = (await mira.as.mutation(api.apiKeys.create, { name: 'x' })).key;
  await mira.as.mutation(api.teams.destroy, { team });
  assert.equal((await get(t, 'me', co)).status, 401);
  assert.equal((await get(t, 'me', own)).status, 200);
  await mira.as.mutation(api.account.deleteAccount, { confirm: 'mira@made-up.example' });
  assert.equal((await get(t, 'me', own)).status, 401);
});

test('a connected device cannot make a key', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  await put(t, 'sessionMeta', { sessionId: mira.sessionId, userId: mira.userId, verified: true, aal2: false, connected: 'phone', createdAt: 1, lastSeen: 1 });
  await refuses(mira.as.mutation(api.apiKeys.create, { name: 'x' }), 'connected');
});

test('too many requests, and only that key', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { id, key } = await mira.as.mutation(api.apiKeys.create, { name: 'x' });
  const other = (await mira.as.mutation(api.apiKeys.create, { name: 'y' })).key;
  const hour = Math.floor(Date.now() / 3600000);
  /* both hours, in case the test runs across one */
  await put(t, 'counters', { name: `api:${id}:${hour}`, value: 600 }, { name: `api:${id}:${hour + 1}`, value: 600 });
  const r = await get(t, 'me', key);
  assert.equal(r.status, 429);
  const wait = Number(r.headers.get('retry-after'));
  assert.ok(wait > 0 && wait <= 3600);
  assert.equal((await get(t, 'me', other)).status, 200);
});

test('amounts go out as the invoice prints them', () => {
  const { toMinor, decimalsOf } = money;
  for (const [n, c, want] of [
    [(80 / 60) * 85, 'USD', 11333], [8400, 'USD', 840000], [0, 'USD', 0], [0.1 + 0.2, 'USD', 30], [19.99, 'USD', 1999], [1.005, 'USD', 101],
    [2.675, 'USD', 268], [99.996, 'USD', 10000], [-12.5, 'USD', -1250], [-1.005, 'USD', -101], [-0.001, 'USD', 0], [1e-9, 'USD', 0],
    [1200, 'JPY', 1200], [1200.5, 'JPY', 1201], [1.0005, 'KWD', 1001], [9999999999999.99, 'USD', 999999999999999],
  ]) assert.deepEqual(toMinor(n, c), { value: want }, n + ' ' + c);
  for (const [n, c] of [[1e21, 'USD'], [1e15, 'USD'], [90071992547409.91, 'USD'], [NaN, 'USD'], [Infinity, 'USD'], [5, '$'], [5, 'constructor']]) {
    const r = toMinor(n, c);
    assert.equal(r.value, null, n + ' ' + c);
    assert.equal(typeof r.problem, 'string');
  }
  /* against the call IVCUR.format makes, over hours, rates and tax */
  for (const c of ['USD', 'JPY', 'KWD']) {
    const digits = decimalsOf(c);
    for (let mins = 1; mins < 1500; mins += 7) for (const rate of [33, 85, 47.5, 112.35]) for (const tax of [0, 7.25, 20]) {
      const sub = (mins / 60) * rate;
      const n = sub + sub * (tax / 100);
      const printed = n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
      assert.equal(toMinor(n, c).value, Number(printed.replace(/[,.]/g, '')), n + ' ' + c);
    }
  }
});

test('the currencies are the desk\'s', () => {
  const src = readFileSync(new URL('../public/app/involets-currency.jsx', import.meta.url), 'utf8');
  const rows = [...src.matchAll(/^ {2}\['([A-Z]{3})', (?:'[^']*'|"[^"]*"), (?:'[^']*'|"[^"]*"), (\d),/gm)];
  assert.equal(rows.length, src.match(/^ {2}\['[A-Z]{3}'/gm).length);
  for (const [, code, decimals] of rows) assert.equal(money.decimalsOf(code), Number(decimals), code);
});
