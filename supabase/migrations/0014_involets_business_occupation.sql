/* Applied as involets_business_occupation.

   "What you do", from Settings → Profile. It was an input with a hardcoded
   string behind it — not the account's, not saved, and not read by anything —
   next to a hint promising it appeared on the dashboard greeting. This is the
   column that makes the promise true.

   Deliberately NOT called role. public.profiles.role is the staff flag that a
   restrictive policy stops an account holder from granting itself; a second,
   freely editable column of the same name one table over is how somebody
   eventually confuses the two. This one is a job title and nothing more. */

alter table public.business_settings
  add column occupation text not null default '';

comment on column public.business_settings.occupation is
  'What the account holder does, in their own words. Shown on their dashboard. Not a permission — see profiles.role for that.';
