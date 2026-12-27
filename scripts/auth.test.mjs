/* Signing in (convex/auth.ts) against the sign-in library's December 2026
   advisories: guessing a password through sign-up, and spending one person's
   code on another. In memory, with made-up accounts and keys. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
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
