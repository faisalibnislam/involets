/* Sending one Involets email, through Resend, in the same stationery as
 * every other (api/_lib/email.js). Used from actions only: a mutation may
 * not reach the network.
 *
 * With no Resend key — a local deployment — the message is written to the
 * deployment's log instead, so the flows can be tested without sending
 * mail. A deployment on Convex's cloud without a key refuses, rather than
 * pretending something was sent.
 */
import { ConvexError } from "convex/values";
import { render, plain } from "../../api/_lib/email.js";

export async function sendMail(m: { to: string; subject: string; lines: string[]; code?: string; name?: string }) {
  const appUrl = process.env.APP_URL || "https://www.involets.com";
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(process.env.CONVEX_CLOUD_URL || "");
    if (!local) throw new ConvexError("Email is not configured on this deployment.");
    console.log(`[local] mail to ${m.to}: ${m.subject}${m.code ? " (code " + m.code + ")" : ""}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || "Involets <notifications@involets.com>",
      to: [m.to],
      subject: m.subject,
      html: render({ subject: m.subject, name: m.name ?? "", lines: m.lines, appUrl, code: m.code ?? null }),
      text: plain({ subject: m.subject, name: m.name ?? "", lines: m.lines, appUrl, code: m.code ?? null }),
    }),
  });
  if (!res.ok) throw new ConvexError("The email could not be sent. Try again in a minute.");
}
