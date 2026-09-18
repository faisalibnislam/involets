/* Involets — Every currency in circulation — window.IVCUR.

   Split out of the single 1,092 KB involets-app.113.jsx on 18 September 2026.
   Each of these files is one of that file’s own IIFEs, unchanged: they never
   shared a lexical scope, only window globals, which is what made the split
   safe. The guard below is the one addition — several files assign into
   window.IVS at module scope and only one of them used to create it, so with
   separate files the order they load in would otherwise matter. */
/* Every namespace these files share is pre-created here, and each defining
   file fills its own IN PLACE rather than assigning a fresh object. That is
   what makes seventeen files loaded in parallel safe: a module that captures
   `window.IVC` at evaluation time holds the same object the chrome file will
   fill a moment later, so the order the fetches settle in cannot matter.
   Replacing one of these with `window.IVC = {…}` reintroduces the race. */
window.IVC = window.IVC || {};
window.IVCUR = window.IVCUR || {};
window.IVS = window.IVS || {};
window.IVICONS = window.IVICONS || {};
window.IVAV = window.IVAV || {};
window.IVBOOT = window.IVBOOT || {};
window.IVDELIGHT = window.IVDELIGHT || {};
window.IVASSIST = window.IVASSIST || {};
window.IVGAMES = window.IVGAMES || {};
window.IVWIDGETS = window.IVWIDGETS || {};
window.IVPAY = window.IVPAY || {};
window.IVADD = window.IVADD || {};
window.IVADD2W = window.IVADD2W || {};
window.IVSTORE = window.IVSTORE || {};
window.IVDRAFT = window.IVDRAFT || {};
window.IVADMIN = window.IVADMIN || {};
window.IVADMINPAGE = window.IVADMINPAGE || {};
/* The 0×0 mount a DC uses to force this file to load. */
window.IVS.Loader = window.IVS.Loader || (() => null);


/* ===== currency.jsx =====
   Every currency in circulation, and one rule that makes them safe to use.

   The rule: a currency is identified by its ISO 4217 CODE, never by its
   symbol. Symbols collide badly — "$" is used by the US, Canada, Australia,
   Mexico, Singapore, Hong Kong and a dozen more; "¥" is both the yen and the
   yuan; "kr" is Swedish, Norwegian, Danish, Icelandic and Faroese. An invoice
   that stored "$" would be unreadable to its own accountant. So every record
   in Involets stores a code, and the symbol is looked up for display only.

   Three facts per currency beyond the obvious:
     · decimals — most are 2, but the yen and won have none, and the Gulf
       dinars have three. Rounding a Kuwaiti invoice to two places loses real
       money, and printing "¥1,200.00" is simply wrong.
     · suffix — where the symbol follows the figure (kr, zł, Ft, лв), because
       "120 kr" and "kr 120" are not the same document to a Swedish client.
     · where — the countries that use it, which is how a person actually
       recognises a code they have never typed before.

   Withdrawn currencies are kept and flagged rather than deleted: an invoice
   raised in 2022 in Croatian kuna is still a true record of what was agreed,
   and a system that forgets the code cannot render its own history. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, Card, Badge } = DS;

/* code, name, symbol, decimals, suffix?, where, legacy? */
const RAW = [
  ['AED', 'UAE Dirham', 'د.إ', 2, 0, 'United Arab Emirates'],
  ['AFN', 'Afghan Afghani', '؋', 2, 0, 'Afghanistan'],
  ['ALL', 'Albanian Lek', 'L', 2, 1, 'Albania'],
  ['AMD', 'Armenian Dram', '֏', 2, 0, 'Armenia'],
  ['ANG', 'Netherlands Antillean Guilder', 'ƒ', 2, 0, 'Curaçao, Sint Maarten'],
  ['AOA', 'Angolan Kwanza', 'Kz', 2, 0, 'Angola'],
  ['ARS', 'Argentine Peso', '$', 2, 0, 'Argentina'],
  ['AUD', 'Australian Dollar', 'A$', 2, 0, 'Australia, Nauru, Tuvalu'],
  ['AWG', 'Aruban Florin', 'ƒ', 2, 0, 'Aruba'],
  ['AZN', 'Azerbaijani Manat', '₼', 2, 0, 'Azerbaijan'],
  ['BAM', 'Bosnia-Herzegovina Convertible Mark', 'KM', 2, 1, 'Bosnia and Herzegovina'],
  ['BBD', 'Barbadian Dollar', 'Bds$', 2, 0, 'Barbados'],
  ['BDT', 'Bangladeshi Taka', '৳', 2, 0, 'Bangladesh'],
  ['BGN', 'Bulgarian Lev', 'лв', 2, 1, 'Bulgaria'],
  ['BHD', 'Bahraini Dinar', '.د.ب', 3, 0, 'Bahrain'],
  ['BIF', 'Burundian Franc', 'FBu', 0, 0, 'Burundi'],
  ['BMD', 'Bermudian Dollar', 'BD$', 2, 0, 'Bermuda'],
  ['BND', 'Brunei Dollar', 'B$', 2, 0, 'Brunei'],
  ['BOB', 'Bolivian Boliviano', 'Bs.', 2, 0, 'Bolivia'],
  ['BRL', 'Brazilian Real', 'R$', 2, 0, 'Brazil'],
  ['BSD', 'Bahamian Dollar', 'B$', 2, 0, 'Bahamas'],
  ['BTN', 'Bhutanese Ngultrum', 'Nu.', 2, 0, 'Bhutan'],
  ['BWP', 'Botswanan Pula', 'P', 2, 0, 'Botswana'],
  ['BYN', 'Belarusian Ruble', 'Br', 2, 0, 'Belarus'],
  ['BZD', 'Belize Dollar', 'BZ$', 2, 0, 'Belize'],
  ['CAD', 'Canadian Dollar', 'C$', 2, 0, 'Canada'],
  ['CDF', 'Congolese Franc', 'FC', 2, 0, 'DR Congo'],
  ['CHF', 'Swiss Franc', 'CHF', 2, 0, 'Switzerland, Liechtenstein'],
  ['CLP', 'Chilean Peso', '$', 0, 0, 'Chile'],
  ['CNY', 'Chinese Yuan', '¥', 2, 0, 'China'],
  ['COP', 'Colombian Peso', '$', 2, 0, 'Colombia'],
  ['CRC', 'Costa Rican Colón', '₡', 2, 0, 'Costa Rica'],
  ['CUP', 'Cuban Peso', '$', 2, 0, 'Cuba'],
  ['CVE', 'Cape Verdean Escudo', '$', 2, 0, 'Cabo Verde'],
  ['CZK', 'Czech Koruna', 'Kč', 2, 1, 'Czechia'],
  ['DJF', 'Djiboutian Franc', 'Fdj', 0, 0, 'Djibouti'],
  ['DKK', 'Danish Krone', 'kr', 2, 1, 'Denmark, Greenland, Faroe Islands'],
  ['DOP', 'Dominican Peso', 'RD$', 2, 0, 'Dominican Republic'],
  ['DZD', 'Algerian Dinar', 'د.ج', 2, 0, 'Algeria'],
  ['EGP', 'Egyptian Pound', 'E£', 2, 0, 'Egypt'],
  ['ERN', 'Eritrean Nakfa', 'Nfk', 2, 0, 'Eritrea'],
  ['ETB', 'Ethiopian Birr', 'Br', 2, 0, 'Ethiopia'],
  ['EUR', 'Euro', '€', 2, 0, 'Eurozone — 20 countries'],
  ['FJD', 'Fijian Dollar', 'FJ$', 2, 0, 'Fiji'],
  ['FKP', 'Falkland Islands Pound', '£', 2, 0, 'Falkland Islands'],
  ['GBP', 'British Pound', '£', 2, 0, 'United Kingdom'],
  ['GEL', 'Georgian Lari', '₾', 2, 0, 'Georgia'],
  ['GHS', 'Ghanaian Cedi', '₵', 2, 0, 'Ghana'],
  ['GIP', 'Gibraltar Pound', '£', 2, 0, 'Gibraltar'],
  ['GMD', 'Gambian Dalasi', 'D', 2, 0, 'Gambia'],
  ['GNF', 'Guinean Franc', 'FG', 0, 0, 'Guinea'],
  ['GTQ', 'Guatemalan Quetzal', 'Q', 2, 0, 'Guatemala'],
  ['GYD', 'Guyanaese Dollar', 'G$', 2, 0, 'Guyana'],
  ['HKD', 'Hong Kong Dollar', 'HK$', 2, 0, 'Hong Kong'],
  ['HNL', 'Honduran Lempira', 'L', 2, 0, 'Honduras'],
  ['HTG', 'Haitian Gourde', 'G', 2, 0, 'Haiti'],
  ['HUF', 'Hungarian Forint', 'Ft', 2, 1, 'Hungary'],
  ['IDR', 'Indonesian Rupiah', 'Rp', 2, 0, 'Indonesia'],
  ['ILS', 'Israeli New Shekel', '₪', 2, 0, 'Israel'],
  ['INR', 'Indian Rupee', '₹', 2, 0, 'India'],
  ['IQD', 'Iraqi Dinar', 'ع.د', 3, 0, 'Iraq'],
  ['IRR', 'Iranian Rial', '﷼', 2, 0, 'Iran'],
  ['ISK', 'Icelandic Króna', 'kr', 0, 1, 'Iceland'],
  ['JMD', 'Jamaican Dollar', 'J$', 2, 0, 'Jamaica'],
  ['JOD', 'Jordanian Dinar', 'د.ا', 3, 0, 'Jordan'],
  ['JPY', 'Japanese Yen', '¥', 0, 0, 'Japan'],
  ['KES', 'Kenyan Shilling', 'KSh', 2, 0, 'Kenya'],
  ['KGS', 'Kyrgystani Som', 'с', 2, 0, 'Kyrgyzstan'],
  ['KHR', 'Cambodian Riel', '៛', 2, 0, 'Cambodia'],
  ['KMF', 'Comorian Franc', 'CF', 0, 0, 'Comoros'],
  ['KPW', 'North Korean Won', '₩', 2, 0, 'North Korea'],
  ['KRW', 'South Korean Won', '₩', 0, 0, 'South Korea'],
  ['KWD', 'Kuwaiti Dinar', 'د.ك', 3, 0, 'Kuwait'],
  ['KYD', 'Cayman Islands Dollar', 'CI$', 2, 0, 'Cayman Islands'],
  ['KZT', 'Kazakhstani Tenge', '₸', 2, 0, 'Kazakhstan'],
  ['LAK', 'Laotian Kip', '₭', 2, 0, 'Laos'],
  ['LBP', 'Lebanese Pound', 'ل.ل', 2, 0, 'Lebanon'],
  ['LKR', 'Sri Lankan Rupee', 'Rs', 2, 0, 'Sri Lanka'],
  ['LRD', 'Liberian Dollar', 'L$', 2, 0, 'Liberia'],
  ['LSL', 'Lesotho Loti', 'L', 2, 0, 'Lesotho'],
  ['LYD', 'Libyan Dinar', 'ل.د', 3, 0, 'Libya'],
  ['MAD', 'Moroccan Dirham', 'د.م.', 2, 0, 'Morocco'],
  ['MDL', 'Moldovan Leu', 'L', 2, 1, 'Moldova'],
  ['MGA', 'Malagasy Ariary', 'Ar', 2, 0, 'Madagascar'],
  ['MKD', 'Macedonian Denar', 'ден', 2, 1, 'North Macedonia'],
  ['MMK', 'Myanmar Kyat', 'K', 2, 0, 'Myanmar'],
  ['MNT', 'Mongolian Tugrik', '₮', 2, 0, 'Mongolia'],
  ['MOP', 'Macanese Pataca', 'MOP$', 2, 0, 'Macao'],
  ['MRU', 'Mauritanian Ouguiya', 'UM', 2, 0, 'Mauritania'],
  ['MUR', 'Mauritian Rupee', '₨', 2, 0, 'Mauritius'],
  ['MVR', 'Maldivian Rufiyaa', '.ރ', 2, 0, 'Maldives'],
  ['MWK', 'Malawian Kwacha', 'MK', 2, 0, 'Malawi'],
  ['MXN', 'Mexican Peso', '$', 2, 0, 'Mexico'],
  ['MYR', 'Malaysian Ringgit', 'RM', 2, 0, 'Malaysia'],
  ['MZN', 'Mozambican Metical', 'MT', 2, 0, 'Mozambique'],
  ['NAD', 'Namibian Dollar', 'N$', 2, 0, 'Namibia'],
  ['NGN', 'Nigerian Naira', '₦', 2, 0, 'Nigeria'],
  ['NIO', 'Nicaraguan Córdoba', 'C$', 2, 0, 'Nicaragua'],
  ['NOK', 'Norwegian Krone', 'kr', 2, 1, 'Norway, Svalbard'],
  ['NPR', 'Nepalese Rupee', '₨', 2, 0, 'Nepal'],
  ['NZD', 'New Zealand Dollar', 'NZ$', 2, 0, 'New Zealand, Cook Islands'],
  ['OMR', 'Omani Rial', 'ر.ع.', 3, 0, 'Oman'],
  ['PAB', 'Panamanian Balboa', 'B/.', 2, 0, 'Panama'],
  ['PEN', 'Peruvian Sol', 'S/', 2, 0, 'Peru'],
  ['PGK', 'Papua New Guinean Kina', 'K', 2, 0, 'Papua New Guinea'],
  ['PHP', 'Philippine Peso', '₱', 2, 0, 'Philippines'],
  ['PKR', 'Pakistani Rupee', '₨', 2, 0, 'Pakistan'],
  ['PLN', 'Polish Złoty', 'zł', 2, 1, 'Poland'],
  ['PYG', 'Paraguayan Guarani', '₲', 0, 0, 'Paraguay'],
  ['QAR', 'Qatari Riyal', 'ر.ق', 2, 0, 'Qatar'],
  ['RON', 'Romanian Leu', 'lei', 2, 1, 'Romania'],
  ['RSD', 'Serbian Dinar', 'дин.', 2, 1, 'Serbia'],
  ['RUB', 'Russian Ruble', '₽', 2, 1, 'Russia'],
  ['RWF', 'Rwandan Franc', 'FRw', 0, 0, 'Rwanda'],
  ['SAR', 'Saudi Riyal', 'ر.س', 2, 0, 'Saudi Arabia'],
  ['SBD', 'Solomon Islands Dollar', 'SI$', 2, 0, 'Solomon Islands'],
  ['SCR', 'Seychellois Rupee', '₨', 2, 0, 'Seychelles'],
  ['SDG', 'Sudanese Pound', 'ج.س.', 2, 0, 'Sudan'],
  ['SEK', 'Swedish Krona', 'kr', 2, 1, 'Sweden'],
  ['SGD', 'Singapore Dollar', 'S$', 2, 0, 'Singapore'],
  ['SHP', 'Saint Helena Pound', '£', 2, 0, 'Saint Helena'],
  ['SLE', 'Sierra Leonean Leone', 'Le', 2, 0, 'Sierra Leone'],
  ['SOS', 'Somali Shilling', 'Sh', 2, 0, 'Somalia'],
  ['SRD', 'Surinamese Dollar', '$', 2, 0, 'Suriname'],
  ['SSP', 'South Sudanese Pound', '£', 2, 0, 'South Sudan'],
  ['STN', 'São Tomé and Príncipe Dobra', 'Db', 2, 0, 'São Tomé and Príncipe'],
  ['SVC', 'Salvadoran Colón', '₡', 2, 0, 'El Salvador'],
  ['SYP', 'Syrian Pound', '£S', 2, 0, 'Syria'],
  ['SZL', 'Swazi Lilangeni', 'E', 2, 0, 'Eswatini'],
  ['THB', 'Thai Baht', '฿', 2, 0, 'Thailand'],
  ['TJS', 'Tajikistani Somoni', 'ЅМ', 2, 0, 'Tajikistan'],
  ['TMT', 'Turkmenistani Manat', 'm', 2, 0, 'Turkmenistan'],
  ['TND', 'Tunisian Dinar', 'د.ت', 3, 0, 'Tunisia'],
  ['TOP', 'Tongan Paʻanga', 'T$', 2, 0, 'Tonga'],
  ['TRY', 'Turkish Lira', '₺', 2, 0, 'Türkiye'],
  ['TTD', 'Trinidad & Tobago Dollar', 'TT$', 2, 0, 'Trinidad and Tobago'],
  ['TWD', 'New Taiwan Dollar', 'NT$', 2, 0, 'Taiwan'],
  ['TZS', 'Tanzanian Shilling', 'TSh', 2, 0, 'Tanzania'],
  ['UAH', 'Ukrainian Hryvnia', '₴', 2, 0, 'Ukraine'],
  ['UGX', 'Ugandan Shilling', 'USh', 0, 0, 'Uganda'],
  ['USD', 'US Dollar', '$', 2, 0, 'United States, Ecuador, Panama'],
  ['UYU', 'Uruguayan Peso', '$U', 2, 0, 'Uruguay'],
  ['UZS', 'Uzbekistani Som', "so'm", 2, 1, 'Uzbekistan'],
  ['VES', 'Venezuelan Bolívar', 'Bs.', 2, 0, 'Venezuela'],
  ['VND', 'Vietnamese Dong', '₫', 0, 1, 'Vietnam'],
  ['VUV', 'Vanuatu Vatu', 'VT', 0, 0, 'Vanuatu'],
  ['WST', 'Samoan Tala', 'WS$', 2, 0, 'Samoa'],
  ['XAF', 'Central African CFA Franc', 'FCFA', 0, 0, 'Cameroon, Chad, Gabon and 3 more'],
  ['XCD', 'East Caribbean Dollar', 'EC$', 2, 0, 'Antigua, Grenada and 6 more'],
  ['XOF', 'West African CFA Franc', 'CFA', 0, 0, 'Senegal, Côte d’Ivoire and 6 more'],
  ['XPF', 'CFP Franc', '₣', 0, 0, 'French Polynesia, New Caledonia'],
  ['YER', 'Yemeni Rial', '﷼', 2, 0, 'Yemen'],
  ['ZAR', 'South African Rand', 'R', 2, 0, 'South Africa, Lesotho, Namibia'],
  ['ZMW', 'Zambian Kwacha', 'ZK', 2, 0, 'Zambia'],
  ['ZWG', 'Zimbabwe Gold', 'ZiG', 2, 0, 'Zimbabwe'],
  /* Withdrawn, kept so old invoices still render truthfully */
  ['HRK', 'Croatian Kuna', 'kn', 2, 1, 'Croatia — replaced by the euro in 2023', 1],
  ['SLL', 'Sierra Leonean Leone (old)', 'Le', 2, 0, 'Sierra Leone — redenominated as SLE', 1],
  ['VEF', 'Venezuelan Bolívar (old)', 'Bs.', 2, 0, 'Venezuela — redenominated as VES', 1],
  ['MRO', 'Mauritanian Ouguiya (old)', 'UM', 2, 0, 'Mauritania — redenominated as MRU', 1],
  ['STD', 'São Tomé Dobra (old)', 'Db', 2, 0, 'São Tomé and Príncipe — redenominated as STN', 1],
  ['BYR', 'Belarusian Ruble (old)', 'Br', 0, 0, 'Belarus — redenominated as BYN', 1],
];

const ALL = RAW.map((r) => ({
  code: r[0], name: r[1], symbol: r[2], decimals: r[3], suffix: !!r[4], where: r[5], legacy: !!r[6],
}));
const BY_CODE = {};
ALL.forEach((c) => { BY_CODE[c.code] = c; });

/* The ones a freelancer is most likely to invoice in. Not a judgement about
   the currencies — a shortcut past 160 rows for the common case. */
const POPULAR = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY', 'CNY', 'SGD', 'AED', 'CHF', 'BDT'];

const get = (code) => BY_CODE[code] || BY_CODE.USD;

/* One formatter for the whole app, so a figure cannot be rendered two ways.
   Grouping follows the browser's locale data per currency, and the decimal
   count follows ISO rather than a hardcoded two. */
function format(amount, code, opts) {
  const c = get(code);
  const o = opts || {};
  const n = Number(amount) || 0;
  const digits = o.decimals == null ? c.decimals : o.decimals;
  let body;
  try {
    body = n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  } catch (e) {
    body = n.toFixed(digits);
  }
  if (o.codeOnly) return body + ' ' + c.code;
  return c.suffix ? body + ' ' + c.symbol : c.symbol + body;
}

/* ------------------------------------------------------- the picker ----
   A list of 160 is only usable if the three you actually want are already
   at the top. Recently used first, then popular, then everything — and a
   search that matches code, name, symbol or country, because people look
   for "taka", "BDT" and "Bangladesh" interchangeably. */
function CurrencyPicker({ value, onChange, recent, label, hint, id, includeLegacy }) {
  const [open, setOpen] = React.useState(false);
  const [box, setBox] = React.useState(null);
  const [q, setQ] = React.useState('');
  const ref = React.useRef(null);
  const sel = get(value);

  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); };
  }, [open]);

  const term = q.trim().toLowerCase();
  const match = (c) => !term
    || c.code.toLowerCase().indexOf(term) !== -1
    || c.name.toLowerCase().indexOf(term) !== -1
    || c.symbol.toLowerCase().indexOf(term) !== -1
    || c.where.toLowerCase().indexOf(term) !== -1;

  const pool = ALL.filter((c) => includeLegacy || !c.legacy);
  const hits = pool.filter(match);
  const recentList = (recent || []).map(get).filter((c) => c && match(c));
  const popularList = POPULAR.map(get).filter((c) => c && match(c) && (recent || []).indexOf(c.code) === -1);
  const restList = hits.filter((c) => (recent || []).indexOf(c.code) === -1 && POPULAR.indexOf(c.code) === -1);

  const row = (c, key) => {
    const on = c.code === value;
    return (
      <button
        key={key + c.code}
        type="button"
        role="option"
        aria-selected={on}
        onClick={() => { onChange(c.code); setOpen(false); setQ(''); }}
        style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', minHeight: 38,
          padding: '7px 10px', border: 'none', borderRadius: 'var(--radius-sm)',
          background: on ? 'var(--accent-surface)' : 'transparent',
          textAlign: 'left', cursor: 'pointer',
        }}
      >
        {/* Three lines, because the panel is narrower than a currency name:
            the code with its own symbol in front, the name under it, the
            countries under that. Nothing has to be shortened. */}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 7, minWidth: 0 }}>
            <span style={{ flex: '0 0 auto', minWidth: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{c.symbol}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{c.code}</span>
            {c.legacy ? (
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>withdrawn</span>
            ) : null}
          </span>
          <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.35, color: 'var(--text-title)', textWrap: 'pretty' }}>{c.name}</span>
          <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.45, color: 'var(--text-muted)', textWrap: 'pretty' }}>{c.where}</span>
        </span>
        <span style={{ display: 'flex', width: 16, flex: '0 0 auto', paddingTop: 2, color: 'var(--accent)' }}>{on ? <Icon name="check" size={15} /> : null}</span>
      </button>
    );
  };

  const head = (t) => (
    <div style={{ padding: '10px 10px 4px', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{t}</div>
  );

  return (
    <div ref={ref} style={{ zIndex: open ? 60 : 'auto', position: open ? 'relative' : 'static' }}>
      {label ? (
        <label htmlFor={id} style={{ display: 'block', marginBottom: 5, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{label}</label>
      ) : null}
      {/* the panel's containing block: the field itself, nothing else */}
      <div style={{ position: 'relative' }}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          let floor = window.innerHeight;
          for (let n = e.currentTarget.parentElement; n && n !== document.body; n = n.parentElement) {
            if (!/auto|scroll|hidden/.test(getComputedStyle(n).overflowY)) continue;
            floor = Math.min(floor, n.getBoundingClientRect().bottom);
          }
          setBox({ max: Math.max(120, Math.min(320, floor - r.bottom - 14)) });
          setOpen((v) => !v);
        }}
        style={{
          display: 'flex', alignItems: 'center', gap: 9, width: '100%', height: 38, padding: '0 10px',
          border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-input)',
          background: 'var(--surface-paper)', boxShadow: 'var(--btn-depth-paper-sm)',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)',
          cursor: 'pointer', textAlign: 'left',
        }}
      >
        <span style={{ color: 'var(--text-secondary)' }}>{sel.symbol}</span>
        <span style={{ fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums' }}>{sel.code}</span>
        <span style={{ flex: 1, minWidth: 0, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sel.name}</span>
        <Icon name="chevron-down" size={15} color="var(--text-faint)" />
      </button>
      {open ? (
        <div
          role="listbox"
          style={{
            position: 'absolute', left: 0, right: 0, zIndex: 70,
            top: 'calc(100% + 6px)',
            maxHeight: (box && box.max) || 320, overflowY: 'auto', padding: 6,
            background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)',
          }}
        >
          <div style={{ position: 'sticky', top: -6, zIndex: 1, margin: '-6px -6px 4px', padding: 8, background: 'var(--surface-raised)', borderBottom: '1px solid var(--border-hairline)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, height: 34, padding: '0 10px', borderRadius: 'var(--radius-input)', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-press)' }}>
              <Icon name="search" size={14} color="var(--text-faint)" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search code, name, symbol or country"
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)' }}
              />
            </span>
          </div>

          {hits.length === 0 ? (
            <div style={{ padding: '22px 12px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>No currency matches that.</div>
          ) : null}

          {recentList.length ? <React.Fragment>{head('Recently used')}{recentList.map((c) => row(c, 'r'))}</React.Fragment> : null}
          {popularList.length ? <React.Fragment>{head(term ? 'Common' : 'Popular')}{popularList.map((c) => row(c, 'p'))}</React.Fragment> : null}
          {restList.length ? <React.Fragment>{head('All currencies')}{restList.map((c) => row(c, 'a'))}</React.Fragment> : null}
        </div>
      ) : null}
      </div>
      {hint ? <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{hint}</span> : null}
    </div>
  );
}

Object.assign(window.IVCUR, {
  ALL: ALL,
  BY_CODE: BY_CODE,
  POPULAR: POPULAR,
  get: get,
  format: format,
  symbol: (code) => get(code).symbol,
  decimals: (code) => get(code).decimals,
  CurrencyPicker: CurrencyPicker,
});
})();
