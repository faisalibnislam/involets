/* What an Involets email looks like.

   The desk is stationery — warm paper, a serif for figures and headings, no
   emoji, sentence case. A notification that arrives looking like a SaaS
   receipt is a different product, so the template is the same paper: warm-50
   page, a cream sheet, the lavender accent on the one action, and the sender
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
  accent: '#4F5CB2', // --lav-600
  accentInk: '#313A78',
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
export function render({ subject, name, lines = [], action = null, appUrl }) {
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

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${T.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${T.page};padding:32px 16px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="max-width:544px;background:${T.sheet};border:1px solid ${T.rule};border-radius:16px;">
    <tr><td style="padding:28px 32px 0;">
      <span style="font:600 15px/1 ${SERIF};color:${T.accentInk};letter-spacing:0.01em;">Involets</span>
    </td></tr>
    <tr><td style="padding:18px 32px 0;">
      <h1 style="margin:0 0 16px;font:600 23px/1.28 ${SERIF};color:${T.ink};">${esc(subject)}</h1>
      <p style="margin:0 0 14px;font:400 15px/1.62 ${SANS};color:${T.ink};">${greeting}</p>
      ${body}
      ${button}
    </td></tr>
    <tr><td style="padding:24px 32px 28px;">
      <hr style="border:none;border-top:1px solid ${T.rule};margin:0 0 14px;">
      <p style="margin:0;font:400 13px/1.55 ${SANS};color:${T.quiet};">
        Involets is invoicing and time tracking for one person. It is free — there is no
        subscription, no card and no paid tier.
      </p>
      <p style="margin:10px 0 0;font:400 12px/1.5 ${SANS};color:${T.faint};">
        You are getting this because of something that happened on your desk.
        Manage what Involets sends you in Settings.
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

/* An action is a kind and a reference, not a URL: the link is built here so a
   stored message can never carry a destination somebody else chose. */
function actionUrl(action, appUrl) {
  const base = String(appUrl || '').replace(/\/+$/, '');
  if (action.kind === 'ticket') return `${base}/#support/${encodeURIComponent(action.ref || '')}`;
  if (action.kind === 'verify') return `${base}/#verify`;
  return base || '#';
}

/* The plain-text part is not a courtesy — a message with no text/plain lands
   in spam far more often. */
export function plain({ subject, name, lines = [], action = null, appUrl }) {
  const out = [];
  out.push(subject, '');
  out.push(name ? `Hello ${name.split(' ')[0]},` : 'Hello,', '');
  lines.forEach((l) => out.push(l, ''));
  if (action) out.push(`${action.label}: ${actionUrl(action, appUrl)}`, '');
  out.push('—', 'Involets — invoicing and time tracking for one person. Free, with no paid tier.');
  return out.join('\n');
}
