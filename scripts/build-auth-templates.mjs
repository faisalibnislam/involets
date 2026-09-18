/* The three emails Supabase Auth sends, on Involets paper.

   Auth mints the tokens for confirmation, password reset and email change, so
   it sends those itself — they never pass through /api/mail/send and so never
   met the template every other message uses. That left the FIRST email anyone
   ever gets from Involets looking like nothing else it sends.

   These are generated from api/_lib/email.js rather than written out, so the
   paper has one definition and the auth mail cannot drift away from the
   product mail. Run this after changing the template, and commit the output:

     node scripts/build-auth-templates.mjs

   The copy is the product's: sentence case, second person, present tense, no
   emoji. The confirmation wording is lifted from the prototype's own
   IVACC.sendVerification, which already said this well.

   {{ .ConfirmationURL }} and friends are Go template variables Supabase
   substitutes when it sends. They survive esc() untouched — no HTML-special
   characters — so they can sit in a line like ordinary text. */

import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../api/_lib/email.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'supabase', 'templates');
/* The staff console previews the auth mail by fetching these — see
   involets-backend.js emailTemplates(). They were a hand-kept second copy and
   drifted, which is the worst way for a preview to fail: the console showed a
   confident, wrong picture of what a person had actually been sent. Written
   from the same render, so the check that keeps supabase/templates honest now
   keeps these honest too. */
const PREVIEW = path.join(ROOT, 'public', 'email-templates');
const APP_URL = process.env.APP_URL || 'https://www.involets.com';

/* Nothing has happened "on your desk" when the desk does not exist yet, so the
   standing footnote about notification settings would be a lie on all three. */
const FOOT = 'You are getting this because somebody used this address to sign in to Involets. If that was not you, ignore this message and nothing happens.';

/* WHY THE LINK DOES NOT GO STRAIGHT TO SUPABASE.

   {{ .ConfirmationURL }} points at /auth/v1/verify, and fetching that URL
   spends the token. A corporate mail scanner fetches every URL in an incoming
   message, so it confirms the account and the person is then told their link
   expired. Printing {{ .Token }} beside it does not rescue this — measured,
   not assumed: the link and the code are ONE token, and whichever is used
   first wins.

   So confirmation and recovery link to /confirm on our own site, carrying
   only {{ .TokenHash }}. Fetching that page confirms nothing; the token is
   spent by a button, on a click, which a scanner does not make. The code
   stays as a second way in — and now it actually survives, because nothing
   spent it on the way.

   email_change still links straight to Supabase and carries no code: it needs
   a token from each of the two addresses, and neither /confirm nor the desk
   has a screen that collects them. */
const TEMPLATES = {
  confirmation: {
    subject: 'Confirm your email address',
    lines: [
      'Confirm this address is yours and your desk is ready.',
      'The link below works once, and expires in an hour.',
    ],
    action: { label: 'Confirm my email address', href: '{{ .SiteURL }}/confirm?token_hash={{ .TokenHash }}&type=signup' },
    code: '{{ .Token }}',
  },

  recovery: {
    subject: 'Reset your password',
    lines: [
      'Somebody asked to reset the password on your Involets account.',
      'The link below works once, and expires in an hour.',
      'If it was not you, ignore this. Nothing has changed and your password stays as it is.',
    ],
    action: { label: 'Choose a new password', href: '{{ .SiteURL }}/confirm?token_hash={{ .TokenHash }}&type=recovery' },
    code: '{{ .Token }}',
  },

  email_change: {
    /* Both addresses are asked, and both get THIS message — so it has to read
       correctly whether you are the address leaving or the one arriving. */
    subject: 'Confirm your new email address',
    lines: [
      'You asked to move your Involets account from {{ .Email }} to {{ .NewEmail }}.',
      'Both addresses have to confirm before the change takes effect, which is why this is in each of them.',
      'If you did not ask for this, ignore it. The change does not happen without both confirmations.',
    ],
    action: { label: 'Confirm the change', href: '{{ .ConfirmationURL }}' },
  },
};

await mkdir(OUT, { recursive: true });
await mkdir(PREVIEW, { recursive: true });

for (const [name, spec] of Object.entries(TEMPLATES)) {
  /* These are rendered once, here, and sent by Supabase — there is no request
     to read an origin from, so the logo URL has to be absolute and baked in. */
  const html = render({ ...spec, footnote: FOOT, appUrl: APP_URL });

  /* A template that lost its link would be a dead end that still looks right,
     so the generator refuses rather than writing one. */
  /* Each template has to carry exactly one way in, and the right one. */
  const wantsOwnPage = Boolean(spec.code);
  if (wantsOwnPage) {
    if (!html.includes('{{ .TokenHash }}')) {
      throw new Error(`${name}: the token hash did not survive rendering`);
    }
    /* The regression this guards against is the whole point of the page: a
       raw {{ .ConfirmationURL }} here is a link a scanner can spend. */
    if (html.includes('{{ .ConfirmationURL }}')) {
      throw new Error(`${name}: links straight to Supabase — a scanner would spend this`);
    }
  } else if (!html.includes('{{ .ConfirmationURL }}')) {
    throw new Error(`${name}: the confirmation URL did not survive rendering`);
  }
  /* A relative logo src would resolve against the mail client, not the site,
     and quietly show nothing in every inbox. */
  if (!html.includes(`${APP_URL}/involets-email-logo.png`)) {
    throw new Error(`${name}: the logo is not an absolute URL`);
  }
  /* A template that promises a code and prints none leaves the reader stuck
     when the link has already been spent — the exact case it exists for. */
  if (spec.code && !html.includes('{{ .Token }}')) {
    throw new Error(`${name}: the fallback code did not survive rendering`);
  }

  await writeFile(path.join(OUT, `${name}.html`), html);
  await writeFile(path.join(PREVIEW, `${name}.html`), html);
  console.log(`  supabase/templates/${name}.html + public/email-templates/  (${spec.subject})`);
}

console.log('\nDone. `supabase config diff` to see what would change.');
