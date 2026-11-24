/* Sign in with Apple, on the server.
 *
 * The iPhone app shows Apple's own sheet, and the desk and the Mac app open
 * Apple's sign-in page; either way the client gets back an identity token: a
 * JWT Apple signs, naming the person (`sub`, stable for this team) and, when
 * they shared it, their address (the real one, or a private relay address
 * that forwards to it). It is checked here against Apple's published keys:
 * the issuer, the audience (one of APPLE_CLIENTS), the expiry, and the nonce
 * the app made for this one sign-in, so a token seen once cannot be replayed.
 *
 * Apple also hands over a one-time authorization code. Spent with a client
 * secret (a short JWT signed with the team's Sign in with Apple key), it gives
 * a refresh token, which is what Apple asks to be revoked when the account is
 * deleted. The key is APPLE_SIGNIN_KEY (the .p8's PEM text) and
 * APPLE_SIGNIN_KEY_ID in the deployment's environment; without them signing
 * in still works and there is simply nothing to revoke later.
 */
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";

export const APPLE_TEAM = "7K32QQ2FX8";
/* Who a token may be made for (`aud`), and so the client id its refresh
   token is spent and revoked with:
   - the iPhone and iPad app, by bundle id: app.involets.Involets since the
     rebuild of November 2026, and com.airlystudio.involets before it (the
     App Store record's, which the shipping app kept);
   - APPLE_WEB, the Services ID behind Apple's own sign-in page, which the
     desk and the Mac menu bar app open (November 2026). Apple does not let a
     Developer ID Mac app use Sign in with Apple itself, so the Mac goes
     through the page like the desk. It is grouped with the iPhone app's App
     ID, and Apple's user id is the team's, so the same person reaches the
     same account from any of them. */
export const APPLE_WEB = "app.involets.web";
/* Where Apple's page posts back (api/config.js, ?apple=return). A code from
   the page is spent with this same address. */
export const APPLE_WEB_RETURN = "https://www.involets.com/api/apple/return";
export const APPLE_CLIENTS = ["app.involets.Involets", "com.airlystudio.involets", APPLE_WEB];
/* What a stored token with no client was made for: the app before the rebuild. */
export const APPLE_CLIENT_BEFORE = "com.airlystudio.involets";
const ISSUER = "https://appleid.apple.com";

const keys = createRemoteJWKSet(new URL(ISSUER + "/auth/keys"));

async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type AppleIdentity = { sub: string; email?: string; emailVerified: boolean; privateRelay: boolean; client: string };

/* Throws on anything Apple did not sign for this app, just now, for this nonce. */
export async function verifyAppleIdentity(token: string, nonce: string): Promise<AppleIdentity> {
  const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: APPLE_CLIENTS });
  if (!nonce || payload.nonce !== (await sha256Hex(nonce))) throw new Error("nonce");
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) throw new Error("sub");
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : undefined;
  /* Apple writes these two as booleans or as the strings "true"/"false" */
  const yes = (v: unknown) => v === true || v === "true";
  const aud = Array.isArray(payload.aud) ? payload.aud[0] : payload.aud;
  const client = APPLE_CLIENTS.find((c) => c === aud) ?? APPLE_CLIENTS[0];
  return { sub, email, emailVerified: !!email && yes(payload.email_verified), privateRelay: yes(payload.is_private_email), client };
}

/* The client secret Apple's token endpoints ask for: five minutes long. */
async function clientSecret(client: string): Promise<string | null> {
  const pem = process.env.APPLE_SIGNIN_KEY;
  const kid = process.env.APPLE_SIGNIN_KEY_ID;
  if (!pem || !kid) return null;
  const key = await importPKCS8(pem.replace(/\\n/g, "\n"), "ES256");
  return await new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid })
    .setIssuer(APPLE_TEAM)
    .setSubject(client)
    .setAudience(ISSUER)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

export const canRevoke = () => !!(process.env.APPLE_SIGNIN_KEY && process.env.APPLE_SIGNIN_KEY_ID);

/* The authorization code, spent once for a refresh token. Null without a key. */
export async function refreshTokenFor(code: string, client: string): Promise<string | null> {
  const secret = await clientSecret(client);
  if (!secret) return null;
  const res = await fetch(ISSUER + "/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: client,
      client_secret: secret,
      code,
      grant_type: "authorization_code",
      ...(client === APPLE_WEB ? { redirect_uri: APPLE_WEB_RETURN } : {}),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { refresh_token?: string; error?: string };
  if (!res.ok || !body.refresh_token) throw new Error("apple token " + res.status + " " + (body.error ?? ""));
  return body.refresh_token;
}

/* Tells Apple this app no longer holds the person's sign-in. */
export async function revokeAppleToken(refreshToken: string, client: string): Promise<void> {
  const secret = await clientSecret(client);
  if (!secret) return;
  const res = await fetch(ISSUER + "/auth/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: client, client_secret: secret, token: refreshToken, token_type_hint: "refresh_token" }),
  });
  if (!res.ok) throw new Error("apple revoke " + res.status);
}
