/* An amount as the public API gives it: a whole number in the currency's
 * smallest unit (840000 for $8,400.00), or null with the reason.
 *
 * Invoices are stored as decimals, some of them unrounded: 80 minutes at $85
 * is kept as 113.33333333333333 and printed as $113.33. What goes out is the
 * printed amount, rounded as the PDF rounds it (IVCUR.format, toLocaleString):
 * to the currency's decimals, a half away from zero, judged on the digits the
 * number is written with. Never by multiplying: 1.005 * 100 is
 * 100.49999999999999, and that invoice prints 1.01.
 *
 * The currencies are the desk's own table (public/app/involets-currency.jsx,
 * code and decimals); scripts/public-api.test.mjs fails if the two differ.
 */
const list = (s: string) => s.trim().split(/\s+/);

const DECIMALS: Record<string, number> = {};
for (const c of list(`
  BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF BYR
`)) DECIMALS[c] = 0;
for (const c of list(`
  AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BMD BND BOB BRL BSD
  BTN BWP BYN BZD CAD CDF CHF CNY COP CRC CUP CVE CZK DKK DOP DZD EGP ERN ETB
  EUR FJD FKP GBP GEL GHS GIP GMD GTQ GYD HKD HNL HTG HUF IDR ILS INR IRR JMD
  KES KGS KHR KPW KYD KZT LAK LBP LKR LRD LSL MAD MDL MGA MKD MMK MNT MOP MRU
  MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD PAB PEN PGK PHP PKR PLN QAR
  RON RSD RUB SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB
  TJS TMT TOP TRY TTD TWD TZS UAH USD UYU UZS VES WST XCD YER ZAR ZMW ZWG HRK
  SLL VEF MRO STD
`)) DECIMALS[c] = 2;
for (const c of list(`
  BHD IQD JOD KWD LYD OMR TND
`)) DECIMALS[c] = 3;

export const decimalsOf = (code: string): number | undefined =>
  Object.prototype.hasOwnProperty.call(DECIMALS, code) ? DECIMALS[code] : undefined;

export type Minor = { value: number } | { value: null; problem: string };

export function toMinor(amount: number, code: string): Minor {
  const decimals = decimalsOf(code);
  if (decimals === undefined) return { value: null, problem: "We don't know this invoice's currency." };
  if (!Number.isFinite(amount)) return { value: null, problem: "The total isn't a number." };
  const tooLarge = { value: null, problem: "The total is too large." };
  if (Math.abs(amount) >= 1e15) return tooLarge;
  /* below a millionth it is written 1e-7, and prints as nothing */
  const [, sign, whole, fraction = ""] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(amount)) ?? ["", "", "0"];
  const kept = Number(whole + fraction.slice(0, decimals).padEnd(decimals, "0"));
  const value = kept + (Number(fraction[decimals] ?? 0) >= 5 ? 1 : 0);
  /* sixteen digits and up may already differ from what was typed */
  if (value >= 1e15) return tooLarge;
  return { value: sign && value ? -value : value };
}

/* Back to the decimal the desk stores. */
export const fromMinor = (n: number, decimals: number) => Number((n / 10 ** decimals).toFixed(decimals));

/* n x part / of, to the nearest whole, a half up: exact for any size, which
   the same sum in floating point is not. None is ever negative. */
export function share(n: number, part: number, of: number): number {
  const top = BigInt(n) * BigInt(part), by = BigInt(of);
  return Number((top * 2n + by) / (by * 2n));
}
