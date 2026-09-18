/* Applied as involets_invoice_defaults.

   Settings → Invoicing offered a number prefix, a next number and payment
   terms as plain inputs with hard-coded defaults and no handler: typing in
   them changed nothing, and every invoice was numbered INV-0143 and dated
   7 September 2026 whatever the account had set and whatever day it was. */
alter table public.business_settings
  add column if not exists invoice_prefix text not null default 'INV-',
  add column if not exists invoice_next integer not null default 1,
  add column if not exists payment_terms text not null default '14 days';
