/* The rules of Involets' version number, and nothing else: no files, no
 * clock, so every answer here can be tested (scripts/version.test.mjs).
 *
 * The number is MAJOR.UPDATE.PATCH, written #.#.##:
 *
 *   MAJOR   a new generation of the product              1.0.00 -> 2.0.00
 *   UPDATE  a big change, one digit (0-9)                1.0.25 -> 1.1.00
 *   PATCH   a small release, two digits (00-99)          1.0.09 -> 1.0.10
 *
 * Each part carries into the next one up when it runs out: a patch after
 * 1.1.99 is 1.2.00, and after 1.9.99 it is 2.0.00; a big update after 1.9.xx
 * is 2.0.00.
 *
 * Releases before this rule (October 2026) went past nine in the middle
 * (1.10.00 to 1.14.07). They stay in the history as they were and are read
 * as numbers for comparing, but no new version may look like them: the next
 * release after one of them carries, so after 1.14.07 every kind of release
 * is 2.0.00, the smallest valid number above it. */

export const KINDS = ['major', 'update', 'patch'];

/* what a new version must look like: no leading zero on MAJOR, one digit,
   two digits */
const VALID = /^(0|[1-9]\d*)\.(\d)\.(\d{2})$/;
/* what a version already in the history may look like */
const ANY = /^(\d+)\.(\d+)\.(\d+)$/;

export function isValid(v) {
  return typeof v === 'string' && VALID.test(v);
}

/* The last release numbered before the rule. Versions in the old shape are
   accepted in the history up to it and never after. */
export const LAST_BEFORE_RULE = '1.14.07';

/* Whether `v` may stand in the history: valid, or an old release. */
export function isReleased(v) {
  return isValid(v) || (!!parse(v) && compare(v, LAST_BEFORE_RULE) <= 0);
}

/* Any version, old shapes included, as three numbers; null if it is not one. */
export function parse(v) {
  const m = typeof v === 'string' && v.match(ANY);
  return m ? { major: Number(m[1]), update: Number(m[2]), patch: Number(m[3]) } : null;
}

export function format({ major, update, patch }) {
  const v = `${major}.${update}.${String(patch).padStart(2, '0')}`;
  if (!isValid(v)) throw new Error(`${major}, ${update}, ${patch} cannot be written as #.#.##`);
  return v;
}

/* Numbers, part by part, never the strings: 1.10.00 is above 1.9.99, and
   1.0.10 above 1.0.9. Negative, zero or positive, as sort() wants. */
export function compare(a, b) {
  const x = parse(a), y = parse(b);
  if (!x) throw new Error(`"${a}" is not a version`);
  if (!y) throw new Error(`"${b}" is not a version`);
  return (x.major - y.major) || (x.update - y.update) || (x.patch - y.patch);
}

/* The version a release of this kind makes from `current`. */
export function next(current, kind) {
  const p = parse(current);
  if (!p) throw new Error(`"${current}" is not a version`);
  if (!KINDS.includes(kind)) throw new Error(`"${kind}" is not a kind of release (${KINDS.join(', ')})`);
  let { major, update, patch } = p;
  if (kind === 'major') { major += 1; update = 0; patch = 0; }
  else if (kind === 'update') { update += 1; patch = 0; }
  else patch += 1;
  if (patch > 99) { update += 1; patch = 0; }
  if (update > 9) { major += 1; update = 0; patch = 0; }
  return format({ major, update, patch });
}

/* What a step from one version to the next actually was, which is not always
   what was asked for: a patch after 1.9.99 is the major release 2.0.00. */
export function kindOf(from, to) {
  const a = parse(from), b = parse(to);
  if (!a || !b) throw new Error(`"${from}" or "${to}" is not a version`);
  if (b.major !== a.major) return 'major';
  if (b.update !== a.update) return 'update';
  return 'patch';
}

/* Whether `candidate` may follow `current`: a valid number, above it, and
   not one already released. Returns the reason it may not, or null. */
export function refuse(candidate, current, released = []) {
  if (!isValid(candidate)) return `"${candidate}" is not #.#.## (for example 1.0.00)`;
  if (released.includes(candidate)) return `${candidate} has already been released`;
  if (compare(candidate, current) <= 0) return `${candidate} is not above ${current}`;
  return null;
}

/* What Chrome compares (manifest "version"): each part a plain integer,
   because it refuses a part written with a leading zero. 2.0.00 -> 2.0.0. */
export function chromeVersion(v) {
  const p = parse(v);
  if (!p) throw new Error(`"${v}" is not a version`);
  return `${p.major}.${p.update}.${p.patch}`;
}
