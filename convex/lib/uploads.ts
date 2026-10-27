/* What a picture people upload may be, checked where it is stored.
 *
 * Every picture on the desk is a data URL the browser made, kept in the row
 * that shows it. The desk already cuts them to size and type; these are the
 * same rules on the server, so a hand-made request cannot store a megabyte,
 * an address on another server (which every teammate opening the record
 * would fetch), or an SVG where the desk only ever made a bitmap.
 *
 * October 2026. The limits are in characters of the data URL, about 4/3 of
 * the file's bytes.
 */

const BITMAP = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const BITMAP_OR_GIF = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
/* The brand page offers SVG on purpose (a vector mark prints sharp). It is
   only ever drawn by <img> and the PDF, where an SVG cannot run anything. */
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

export const PICTURE = {
  /* a person's photo, cut to 256px JPEG by the desk (shrinkPhoto) */
  avatar: { test: BITMAP, max: 200000 },
  /* a client's logo and a company's picture, cut to 128px (squareImage) */
  square: { test: BITMAP, max: 120000 },
  /* a support attachment: the desk keeps images under 260 KB */
  attachment: { test: BITMAP_OR_GIF, max: 360000 },
  /* the invoice logo on the Branding page: under 500 KB as a file */
  logo: { test: LOGO, max: 950000 },
} as const;

export function picture(kind: keyof typeof PICTURE, src: unknown): src is string {
  const rule = PICTURE[kind];
  return typeof src === "string" && src.length <= rule.max && rule.test.test(src);
}
