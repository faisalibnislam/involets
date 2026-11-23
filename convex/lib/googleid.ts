/* Continue with Google from the Android app (November 2026).
 *
 * The app asks Google's own sheet (Credential Manager, "Sign in with Google")
 * for an ID token: a JWT Google signs, made for the WEB client
 * (AUTH_GOOGLE_ID, the one the desk's browser flow already uses), naming the
 * person (`sub`, the same id Google's OAuth answer gives) and their address.
 * It is checked here against Google's published keys: the issuer, the
 * audience, the expiry, and the nonce the app made for this one sign-in.
 *
 * Google also has to know the app: an Android OAuth client in the same Cloud
 * project, with the package name and the signing key's SHA-1. Without one the
 * sheet refuses on the phone, and the app falls back to the browser.
 * GOOGLE_ID_AUDIENCES may name more client ids (comma-separated) if one is
 * ever needed beside the web client. */
import { createRemoteJWKSet, jwtVerify } from "jose";

const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export type GoogleIdentity = { sub: string; email?: string; emailVerified: boolean; name?: string };

function audiences(): string[] {
  const more = (process.env.GOOGLE_ID_AUDIENCES || "").split(",").map((s: string) => s.trim()).filter(Boolean);
  return [process.env.AUTH_GOOGLE_ID, ...more].filter((s): s is string => !!s);
}

/* Throws on anything Google did not sign for this app, just now, for this nonce. */
export async function verifyGoogleIdToken(token: string, nonce: string): Promise<GoogleIdentity> {
  const audience = audiences();
  if (!audience.length) throw new Error("no audience");
  const { payload } = await jwtVerify(token, keys, { issuer: ISSUERS, audience });
  if (!nonce || payload.nonce !== nonce) throw new Error("nonce");
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) throw new Error("sub");
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : undefined;
  const name = typeof payload.name === "string" ? payload.name.slice(0, 80) : undefined;
  return { sub, email, emailVerified: !!email && payload.email_verified === true, name };
}
