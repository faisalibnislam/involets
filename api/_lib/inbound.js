/* Reading the addresses on a received message, apart from the route so the
   tests can reach it without a deployment key or a network. */

/* Resend has sent `to` as a string and as a list over the life of the API,
   and a header may carry a display name around the address. All of it comes
   back as bare lowercase addresses. */
export function addresses(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : String(value).split(',');
  return list.map(addressOf).filter(Boolean);
}

export function addressOf(value) {
  if (!value) return '';
  const raw = typeof value === 'object' ? (value.address || value.email || '') : String(value);
  const angled = /<([^>]+)>/.exec(raw);
  return String(angled ? angled[1] : raw).trim().toLowerCase();
}

/* The Resend account is shared with other apps (macloving.app, folevi.com,
   taskeni.app, …), and Resend sends every domain's received mail to every
   email.received webhook on it. Mail is ours only when some recipient is on
   involets.com; anything else must not be fetched, logged or filed. */
export function forInvolets(list) {
  return list.some((address) => {
    const at = address.lastIndexOf('@');
    if (at < 0) return false;
    const domain = address.slice(at + 1);
    return domain === 'involets.com' || domain.endsWith('.involets.com');
  });
}
