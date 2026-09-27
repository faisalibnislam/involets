/* The previews of the sign-in emails the staff console shows.
 *
 * The emails themselves are sent by Convex (convex/auth.ts for confirming an
 * address and resetting a password, convex/account.ts for a change of
 * address), drawn by api/_lib/email.js from the copy in
 * api/_lib/auth-mail.js. This renders that same copy the same way, with a
 * sample code in place of a real one, into public/email-templates/ — so what
 * the console previews is what people receive. Run it after changing either
 * file, and commit the result:
 *
 *   node scripts/build-auth-templates.mjs
 *
 * (On Supabase these were templates pushed to Auth by CI; that machinery is
 * gone with the move.) */
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '../api/_lib/email.js';
import { AUTH_MAIL } from '../api/_lib/auth-mail.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PREVIEW = path.join(ROOT, 'public', 'email-templates');
const APP_URL = process.env.APP_URL || 'https://www.involets.com';
const SAMPLE_CODE = '48 207 915'.replace(/\s/g, '');

const FILES = { confirmation: 'verify', recovery: 'reset', email_change: 'emailChange' };

await mkdir(PREVIEW, { recursive: true });
for (const [file, key] of Object.entries(FILES)) {
  const { subject, lines } = AUTH_MAIL[key];
  const html = render({ subject, name: '', lines, appUrl: APP_URL, code: SAMPLE_CODE });
  if (!html.includes(SAMPLE_CODE)) throw new Error(`${file}: the code is missing from the message`);
  await writeFile(path.join(PREVIEW, `${file}.html`), html);
  console.log(`  public/email-templates/${file}.html  (${subject})`);
}
