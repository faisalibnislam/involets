/* Give a Convex deployment the key pair Convex Auth signs its tokens with.
 *
 *   node scripts/convex-auth-keys.mjs            the deployment in .env.local
 *   node scripts/convex-auth-keys.mjs --prod     the production deployment
 *
 * JWT_PRIVATE_KEY signs; JWKS is the public half, served at the site URL so
 * Convex can check what was signed. Both are written straight to the
 * deployment's environment and never printed: a private key in a terminal
 * scrollback is a private key in somebody's clipboard history.
 *
 * Running it again REPLACES the pair, which signs everybody out — every
 * token in circulation was signed by the old key. Do it on purpose only.
 */
import { generateKeyPair, exportPKCS8, exportJWK } from "jose";
import { spawnSync } from "node:child_process";

const prod = process.argv.includes("--prod");
const siteUrl = process.env.SITE_URL || (prod ? "https://www.involets.com" : "http://127.0.0.1:4321");

const keys = await generateKeyPair("RS256", { extractable: true });
const privateKey = (await exportPKCS8(keys.privateKey)).trimEnd().replace(/\n/g, " ");
const jwks = JSON.stringify({ keys: [{ use: "sig", ...(await exportJWK(keys.publicKey)) }] });

function set(name, value) {
  const args = ["convex", "env", "set", ...(prod ? ["--prod"] : []), name, "--", value];
  const r = spawnSync("npx", args, { stdio: ["ignore", "ignore", "pipe"], env: process.env });
  if (r.status !== 0) {
    process.stderr.write(`Could not set ${name}: ${String(r.stderr).split("\n")[0]}\n`);
    process.exit(1);
  }
  process.stdout.write(`set ${name}\n`);
}

set("JWT_PRIVATE_KEY", privateKey);
set("JWKS", jwks);
set("SITE_URL", siteUrl);
