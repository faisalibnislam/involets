/* Applied as involets_onboarded_at.

   Sign-up walks four steps, but confirming by the link in the email lands
   straight on the desk, so the last two never happened. A flag on the profile
   is the only thing that survives which route somebody took to get in. */

alter table public.profiles
  add column onboarded_at timestamptz;

comment on column public.profiles.onboarded_at is
  'Set when setup is completed. Null means the desk should still ask.';

update public.profiles set onboarded_at = created_at where onboarded_at is null;
