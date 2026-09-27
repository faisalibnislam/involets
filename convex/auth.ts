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
 * SESSIONS LAST. Convex Auth ends every session after thirty days, active or
 * not, which is the "the Mac app signs me out" complaint on a timer. A sign-
 * in here lasts a year and ends early only after ninety days unused.
 */
import { ConvexError } from "convex/values";
import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { Email } from "@convex-dev/auth/providers/Email";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import bcrypt from "bcryptjs";
import { internal } from "./_generated/api";
import { render, plain } from "../api/_lib/email.js";

const DAY = 24 * 60 * 60 * 1000;
export const SESSION_TOTAL_MS = 365 * DAY;
export const SESSION_INACTIVE_MS = 90 * DAY;

/* Eight digits, from the platform's own randomness. */
function code(): string {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return String(n[0] % 100000000).padStart(8, "0");
}

/* A code, by email. The same stationery as every other Involets message
   (api/_lib/email.js). With no Resend key — a local deployment — the code is
   written to the deployment's log instead, so sign-up can be tested without
   sending mail; a deployment on Convex's cloud without a key refuses. */
function byEmail(kind: "verify" | "reset") {
  return Email({
    id: kind === "verify" ? "resend-verify" : "resend-reset",
    maxAge: 60 * 60,
    async generateVerificationToken() {
      return code();
    },
    async sendVerificationRequest({ identifier: email, token }) {
      const subject = kind === "verify" ? "Confirm your email address" : "Reset your password";
      const lines =
        kind === "verify"
          ? ["Type this code into Involets to confirm this is your address.", "It works for an hour."]
          : ["Type this code into Involets to choose a new password.", "It works for an hour. If you did not ask for it, ignore this message and your password stays as it is."];
      const appUrl = process.env.APP_URL || "https://www.involets.com";
      const key = process.env.RESEND_API_KEY;
      if (!key) {
        const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(process.env.CONVEX_CLOUD_URL || "");
        if (!local) throw new ConvexError("Email is not configured on this deployment.");
        console.log(`[local] ${kind} code for ${email}: ${token}`);
        return;
      }
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || "Involets <notifications@involets.com>",
          to: [email],
          subject,
          html: render({ subject, name: "", lines, appUrl, code: token }),
          text: plain({ subject, name: "", lines, appUrl, code: token }),
        }),
      });
      if (!res.ok) throw new ConvexError("The code could not be sent. Try again in a minute.");
    },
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
  ],
  session: {
    totalDurationMs: SESSION_TOTAL_MS,
    inactiveDurationMs: SESSION_INACTIVE_MS,
  },
  callbacks: {
    /* The trigger on auth.users, 0001: a new account gets its profile fields
       and a business_settings row with its name and address filled in. */
    async afterUserCreatedOrUpdated(ctx, { userId, existingUserId }) {
      if (existingUserId) return;
      const user = await ctx.db.get(userId);
      if (!user) return;
      const now = Date.now();
      await ctx.db.patch(userId, { role: user.role ?? "user", createdAt: user.createdAt ?? now });
      const has = await ctx.db
        .query("businessSettings")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      if (!has) {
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
    },
  },
});
