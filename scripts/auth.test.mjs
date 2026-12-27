/* Signing in (convex/auth.ts) against the sign-in library's December 2026
   advisories: guessing a password through sign-up, and spending one person's
   code on another; and two-factor on top of it. In memory, with made-up accounts and keys. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { generateKeyPair, exportPKCS8, exportJWK } from 'jose';
import { loadConvex } from './lib/convex-test.mjs';

const keys = await generateKeyPair('RS256', { extractable: true });
Object.assign(process.env, {
  JWT_PRIVATE_KEY: (await exportPKCS8(keys.privateKey)).trimEnd().replace(/\n/g, ' '),
  JWKS: JSON.stringify({ keys: [{ use: 'sig', ...(await exportJWK(keys.publicKey)) }] }),
  SITE_URL: 'http://127.0.0.1:4321', CONVEX_SITE_URL: 'http://127.0.0.1:3211', CONVEX_CLOUD_URL: 'http://127.0.0.1:3210',
});
delete process.env.RESEND_API_KEY;

/* with no mail set up, a local deployment logs the code instead */
const codes = {};
const log = console.log;
console.log = (...a) => {
  const m = /^\[local\] (verify|reset) code for (\S+): (\d{8})$/.exec(String(a[0]));
  if (m) codes[m[1] + ' ' + m[2]] = m[3]; else log(...a);
};
const { start, api, done } = await loadConvex();
after(() => { console.log = log; done(); });

const PW = 'made-up-pass-1';
const signIn = (t, params) => t.action(api.auth.signIn, { provider: 'password', params }).then((r) => !!r?.tokens, () => false);
async function join(t, email) {
  await signIn(t, { email, password: PW, name: 'Mira', flow: 'signUp' });
  return signIn(t, { email, code: codes['verify ' + email], flow: 'email-verification' });
}

test('sign up, confirm, sign in', async () => {
  const t = start();
  assert.equal(await signIn(t, { email: 'mira@made-up.example', password: PW, flow: 'signUp' }), false);
  assert.equal(await signIn(t, { email: 'mira@made-up.example', code: codes['verify mira@made-up.example'], flow: 'email-verification' }), true);
  assert.equal(await signIn(t, { email: 'mira@made-up.example', password: PW, flow: 'signIn' }), true);
  assert.equal(await signIn(t, { email: 'mira@made-up.example', password: 'wrong-pass', flow: 'signIn' }), false);
});

test('a password cannot be guessed without limit, through sign-in or sign-up', async () => {
  for (const flow of ['signIn', 'signUp']) {
    const t = start();
    const email = flow.toLowerCase() + '@made-up.example';
    assert.equal(await join(t, email), true);
    for (let i = 0; i < 15; i++) assert.equal(await signIn(t, { email, password: 'wrong-guess-' + i, flow }), false);
    assert.equal(await signIn(t, { email, password: PW, flow }), false, flow);
  }
});

test('a reset code opens only the account it was sent for, once', async () => {
  const t = start();
  await join(t, 'mira@made-up.example');
  await join(t, 'sam@made-up.example');
  await signIn(t, { email: 'mira@made-up.example', flow: 'reset' });
  const code = codes['reset mira@made-up.example'];
  const reset = (email) => signIn(t, { email, code, newPassword: 'made-up-pass-2', flow: 'reset-verification' });
  assert.equal(await reset('sam@made-up.example'), false);
  assert.equal(await signIn(t, { code, flow: 'reset-verification', newPassword: 'made-up-pass-2' }), false);
  assert.equal(await reset('mira@made-up.example'), true);
  assert.equal(await reset('mira@made-up.example'), false);
  assert.equal(await signIn(t, { email: 'mira@made-up.example', password: 'made-up-pass-2', flow: 'signIn' }), true);
  assert.equal(await signIn(t, { email: 'sam@made-up.example', password: PW, flow: 'signIn' }), true);
});

/* A code as an authenticator app makes it (RFC 6238), worked out here rather
   than with the server's own convex/lib/totp.ts. */
function totp(secret, step) {
  const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const at = Buffer.alloc(8); at.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(at).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1e6).padStart(6, '0');
}
const step = () => Math.floor(Date.now() / 30000);
/* the same sign-in, as the person whose token it is */
async function session(t, params) {
  const r = await t.action(api.auth.signIn, { provider: 'password', params });
  return t.withIdentity({ subject: JSON.parse(Buffer.from(r.tokens.token.split('.')[1], 'base64url')).sub });
}
const refused = (p, code) => assert.rejects(p, (e) => (typeof e.data === 'string' ? JSON.parse(e.data) : e.data).code === code);

test('two-factor still stands between a password and the desk', async () => {
  const t = start();
  const email = 'mira@made-up.example';
  await join(t, email);
  const desk = await session(t, { email, password: PW, flow: 'signIn' });
  const other = await session(t, { email, password: PW, flow: 'signIn' });
  const { factorId, secret } = await desk.mutation(api.twofa.enroll, {});
  await assert.rejects(desk.mutation(api.twofa.confirm, { factorId, code: '000000' }));
  const { codes: recovery } = await desk.mutation(api.twofa.confirm, { factorId, code: totp(secret, step()) });
  await desk.query(api.desk.load, {});
  await refused(other.query(api.desk.load, {}), 'signed-out');

  const later = await session(t, { email, password: PW, flow: 'signIn' });
  await refused(later.query(api.desk.load, {}), 'needs2fa');
  assert.equal((await later.mutation(api.twofa.verify, { code: '000000' })).ok, false);
  await refused(later.query(api.desk.load, {}), 'needs2fa');
  assert.equal((await later.mutation(api.twofa.verify, { code: totp(secret, step() + 1) })).ok, true);
  await later.query(api.desk.load, {});

  /* a reset password is no way round it */
  await signIn(t, { email, flow: 'reset' });
  const reset = await session(t, { email, code: codes['reset ' + email], newPassword: 'made-up-pass-2', flow: 'reset-verification' });
  await refused(reset.query(api.desk.load, {}), 'needs2fa');
  await reset.mutation(api.twofa.recover, { code: recovery[0] });
  await reset.query(api.desk.load, {});
});
