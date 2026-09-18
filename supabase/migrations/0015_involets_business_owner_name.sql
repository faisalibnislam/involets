/* Applied as involets_business_owner_name.

   The person, as distinct from the business they invoice under.

   Settings had two boxes — Profile → "Your name" and Company → "Business
   name" — and both wrote `name`. Editing either moved both, so renaming the
   business renamed the person in their own menu bar. They are two facts:
   `name` is who an invoice is issued by, `owner_name` is who is at the desk,
   and a sole trader typing the same thing into both is a choice, not a
   constraint.

   Defaults empty; the desk seeds it from `name` for accounts that predate the
   split, so nobody's menu bar changes under them. */

alter table public.business_settings
  add column owner_name text not null default '';

comment on column public.business_settings.owner_name is
  'The account holder''s own name — menu bar, dashboard greeting, sidebar. The invoice uses name.';
