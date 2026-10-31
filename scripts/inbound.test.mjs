/* npm test (node --test scripts/inbound.test.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { addresses, forInvolets } from '../api/_lib/inbound.js';

/* The Resend account is shared, and every app's received mail reaches every
   email.received webhook. This is the delivery that was mis-handled on
   2026-10-31: a reply to Macloving support. */
test('mail for another app on the account is not ours', () => {
  const to = addresses(['support@macloving.app']).concat(addresses([]));
  assert.equal(forInvolets(to), false);
});

test('look-alike domains are not involets.com', () => {
  assert.equal(forInvolets(addresses(['a@notinvolets.com', 'b@involets.com.evil.io'])), false);
});

test('involets.com in any recipient field, case or form', () => {
  assert.equal(forInvolets(addresses('Support <Support+T-1046@Involets.com>')), true);
  assert.equal(forInvolets(addresses(['x@folevi.com', { email: 'support@involets.com' }])), true);
  assert.equal(forInvolets(addresses('reply@mail.involets.com')), true);
});

test('no recipients at all is not ours', () => {
  assert.equal(forInvolets(addresses(undefined)), false);
});
