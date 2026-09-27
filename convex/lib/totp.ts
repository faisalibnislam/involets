/* Time-based one-time passwords (RFC 6238), as every authenticator app
 * computes them: HMAC-SHA1 over the 30-second step, dynamically truncated to
 * six digits. The same algorithm involets-2fa.jsx ran in the browser, moved
 * to where the secret now lives.
 */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function fromBase32(text: string): Uint8Array {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

/* A new secret: 20 bytes, the length RFC 4226 recommends for SHA-1. */
export function newSecret(): string {
  const b = new Uint8Array(20);
  crypto.getRandomValues(b);
  return base32(b);
}

export function stepAt(ms: number): number {
  return Math.floor(ms / 1000 / 30);
}

export async function codeFor(secret: string, step: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    fromBase32(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const counter = new Uint8Array(8);
  let s = step;
  for (let i = 7; i >= 0; i -= 1) {
    counter[i] = s & 255;
    s = Math.floor(s / 256);
  }
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter));
  const off = mac[mac.length - 1] & 15;
  const n =
    ((mac[off] & 127) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(n % 1000000).padStart(6, "0");
}

/* The step a code matches, or null. The step before and after are accepted
   too — a phone's clock a few seconds out, or a code typed as it rolled over
   — and `after` refuses a step already spent, so a code seen over somebody's
   shoulder cannot be used a second time. */
export async function matchStep(
  secret: string,
  code: string,
  now: number,
  after?: number,
): Promise<number | null> {
  const typed = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(typed)) return null;
  const here = stepAt(now);
  for (const step of [here - 1, here, here + 1]) {
    if (after !== undefined && step <= after) continue;
    if ((await codeFor(secret, step)) === typed) return step;
  }
  return null;
}

/* The colon between issuer and account stays literal: the key-URI format
   allows it encoded, and some older authenticator apps then show the whole
   thing as the account name. */
export function otpauthUri(secret: string, account: string): string {
  const label = "Involets:" + encodeURIComponent(account);
  return `otpauth://totp/${label}?secret=${secret}&issuer=Involets&algorithm=SHA1&digits=6&period=30`;
}
