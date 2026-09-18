/* Applied as involets_time_zone.

   Empty means "ask the browser", which is right for almost everybody. A value
   is an IANA name from Intl.supportedValuesOf('timeZone') — stored rather
   than an offset, because an offset is wrong twice a year. */

alter table public.business_settings
  add column time_zone text not null default '';

comment on column public.business_settings.time_zone is
  'IANA zone name, or empty to follow the browser. Never an offset.';
