/* Applied as involets_business_contact.

   Who signs for the business, and in what capacity — Settings → Company, and
   two lines under the business name on every invoice.

   They were added to the desk and to the document and never to the record, so
   they persisted locally and stopped at the edge of the browser: a second
   device, or the same one after a reinstall, showed an invoice issued by a
   company with nobody behind it.

   Both default empty and neither prints when empty, so an account that never
   fills them in is unchanged. */

alter table public.business_settings
  add column contact_name  text not null default '',
  add column contact_title text not null default '';

comment on column public.business_settings.contact_name is
  'A person to name on the invoice when the business is not already one. Not the account holder — see owner_name for that.';
comment on column public.business_settings.contact_title is
  'Their capacity, printed beside contact_name. Free text: Director, Partner, Studio lead.';
