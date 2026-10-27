/* Who is asking, and may they?
 *
 * The 29 row policies and session_ok() of supabase/migrations, as the one
 * check every function makes before it reads or writes an account. Postgres
 * applied them to every query whether a function remembered or not; here a
 * function that does not call one of these reads nothing, which is why
 * every public function in this folder starts with one.
 *
 * TRUSTED means what session_ok() meant (0029): the session still exists —
 * so signing a device out ends it on its next request, not an hour later
 * when its token expires — and, on an account with an authenticator, it has
 * passed a code or been judged trustworthy (a known device in a known
 * country, or a device connected from a session that was).
 */
import { ConvexError } from "convex/values";
import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export type Caller = {
  userId: Id<"users">;
  sessionId: Id<"authSessions">;
  user: Doc<"users">;
};

export const STAFF = ["owner", "admin", "support", "staff"] as const;

/* The caller, or null — for the queries that answer "not signed in" rather
   than refusing, like the desk asking whether it has a session at all. */
export async function caller(ctx: Ctx): Promise<Caller | null> {
  const userId = await getAuthUserId(ctx);
  const sessionId = await getAuthSessionId(ctx);
  if (!userId || !sessionId) return null;
  const session = await ctx.db.get(sessionId);
  if (!session || session.userId !== userId || session.expirationTime < Date.now()) return null;
  const user = await ctx.db.get(userId);
  if (!user) return null;
  return { userId, sessionId, user };
}

export async function hasMfa(ctx: Ctx, userId: Id<"users">): Promise<boolean> {
  const f = await ctx.db
    .query("mfaFactors")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .filter((q) => q.eq(q.field("status"), "verified"))
    .first();
  return !!f;
}

export async function isTrusted(ctx: Ctx, who: Caller): Promise<boolean> {
  if (!(await hasMfa(ctx, who.userId))) return true;
  const meta = await ctx.db
    .query("sessionMeta")
    .withIndex("by_session", (q) => q.eq("sessionId", who.sessionId))
    .first();
  return !!meta && (meta.aal2 || meta.verified);
}

export async function requireUser(ctx: Ctx): Promise<Caller> {
  const who = await caller(ctx);
  if (!who) throw new ConvexError({ code: "signed-out", message: "Sign in first." });
  return who;
}

/* Everything that touches the account's work goes through this. */
export async function requireTrusted(ctx: Ctx): Promise<Caller> {
  const who = await requireUser(ctx);
  if (!(await isTrusted(ctx, who))) {
    throw new ConvexError({ code: "needs2fa", message: "Enter a code from your authenticator first." });
  }
  return who;
}

export function isStaff(user: Doc<"users">): boolean {
  return STAFF.includes((user.role ?? "user") as (typeof STAFF)[number]);
}

export async function requireStaff(ctx: Ctx, roles: readonly string[] = STAFF): Promise<Caller> {
  const who = await requireTrusted(ctx);
  if (!roles.includes(who.user.role ?? "user")) {
    throw new ConvexError({ code: "forbidden", message: "That is for staff." });
  }
  /* A console role is given only with two-factor on (admin.setRole), and it
     has to stay on. isTrusted treats an account with no authenticator as
     trusted, so staff who turned theirs off, or spent a recovery code, used
     to reach every customer's account on a password alone. */
  if (!(await hasMfa(ctx, who.userId))) {
    throw new ConvexError({ code: "needs2fa-on", message: "Turn on two-factor in Settings → Account to use the console." });
  }
  return who;
}

/* THE CONSOLE'S SECTIONS, AND WHO OPENS WHICH.
 *
 * The same table as SECTIONS and ROLE_SECTIONS in public/app/involets-admin.jsx;
 * change both together. The console drew only the sections a person may
 * open, but every function behind them checked the role alone, so a support
 * account could call what the rail hid from it. A person's own list
 * (users.sections, set by an owner) replaces the role's; the permanent owner
 * opens everything. */
export const SECTIONS = [
  "overview", "users", "support", "apps", "wallpapers", "currencies",
  "flags", "announce", "emails", "audit", "administrative",
] as const;
const ROLE_SECTIONS: Record<string, readonly string[]> = {
  owner: SECTIONS,
  admin: SECTIONS.filter((s) => s !== "administrative"),
  support: ["overview", "users", "support", "audit"],
  staff: ["overview", "users", "support", "audit"],
};

export function staffSections(user: Doc<"users">): readonly string[] {
  if (user.rootOwner) return SECTIONS;
  const own = user.sections;
  if (own && own.length) return SECTIONS.filter((s) => own.includes(s));
  return ROLE_SECTIONS[user.role ?? ""] ?? [];
}

/* requireStaff, and the section the function belongs to. */
export async function requireSection(ctx: Ctx, section: string, roles: readonly string[] = STAFF): Promise<Caller> {
  const who = await requireStaff(ctx, roles);
  if (!staffSections(who.user).includes(section)) {
    throw new ConvexError({ code: "forbidden", message: "That part of the console is not open to you." });
  }
  return who;
}

/* Whether a caller who is already trusted acts as staff in a section: for
   the functions that serve both sides, like support, where a staff role
   alone used to be enough to read every ticket. */
export async function actsAsStaff(ctx: Ctx, who: Caller, section: string): Promise<boolean> {
  if (!isStaff(who.user) || !staffSections(who.user).includes(section)) return false;
  return hasMfa(ctx, who.userId);
}

/* SHA-256, hex. For codes that are kept only as hashes. */
export async function sha256(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/* Random bytes as URL-safe text. */
export function randomToken(bytes = 32): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* A trusted sign-in was seen in this country now (see countrySeen). */
export async function sawCountry(ctx: MutationCtx, userId: Id<"users">, countryCode?: string) {
  if (!countryCode) return;
  const row = await ctx.db
    .query("countrySeen")
    .withIndex("by_user_country", (q) => q.eq("userId", userId).eq("countryCode", countryCode))
    .first();
  if (row) await ctx.db.patch(row._id, { lastSeen: Date.now() });
  else await ctx.db.insert("countrySeen", { userId, countryCode, lastSeen: Date.now() });
}
