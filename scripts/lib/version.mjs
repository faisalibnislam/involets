/* The rules of Involets' version number, and nothing else: no files, no
 * clock, no git, so every answer here is the same each time and can be tested
 * (scripts/version.test.mjs).
 *
 * The number is MAJOR.UPDATE.PATCH, and no part has a ceiling:
 *
 *   MAJOR   a new generation; only ever on the owner's word   1.14.07 -> 2.0.00
 *   UPDATE  a big update; PATCH is kept                      1.0.05  -> 1.1.05
 *   PATCH   a small update                                   1.0.99  -> 1.0.100
 *
 * Nothing carries: a small update after 1.9.99 is 1.9.100, a big update after
 * 1.9.99 is 1.10.99. PATCH is written with at least two digits (00 to 09),
 * then as it is (10, 100, 1000); no part has any other leading zero. Each part
 * is a BigInt, so a number of any size compares and grows exactly. */

export const KINDS = ['major', 'update', 'patch'];
export const KIND_NAMES = { major: 'Major release', update: 'Big update', patch: 'Small update' };

/* MAJOR and UPDATE without leading zeros; PATCH two digits up to 09, and
   without leading zeros from 10 on */
const SHAPE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0\d|[1-9]\d+)$/;

export function validateVersion(v) {
  return typeof v === 'string' && SHAPE.test(v);
}

/* A valid version as three BigInts; throws on anything else. */
export function parseVersion(v) {
  const m = typeof v === 'string' && v.match(SHAPE);
  if (!m) throw new Error(`"${v}" is not a version (MAJOR.UPDATE.PATCH, for example 1.0.00)`);
  return { major: BigInt(m[1]), update: BigInt(m[2]), patch: BigInt(m[3]) };
}

/* Writes three whole numbers (BigInt, number or digit string) as a version;
   1, 0, 9 is 1.0.09. Negative, fractional or non-numeric parts are refused. */
export function formatVersion(major, update, patch) {
  const part = (x, name) => {
    const whole = typeof x === 'bigint' || (typeof x === 'number' && Number.isSafeInteger(x)) || (typeof x === 'string' && /^-?\d+$/.test(x));
    if (!whole) throw new Error(`${name} must be a whole number`);
    const n = BigInt(x);
    if (n < 0n) throw new Error(`${name} cannot be negative`);
    return n;
  };
  const [a, b, c] = [part(major, 'MAJOR'), part(update, 'UPDATE'), part(patch, 'PATCH')];
  return `${a}.${b}.${String(c).padStart(2, '0')}`;
}

/* Numbers, part by part, never the strings: 1.10.00 is above 1.9.99 and
   1.0.100 above 1.0.99. Negative, zero or positive, as sort() wants. */
export function compareVersions(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  for (const k of ['major', 'update', 'patch']) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  return 0;
}

export function incrementPatch(v) {
  const p = parseVersion(v);
  return formatVersion(p.major, p.update, p.patch + 1n);
}

export function incrementUpdate(v) {
  const p = parseVersion(v);
  return formatVersion(p.major, p.update + 1n, p.patch);
}

/* A major release happens only when the owner says so, in words, and the
   release command passes that on as { authorized: true }. Nothing works one
   out on its own. */
export function incrementMajor(v, { authorized = false } = {}) {
  if (authorized !== true) throw new Error('A major release needs the owner\'s explicit instruction (--major-authorized).');
  const p = parseVersion(v);
  return formatVersion(p.major + 1n, 0, 0);
}

/* The version a release of this kind makes from `current`. */
export function nextVersion(current, kind, { majorAuthorized = false } = {}) {
  if (kind === 'patch') return incrementPatch(current);
  if (kind === 'update') return incrementUpdate(current);
  if (kind === 'major') return incrementMajor(current, { authorized: majorAuthorized });
  throw new Error(`"${kind}" is not a kind of release (${KINDS.join(', ')})`);
}

/* Whether `candidate` may follow `current`: valid, above it, and not one
   already released. Returns the reason it may not, or null. */
export function refuse(candidate, current, released = []) {
  if (!validateVersion(candidate)) return `"${candidate}" is not a version`;
  if (released.some((r) => validateVersion(r) && compareVersions(r, candidate) === 0)) return `${candidate} has already been released`;
  if (compareVersions(candidate, current) <= 0) return `${candidate} is not above ${current}`;
  return null;
}

/* Chrome's own "version": plain integers, at most 65535 each, because Chrome
   refuses a leading zero and anything larger. 1.14.07 -> 1.14.7. */
export const CHROME_PART_MAX = 65535n;
export function chromeVersion(v) {
  const p = parseVersion(v);
  for (const k of ['major', 'update', 'patch'])
    if (p[k] > CHROME_PART_MAX) throw new Error(`${v}: Chrome allows at most ${CHROME_PART_MAX} in each part of an extension's version`);
  return `${p.major}.${p.update}.${p.patch}`;
}
