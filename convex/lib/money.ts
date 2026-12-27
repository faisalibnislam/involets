/* An amount as the public API gives it: a whole number in the currency's
 * smallest unit (840000 for $8,400.00), or null with the reason.
 *
 * Invoices are stored as decimals, some of them unrounded: 80 minutes at $85
 * is kept as 113.33333333333333. Nothing here rounds such a total to make it
 * fit, because the number would then not be the one Involets holds. What is
 * forgiven is only the noise of binary arithmetic (1234.5600000000001).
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
  /* 15 significant digits is what a double holds for certain, so past them
     is noise. Worked on the digits, never by multiplying: 1.005 * 1000 is
     1004.9999999999999. */
  const [, sign, whole, fraction = ""] = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(Number(amount.toPrecision(15)))) ?? [];
  if (whole === undefined) {
    return { value: null, problem: Math.abs(amount) < 1 ? "The total isn't a whole number of the currency's smallest unit." : "The total is too large." };
  }
  if (/[1-9]/.test(fraction.slice(decimals))) {
    return { value: null, problem: "The total isn't a whole number of the currency's smallest unit." };
  }
  const value = Number(whole + fraction.slice(0, decimals).padEnd(decimals, "0"));
  /* sixteen digits and up may already differ from what was typed */
  if (value >= 1e15) return { value: null, problem: "The total is too large." };
  return { value: sign && value ? -value : value };
}
