/* The photo somebody uploaded as their picture.
 *
 * profiles.avatar has always held which of the drawn pictures was chosen,
 * but an uploaded photo was kept in the browser that uploaded it and nowhere
 * else — so the toolbar extension, which reads the profile, went on showing
 * a drawing to somebody whose desk showed their face.
 *
 * A data URL, because the desk already speaks in them and a 256px JPEG is a
 * few tens of kilobytes: small enough to travel inside /api/extension's one
 * answer, and not worth a storage bucket with its own policies. The check
 * keeps it that: an image, and nothing near the size of the original file.
 * Null means no photo, and the drawn picture shows.
 *
 * No new policy: "write own profile" already lets a person update their own
 * row, and "no self-promotion" guards the columns that matter.
 */
alter table public.profiles
  add column if not exists avatar_photo text;

alter table public.profiles
  drop constraint if exists profiles_avatar_photo_shape;
alter table public.profiles
  add constraint profiles_avatar_photo_shape
  check (avatar_photo is null
         or (avatar_photo like 'data:image/%' and length(avatar_photo) <= 200000));

comment on column public.profiles.avatar_photo is
  'Uploaded profile photo as a small data URL (the desk shrinks it to 256px JPEG). Null: the drawn picture in avatar shows.';
