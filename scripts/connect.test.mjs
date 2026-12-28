/* Connect, Allow: other apps let in without a key (convex/oauth.ts). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadConvex } from './lib/convex-test.mjs';

const { start, api, internal, done } = await loadConvex();
after(done);

const SITE = 'https://www.involets.com';
const BACK = 'https://crossway.example/connected?from=involets';
const VERIFIER = 'v'.repeat(50);
const s256 = (s) => createHash('sha256').update(s).digest('base64url');
const FAR = Date.now() + 9e9;

async function person(t, name, session = {}) {
  const { userId, sessionId } = await t.run(async (ctx) => {
    const userId = await ctx.db.insert('users', { name, email: name.toLowerCase() + '@made-up.example', plan: 'team' });
    return { userId, sessionId: await ctx.db.insert('authSessions', { userId, expirationTime: FAR, ...session }) };
  });
  return { userId, sessionId, as: t.withIdentity({ subject: userId + '|' + sessionId }) };
}
const register = async (t, body = {}, headers = {}) => {
  const r = await t.fetch('/oauth/register', { method: 'POST', headers, body: JSON.stringify({ client_name: 'Crossway', redirect_uris: [BACK], token_endpoint_auth_method: 'none', ...body }) });
  return { status: r.status, body: await r.json(), headers: r.headers };
};
const form = async (t, step, fields, headers = {}) => {
  const r = await t.fetch('/oauth/' + step, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(fields).toString() });
  return { status: r.status, body: await r.json(), headers: r.headers };
};
const asked = (clientId, more = {}) => ({
  clientId, redirectUri: BACK, responseType: 'code', codeChallenge: s256(VERIFIER), codeChallengeMethod: 'S256',
  scope: 'invoices:read invoices:write', state: 'st&te 1', resource: SITE + '/api/v1', ...more,
});
const codeIn = (url) => new URL(url).searchParams.get('code');
const swap = (t, clientId, code, more = {}) => form(t, 'token', { grant_type: 'authorization_code', code, code_verifier: VERIFIER, client_id: clientId, redirect_uri: BACK, ...more });
const renew = (t, refresh_token, more = {}) => form(t, 'token', { grant_type: 'refresh_token', refresh_token, ...more });
async function connect(t, who, { write = true, team, lines } = {}) {
  const { client_id } = (await register(t)).body;
  const { url } = await who.as.mutation(api.oauth.approve, { request: asked(client_id), write, ...(team ? { team } : {}), ...(lines ? { lines } : {}) });
  const r = await swap(t, client_id, codeIn(url));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { clientId: client_id, code: codeIn(url), ...r.body };
}
const call = async (t, path, token, body) => {
  const r = await t.fetch('/api/v1/' + path, body
    ? { method: 'POST', headers: { authorization: 'Bearer ' + token, 'idempotency-key': 'k' + Math.random() }, body: JSON.stringify(body) }
    : { headers: { authorization: 'Bearer ' + token } });
  return { status: r.status, body: await r.json(), headers: r.headers };
};
const refuses = (p, code) => assert.rejects(p, (e) => { const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; assert.equal(d?.code, code, String(e)); return true; });
/* As if this much time had passed for every connection. */
const age = (t, ms) => t.run(async (ctx) => {
  for (const k of await ctx.db.query('apiKeys').collect()) {
    await ctx.db.patch(k._id, { app: { ...k.app, accessUntil: k.app.accessUntil - ms, refreshUntil: k.app.refreshUntil - ms, renewedAt: k.app.renewedAt - ms } });
  }
});

test('discovery names every address', async () => {
  const r = await start().fetch('/.well-known/oauth-authorization-server');
  const b = await r.json();
  assert.equal(b.issuer, SITE);
  assert.equal(b.authorization_endpoint, SITE + '/oauth/authorize');
  assert.equal(b.token_endpoint, SITE + '/oauth/token');
  assert.equal(b.registration_endpoint, SITE + '/oauth/register');
  assert.equal(b.revocation_endpoint, SITE + '/oauth/revoke');
  assert.deepEqual(b.code_challenge_methods_supported, ['S256']);
  assert.deepEqual(b.scopes_supported, ['invoices:read', 'invoices:write', 'invoices:payment']);
  assert.equal(b.authorization_response_iss_parameter_supported, true);
  const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
  assert.ok(rewrites.some((w) => w.source === '/.well-known/oauth-authorization-server'));
});

test('the Allow page is never framed or kept', () => {
  const rules = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url))).headers;
  /* a later rule wins on Vercel, so it has to come after the one for every page */
  const at = rules.findIndex((h) => h.source === '/oauth/authorize');
  assert.ok(at > rules.findIndex((h) => h.source === '/(.*)'));
  const h = Object.fromEntries(rules[at].headers.map((x) => [x.key, x.value]));
  assert.equal(h['X-Frame-Options'], 'DENY');
  assert.equal(h['Content-Security-Policy'], "frame-ancestors 'none'");
  assert.equal(h['Cache-Control'], 'no-store');
  assert.equal(h['Referrer-Policy'], 'no-referrer');
});

test('registering: only safe addresses, only public clients', async () => {
  const t = start();
  const ok = await register(t);
  assert.equal(ok.status, 201);
  assert.match(ok.body.client_id, /^ivc_/);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  for (const u of ['http://localhost:3000/connected', 'http://127.0.0.1:9/x', 'http://[::1]:9/x']) assert.equal((await register(t, { redirect_uris: [u] })).status, 201, u);
  for (const u of ['http://crossway.example/x', 'http://localhost.evil.example/', 'javascript:alert(1)', 'app://x', 'https://a.example/#x', 'https://a.example/#', 'https://me:pw@a.example/', 'nonsense', 7]) {
    const r = await register(t, { redirect_uris: [u] });
    assert.equal(r.status, 400, String(u));
    assert.equal(r.body.error, 'invalid_redirect_uri');
  }
  assert.equal((await register(t, { redirect_uris: [] })).status, 400);
  assert.equal((await register(t, { redirect_uris: Array(6).fill(BACK) })).status, 400);
  assert.equal((await register(t, { token_endpoint_auth_method: 'client_secret_post' })).body.error, 'invalid_client_metadata');
  assert.equal((await register(t, { client_name: ' \u202e ' })).body.error, 'invalid_client_metadata');
  assert.equal((await register(t, { client_name: 'Cross\u202eway\n' })).body.client_name, 'Crossway');
  assert.equal((await t.fetch('/oauth/register', { method: 'POST', body: 'no' })).status, 400);
});

test('registering is limited per address, and per connection whatever address is claimed', async () => {
  const t = start().withRequestMetadata({ ip: '203.0.113.9' });
  const as = (ip) => register(t, {}, { 'x-forwarded-for': ip });
  for (let i = 0; i < 20; i++) assert.equal((await as('198.51.100.1')).status, 201);
  const r = await as('198.51.100.1');
  assert.equal(r.status, 429);
  assert.ok(r.headers.get('retry-after'));
  let made = 20;
  for (let i = 0; i < 200; i++) if ((await as('192.0.2.' + i)).status === 201) made++;
  assert.equal(made, 200);
  const names = await t.run(async (ctx) => (await ctx.db.query('counters').collect()).map((c) => c.name).join());
  assert.ok(!/198\.51|203\.0/.test(names), 'no address is stored');
});

test('what the page shows, and requests that are stopped', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { client_id } = (await register(t)).body;
  const ask = (more) => mira.as.query(api.oauth.prepare, { request: asked(client_id, more) });
  const r = await ask();
  assert.equal(r.ok, true);
  assert.deepEqual(r.app, { name: 'Crossway', host: 'crossway.example' });
  assert.equal(r.write, true);
  assert.deepEqual(r.spaces, [{ id: '', name: 'Personal', why: null }]);
  const no = new URL(r.cancel);
  assert.equal(no.origin + no.pathname, 'https://crossway.example/connected');
  assert.deepEqual(Object.fromEntries(no.searchParams), { from: 'involets', error: 'access_denied', state: 'st&te 1', iss: SITE });
  assert.equal((await ask({ scope: 'invoices:read' })).write, false);
  assert.equal((await ask({ scope: undefined })).write, false);

  /* nothing to trust: no way back */
  for (const more of [{ clientId: 'ivc_nobody' }, { redirectUri: BACK + '&x=1' }, { redirectUri: 'https://evil.example/' }, { redirectUri: BACK.replace('https', 'HTTPS') }]) {
    const s = await ask(more);
    assert.equal(s.ok, false); assert.equal(s.back, null, JSON.stringify(more));
  }
  /* a known app that asked wrongly is told so */
  for (const [more, error] of [
    [{ responseType: 'token' }, 'unsupported_response_type'], [{ codeChallengeMethod: 'plain' }, 'invalid_request'], [{ codeChallenge: '' }, 'invalid_request'],
    [{ resource: 'https://other.example' }, 'invalid_target'], [{ scope: 'everything' }, 'invalid_scope'], [{ scope: 'invoices:write' }, 'invalid_scope'],
  ]) {
    const s = await ask(more);
    assert.equal(s.ok, false);
    assert.equal(new URL(s.back).searchParams.get('error'), error);
    await refuses(mira.as.mutation(api.oauth.approve, { request: asked(client_id, more), write: true }), 'bad-request');
  }
  await refuses(t.query(api.oauth.prepare, { request: asked(client_id) }), 'signed-out');
});

test('allow, swap, and the same answers a key gets', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const c = await connect(t, mira);
  assert.equal(c.token_type, 'Bearer');
  assert.equal(c.expires_in, 3600);
  assert.equal(c.scope, 'invoices:read invoices:write');
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'Old way', write: true });
  for (const path of ['me', 'invoices', 'customers', 'invoices/none']) {
    const [a, b] = [await call(t, path, c.access_token), await call(t, path, key)];
    assert.deepEqual([a.status, a.body], [b.status, b.body]);
  }
  const made = await call(t, 'customers', c.access_token, { name: 'Halden Bakery', email: 'jonas@halden.example' });
  assert.equal(made.status, 201);
  const inv = await call(t, 'invoices', c.access_token, { customer_id: made.body.id, currency: 'USD', issued: '2026-12-01', due: '2026-12-15', lines: [{ label: 'Work', amount: 5000 }] });
  assert.equal(inv.status, 201);
  assert.equal(inv.body.status, 'draft');
});

test('the second permission can be left out', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const c = await connect(t, mira, { write: false });
  assert.equal(c.scope, 'invoices:read');
  assert.deepEqual((await call(t, 'me', c.access_token)).body.can, ['read']);
  const r = await call(t, 'customers', c.access_token, { name: 'x' });
  assert.equal(r.status, 403);
  assert.match(r.body.message, /connection/i);
  assert.equal((await renew(t, c.refresh_token)).body.scope, 'invoices:read');
  /* and never more than the app asked for */
  const { client_id } = (await register(t)).body;
  const { url } = await mira.as.mutation(api.oauth.approve, { request: asked(client_id, { scope: 'invoices:read' }), write: true });
  assert.equal((await swap(t, client_id, codeIn(url))).body.scope, 'invoices:read');
});

test('a code: once, five minutes, only with its secret, app and address', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { client_id } = (await register(t)).body;
  const other = (await register(t)).body.client_id;
  const fresh = async () => codeIn((await mira.as.mutation(api.oauth.approve, { request: asked(client_id), write: true })).url);
  const wrong = async (r) => { const x = await r; assert.equal(x.status, 400); assert.equal(x.body.error, 'invalid_grant'); };
  for (const more of [{ code_verifier: 'w'.repeat(50) }, { client_id: other }, { redirect_uri: 'https://crossway.example/other' }]) {
    const code = await fresh();
    await wrong(swap(t, client_id, code, more));
    await wrong(swap(t, client_id, code)); // spent by the try
  }
  const late = await fresh();
  await t.run(async (ctx) => { for (const c of await ctx.db.query('oauthCodes').collect()) { assert.ok(c.until - Date.now() <= 5 * 60000); await ctx.db.patch(c._id, { until: Date.now() - 1 }); } });
  await wrong(swap(t, client_id, late));
  await wrong(swap(t, client_id, 'made-up'));
  assert.equal((await swap(t, client_id, 'x', { resource: 'https://other.example' })).body.error, 'invalid_target');
  assert.equal((await form(t, 'token', { grant_type: 'password' })).body.error, 'unsupported_grant_type');
  assert.equal((await form(t, 'token', { grant_type: 'authorization_code' })).body.error, 'invalid_request');
  assert.equal((await t.fetch('/oauth/token', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } })).status, 400);

  /* tried a second time after it worked: what it gave is taken back */
  const c = await connect(t, mira);
  await wrong(swap(t, c.clientId, c.code));
  assert.equal((await call(t, 'me', c.access_token)).status, 401);
  await wrong(renew(t, c.refresh_token));
});

test('access lasts an hour; refresh is replaced each time and copied ones end it', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const a = await connect(t, mira);
  await age(t, 61 * 60000);
  const over = await call(t, 'me', a.access_token);
  assert.equal(over.status, 401);
  assert.match(over.headers.get('www-authenticate'), /invalid_token/);
  assert.equal((await call(t, 'customers', a.access_token, { name: 'x' })).status, 401);

  await renew(t, a.refresh_token, { client_id: 'ivc_other' }).then((r) => assert.equal(r.status, 400));
  const b = (await renew(t, a.refresh_token, { client_id: a.clientId })).body;
  assert.notEqual(b.refresh_token, a.refresh_token);
  assert.equal((await call(t, 'me', b.access_token)).status, 200);
  assert.equal((await call(t, 'me', a.access_token)).status, 401);

  /* the answer got lost: the same token again, at once, still works */
  const c = (await renew(t, a.refresh_token)).body;
  assert.equal((await call(t, 'me', c.access_token)).status, 200);
  const d = (await renew(t, c.refresh_token)).body;
  /* later, it is a copy, and the connection ends for both */
  await age(t, 2 * 60000);
  assert.equal((await renew(t, c.refresh_token)).body.error, 'invalid_grant');
  assert.equal((await renew(t, d.refresh_token)).body.error, 'invalid_grant');
  assert.equal((await call(t, 'me', d.access_token)).status, 401);
});

test('unused for 90 days it ends, and is cleared; used, it goes on', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  let c = await connect(t, mira);
  for (let i = 0; i < 3; i++) { await age(t, 80 * 864e5); const r = await renew(t, c.refresh_token); assert.equal(r.status, 200); c = r.body; }
  await mira.as.mutation(api.apiKeys.create, { name: 'A key' });
  await t.run(async (ctx) => { for (const k of await ctx.db.query('apiKeys').collect()) if (k.app) await ctx.db.patch(k._id, { app: { ...k.app, refreshUntil: Date.now() - 1 } }); });
  assert.equal((await renew(t, c.refresh_token)).status, 400);
  await t.mutation(internal.oauth.clear, {});
  assert.deepEqual((await mira.as.query(api.apiKeys.apps, {})).length, 0);
  assert.deepEqual((await mira.as.query(api.apiKeys.list, {})).map((k) => k.name), ['A key']);
});

test('who may allow: the rules for making a key', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const sam = await person(t, 'Sam');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  const { client_id } = (await register(t)).body;
  const allow = (who, more = {}) => who.as.mutation(api.oauth.approve, { request: asked(client_id), write: true, ...more });
  await refuses(allow(sam, { team }), 'forbidden');
  const member = await t.run((ctx) => ctx.db.insert('teamMembers', { teamId: team, userId: sam.userId, role: 'member', joinedAt: 1 }));
  await refuses(allow(sam, { team }), 'forbidden');
  let shown = await sam.as.query(api.oauth.prepare, { request: asked(client_id) });
  assert.match(shown.spaces.find((s) => s.id === team).why, /owner and admins/);

  await t.run((ctx) => ctx.db.patch(member, { role: 'admin' }));
  const c = await connect(t, sam, { team });
  assert.deepEqual((await call(t, 'me', c.access_token)).body, { id: team, name: 'Airly Studio', kind: 'company', can: ['read', 'write'], tax_percent: 0 });

  /* no longer an admin: over at once, for the hour and for renewing */
  await t.run((ctx) => ctx.db.patch(member, { role: 'member' }));
  assert.equal((await call(t, 'me', c.access_token)).status, 401);
  assert.equal((await renew(t, c.refresh_token)).status, 400);
  /* and between Allow and the swap */
  await t.run((ctx) => ctx.db.patch(member, { role: 'admin' }));
  const { url } = await allow(sam, { team });
  await t.run((ctx) => ctx.db.patch(member, { role: 'member' }));
  assert.equal((await swap(t, client_id, codeIn(url))).status, 400);

  await t.run((ctx) => ctx.db.patch(mira.userId, { plan: undefined }));
  await refuses(allow(mira, { team }), 'team-inactive');
  shown = await mira.as.query(api.oauth.prepare, { request: asked(client_id) });
  assert.match(shown.spaces.find((s) => s.id === team).why, /plan/);

  const phone = await person(t, 'Phone');
  await t.run((ctx) => ctx.db.insert('sessionMeta', { userId: phone.userId, sessionId: phone.sessionId, connected: 'phone', verified: true, aal2: false, lastSeen: Date.now(), createdAt: Date.now() }));
  await refuses(allow(phone), 'connected');
  await refuses(t.mutation(api.oauth.approve, { request: asked(client_id), write: true }), 'signed-out');
});

test('leaving the company or deleting the account ends it', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const team = await mira.as.mutation(api.teams.create, { name: 'Airly Studio' });
  const own = await connect(t, mira);
  const co = await connect(t, mira, { team });
  await t.run(async (ctx) => { for (const m of await ctx.db.query('teamMembers').collect()) await ctx.db.delete(m._id); });
  assert.equal((await call(t, 'me', co.access_token)).status, 401);
  assert.equal((await call(t, 'me', own.access_token)).status, 200);
  await t.run((ctx) => ctx.db.delete(mira.userId));
  assert.equal((await call(t, 'me', own.access_token)).status, 401);
  assert.equal((await renew(t, own.refresh_token)).status, 400);
});

test('listed beside the keys and removable, there or by the app', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const sam = await person(t, 'Sam');
  const c = await connect(t, mira);
  const { key } = await mira.as.mutation(api.apiKeys.create, { name: 'A key' });
  assert.deepEqual((await mira.as.query(api.apiKeys.list, {})).map((k) => k.name), ['A key']);
  const [app] = await mira.as.query(api.apiKeys.apps, {});
  assert.deepEqual([app.name, app.host, app.write, app.mine], ['Crossway', 'crossway.example', true, true]);
  assert.ok(!/hash|iva_|ivr_/i.test(JSON.stringify(app)));
  await refuses(sam.as.mutation(api.apiKeys.remove, { key: app.id }), 'forbidden');
  await mira.as.mutation(api.apiKeys.remove, { key: app.id });
  assert.equal((await call(t, 'me', c.access_token)).status, 401);
  assert.equal((await renew(t, c.refresh_token)).status, 400);

  for (const which of ['access_token', 'refresh_token']) {
    const d = await connect(t, mira);
    assert.equal((await form(t, 'revoke', { token: d[which] })).status, 200);
    assert.equal((await call(t, 'me', d.access_token)).status, 401);
  }
  assert.equal((await form(t, 'revoke', { token: 'unknown' })).status, 200);
  /* a pasted key is not the app's to remove */
  await form(t, 'revoke', { token: key });
  assert.equal((await call(t, 'me', key)).status, 200);
});

test('ten keys and twenty apps, counted apart', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { client_id } = (await register(t)).body;
  for (let i = 0; i < 20; i++) {
    const { url } = await mira.as.mutation(api.oauth.approve, { request: asked(client_id), write: true });
    assert.equal((await swap(t, client_id, codeIn(url))).status, 200);
  }
  await refuses(mira.as.mutation(api.oauth.approve, { request: asked(client_id), write: true }), 'app-limit');
  for (let i = 0; i < 10; i++) await mira.as.mutation(api.apiKeys.create, { name: 'k' + i });
  await refuses(mira.as.mutation(api.apiKeys.create, { name: 'one more' }), 'key-limit');
});

test('only hashes are kept, and nothing is logged', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const said = [];
  const real = {};
  for (const m of ['log', 'warn', 'error', 'info', 'debug']) { real[m] = console[m]; console[m] = (...a) => said.push(a.join(' ')); }
  let c, d;
  try { c = await connect(t, mira); d = (await renew(t, c.refresh_token)).body; await swap(t, c.clientId, 'bad'); } finally { Object.assign(console, real); }
  const kept = await t.run(async (ctx) => JSON.stringify([await ctx.db.query('apiKeys').collect(), await ctx.db.query('oauthCodes').collect(), await ctx.db.query('counters').collect()]));
  for (const secret of [c.code, c.access_token, c.refresh_token, d.access_token, d.refresh_token]) {
    assert.ok(secret && !kept.includes(secret) && !said.join().includes(secret));
  }
});

test('invoice lines only for those who were told, and still after a renewal', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const old = await connect(t, mira);
  const now = await connect(t, mira, { lines: true });
  assert.deepEqual((await call(t, 'me', old.access_token)).body.can, ['read', 'write']);
  assert.deepEqual((await call(t, 'me', now.access_token)).body.can, ['read', 'write', 'lines']);
  assert.deepEqual((await call(t, 'me', (await renew(t, now.refresh_token)).body.access_token)).body.can, ['read', 'write', 'lines']);
  assert.deepEqual((await mira.as.query(api.apiKeys.apps, {})).map((a) => a.lines), [true, false]);
});

test('payment details are asked for on their own, and only given if allowed', async () => {
  const t = start();
  const mira = await person(t, 'Mira');
  const { client_id } = (await register(t)).body;
  const scope = 'invoices:read invoices:payment';
  const prepared = (more) => mira.as.query(api.oauth.prepare, { request: asked(client_id, more) });
  assert.deepEqual([(await prepared({ scope })).pay, (await prepared({})).pay], [true, false]);
  const allow = async (more, args) => (await swap(t, client_id, codeIn((await mira.as.mutation(api.oauth.approve, { request: asked(client_id, more), write: true, lines: true, ...args })).url))).body;
  const yes = await allow({ scope }, { pay: true });
  assert.equal(yes.scope, scope);
  assert.deepEqual((await call(t, 'me', yes.access_token)).body.can, ['read', 'lines', 'pay']);
  const later = (await renew(t, yes.refresh_token)).body;
  assert.equal(later.scope, scope);
  assert.deepEqual((await call(t, 'me', later.access_token)).body.can, ['read', 'lines', 'pay']);
  /* unticked, or allowed by a page that never showed it */
  for (const args of [{ pay: false }, {}]) {
    const no = await allow({ scope }, args);
    assert.equal(no.scope, 'invoices:read');
    assert.deepEqual((await call(t, 'me', no.access_token)).body.can, ['read', 'lines']);
  }
  /* allowed for an app that never asked */
  assert.deepEqual((await call(t, 'me', (await allow({}, { pay: true })).access_token)).body.can, ['read', 'write', 'lines']);
  assert.deepEqual((await mira.as.query(api.apiKeys.apps, {})).map((a) => a.pay), [false, false, false, true]);
});
