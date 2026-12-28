/* Making clients and invoices with a key (convex/publicWrite.ts), and open
   desks and phones never putting an older invoice over a newer one
   (convex/lib/invoiceSave.ts). In memory, with made-up people. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { loadConvex } from './lib/convex-test.mjs';

const { start, api, done } = await loadConvex();
after(done);

const FAR = Date.now() + 9e9;
async function person(t, name, plan = 'team') {
  const { userId, sessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: name.toLowerCase() + '@made-up.example', plan });
    return { userId, sessionId: await ctx.db.insert('authSessions', { userId, expirationTime: FAR }) };
  });
  return { userId, as: t.withIdentity({ subject: userId + '|' + sessionId }) };
}
let n = 0;
const caller = (t, key) => async (method, path, body, idem = 'i' + (n += 1)) => {
  const r = await t.fetch('/api/v1/' + path, {
    method, headers: { authorization: 'Bearer ' + key, ...(method === 'POST' && idem ? { 'idempotency-key': idem } : {}) },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  });
  return { status: r.status, body: await r.json() };
};
async function setup(opts = {}) {
  const t = start();
  const mira = await person(t, 'Mira');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'Crossway', write: true, ...opts });
  const call = caller(t, key);
  const customer = (await call('POST', 'customers', { name: 'Halden Bakery', email: 'jonas@halden.example' })).body;
  const spec = (more = {}) => ({ customer_id: customer.id, currency: 'USD', issued: '2026-12-01', due: '2026-12-15', lines: [{ label: 'Logo', amount: 120000 }], ...more });
  const load = () => mira.as.query(api.desk.load, {});
  /* what a desk holds and what it sends: rows as load gave them */
  const save = (invoices, seen, more = {}) => mira.as.mutation(api.desk.save, { upsert: { invoices }, remove: {}, ...(seen ? { seen } : {}), ...more });
  const one = async (id) => (await load()).invoices.find((i) => i.id === id);
  const grave = (kind) => t.run(async (ctx) => (await ctx.db.query('graveyard').collect()).filter((g) => g.kind === kind));
  return { t, mira, key, call, customer, spec, load, save, one, grave };
}
const byHand = (id, more = {}) => ({
  id, clientId: 'c1', projectId: 'p1', project: 'Site', status: 'draft', currency: 'USD', issued: '2026-12-01', due: '2026-12-15',
  amount: 50, subtotal: 50, tax: 0, total: 50, lines: [{ description: 'Mine' }], pay: [], entryIds: ['e1'], posted: { minutes: 60, amount: 50 }, ...more,
});

/* ------------------------------------------------------------- making */

test('a client and a draft invoice, with the total worked out here', async () => {
  const { call, customer, spec, one, load } = await setup();
  assert.deepEqual(customer, { id: customer.id, name: 'Halden Bakery', email: 'jonas@halden.example', archived: false, reference: null });
  const r = await call('POST', 'invoices', spec({ lines: [{ label: 'Logo', amount: 120000 }, { label: 'Design', rate: 8500, minutes: 80 }], expected_total: 131333, reference: 'crossway:q8', project: 'Website' }));
  assert.equal(r.status, 201);
  assert.deepEqual(r.body, {
    id: 'INV-0001', status: 'draft', currency: 'USD', total: 131333, issued: '2026-12-01', due: '2026-12-15', sent_at: null, paid_at: null, project: 'Website',
    customer: { id: customer.id, name: 'Halden Bakery', email: 'jonas@halden.example' }, rev: r.body.rev, reference: 'crossway:q8', owner: null,
    url: `https://www.involets.com/app?app=invoices&invoice=INV-0001&space=${(await call('GET', 'me')).body.id}`,
  });
  const i = await one('INV-0001');
  assert.deepEqual([i.total, i.subtotal, i.lines.map((l) => l.amount)], [1313.33, 1313.33, [1200, 113.33]]);
  assert.ok(!('rev' in i) && !('api' in i));
  assert.equal((await load()).revs[0].rev, r.body.rev);
  assert.deepEqual((await call('GET', 'invoices/INV-0001')).body, r.body);
  assert.deepEqual((await call('GET', 'invoices')).body.data, [r.body]);
  assert.deepEqual((await call('GET', 'customers')).body, { data: [customer], next_cursor: null });
  assert.equal((await call('GET', 'invoices/INV-9999')).status, 404);
  assert.deepEqual((await call('GET', 'me')).body.can, ['read', 'write']);
});

test('three lines of 80 minutes at 85 are 339.99 here, and after a desk and a phone save them', async () => {
  const { call, spec, load, save, one } = await setup();
  const line = { label: 'Design', rate: 8500, minutes: 80 };
  const { body } = await call('POST', 'invoices', spec({ lines: [line, line, line] }));
  assert.equal(body.total, 33999);
  const d = await load();
  await save([{ ...d.invoices[0], notes: 'From the desk' }], d.revs);
  await save([{ ...(await one(body.id)), notes: 'From a phone' }]);
  assert.equal((await one(body.id)).notes, 'From a phone');
  assert.equal((await one(body.id)).total, 339.99);
  assert.equal((await call('GET', 'invoices/' + body.id)).body.total, 33999);
});

test('tax only at the rate that will be printed', async () => {
  const { t, mira, call, spec } = await setup();
  assert.equal((await call('POST', 'invoices', spec({ tax_percent: 20 }))).status, 422);
  await t.run((ctx) => ctx.db.insert('businessSettings', {
    userId: mira.userId, name: 'M', ownerName: '', occupation: '', contactName: '', contactTitle: '', address: '', email: '', phone: '', accent: '', currency: '$',
    taxLabel: 'VAT', taxRate: 20, payment: '', footer: '', timeZone: '', invoicePrefix: 'M-', invoiceNext: 41, paymentTerms: '14 days', updatedAt: 1,
  }));
  assert.equal((await call('GET', 'me')).body.tax_percent, 20);
  const r = await call('POST', 'invoices', spec({ tax_percent: 20, lines: [{ label: 'Logo', amount: 120000 }, { label: 'Design', rate: 8500, minutes: 80 }], expected_total: 157600 }));
  assert.deepEqual([r.status, r.body.id, r.body.total], [201, 'M-0041', 157600]);
  assert.equal((await call('POST', 'invoices', spec())).body.total, 120000);
  assert.equal((await call('POST', 'invoices', spec({ tax_percent: 7 }))).body.tax_percent, 20);
});

test('money without cents, and with three decimals', async () => {
  const { call, spec, one } = await setup();
  assert.equal((await call('POST', 'invoices', spec({ currency: 'JPY', lines: [{ label: 'x', rate: 5000, minutes: 50 }] }))).body.total, 4167);
  assert.equal((await one('INV-0001')).total, 4167);
  assert.equal((await call('POST', 'invoices', spec({ currency: 'KWD', lines: [{ label: 'x', amount: 1005 }] }))).body.total, 1005);
  assert.equal((await one('INV-0002')).total, 1.005);
});

test('what is refused makes nothing', async () => {
  const { call, spec, load } = await setup();
  for (const [body, status] of [
    ['not json', 400], ['[]', 400], [{}, 400], [spec({ surprise: 1 }), 400], [spec({ currency: '$' }), 400], [spec({ issued: '2026-02-30' }), 400],
    [spec({ due: '2026-11-01' }), 400], [spec({ lines: [] }), 400], [spec({ lines: [{ label: 'x', amount: 12.5 }] }), 400], [spec({ lines: [{ label: 'x', amount: -1 }] }), 400],
    [spec({ lines: [{ label: 'x', amount: '100' }] }), 400], [spec({ lines: [{ label: 'x' }] }), 400], [spec({ lines: [{ label: 'x', amount: 1, rate: 1, minutes: 1 }] }), 400],
    [spec({ lines: [{ label: 'x', rate: 100 }] }), 400], [spec({ lines: [{ label: 'x', rate: 100, minutes: 1.5 }] }), 400], [spec({ lines: [{ label: 'x', amount: 9e14 }, { label: 'y', amount: 9e14 }] }), 400],
    [spec({ lines: [null] }), 400], [spec({ customer_id: 'nobody' }), 404], [spec({ expected_total: 1 }), 422], [spec({ reference: '' }), 400],
  ]) {
    const r = await call('POST', 'invoices', body);
    assert.equal(r.status, status, JSON.stringify(body));
    assert.equal(typeof r.body.message, 'string');
  }
  for (const body of [{ name: '' }, { name: 'x', email: 'nope' }, { name: 'x', phone: '1' }]) assert.equal((await call('POST', 'customers', body)).status, 400);
  const d = await load();
  assert.deepEqual([d.invoices.length, d.clients.length], [0, 1]);
});

test('asked twice, made once', async () => {
  const { t, call, spec, load } = await setup();
  const a = await call('POST', 'invoices', spec({ reference: 'q1' }), 'same');
  assert.deepEqual(await call('POST', 'invoices', spec({ reference: 'q1' }), 'same'), a);
  assert.equal((await call('POST', 'invoices', spec({ reference: 'q2' }), 'same')).status, 409);
  assert.equal((await call('POST', 'invoices', spec(), null)).status, 400);
  /* the next day the kept answer is gone, and the reference is not */
  await t.run(async (ctx) => { for (const r of await ctx.db.query('apiReplies').collect()) await ctx.db.patch(r._id, { at: 1 }); });
  const later = await call('POST', 'invoices', spec({ reference: 'q1' }), 'same');
  assert.deepEqual([later.status, later.body.invoice_id], [409, a.body.id]);
  assert.equal((await load()).invoices.length, 1);
  const c = await call('POST', 'customers', { name: 'H', email: 'JONAS@halden.example' });
  assert.equal(c.status, 409);
  assert.equal(typeof c.body.customer_id, 'string');
});

test('who may write', async () => {
  const { t, mira, call, spec } = await setup();
  const sam = await person(t, 'Sam');
  const ro = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'reader' })).key);
  assert.deepEqual((await ro('GET', 'me')).body.can, ['read']);
  assert.equal((await ro('POST', 'customers', { name: 'x' })).status, 403);
  assert.equal((await ro('POST', 'invoices/INV-0001/status', { status: 'sent' })).status, 403);
  assert.equal((await caller(t, 'ivk_made-up-key-that-does-not-exist')('POST', 'customers', { name: 'x' })).status, 401);
  /* another person's client and invoice */
  const his = caller(t, (await sam.as.mutation(api.apiKeys.create, { name: 'x', write: true })).key);
  assert.equal((await his('POST', 'invoices', spec())).status, 404);
  const { body } = await call('POST', 'invoices', spec());
  assert.equal((await his('POST', `invoices/${body.id}/status`, { status: 'paid' })).status, 404);
  assert.equal((await his('GET', 'invoices/' + body.id)).status, 404);
  /* a company, whose plan then ends */
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  const co = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'x', team, write: true })).key);
  const c = (await co('POST', 'customers', { name: 'Theirs', reference: 'r' })).body;
  assert.equal((await co('POST', 'invoices', spec({ customer_id: c.id, reference: 'r' }))).status, 201);
  assert.equal((await call('GET', 'invoices')).body.data.length, 1);
  const theirs = await mira.as.query(api.desk.load, { team });
  assert.deepEqual([theirs.invoices.length, theirs.invoices[0].contact.name], [1, 'Mira']);
  await t.run((ctx) => ctx.db.patch(mira.userId, { plan: 'personal' }));
  assert.equal((await co('POST', 'customers', { name: 'y' })).status, 403);
  assert.equal((await co('GET', 'invoices')).status, 200);
});

test('a status only goes forward', async () => {
  const { call, spec, one } = await setup();
  const { id, rev } = (await call('POST', 'invoices', spec())).body;
  const set = (b) => call('POST', `invoices/${id}/status`, b);
  const sent = await set({ status: 'sent' });
  assert.deepEqual([sent.status, sent.body.status], [200, 'sent']);
  assert.ok(sent.body.rev > rev && sent.body.sent_at);
  assert.equal((await set({ status: 'draft' })).status, 400);
  assert.equal((await set({ status: 'paid', paid_on: '2999-01-01' })).status, 400);
  const paid = await set({ status: 'paid', paid_on: '2026-12-20' });
  assert.equal(new Date(paid.body.paid_at).toISOString().slice(0, 10), '2026-12-20');
  assert.equal((await set({ status: 'paid' })).body.rev, paid.body.rev);
  assert.equal((await set({ status: 'sent' })).status, 409);
  assert.equal((await one(id)).status, 'paid');
  assert.equal((await call('POST', 'invoices/NOPE/status', { status: 'sent' })).status, 404);
});

test('undo takes back the status it names, one step, and nothing else', async () => {
  const { call, spec, one, grave, load, save } = await setup();
  const { id } = (await call('POST', 'invoices', spec())).body;
  const at = `invoices/${id}/status`;
  const set = (b, idem) => call('POST', at, b, idem);
  assert.equal((await set({ undo: 'sent' })).status, 409);
  await set({ status: 'sent' });
  const asleep = await load();
  const paid = (await set({ status: 'paid' })).body;
  const back = await set({ undo: 'paid' }, 'undo-1');
  assert.deepEqual([back.status, back.body.status, back.body.paid_at], [200, 'sent', null]);
  assert.ok(back.body.rev > paid.rev && back.body.sent_at);
  assert.ok((await grave('replaced')).some((g) => g.row.status === 'paid' && g.row.paidAt));
  /* the same request again changes nothing; a new one finds it isn't paid */
  assert.deepEqual((await set({ undo: 'paid' }, 'undo-1')).body, back.body);
  const late = await set({ undo: 'paid' });
  assert.deepEqual([late.status, late.body.status], [409, 'sent']);
  /* a desk from before the payment is still an older copy */
  assert.deepEqual((await save([{ ...asleep.invoices[0], status: 'overdue' }], asleep.revs)).kept, [id]);
  /* late counts as sent */
  const d = await load();
  assert.deepEqual((await save([{ ...d.invoices[0], status: 'overdue' }], d.revs)).kept, []);
  const draft = await set({ undo: 'sent' });
  assert.deepEqual([draft.body.status, draft.body.sent_at], ['draft', null]);
  assert.ok(!('sentAt' in (await one(id))));
  /* paid without being sent goes back to a draft */
  await set({ status: 'paid' });
  assert.equal((await set({ undo: 'paid' })).body.status, 'draft');
  for (const b of [{ undo: 'void' }, { undo: 'draft' }, { undo: 'paid', status: 'sent' }, { undo: null }]) assert.equal((await set(b)).status, 400);
  await set({ status: 'void' });
  assert.equal((await set({ undo: 'paid' })).status, 409);
  assert.equal((await call('POST', 'invoices/NOPE/status', { undo: 'paid' })).status, 404);
});

test('undo needs a key that can create, in the same space', async () => {
  const { t, mira, call, spec, one } = await setup();
  const { id } = (await call('POST', 'invoices', spec())).body;
  await call('POST', `invoices/${id}/status`, { status: 'sent' });
  const ro = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'Reads' })).key);
  const his = caller(t, (await (await person(t, 'Sam')).as.mutation(api.apiKeys.create, { name: 'Sam', write: true })).key);
  assert.equal((await ro('POST', `invoices/${id}/status`, { undo: 'sent' })).status, 403);
  assert.equal((await his('POST', `invoices/${id}/status`, { undo: 'sent' })).status, 404);
  assert.equal((await one(id)).status, 'sent');
});

test('the lines, as printed, only for a key that has them', async () => {
  const { t, mira, call, spec, save } = await setup();
  const made = (await call('POST', 'invoices', spec({ lines: [{ label: 'Logo', amount: 120000 }, { label: 'Design', rate: 8500, minutes: 80 }] }))).body;
  assert.ok(!('lines' in made) && !('subtotal' in made));
  const withLines = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'Lines', lines: true })).key);
  const got = (await withLines('GET', 'invoices/' + made.id)).body;
  assert.deepEqual([got.subtotal, got.tax, got.lines], [131333, 0, [
    { label: 'Logo', detail: null, quantity: 1, rate: 120000, amount: 120000 },
    { label: 'Design', detail: null, quantity: 1.33, rate: 8500, amount: 11333 },
  ]]);
  /* never in the list */
  assert.ok((await withLines('GET', 'invoices')).body.data.every((i) => !('lines' in i)));
  /* made on a desk: unrounded, a rate as text, no hours, and a stray field */
  await save([byHand('INV-0100', { notes: 'SECRET', pay: [{ iban: 'SECRET' }], lines: [
    { description: 'Call', detail: 'Mon 1 Dec', quantity: '1.33', rate: '85.00', amount: 113.33333333333333, entry: 'SECRET' },
    { description: 'Site: part payment', detail: 'Fixed-price project', amount: 50 }, null,
  ] }), byHand('INV-0101', { currency: '$' }), byHand('INV-0102', { lines: null })]);
  const desk = (await withLines('GET', 'invoices/INV-0100')).body;
  assert.deepEqual(desk.lines, [
    { label: 'Call', detail: 'Mon 1 Dec', quantity: 1.33, rate: 8500, amount: 11333 },
    { label: 'Site: part payment', detail: 'Fixed-price project', quantity: null, rate: null, amount: 5000 },
    { label: null, detail: null, quantity: null, rate: null, amount: null },
  ]);
  assert.ok(!JSON.stringify(desk).includes('SECRET'));
  assert.equal((await withLines('GET', 'invoices/INV-0101')).body.lines[0].amount, null);
  assert.deepEqual((await withLines('GET', 'invoices/INV-0102')).body.lines, []);
});

/* ------------------------------------------------------- how to pay */

const BANK = { id: 'pay-bank', type: 'bank', default: true, save: true, bank: 'Made-up Bank', holder: 'Mira Example', number: '00012345678', iban: 'XX00 MADE UP', swift: '', sort: '00-00-00', extra: 'Use the invoice number.' };
const LINK = { type: 'stripe', default: true, link: 'pay.example.com/mira' };
const SAMPLE = [
  { id: 'pay-bank', type: 'bank', default: true, holder: 'Mira Alvarez', iban: 'DE89 3704 0044 0532 0130 00' },
  { id: 'pay-wise', type: 'wise', default: true, link: 'wise.com/pay/mira-alvarez' },
];
const BANK_OUT = {
  kind: 'bank', name: 'Bank transfer', link: null, email: null,
  details: [
    { label: 'Bank', value: 'Made-up Bank' }, { label: 'Account holder', value: 'Mira Example' }, { label: 'Account', value: '00012345678' },
    { label: 'IBAN', value: 'XX00 MADE UP' }, { label: 'Sort code', value: '00-00-00' },
  ],
  note: 'Use the invoice number.',
};
const LINK_OUT = { kind: 'stripe', name: 'Stripe', link: 'https://pay.example.com/mira', email: null, details: [], note: null };

test('a draft starts with the default methods of its space, as its own copy', async () => {
  const { t, mira, call, spec, one, load, save } = await setup({ pay: true });
  const methods = (payMethods, more = {}) => mira.as.mutation(api.desk.saveState, { desk: { payMethods, ...more } });
  const make = async () => (await call('POST', 'invoices', spec())).body;
  assert.deepEqual((await make()).pay, []); /* no desk saved yet */
  for (const none of [undefined, null, 'x', [], [null, 'x', 4], [{ ...LINK, default: false }], SAMPLE]) {
    await methods(none);
    assert.deepEqual((await make()).pay, [], JSON.stringify(none));
  }
  await methods([BANK], { __account: 'somebody else' });
  assert.deepEqual((await make()).pay, []);
  await methods([BANK, { type: 'paypal', link: 'paypal.me/x' }, LINK, ...SAMPLE], { __account: mira.userId });
  const made = await make();
  assert.deepEqual(made.pay, [BANK_OUT, LINK_OUT]);
  const stored = (await one(made.id)).pay;
  assert.ok(stored.every((m) => m.id && !('save' in m)));
  /* edited afterwards, the invoice keeps what it had */
  await methods([{ ...BANK, iban: 'CHANGED' }]);
  assert.deepEqual((await call('GET', 'invoices/' + made.id)).body.pay, [BANK_OUT, LINK_OUT]);
  assert.deepEqual((await call('GET', 'invoices')).body.data.find((i) => i.id === made.id).pay, [BANK_OUT, LINK_OUT]);
  /* an open desk saves the draft whole, and it is all still there */
  const d = await load();
  assert.deepEqual((await save([{ ...d.invoices.find((i) => i.id === made.id), notes: 'desk' }], d.revs)).kept, []);
  assert.deepEqual([(await one(made.id)).notes, (await one(made.id)).pay], ['desk', stored]);
  /* and so does a phone */
  await save([{ ...(await one(made.id)), notes: 'phone' }]);
  assert.deepEqual((await one(made.id)).pay, stored);
  /* a company has its own, never the person's */
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  const co = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'co', team, write: true, pay: true })).key);
  const customer_id = (await co('POST', 'customers', { name: 'Client' })).body.id;
  assert.deepEqual((await co('POST', 'invoices', spec({ customer_id }))).body.pay, []);
  await t.run(async (ctx) => {
    const b = await ctx.db.query('businessSettings').withIndex('by_team', (q) => q.eq('teamId', team)).first();
    await ctx.db.patch(b._id, { payMethods: [LINK, SAMPLE[0]] });
  });
  assert.deepEqual((await co('POST', 'invoices', spec({ customer_id }))).body.pay, [LINK_OUT]);
});

test('so does an invoice a recurring project drafts', async () => {
  const { mira, one } = await setup();
  await mira.as.mutation(api.desk.saveState, { desk: { payMethods: [BANK, { ...LINK, default: false }, ...SAMPLE] } });
  const project = { id: 'p1', name: 'Retainer', tint: 'sky', model: 'recurring', rate: 0, price: 0, billed: 0, billedMinutes: 0, historyMinutes: 0, archived: false };
  await mira.as.mutation(api.desk.save, { upsert: { projects: [project] }, remove: {} });
  const { drafted } = await mira.as.mutation(api.recurring.save, { project: 'p1', every: 'month', amount: 500, start: new Date().toISOString().slice(0, 8) + '01', line: '{project}', zone: 'UTC' });
  const { save: _save, ...kept } = BANK;
  assert.deepEqual((await one(drafted)).pay, [kept]);
});

test('payment details need their own permission', async () => {
  const { t, mira, spec } = await setup();
  await mira.as.mutation(api.desk.saveState, { desk: { payMethods: [BANK] } });
  const with_ = async (more) => caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'k', ...more })).key);
  const lines = await with_({ write: true, lines: true });
  const customer_id = (await lines('POST', 'customers', { name: 'Client' })).body.id;
  const made = (await lines('POST', 'invoices', spec({ customer_id }))).body;
  for (const call of [await with_({}), lines]) {
    for (const r of [await call('GET', 'invoices/' + made.id), await call('GET', 'invoices')]) assert.ok(!/Made-up Bank|"pay"/.test(JSON.stringify(r.body)));
  }
  assert.ok(!('pay' in made));
  /* the draft has them all the same */
  assert.deepEqual((await (await with_({ pay: true }))('GET', 'invoices/' + made.id)).body.pay, [BANK_OUT]);
});

test('links are https or nothing, and names and labels are the printed ones', async () => {
  const { call, save } = await setup({ pay: true });
  const links = {
    'wise.com/pay/x?a=1': 'https://wise.com/pay/x?a=1', 'http://pay.example.com/a': 'https://pay.example.com/a', 'HTTPS://Pay.Example.com': 'https://pay.example.com/', ' stripe.com/x ': 'https://stripe.com/x',
    'javascript:alert(1)': null, 'JavaScript://x.com/%0aalert(1)': null, 'https://javascript:alert(1)': null, 'data:text/html,<b>x': null, 'mailto:mira@x.com': null, 'ftp://x.com/a': null,
    'stripe.com@evil.example': null, 'https://stripe.com:x@evil.example/': null, 'stripe.com\\@evil.example': null, 'pay me': null, 'java\nscript:alert(1)': null, localhost: null, '//': null, '': null,
  };
  await save([byHand('INV-0100', { pay: Object.keys(links).map((link, n) => ({ id: 'p' + n, type: 'payoneer', link })) })]);
  assert.deepEqual((await call('GET', 'invoices/INV-0100')).body.pay.map((p) => p.link), Object.values(links));
  await save([byHand('INV-0101', { pay: [
    { id: 'a', type: 'paypal', email: ' mira@x.example ', link: 'paypal.me/x', secret: 'SECRET' }, { id: 'b', type: 'wise', holder: 'Mira', branch: 'Main', link: 'wise.com/x' },
    { id: 'c', type: 'other', name: 'Cash', note: 'At the door', extra: 'Small notes' }, { id: 'd', type: 'other' }, { id: 'e', type: 'toString', iban: 'HIDDEN' }, null, 'x',
  ] }), byHand('INV-0102', { pay: null })]);
  const { body } = await call('GET', 'invoices/INV-0101');
  assert.ok(!/SECRET|HIDDEN/.test(JSON.stringify(body)));
  assert.deepEqual(body.pay, [
    { kind: 'paypal', name: 'PayPal', link: 'https://paypal.me/x', email: 'mira@x.example', details: [], note: null },
    { kind: 'wise', name: 'Wise', link: 'https://wise.com/x', email: null, details: [{ label: 'Account holder', value: 'Mira' }, { label: 'Branch', value: 'Main' }], note: null },
    { kind: 'other', name: 'Cash', link: null, email: null, details: [], note: 'At the door\nSmall notes' },
    { kind: 'other', name: 'Other', link: null, email: null, details: [], note: null },
    { kind: 'other', name: 'Other', link: null, email: null, details: [], note: null },
  ]);
  assert.deepEqual((await call('GET', 'invoices/INV-0102')).body.pay, []);
});

/* ------------------------------------------------------ an older copy */

test('a desk that slept cannot undo a payment', async () => {
  const { call, spec, load, save, one, grave } = await setup();
  const { id } = (await call('POST', 'invoices', spec())).body;
  await call('POST', `invoices/${id}/status`, { status: 'sent' });
  const asleep = await load();
  await call('POST', `invoices/${id}/status`, { status: 'paid' });
  const r = await save([{ ...asleep.invoices[0], status: 'overdue' }], asleep.revs);
  assert.deepEqual(r.kept, [id]);
  assert.equal((await one(id)).status, 'paid');
  assert.equal((await grave('refused'))[0].row.status, 'overdue');
  /* awake again, it may undo the payment on purpose */
  const now = await load();
  const undone = { ...now.invoices[0], status: 'sent' };
  delete undone.paidAt;
  const ok = await save([undone], now.revs);
  assert.deepEqual(ok.kept, []);
  assert.equal((await one(id)).status, 'sent');
  /* and save again straight away with the version that save gave it */
  assert.deepEqual((await save([{ ...undone, notes: 'x' }], ok.revs)).kept, []);
});

test('nor can a phone, which is told, and keeps the rest of what it sent', async () => {
  const { call, spec, load, save, one, grave } = await setup();
  const { id } = (await call('POST', 'invoices', spec())).body;
  await call('POST', `invoices/${id}/status`, { status: 'sent' });
  const old = (await load()).invoices[0];
  await call('POST', `invoices/${id}/status`, { status: 'paid' });
  await assert.rejects(save([{ ...old, status: 'overdue' }]), (e) => /already paid/.test(JSON.stringify(e.data)));
  const r = await save([{ ...old, status: 'overdue' }, byHand('INV-0100')]);
  assert.deepEqual([r.kept, (await one(id)).status, (await one('INV-0100')).total], [[id], 'paid', 50]);
  assert.equal((await grave('refused')).length, 1);
  /* amounts of one that has left draft */
  await assert.rejects(save([{ ...(await one(id)), total: 1 }]), (e) => /changed somewhere else/.test(JSON.stringify(e.data)));
  /* undone on a desk that is up to date, the phone may carry on from there */
  const d = await load();
  const undone = { ...d.invoices.find((i) => i.id === id), status: 'sent' };
  delete undone.paidAt;
  await save([undone], d.revs);
  await save([{ ...(await one(id)), notes: 'phone' }]);
  assert.deepEqual([(await one(id)).status, (await one(id)).notes], ['sent', 'phone']);
  /* what the person marked themselves, they can undo there */
  await save([{ ...(await one(id)), status: 'paid', paidAt: 5 }]);
  const mine = { ...(await one(id)), status: 'sent' };
  delete mine.paidAt;
  await save([mine]);
  assert.equal((await one(id)).status, 'sent');
  /* a draft's client and lines both changed on a phone: still that invoice */
  const draft = (await call('POST', 'invoices', spec())).body.id;
  await save([{ ...(await one(draft)), clientId: 'other', lines: [{ description: 'New', amount: 5 }], total: 5, amount: 5, subtotal: 5 }]);
  assert.equal((await one(draft)).total, 5);
  assert.equal((await load()).invoices.length, 3);
});

test('the same number twice keeps both, and the person\'s keeps the number', async () => {
  for (const seen of [[], undefined]) {
    const { call, spec, save, one, load } = await setup();
    const { id } = (await call('POST', 'invoices', spec({ reference: 'q1' }))).body;
    const r = await save([byHand(id)], seen);
    assert.deepEqual(r.moved, []);
    assert.equal((await one(id)).total, 50);
    assert.equal((await one('INV-0002')).total, 1200);
    const list = (await call('GET', 'invoices')).body.data;
    assert.equal(list.find((i) => i.reference === 'q1').id, 'INV-0002');
    /* already sent, it stays, and the desk's takes the next number and is told */
    const third = (await call('POST', 'invoices', spec())).body.id;
    await call('POST', `invoices/${third}/status`, { status: 'sent' });
    const m = await save([byHand(third, { entryIds: ['e2'] })], seen);
    assert.deepEqual(m.moved, [{ id: 'INV-0003', to: 'INV-0004' }]);
    assert.equal((await one('INV-0003')).status, 'sent');
    assert.equal((await load()).invoices.length, 4);
  }
});

test('invoices nothing else touched save as they did', async () => {
  const { load, save, one } = await setup();
  await save([byHand('INV-0001')]);
  await save([byHand('INV-0001', { notes: 'phone' })]);
  const d = await load();
  assert.deepEqual((await save([byHand('INV-0001', { notes: 'desk' })], d.revs)).kept, []);
  assert.equal((await one('INV-0001')).notes, 'desk');
  /* saved again unchanged, the version stays */
  const v = (await load()).revs[0].rev;
  await save([await one('INV-0001')], (await load()).revs);
  assert.equal((await load()).revs[0].rev, v);
  /* a second desk with the older copy */
  assert.deepEqual((await save([byHand('INV-0001', { notes: 'other desk' })], d.revs)).kept, ['INV-0001']);
  /* removed, and put back from the trash: the version still goes up */
  await (await load(), save([], undefined, { remove: { invoices: ['INV-0001'] } }));
  await save([byHand('INV-0001')], []);
  assert.ok((await load()).revs[0].rev >= v);
});

test('a project that moves to a company takes its invoice\'s reference along', async () => {
  const { t, mira, call, spec, save, one } = await setup();
  const { id } = (await call('POST', 'invoices', spec({ reference: 'q1' }))).body;
  await mira.as.mutation(api.desk.save, { upsert: { projects: [{ id: 'p1', name: 'Site', tint: 'sky', model: 'fixed', rate: 0, price: 0, billed: 0, billedMinutes: 0, historyMinutes: 0, archived: false }] }, remove: {} });
  await save([{ ...(await one(id)), projectId: 'p1' }]);
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  await mira.as.mutation(api.teams.moveProject, { project: 'p1', to: team });
  const co = caller(t, (await mira.as.mutation(api.apiKeys.create, { name: 'x', team })).key);
  assert.equal((await co('GET', 'invoices')).body.data[0].reference, 'q1');
  assert.equal((await call('GET', 'invoices')).body.data.length, 0);
});
