/* What an Involets email looks like.

   The desk is stationery — warm paper, a serif for figures and headings, no
   emoji, sentence case. A notification that arrives looking like a SaaS
   receipt is a different product, so the template is the same paper: warm-50
   page, a cream sheet, the one action a black pill like the desk's, and the sender
   line in Recoleta's nearest web-safe stand-in.

   Tables and inline styles rather than anything modern, because this is read
   in Outlook as often as anywhere. Colours are the literal token values from
   _ds/…/tokens/colors.css — an email cannot resolve var(). */

const T = {
  page: '#F0EBE1',   // --bg-page-deep
  sheet: '#FDFCF9',  // --warm-25
  rule: '#E8E1D4',   // --warm-200
  ink: '#211E19',    // --warm-900
  quiet: '#756E63',  // --warm-600
  faint: '#9C9384',  // --warm-500
  accent: '#000000', // the primary button: black, as on the desk and the site
};

const SERIF = "Recoleta, 'Iowan Old Style', Georgia, 'Times New Roman', serif";
const SANS = "'Public Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* The subject line doubles as the heading, so a message is never a wall of
   body text with no way in. */
/* The logo is a PNG at an absolute URL, not the SVG the product uses.

   Gmail, Outlook and most other clients strip <svg> entirely, and they block
   data: URIs in <img> too, so neither of the things that work on the desk
   works here. involets-email-logo.png is rendered from
   app/logo/involets-full.svg by scripts/build-auth-templates.mjs's sibling
   step and served from the deployment.

   It carries the wordmark as alt text and an explicit width/height, so a
   reader who blocks images still sees "Involets" in the right place rather
   than a broken frame that moves the layout. */
function logo(appUrl) {
  const base = String(appUrl || 'https://www.involets.com').replace(/\/+$/, '');
  return `<img src="${base}/involets-email-logo.png" alt="Involets"
     width="120" height="24"
     style="display:block;width:120px;height:24px;border:0;outline:none;text-decoration:none;">`;
}

/* The code, set in the figures face, under the button.

   It is not decoration. Corporate mail scanners fetch every URL in an
   incoming message, which spends a one-time token before the person has read
   the email — they click and are told the link has expired. The code is the
   way through, so it has to be in the same message, legible and selectable. */
function codeBlock(code, sans) {
  if (!code) return '';
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 2px;">
    <tr><td style="padding:12px 18px;background:#F6F2EA;border:1px solid #E8E1D4;border-radius:10px;">
      <div style="font:400 12px/1.4 ${sans};color:#756E63;margin-bottom:4px;">Or type this code instead</div>
      <div style="font:600 22px/1.2 ${sans};letter-spacing:0.14em;color:#211E19;
                  font-variant-numeric:tabular-nums;">${esc(code)}</div>
    </td></tr>
  </table>`;
}

/* Who runs Involets, with the postal address commercial email should carry.
   The same line ends every email, HTML and plain. */
const OPERATOR = 'Involets is operated by Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA.';

export function render({ subject, name, lines = [], action = null, appUrl, footnote, code = null }) {
  const greeting = name ? `Hello ${esc(name.split(' ')[0])},` : 'Hello,';

  const body = lines
    .map((l) => `<p style="margin:0 0 14px;font:400 15px/1.62 ${SANS};color:${T.ink};">${esc(l)}</p>`)
    .join('');

  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;">
         <tr><td style="border-radius:10px;background:${T.accent};">
           <a href="${esc(actionUrl(action, appUrl))}"
              style="display:inline-block;padding:11px 20px;font:600 15px/1 ${SANS};
                     color:#FFFDF9;text-decoration:none;border-radius:10px;">${esc(action.label)}</a>
         </td></tr>
       </table>`
    : '';

  const codeHtml = codeBlock(code, SANS);

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${T.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.page};padding:32px 16px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="max-width:544px;background:${T.sheet};border:1px solid ${T.rule};border-radius:16px;">
    <tr><td style="padding:28px 32px 0;">
      ${logo(appUrl)}
    </td></tr>
    <tr><td style="padding:18px 32px 0;">
      <h1 style="margin:0 0 16px;font:600 23px/1.28 ${SERIF};color:${T.ink};">${esc(subject)}</h1>
      <p style="margin:0 0 14px;font:400 15px/1.62 ${SANS};color:${T.ink};">${greeting}</p>
      ${body}
      ${button}
      ${codeHtml}
    </td></tr>
    <tr><td style="padding:24px 32px 28px;">
      <hr style="border:none;border-top:1px solid ${T.rule};margin:0 0 14px;">
      <p style="margin:0;font:400 13px/1.55 ${SANS};color:${T.quiet};">
        Involets is time tracking and invoicing for freelancers and small companies. It is free
        for personal use; the Company plan is $6 a month for every company you run.
      </p>
      <p style="margin:10px 0 0;font:400 12px/1.5 ${SANS};color:${T.faint};">
        ${esc(footnote || 'You are getting this because of something that happened on your desk. Manage what Involets sends you in Settings.')}
      </p>
      <p style="margin:10px 0 0;font:400 12px/1.5 ${SANS};color:${T.faint};">
        ${esc(OPERATOR)}
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

/* An action is a kind and a reference, not a URL: the link is built here so a
   stored message can never carry a destination somebody else chose.

   `href` is the one exception, and it is not reachable from a request:
   sanitiseAction in convex/mail.ts copies only kind, label and ref, so a body
   carrying an href loses it at the door. Nothing sets it now — it served the
   Supabase-era auth templates, whose link was a variable Supabase filled in;
   the sign-in emails carry codes since the move to Convex. */
function actionUrl(action, appUrl) {
  if (action.href) return action.href;
  const base = String(appUrl || '').replace(/\/+$/, '');
  if (action.kind === 'ticket') return `${base}/#support/${encodeURIComponent(action.ref || '')}`;
  if (action.kind === 'verify') return `${base}/#verify`;
  if (action.kind === 'team') return `${base}/app`;
  if (action.kind === 'invoices') return `${base}/app?app=invoices`;
  return base || '#';
}

/* The plain-text part is not a courtesy — a message with no text/plain lands
   in spam far more often. */
export function plain({ subject, name, lines = [], action = null, appUrl, code = null }) {
  const out = [];
  out.push(subject, '');
  out.push(name ? `Hello ${name.split(' ')[0]},` : 'Hello,', '');
  lines.forEach((l) => out.push(l, ''));
  if (action) out.push(`${action.label}: ${actionUrl(action, appUrl)}`, '');
  if (code) out.push(`Or type this code instead: ${code}`, '');
  out.push('Involets is time tracking and invoicing for freelancers and small companies. Free for personal use; the Company plan is $6 a month for every company you run.');
  out.push('', OPERATOR);
  return out.join('\n');
}
