/* "Connect, Allow": how another app gets into a space without a pasted key.
 *
 * A small OAuth 2.1 server for public clients. The app registers itself,
 * sends the person to /oauth/authorize (public/oauth/authorize.html), and
 * swaps the one-time code it gets back for tokens. PKCE (S256) always.
 *
 * What it gets is a row in `apiKeys` with `app` on it, so the public API's
 * rules, limits and answers are a key's, and whatever drops a person's keys
 * (leaving a company, losing the admin role, deleting the account) drops it
 * too. Only hashes of codes and tokens are kept, and none is ever logged.
 *
 * www.involets.com passes these addresses here (vercel.json), as
 * scripts/dev-server.mjs does on this Mac.
 */
import { SITE } from "./lib/site";
import { v, ConvexError } from "convex/values";
import type { Infer } from "convex/values";
import { httpAction, internalMutation, mutation, query } from "./_generated/server";
import type { ActionCtx, MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { randomToken, requireOwnSignIn, requireTrusted, sha256 } from "./lib/access";
import { spaceOfKey } from "./lib/keys";
import { spend } from "./lib/limits";
import { teamActive } from "./teams";
import { keysOf, requireManager } from "./apiKeys";

const READ = "invoices:read";
const WRITE = "invoices:write";
/* how each invoice says to pay: bank details, so asked for on its own */
const PAY = "invoices:payment";
const scopeOf = (g: { write: boolean; pay: boolean }) => [READ, ...(g.write ? [WRITE] : []), ...(g.pay ? [PAY] : [])].join(" ");

const MINUTE = 60000;
const DAY = 24 * 60 * MINUTE;
const CODE_MS = 5 * MINUTE;
const ACCESS_MS = 60 * MINUTE;
const REFRESH_MS = 90 * DAY;
/* An app that never got the answer to its refresh may ask again with the
   token it still has. Later than this, that token is in two hands. */
const RETRY_MS = MINUTE;
const MAX_APPS = 20;

/* ------------------------------------------------- the app's request --- */

/* https, or http on the person's own computer. */
function redirectOk(uri: string): boolean {
  if (uri.length > 500) return false;
  try {
    const u = new URL(uri);
    if (u.hash || uri.includes("#") || u.username || u.password) return false;
    return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname));
  } catch { return false; }
}

/* The name is the app's own claim, shown to a person deciding: no control or
   direction characters that would make it read as something else. */
const nameOf = (s: unknown) => String(s ?? "").replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);

const resourceOk = (r?: string) => !r || [SITE, SITE + "/api/v1"].includes(r.replace(/\/$/, ""));

function goBack(redirectUri: string, state: string | undefined, params: Record<string, string>): string {
  const u = new URL(redirectUri);
  for (const [k, value] of Object.entries(params)) u.searchParams.set(k, value);
  if (state !== undefined) u.searchParams.set("state", state);
  u.searchParams.set("iss", SITE);
  return u.toString();
}

const request = v.object({
  clientId: v.string(),
  redirectUri: v.string(),
  responseType: v.string(),
  codeChallenge: v.string(),
  codeChallengeMethod: v.string(),
  scope: v.optional(v.string()),
  resource: v.optional(v.string()),
  state: v.optional(v.string()),
});

type Checked = { client: Doc<"oauthClients">; write: boolean; pay: boolean } | { problem: string; back?: string };

/* Asked of the request when the page is drawn, and again on Allow. One whose
   app or address can't be trusted gets no way back to that address. */
async function check(ctx: QueryCtx | MutationCtx, a: Infer<typeof request>): Promise<Checked> {
  const client = await ctx.db.query("oauthClients").withIndex("by_client", (q) => q.eq("clientId", a.clientId)).first();
  if (!client) return { problem: "We don't know this app. Go back to it and press Connect again." };
  if (!client.redirectUris.includes(a.redirectUri)) return { problem: "This app wanted to send you to an address it never registered, so we stopped." };
  const no = (error: string, problem: string) => ({ problem, back: goBack(a.redirectUri, a.state, { error }) });
  const odd = "This app asked in a way we don't support.";
  if ((a.state ?? "").length > 2000) return { problem: odd };
  if (a.responseType !== "code") return no("unsupported_response_type", odd);
  if (a.codeChallengeMethod !== "S256" || !/^[\w-]{43}$/.test(a.codeChallenge)) return no("invalid_request", "This app didn't protect its request, so we stopped.");
  if (!resourceOk(a.resource)) return no("invalid_target", odd);
  const scopes = (a.scope ?? READ).split(/\s+/);
  if (!scopes.includes(READ)) return no("invalid_scope", odd);
  return { client, write: scopes.includes(WRITE), pay: scopes.includes(PAY) };
}

/* ------------------------------------------------------ the Allow page --- */

export const prepare = query({
  args: { request },
  handler: async (ctx, { request: a }) => {
    const who = await requireTrusted(ctx);
    await requireOwnSignIn(ctx, who);
    const r = await check(ctx, a);
    if ("problem" in r) return { ok: false as const, problem: r.problem, back: r.back ?? null };
    /* every space, with the reason beside one that can't be chosen */
    const spaces: { id: string; name: string; why: string | null }[] = [{ id: "", name: "Personal", why: null }];
    for (const m of await ctx.db.query("teamMembers").withIndex("by_user", (q) => q.eq("userId", who.userId)).collect()) {
      const team = await ctx.db.get(m.teamId);
      if (!team) continue;
      spaces.push({
        id: team._id, name: team.name,
        why: m.role === "member" ? "Only its owner and admins can connect apps" : (await teamActive(ctx, team)) ? null : "Its plan has ended",
      });
    }
    const last = who.user.lastSpace || "";
    return {
      ok: true as const,
      app: { name: r.client.name, host: new URL(a.redirectUri).host },
      write: r.write,
      pay: r.pay,
      /* this deployment takes `lines` in approve */
      lines: true,
      email: who.user.email ?? "",
      spaces,
      start: spaces.some((s) => s.id === last && !s.why) ? last : "",
      cancel: goBack(a.redirectUri, a.state, { error: "access_denied" }),
    };
  },
});

/* Allow. The checks are those of making a key (convex/apiKeys.ts, create).
   `lines` comes only from a page that told the person about them. */
export const approve = mutation({
  args: { request, team: v.optional(v.id("teams")), write: v.boolean(), lines: v.optional(v.boolean()), pay: v.optional(v.boolean()) },
  handler: async (ctx, { request: a, team: teamId, write, lines, pay }) => {
    const userId = await requireManager(ctx, teamId);
    const r = await check(ctx, a);
    if ("problem" in r) throw new ConvexError({ code: "bad-request", message: r.problem });
    if ((await keysOf(ctx, userId, teamId)).filter((k) => k.app).length >= MAX_APPS) {
      throw new ConvexError({ code: "app-limit", message: `You can connect up to ${MAX_APPS} apps here. Remove one in Settings, Connections first.` });
    }
    await spend(ctx, `oauth-allow:${userId}`, 60);
    const code = randomToken(32);
    await ctx.db.insert("oauthCodes", {
      hash: await sha256(code), clientId: r.client.clientId, userId, ...(teamId ? { teamId } : {}),
      write: r.write && write, ...(lines ? { lines: true } : {}), ...(r.pay && pay ? { pay: true } : {}), redirectUri: a.redirectUri, challenge: a.codeChallenge, until: Date.now() + CODE_MS,
    });
    return { url: goBack(a.redirectUri, a.state, { code }) };
  },
});

/* -------------------------------------------------------------- tokens --- */

/* Not `ivk_`: a deployment without this file refuses these at the door. */
const freshPair = () => ({ access: "iva_" + randomToken(32), refresh: "ivr_" + randomToken(32) });
type Pair = ReturnType<typeof freshPair>;

const appOf = async (clientId: string, pair: Pair, before?: string) => ({
  clientId, refreshHash: await sha256(pair.refresh), ...(before ? { usedRefreshHash: before } : {}),
  renewedAt: Date.now(), accessUntil: Date.now() + ACCESS_MS, refreshUntil: Date.now() + REFRESH_MS,
});

async function s256(verifier: string): Promise<string> {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* An address's hour, and the connection's. The first is what Vercel says it
   saw, and is only a claim from somebody calling this deployment directly,
   so the connection itself has a wider limit of its own. */
const from = v.object({ address: v.string(), connection: v.string() });
async function within(ctx: MutationCtx, what: string, who: Infer<typeof from>, limit: number): Promise<boolean> {
  try {
    await spend(ctx, `oauth-${what}:${who.address}`, limit);
    await spend(ctx, `oauth-${what}-net:${who.connection}`, limit * 10);
    return true;
  } catch (e) {
    if (e instanceof ConvexError && (e.data as { code?: string }).code === "rate") return false;
    throw e;
  }
}

type Granted = Pair & { write: boolean; pay: boolean };
type Refusal = { error: string; description: string };
const bad = (error: string, description: string): Refusal => ({ error, description });

export const exchange = internalMutation({
  args: { form: v.record(v.string(), v.string()), from },
  handler: async (ctx, { form: f, from: who }): Promise<Granted | Refusal> => {
    if (!(await within(ctx, "token", who, 600))) return bad("slow_down", "Too many requests this hour. Try again later.");
    if (!resourceOk(f.resource)) return bad("invalid_target", "Unknown resource.");
    const pair = freshPair();

    if (f.grant_type === "authorization_code") {
      if (!f.code || !f.code_verifier || !f.client_id || !f.redirect_uri) {
        return bad("invalid_request", "code, code_verifier, client_id and redirect_uri are needed.");
      }
      const refused = bad("invalid_grant", "That code doesn't work. Connect again.");
      const hash = await sha256(f.code);
      const code = await ctx.db.query("oauthCodes").withIndex("by_hash", (q) => q.eq("hash", hash)).first();
      if (!code) return refused;
      if (code.spent) {
        /* tried twice, so somebody else has it: what the first try got goes too */
        if (code.keyId && (await ctx.db.get(code.keyId))) await ctx.db.delete(code.keyId);
        return refused;
      }
      await ctx.db.patch(code._id, { spent: true });
      if (code.until < Date.now() || code.clientId !== f.client_id || code.redirectUri !== f.redirect_uri) return refused;
      if ((await s256(f.code_verifier)) !== code.challenge) return refused;
      const client = await ctx.db.query("oauthClients").withIndex("by_client", (q) => q.eq("clientId", code.clientId)).first();
      if (!client) return refused;
      const keyId = await ctx.db.insert("apiKeys", {
        userId: code.userId, ...(code.teamId ? { teamId: code.teamId } : {}), name: client.name, hash: await sha256(pair.access), ending: "",
        ...(code.write ? { write: true } : {}), ...(code.lines ? { lines: true } : {}), ...(code.pay ? { pay: true } : {}), createdAt: Date.now(), app: { ...(await appOf(client.clientId, pair)), host: new URL(code.redirectUri).host },
      });
      /* the role can have gone since Allow */
      if (!(await spaceOfKey(ctx, (await ctx.db.get(keyId))!))) { await ctx.db.delete(keyId); return refused; }
      await ctx.db.patch(code._id, { keyId });
      return { ...pair, write: code.write, pay: !!code.pay };
    }

    if (f.grant_type === "refresh_token") {
      if (!f.refresh_token) return bad("invalid_request", "refresh_token is needed.");
      const refused = bad("invalid_grant", "This connection has ended. Connect again.");
      const hash = await sha256(f.refresh_token);
      let key = await ctx.db.query("apiKeys").withIndex("by_refresh", (q) => q.eq("app.refreshHash", hash)).first();
      if (!key) {
        key = await ctx.db.query("apiKeys").withIndex("by_used_refresh", (q) => q.eq("app.usedRefreshHash", hash)).first();
        if (key?.app && Date.now() - key.app.renewedAt > RETRY_MS) { await ctx.db.delete(key._id); return refused; }
      }
      if (!key?.app || key.app.refreshUntil < Date.now() || (f.client_id && f.client_id !== key.app.clientId)) return refused;
      if (!(await spaceOfKey(ctx, key))) return refused;
      await ctx.db.patch(key._id, {
        hash: await sha256(pair.access), app: { ...(await appOf(key.app.clientId, pair, key.app.refreshHash)), host: key.app.host },
      });
      return { ...pair, write: !!key.write, pay: !!key.pay };
    }
    return bad("unsupported_grant_type", "Use authorization_code or refresh_token.");
  },
});

/* Only a connected app's row: a pasted key is removed in Settings. */
export const revoke = internalMutation({
  args: { token: v.string(), from },
  handler: async (ctx, { token, from: who }): Promise<boolean> => {
    if (!(await within(ctx, "revoke", who, 600))) return false;
    const hash = await sha256(token);
    const key = (await ctx.db.query("apiKeys").withIndex("by_hash", (q) => q.eq("hash", hash)).first())
      ?? (await ctx.db.query("apiKeys").withIndex("by_refresh", (q) => q.eq("app.refreshHash", hash)).first());
    if (key?.app) await ctx.db.delete(key._id);
    return true;
  },
});

export const register = internalMutation({
  args: { name: v.string(), redirectUris: v.array(v.string()), from },
  handler: async (ctx, { name, redirectUris, from: who }): Promise<string | null> => {
    if (!(await within(ctx, "register", who, 20))) return null;
    const clientId = "ivc_" + randomToken(16);
    await ctx.db.insert("oauthClients", { clientId, name, redirectUris, createdAt: Date.now() });
    return clientId;
  },
});

/* Daily: codes from before yesterday, and connections nobody renewed. */
export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    const codes = await ctx.db.query("oauthCodes").withIndex("by_until", (q) => q.lt("until", Date.now() - DAY)).take(500);
    const ended = await ctx.db.query("apiKeys").withIndex("by_refresh_until", (q) => q.gt("app.refreshUntil", 0).lt("app.refreshUntil", Date.now())).take(500);
    for (const r of [...codes, ...ended]) await ctx.db.delete(r._id);
    if (codes.length === 500 || ended.length === 500) await ctx.scheduler.runAfter(0, internal.oauth.clear, {});
  },
});

/* ---------------------------------------------------------------- http --- */

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
const refuse = (r: Refusal) =>
  json(r.error === "slow_down" ? 429 : 400, { error: r.error, error_description: r.description }, r.error === "slow_down" ? { "retry-after": "3600" } : {});

async function fromOf(ctx: ActionCtx, req: Request): Promise<Infer<typeof from>> {
  const connection = (await ctx.meta.getRequestMetadata()).ip ?? "unknown";
  const seen = req.headers.get("x-vercel-forwarded-for") ?? req.headers.get("x-forwarded-for") ?? "";
  const address = seen.split(",")[0].trim() || connection;
  /* hashed, so the counters hold no addresses */
  return { address: (await sha256(address)).slice(0, 32), connection: (await sha256(connection)).slice(0, 32) };
}

const BODY_MAX = 20000;
const FIELDS = ["grant_type", "code", "code_verifier", "redirect_uri", "client_id", "refresh_token", "resource", "token"];
async function formOf(req: Request): Promise<Record<string, string> | null> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/x-www-form-urlencoded")) return null;
  const text = await req.text();
  if (text.length > BODY_MAX) return null;
  const q = new URLSearchParams(text);
  return Object.fromEntries(FIELDS.filter((k) => q.has(k)).map((k) => [k, q.get(k)!]));
}
const notForm = () => refuse(bad("invalid_request", "Send the fields form encoded."));

export const postToken = httpAction(async (ctx, req) => {
  const form = await formOf(req);
  if (!form) return notForm();
  const r: Granted | Refusal = await ctx.runMutation(internal.oauth.exchange, { form, from: await fromOf(ctx, req) });
  if ("error" in r) return refuse(r);
  return json(200, {
    access_token: r.access, token_type: "Bearer", expires_in: ACCESS_MS / 1000, refresh_token: r.refresh, scope: scopeOf(r),
  });
});

/* 200 whether or not we knew the token (RFC 7009). */
export const postRevoke = httpAction(async (ctx, req) => {
  const form = await formOf(req);
  if (!form) return notForm();
  if (!form.token) return refuse(bad("invalid_request", "token is needed."));
  const done: boolean = await ctx.runMutation(internal.oauth.revoke, { token: form.token, from: await fromOf(ctx, req) });
  return done ? json(200, {}) : refuse(bad("slow_down", "Too many requests this hour. Try again later."));
});

export const postRegister = httpAction(async (ctx, req) => {
  const text = await req.text();
  let b: Record<string, unknown> | null = null;
  try { b = text.length > BODY_MAX ? null : JSON.parse(text); } catch { /* said below */ }
  if (!b || typeof b !== "object" || Array.isArray(b)) return refuse(bad("invalid_client_metadata", "Send the app's details as a JSON object."));
  if (b.token_endpoint_auth_method !== undefined && b.token_endpoint_auth_method !== "none") {
    return refuse(bad("invalid_client_metadata", "Only public clients: token_endpoint_auth_method is none."));
  }
  const name = nameOf(b.client_name);
  if (!name) return refuse(bad("invalid_client_metadata", "client_name is needed."));
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 5 || !uris.every((u) => typeof u === "string" && redirectOk(u))) {
    return refuse(bad("invalid_redirect_uri", "Give 1 to 5 redirect_uris, each https, or http on localhost."));
  }
  const clientId: string | null = await ctx.runMutation(internal.oauth.register, { name, redirectUris: uris as string[], from: await fromOf(ctx, req) });
  if (!clientId) return refuse(bad("slow_down", "Too many apps registered from here this hour. Try again later."));
  return json(201, {
    client_id: clientId, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: name, redirect_uris: uris,
    grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none",
  });
});

export const getServer = httpAction(async () => json(200, {
  issuer: SITE,
  authorization_endpoint: SITE + "/oauth/authorize",
  token_endpoint: SITE + "/oauth/token",
  registration_endpoint: SITE + "/oauth/register",
  revocation_endpoint: SITE + "/oauth/revoke",
  scopes_supported: [READ, WRITE, PAY],
  response_types_supported: ["code"],
  response_modes_supported: ["query"],
  grant_types_supported: ["authorization_code", "refresh_token"],
  code_challenge_methods_supported: ["S256"],
  token_endpoint_auth_methods_supported: ["none"],
  revocation_endpoint_auth_methods_supported: ["none"],
  authorization_response_iss_parameter_supported: true,
}, { "cache-control": "public, max-age=3600" }));
