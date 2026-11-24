/* Signing in, as Convex Auth does it for Involets.
 *
 * Two doors:
 *
 *   "password" — email and password, as on Supabase. Sign-up is confirmed
 *   by a code sent through Resend, and a forgotten password is reset the
 *   same way. PASSWORDS ARE BCRYPT, which is what Supabase stored: an account
 *   moved from there keeps its password, because the hash it arrives with is
 *   checked exactly as Supabase would have checked it. New passwords are
 *   hashed the same way, so there is one format, not two.
 *
 *   "device" — the Mac app and the toolbar extension. Connect on the desk
 *   mints a one-time code (convex/devices.ts); the device spends it here on
 *   a session of its own, made with the desk's trust already on it.
 *
 *   "google" — Continue with Google on the desk's sign-in card (October
 *   2026). Google returns to www.involets.com/api/auth/callback/google
 *   (CUSTOM_AUTH_SITE_URL; vercel.json passes /api/auth/* to this
 *   deployment), so Google's screen names involets.com. The client is
 *   AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET in the deployment's environment.
 *   An address Google has verified opens the account that already has it
 *   (createOrUpdateUser below).
 *
 *   "apple" — Sign in with Apple in the iPhone and iPad app (October 2026),
 *   which the App Store asks for beside Continue with Google. The app shows
 *   Apple's own sheet and sends the identity token it gets; it is checked
 *   against Apple's keys in convex/lib/apple.ts, and an address Apple has
 *   verified opens the account that has it, as Google's does. A person who
 *   hides their address arrives with a private relay one and a new account.
 *   Since November 2026 the desk and the Mac app sign in with Apple too,
 *   through Apple's own page (Services ID app.involets.web): it posts back to
 *   /api/apple/return, which hands the token to the client that opened it,
 *   and that client sends it here the same way, with its own nonce.
 *
 * SESSIONS LAST. Convex Auth ends every session after thirty days, active or
 * not, which is the "the Mac app signs me out" complaint on a timer. A sign-
 * in here lasts a year and ends early only after ninety days unused.
 */
import { ConvexError } from "convex/values";
import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { Email } from "@convex-dev/auth/providers/Email";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { createAccount } from "@convex-dev/auth/server";
import { verifyAppleIdentity } from "./lib/apple";
import { verifyGoogleIdToken } from "./lib/googleid";
import Google from "@auth/core/providers/google";
import type { MutationCtx, ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import bcrypt from "bcryptjs";
import { internal } from "./_generated/api";
import { sendMail } from "./lib/mail";
import { LIMITS } from "./lib/limits";
import { AUTH_MAIL } from "../api/_lib/auth-mail.js";

const DAY = 24 * 60 * 60 * 1000;
export const SESSION_TOTAL_MS = 365 * DAY;
export const SESSION_INACTIVE_MS = 90 * DAY;

/* Eight digits, from the platform's own randomness. */
function code(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 100000000).padStart(8, "0");
}

/* A code, by email (convex/lib/mail.ts). */
function byEmail(kind: "verify" | "reset") {
  return Email({
    id: kind === "verify" ? "resend-verify" : "resend-reset",
    maxAge: 60 * 60,
    async generateVerificationToken() {
      return code();
    },
    /* Convex Auth passes its action context second; @auth/core's type does
       not say so, hence optional here. */
    async sendVerificationRequest({ identifier: email, token }: { identifier: string; token: string }, ctx?: ActionCtx) {
      /* five codes an hour per address, so the form cannot be used to fill
         somebody's inbox (convex/lib/limits.ts) */
      if (!ctx) throw new Error("sign-in codes need the action context to count them");
      await ctx.runMutation(internal.limits.spend, {
        name: `auth-${kind}:${String(email).toLowerCase()}`, limit: LIMITS[kind === "verify" ? "auth-verify" : "auth-reset"],
        message: "That is a lot of codes in one hour. Try again a little later.",
      });
      const { subject, lines } = AUTH_MAIL[kind];
      /* The local log line keeps its old wording — the tests read it. */
      if (!process.env.RESEND_API_KEY && /^http:\/\/(127\.0\.0\.1|localhost)/.test(process.env.CONVEX_CLOUD_URL || "")) {
        console.log(`[local] ${kind} code for ${email}: ${token}`);
        return;
      }
      await sendMail({ to: email, subject, lines, code: token });
    },
  });
}

/* What a new account starts with: the trigger on auth.users, 0001 — its
   profile fields and a business_settings row with its name and address. */
async function setUpNewUser(ctx: MutationCtx, userId: Id<"users">) {
  const user = await ctx.db.get(userId);
  if (!user) return;
  const now = Date.now();
  await ctx.db.patch(userId, { role: user.role ?? "user", createdAt: user.createdAt ?? now });
  const has = await ctx.db
    .query("businessSettings")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  if (has) return;
  await ctx.db.insert("businessSettings", {
    userId,
    name: user.name ?? "",
    ownerName: user.name ?? "",
    occupation: "",
    contactName: "",
    contactTitle: "",
    address: "",
    email: user.email ?? "",
    phone: "",
    accent: "#4F5CB2",
    currency: "$",
    taxLabel: "VAT",
    taxRate: 0,
    payment: "",
    footer: "",
    timeZone: "",
    invoicePrefix: "INV-",
    invoiceNext: 1,
    paymentTerms: "14 days",
    updatedAt: now,
  });
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        const email = String(params.email || "").trim().toLowerCase();
        if (!email) throw new ConvexError("Enter your email address.");
        const name = params.name ? String(params.name).trim().slice(0, 80) : undefined;
        return name ? { email, name } : { email };
      },
      validatePasswordRequirements(password: string) {
        if (password.length < 8) throw new ConvexError("Use at least 8 characters.");
      },
      verify: byEmail("verify"),
      reset: byEmail("reset"),
      /* The SYNC forms. Convex Auth checks a password inside a mutation, and
         bcryptjs's async forms yield to the event loop with setTimeout,
         which a mutation may not call. Cost 10 is what Supabase used. */
      crypto: {
        async hashSecret(password: string) {
          return bcrypt.hashSync(password, 10);
        },
        async verifySecret(password: string, hash: string) {
          return bcrypt.compareSync(password, hash);
        },
      },
    }),
    Google({
      /* The name and the verified address, nothing else: no picture (the
         desk has its own sixteen and an upload), and no Google id kept on
         the person, only on their Google account row. */
      profile(p) {
        return {
          id: String(p.sub),
          email: String(p.email || "").trim().toLowerCase(),
          emailVerified: p.email_verified === true,
          ...(p.name ? { name: String(p.name).slice(0, 80) } : {}),
        };
      },
    }),
    ConvexCredentials({
      id: "device",
      async authorize(params, ctx) {
        const given = String(params.code || "").trim();
        if (!given) return null;
        return await ctx.runMutation(internal.devices.spend, {
          code: given,
          userAgent: params.userAgent ? String(params.userAgent).slice(0, 300) : undefined,
        });
      },
    }),
    ConvexCredentials({
      id: "apple",
      async authorize(params, ctx) {
        const token = String(params.identityToken || "");
        if (!token) return null;
        let who;
        try {
          who = await verifyAppleIdentity(token, String(params.nonce || ""));
        } catch (e) {
          console.log("apple sign-in refused: " + String((e as Error).message || e));
          throw new ConvexError("Signing in with Apple did not work. Try again.");
        }
        /* Apple gives the name once, to the app, on the first sign-in only */
        const name = params.name ? String(params.name).trim().slice(0, 80) : "";
        const { user } = await createAccount(ctx, {
          provider: "apple",
          account: { id: who.sub },
          profile: {
            ...(who.email ? { email: who.email } : {}),
            emailVerified: who.emailVerified,
            ...(name ? { name } : {}),
          } as never,
          shouldLinkViaEmail: who.emailVerified,
        });
        const code = params.authorizationCode ? String(params.authorizationCode) : "";
        if (code) await ctx.scheduler.runAfter(0, internal.apple.keep, { userId: user._id, sub: who.sub, code, client: who.client });
        return { userId: user._id };
      },
    }),
    /* Continue with Google from the Android app: Google's own sheet hands
       the app an ID token, checked in convex/lib/googleid.ts, and it opens
       the same account as the desk's Google sign-in (provider "google",
       Google's own id for the person). */
    ConvexCredentials({
      id: "google-id",
      async authorize(params, ctx) {
        const token = String(params.idToken || "");
        if (!token) return null;
        let who;
        try {
          who = await verifyGoogleIdToken(token, String(params.nonce || ""));
        } catch (e) {
          console.log("google id sign-in refused: " + String((e as Error).message || e));
          throw new ConvexError("Signing in with Google did not work. Try again.");
        }
        const { user } = await createAccount(ctx, {
          provider: "google",
          account: { id: who.sub },
          profile: {
            ...(who.email ? { email: who.email } : {}),
            emailVerified: who.emailVerified,
            ...(who.name ? { name: who.name } : {}),
          } as never,
          shouldLinkViaEmail: who.emailVerified,
        });
        return { userId: user._id };
      },
    }),
  ],
  session: {
    totalDurationMs: SESSION_TOTAL_MS,
    inactiveDurationMs: SESSION_INACTIVE_MS,
  },
  callbacks: {
    /* Where Continue with Google lands afterwards: the desk asks for its own
       address. Only Involets' own are allowed — SITE_URL, and the address
       Google returns through (CUSTOM_AUTH_SITE_URL: www.involets.com, or
       http://localhost:4321 on the dev deployment) — so a link cannot send a
       sign-in somewhere else. */
    async redirect({ redirectTo }) {
      const allowed = [process.env.SITE_URL, process.env.CUSTOM_AUTH_SITE_URL]
        .filter((u): u is string => !!u)
        .map((u) => u.replace(/\/$/, ""));
      if (redirectTo.startsWith("/") || redirectTo.startsWith("?")) return allowed[0] + redirectTo;
      /* the iPhone and Android apps: Google's answer comes back to the app
         itself, which spends the code with the verifier it kept */
      if (redirectTo === "involets://auth") return redirectTo;
      for (const base of allowed) {
        const after = redirectTo[base.length];
        if (redirectTo.startsWith(base) && (after === undefined || after === "/" || after === "?")) return redirectTo;
      }
      throw new ConvexError("That sign-in cannot return there.");
    },
    /* Convex Auth's own rule for which person an account belongs to, with
       two changes, so it is written out here:

       - A person who already exists keeps what they chose. Convex Auth
         copies the provider's profile over the person at every sign-in, so
         each Continue with Google would put Google's name back over the one
         set in Involets; here a name is only filled in where there is none.
       - An address Google or Apple has verified also opens an account whose
         password sign-up was never confirmed, and that account's password is
         thrown away first. Somebody could have started that sign-up with an
         address that is not theirs; Google or Apple has just shown whose it is.

       Everything else is as Convex Auth does it: a verified address joins the
       one account that has it, and a new person is set up as before. */
    async createOrUpdateUser(ctx, args) {
      const { existingUserId, provider, profile } = args;
      const { emailVerified: said, phoneVerified: _phone, ...fields } = profile as Record<string, unknown> & {
        emailVerified?: boolean; phoneVerified?: boolean;
      };
      const oauth = provider.type === "oauth" || provider.type === "oidc";
      const verified = said ?? oauth;
      const email = typeof fields.email === "string" ? fields.email : undefined;
      const stamp = verified ? { emailVerificationTime: Date.now() } : {};

      let userId = existingUserId as Id<"users"> | null;
      if (userId === null && email && (args.shouldLinkViaEmail || verified || provider.type === "email")) {
        const same = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).take(3);
        const confirmed = same.filter((u) => u.emailVerificationTime !== undefined);
        if (confirmed.length === 1) {
          userId = confirmed[0]._id;
        } else if (confirmed.length === 0 && same.length === 1 && (oauth || provider.id === "apple") && verified) {
          userId = same[0]._id;
          const passwords = await ctx.db
            .query("authAccounts")
            .withIndex("userIdAndProvider", (q) => q.eq("userId", userId!).eq("provider", "password"))
            .collect();
          for (const a of passwords) await ctx.db.delete(a._id);
        }
      }

      if (userId !== null) {
        const user = await ctx.db.get(userId);
        if (!user) throw new ConvexError("That account no longer exists.");
        const patch: Record<string, unknown> = { ...stamp };
        for (const [k, v] of Object.entries(fields)) {
          if (v === undefined) continue;
          if (k === "name" || k === "image" || k === "email") {
            if (!(user as Record<string, unknown>)[k]) patch[k] = v;
          } else {
            patch[k] = v;
          }
        }
        if (Object.keys(patch).length) await ctx.db.patch(userId, patch as never);
        return userId;
      }

      const created = await ctx.db.insert("users", { ...fields, ...stamp } as never);
      await setUpNewUser(ctx as unknown as MutationCtx, created);
      return created;
    },
  },
});
