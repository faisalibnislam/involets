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
const APP_URL = process.env.APP_URL || 'https://involets.vercel.app';

/* Nothing has happened "on your desk" when the desk does not exist yet, so the
   standing footnote about notification settings would be a lie on all three. */
const FOOT = 'You are getting this because somebody used this address to sign in to Involets. If that was not you, ignore this message and nothing happens.';

/* confirmation and recovery carry {{ .Token }} as well as the link, because
   both are one-time URLs a mail scanner can spend before the reader clicks.
   email_change does not: it needs a token from each of the two addresses and
   the desk has no screen that collects them, so printing a code there would
   be an instruction nobody can follow. */
const TEMPLATES = {
  confirmation: {
    subject: 'Confirm your email address',
    lines: [
      'Confirm this address is yours and your desk is ready.',
      'The link below works once, and expires in an hour.',
    ],
    action: { label: 'Confirm my email address', href: '{{ .ConfirmationURL }}' },
    code: '{{ .Token }}',
  },

  recovery: {
    subject: 'Reset your password',
    lines: [
      'Somebody asked to reset the password on your Involets account.',
      'The link below works once, and expires in an hour.',
      'If it was not you, ignore this. Nothing has changed and your password stays as it is.',
    ],
    action: { label: 'Choose a new password', href: '{{ .ConfirmationURL }}' },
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

for (const [name, spec] of Object.entries(TEMPLATES)) {
  /* These are rendered once, here, and sent by Supabase — there is no request
     to read an origin from, so the logo URL has to be absolute and baked in. */
  const html = render({ ...spec, footnote: FOOT, appUrl: APP_URL });

  /* A template that lost its link would be a dead end that still looks right,
     so the generator refuses rather than writing one. */
  if (!html.includes('{{ .ConfirmationURL }}')) {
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
  console.log(`  supabase/templates/${name}.html  (${spec.subject})`);
}

console.log('\nDone. `supabase config diff` to see what would change.');
