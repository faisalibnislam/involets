/* The seed, and only ever once.

   Two things fight over window.IV. The host can evaluate a helmet script more
   than once in a session, and the design-system bundle assigns its OWN sample
   window.IV unconditionally — and helmet scripts race, so either can land
   after us. An unconditional `window.IV = {…}` on top of the live object
   leaves a bare snapshot with no writers, so every mutation throws and the
   data layer looks absent; losing ours to the bundle's leaves the app reading
   five sample projects with no projectsAll to count.

   So the seed keeps a named reference to itself. The guard makes a second run
   a no-op, and the store restores window.IV from IV_SEED before installing,
   whichever script won the race. The seed is the STARTING point for the live
   arrays, never a reset of them.

   ---- On the shape of the sample ----

   Eight projects across five clients, and two working weeks of entries. It
   used to be twenty-nine projects, four clients and twelve entries, which
   meant twenty-four project folders with nothing in them and a Reports screen
   with nothing to report — the screens that should argue hardest for the
   product were the emptiest. Fewer records, all of them lived-in, is the
   better demonstration and the more believable practice: one person cannot
   be running twenty-nine jobs.

   Every project except the archived one has entries, every client has at
   least one project, and every billing state appears once: unbilled hourly,
   part-billed hourly, a fixed price part-paid, a fixed price untouched, a
   retainer fully billed, and an archived job that is finished with. */
if (!window.IV_SEED) {
window.IV_SEED = {
  business: {
    /* Two names, deliberately. `name` is the business — it is what goes on an
       invoice. `ownerName` is the person — the menu bar, the greeting, the
       rail. A sole trader usually types the same thing into both, as Mira has,
       but they are edited separately and one never rewrites the other. */
    name: 'Mira Alvarez',
    ownerName: 'Mira Alvarez',
    occupation: 'Freelance writer and translator',
    /* Empty on the sample: the business here IS Mira, so printing her name a
       second line under itself would read as a mistake. A business that is not
       its owner fills these in. */
    contactName: '',
    contactTitle: '',
    address: 'Oranienstraße 12\n10999 Berlin, Germany',
    email: 'mira@involets.com',
    phone: '+49 30 1234 5678',
    accent: '#4F5CB2',
    currency: '$',
    taxLabel: 'VAT',
    taxRate: 19,
    payment: 'Bank transfer\nMira Alvarez · Berliner Sparkasse\nIBAN DE02 1203 0000 0000 2020 51',
    footer: 'Thank you. It\u2019s a pleasure working with you.',
    invoicePrefix: 'INV-',
    invoiceNext: 144,
    paymentTerms: '14 days',
  },
  nav: [
    { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
    { id: 'time', label: 'Time', icon: 'clock' },
    { id: 'projects', label: 'Projects', icon: 'folder', count: 7 },
    { id: 'clients', label: 'Clients', icon: 'building-2', count: 5 },
    { id: 'invoices', label: 'Invoices', icon: 'file-text', count: 4 },
    { section: 'Account' },
    { id: 'reports', label: 'Reports', icon: 'chart-no-axes-column' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ],
  clients: [
    { id: 'northgate', name: 'Northgate Clinic', contact: 'Ivy Chen', email: 'ivy@northgate.co', address: '44 Wharf Road\nLondon N1 7UX', outstanding: 2320.50, unbilled: 618.75, overdue: true, projects: 2 },
    { id: 'foldwell', name: 'Foldwell Logistics', contact: 'Tomas Brandt', email: 'tomas@foldwell.de', address: 'Schönhauser Allee 8\n10435 Berlin', outstanding: 2380, unbilled: 1000, projects: 2 },
    { id: 'meridian', name: 'Meridian Legal', contact: 'Ruth Okafor', email: 'ruth@meridian.co', address: '9 Kildare Street\nDublin 2', outstanding: 0, unbilled: 390, projects: 1 },
    { id: 'palewood', name: 'Palewood Press', contact: 'Aisha Rahman', email: 'aisha@palewood.press', address: '17 Gulshan Avenue\nDhaka 1212', outstanding: 0, unbilled: 2395, projects: 2 },
    { id: 'ardley', name: 'Ardley Foundation', contact: 'Peter Vance', email: 'peter@ardley.org', address: '3 Rutland Square\nEdinburgh EH1 2AS', outstanding: 0, unbilled: 1425, projects: 1 },
  ],
  /* trackedMinutes is the whole life of the project; the entry list below
     describes only the last fortnight of it, and the store keeps the
     difference as the project's history (see IV.recount). */
  projects: [
    { id: 'wr', name: 'Website Rewrite', client: 'Northgate Clinic', clientId: 'northgate', tint: 'sky', model: 'hourly', rate: 75, trackedMinutes: 1935, billedMinutes: 1440, billing: 'unbilled' },
    { id: 'bi', name: 'Bilingual Brochure', client: 'Foldwell Logistics', clientId: 'foldwell', tint: 'lavender', model: 'fixed', price: 3000, billed: 2000, trackedMinutes: 1290, billing: 'billed' },
    { id: 'nl', name: 'Newsletter Localisation', client: 'Meridian Legal', clientId: 'meridian', tint: 'sage', model: 'hourly', rate: 65, trackedMinutes: 750, billedMinutes: 390, billing: 'unbilled' },
    { id: 'gr', name: 'Grant Application', client: 'Ardley Foundation', clientId: 'ardley', tint: 'butter', model: 'hourly', rate: 95, trackedMinutes: 900, billedMinutes: 0, billing: 'unbilled' },
    { id: 'ms', name: 'Manuscript Edit', client: 'Palewood Press', clientId: 'palewood', tint: 'moss', model: 'hourly', rate: 85, trackedMinutes: 660, billedMinutes: 240, billing: 'unbilled' },
    { id: 'pk', name: 'Press Kit', client: 'Palewood Press', clientId: 'palewood', tint: 'amber', model: 'fixed', price: 1800, billed: 0, trackedMinutes: 120, billing: 'unbilled' },
    { id: 'ret', name: 'Editing support retainer', client: 'Northgate Clinic', clientId: 'northgate', tint: 'cream', model: 'hourly', rate: 90, trackedMinutes: 480, billedMinutes: 480, billing: 'billed' },
    { id: 'sop', name: 'Warehouse SOP Rewrite', client: 'Foldwell Logistics', clientId: 'foldwell', tint: 'sky', model: 'hourly', rate: 75, trackedMinutes: 1180, billedMinutes: 1180, billing: 'billed', archived: true },
  ],
  entries: [
    { id: 'e1', start: '12:03', day: 'today', project: 'wr', description: 'Homepage copy rewrite', minutes: 137, billable: true, running: true },
    { id: 'e2', start: '09:30', day: 'today', project: 'wr', description: 'Pricing page copy', minutes: 105, billable: true, note: 'Ivy wants the annual price named in the first line.', share: false },
    { id: 'e3', start: '08:40', day: 'today', project: 'bi', description: 'Reading the brief', minutes: 45, billable: false },
    { id: 'e4', start: '07:30', day: 'today', project: 'nl', description: 'Proofing the German version', minutes: 60, billable: true, note: 'They prefer “licence” over “license”. Added to the glossary.', share: false },

    { id: 'e5', start: '09:00', day: 'yesterday', project: 'wr', description: 'Terminology audit', minutes: 225, billable: true },
    { id: 'e6', start: '13:30', day: 'yesterday', project: 'wr', description: 'Writing up the audit findings', minutes: 65, billable: true, note: 'Eleven terms to standardise. Sent the list.', share: true },
    { id: 'e7', start: '16:10', day: 'yesterday', project: 'gr', description: 'Budget tables', minutes: 80, billable: true },

    { id: 'e8', start: '09:15', day: 'friday', project: 'wr', description: 'Section rewrite', minutes: 180, billable: true },
    { id: 'e9', start: '13:00', day: 'friday', project: 'wr', description: 'Fixing the footnotes', minutes: 55, billable: true },
    { id: 'e10', start: '14:30', day: 'friday', project: 'nl', description: 'Copy pass with Ruth', minutes: 75, billable: true },
    { id: 'e11', start: '16:20', day: 'friday', project: 'ms', description: 'First read-through', minutes: 120, billable: true, note: 'Two chapters are doing the same job. Flagged for Aisha.', share: true },

    { id: 'e12', start: '08:50', day: 'thursday', project: 'gr', description: 'Narrative draft', minutes: 195, billable: true },
    { id: 'e13', start: '12:30', day: 'thursday', project: 'gr', description: 'Call with the trustees', minutes: 45, billable: true, note: 'They want the outcomes section shortened by half.', share: false },
    { id: 'e14', start: '15:00', day: 'thursday', project: 'ret', description: 'Editing support: inbox pass', minutes: 60, billable: true },

    { id: 'e15', start: '09:20', day: 'wednesday', project: 'ms', description: 'Line edits, chapters 1–3', minutes: 210, billable: true },
    { id: 'e16', start: '13:40', day: 'wednesday', project: 'bi', description: 'Second draft', minutes: 90, billable: true, billed: true },
    { id: 'e17', start: '16:00', day: 'wednesday', project: 'nl', description: 'Glossary additions', minutes: 40, billable: true },

    { id: 'e18', start: '09:05', day: 'tuesday', project: 'wr', description: 'Content inventory', minutes: 165, billable: true },
    { id: 'e19', start: '12:15', day: 'tuesday', project: 'pk', description: 'Kick-off call', minutes: 30, billable: true, note: 'Tomas is away until the 15th, so nothing moves before then.', share: false },
    { id: 'e20', start: '14:00', day: 'tuesday', project: 'ret', description: 'Editing support: newsletter', minutes: 75, billable: true },

    { id: 'e21', start: '09:30', day: 'lastfri', project: 'ms', description: 'Line edits, chapters 4–6', minutes: 195, billable: true },
    { id: 'e22', start: '13:20', day: 'lastfri', project: 'gr', description: 'Evidence gathering', minutes: 110, billable: true },
    { id: 'e23', start: '15:40', day: 'lastfri', project: 'bi', description: 'Layout review with Tomas', minutes: 50, billable: true, billed: true },
  ],
  /* Newest first, and the keys are the vocabulary the calendar and the week
     strip both resolve against — see ISO and the offsets map in the app. */
  days: [
    { key: 'today', label: 'Today', date: 'Mon 7 Sep' },
    { key: 'yesterday', label: 'Sunday', date: '6 Sep' },
    { key: 'friday', label: 'Friday', date: '4 Sep' },
    { key: 'thursday', label: 'Thursday', date: '3 Sep' },
    { key: 'wednesday', label: 'Wednesday', date: '2 Sep' },
    { key: 'tuesday', label: 'Tuesday', date: '1 Sep' },
    { key: 'lastfri', label: 'Friday', date: '28 Aug' },
  ],
  week: {
    days: [
      { label: 'Tue', date: '1' }, { label: 'Wed', date: '2' }, { label: 'Thu', date: '3' },
      { label: 'Fri', date: '4' }, { label: 'Sat', date: '5' }, { label: 'Sun', date: '6' }, { label: 'Mon', date: '7', today: true },
    ],
    rows: [
      { name: 'Website Rewrite', client: 'Northgate Clinic', tint: 'sky', minutes: [165, 0, 0, 235, 0, 290, 242] },
      { name: 'Manuscript Edit', client: 'Palewood Press', tint: 'moss', minutes: [0, 210, 0, 120, 0, 0, 0] },
      { name: 'Grant Application', client: 'Ardley Foundation', tint: 'butter', minutes: [0, 0, 240, 0, 0, 80, 0] },
      { name: 'Newsletter Localisation', client: 'Meridian Legal', tint: 'sage', minutes: [0, 40, 0, 75, 0, 0, 60] },
      { name: 'Bilingual Brochure', client: 'Foldwell Logistics', tint: 'lavender', minutes: [0, 90, 0, 0, 0, 0, 45] },
      { name: 'Editing support retainer', client: 'Northgate Clinic', tint: 'cream', minutes: [75, 0, 60, 0, 0, 0, 0] },
      { name: 'Press Kit', client: 'Palewood Press', tint: 'amber', minutes: [30, 0, 0, 0, 0, 0, 0] },
    ],
  },
  invoices: [
    { id: 'INV-0142',
      pay: [
        { id: 'snap-bank', type: 'bank', bank: 'Berliner Sparkasse', holder: 'Mira Alvarez', iban: 'DE89 3704 0044 0532 0130 00', swift: 'BELADEBE', extra: 'Please use INV-0142 as the payment reference.' },
        { id: 'snap-wise', type: 'wise', link: 'wise.com/pay/mira-alvarez' },
      ], client: 'Northgate Clinic', clientId: 'northgate', project: 'Website Rewrite', status: 'overdue', daysOverdue: 6, issued: '12 Aug', due: '26 Aug', amount: 2250,
      lines: [{ description: 'Writing & editing', detail: '18 entries · 1–26 August', note: 'Includes the extra section rewrite you asked for on the 14th.', quantity: 24, rate: 75, amount: 1800 }, { description: 'Consultation calls', note: 'Two calls, both over the agreed thirty minutes.', quantity: 2, rate: 75, amount: 150 }],
      subtotal: 1950, tax: 370.5, total: 2320.5 },
    { id: 'INV-0141', client: 'Foldwell Logistics', clientId: 'foldwell', currency: 'GBP', project: 'Bilingual Brochure', status: 'sent', dueInDays: 9, issued: '28 Aug', due: '11 Sep', amount: 2000,
      lines: [{ description: 'Bilingual Brochure: 2nd instalment', detail: 'Fixed-price project · $3,000 total', amount: 2000 }],
      subtotal: 2000, tax: 380, total: 2380 },
    { id: 'INV-0140', client: 'Meridian Legal', clientId: 'meridian', currency: 'EUR', project: 'Newsletter Localisation', status: 'paid', issued: '14 Aug', due: '28 Aug', amount: 422.50,
      lines: [{ description: 'Localisation pass', detail: '6 entries · 4–14 August', quantity: 6.5, rate: 65, amount: 422.50 }],
      subtotal: 422.50, tax: 80.28, total: 502.78 },
    { id: 'INV-0139', client: 'Northgate Clinic', clientId: 'northgate', project: 'Editing support retainer', status: 'paid', issued: '1 Aug', due: '15 Aug', amount: 720,
      lines: [{ description: 'Editing support: July', quantity: 8, rate: 90, amount: 720 }],
      subtotal: 720, tax: 136.80, total: 856.80 },
  ],
  revenue: [
    { label: 'Apr', billed: 5200, unbilled: 0 },
    { label: 'May', billed: 4100, unbilled: 0 },
    { label: 'Jun', billed: 6300, unbilled: 0 },
    { label: 'Jul', billed: 3800, unbilled: 0 },
    { label: 'Aug', billed: 5392.50, unbilled: 0 },
    { label: 'Sep', billed: 0, unbilled: 5828.75 },
  ],
  activity: [
    { label: 'Today', items: [
      { kind: 'timer', text: 'Tracking Homepage copy rewrite', detail: 'Website Rewrite', time: '14:20' },
      { kind: 'time', text: 'Added 1h 45m to Website Rewrite', detail: 'Pricing page copy', time: '11:32' },
      { kind: 'overdue', text: 'INV-0142 became overdue', detail: 'Northgate Clinic', amount: '$2,320.50', time: '09:00' },
    ] },
    { label: 'Yesterday', items: [
      { kind: 'time', text: 'Added 3h 45m to Website Rewrite', detail: 'Terminology audit', time: '13:30' },
      { kind: 'time', text: 'Added 1h 20m to Grant Application', detail: 'Budget tables', time: '16:10' },
    ] },
    { label: 'Last week', items: [
      { kind: 'paid', text: 'INV-0139 marked as paid', detail: 'Northgate Clinic', amount: '$856.80', time: '16:04' },
      { kind: 'sent', text: 'INV-0141 sent to Foldwell Logistics', amount: '$2,380.00', time: '10:15' },
      { kind: 'project', text: 'Created Grant Application', detail: 'Ardley Foundation · $95/hour', time: '09:20' },
    ] },
  ],
};

var S = window.IV_SEED;
S.projectById = function (id) {
  for (var i = 0; i < S.projects.length; i++) if (S.projects[i].id === id) return S.projects[i];
  return null;
};
S.projectOptions = S.projects.map(function (p) {
  return { value: p.id, label: p.name, sub: p.client, tint: p.tint, meta: p.model === 'hourly' ? '$' + p.rate + '/h' : 'Fixed' };
});
/* WHAT IS STILL OWED FOR, AND NEVER LESS THAN NOTHING.
 *
 * The fixed-price half clamped at zero and the hourly half did not, which is
 * the sort of asymmetry that survives because it is only visible when the
 * two numbers disagree -- and they do disagree. billedMinutes is what
 * invoices have taken off the project and trackedMinutes is what the entries
 * add up to now, so an entry trimmed or deleted after it was billed leaves
 * the first larger than the second. A project billed to the minute and then
 * corrected by one came out as MINUS forty-two cents owed, on the project
 * page, in the Unbilled widget and in the client's outstanding total.
 *
 * Over-billed is a real state and worth knowing about, but "unbilled" is not
 * the place it can be said: a negative amount of work left to bill is not a
 * thing, and every reader of this figure treats it as money owed. */
S.unbilledValue = function (p) {
  if (!p) return 0;
  if (p.model === 'hourly') {
    return Math.max(0, ((Number(p.trackedMinutes) || 0) - (Number(p.billedMinutes) || 0)) / 60) * (Number(p.rate) || 0);
  }
  return Math.max(0, (Number(p.price) || 0) - (Number(p.billed) || 0));
};

/* The same figure in minutes, for the screens that say how long rather than
   how much. One place, so the clamp cannot be remembered in one of them and
   forgotten in the other -- which is exactly how "-1h -1m" reached a
   project page: floor(-1/60) is -1 and -1 % 60 is -1, and the caption was
   splitting hours and minutes by hand. */
S.unbilledMinutes = function (p) {
  if (!p || p.model !== 'hourly') return 0;
  return Math.max(0, (Number(p.trackedMinutes) || 0) - (Number(p.billedMinutes) || 0));
};
/* WHAT HAS ACTUALLY BEEN BILLED, RATHER THAN WHAT THE RECORD CLAIMS.
 *
 * Projects carry a `billing` field. It is written 'unbilled' when the project
 * is created and written again only when an invoice is rolled back — never
 * when one is SENT. So a project said Unbilled for ever: half billed, fully
 * billed, it made no difference, and the Status column on Reports was a
 * constant wearing the clothes of a fact.
 *
 * Derived from the two numbers that are maintained, so it cannot drift:
 *
 *   nothing billed yet          Unbilled
 *   something billed, some left Partially billed
 *   nothing left                Billed
 *
 * The status KEY is the kit's, because that is what colours the dot, and its
 * vocabulary has no partial — a part-billed project is still owed for, so it
 * keeps the unbilled colour and says so in words. */
S.billingState = function (p) {
  if (!p) return { status: 'unbilled', label: 'Unbilled' };
  /* billed on a schedule: there is no "left to bill" to speak of */
  if (p.model === 'recurring') return { status: 'billed', label: 'Recurring' };
  var billed = p.model === 'hourly'
    ? ((Number(p.billedMinutes) || 0) / 60) * (Number(p.rate) || 0)
    : (Number(p.billed) || 0);
  var left = S.unbilledValue(p);
  if (billed <= 0) return { status: 'unbilled', label: 'Unbilled' };
  if (left <= 0) return { status: 'billed', label: 'Billed' };
  /* its own badge (StatusIndicator's 'partial', drawn in the unbilled colours) */
  return { status: 'partial', label: 'Partially billed' };
};
/* WHAT TO SHOW AS BILLED, when more has been billed than tracked.
 *
 * The kit's ProjectCard takes trackedMinutes and billedMinutes and derives
 * the unbilled figure itself, with the same asymmetry this file had: the
 * fixed-price branch clamps and the hourly one does not. It is the design
 * system's own file and not ours to edit, so the fix is to stop handing it
 * a pair it cannot make sense of.
 *
 * Capped, rather than the card being told the answer, because the card also
 * draws a bar from these two: billed the same as tracked is a full bar and
 * nothing owed, which is what "everything is billed" looks like. */
S.billedMinutesShown = function (p) {
  if (!p) return 0;
  return Math.min(Number(p.billedMinutes) || 0, Number(p.trackedMinutes) || 0);
};

/* AND THE BUNDLE DOES NOT GET TO REPLACE THEM.
 *
 * The guard below stops window.IV being ASSIGNED over. It does not stop
 * anything assigning onto the object it returns, and the design system's
 * bundle ships its own copy of this seed and does exactly that:
 *
 *   window.IV.unbilledValue = function (p) { ... }
 *
 * with the older, unclamped body. It runs after this file, so it won. The
 * clamp added above was present in the source, absent at run time, and the
 * project page went on saying minus forty-two cents -- which is a confusing
 * afternoon for anybody who edits this file and reloads.
 *
 * So these two are read-only in the way that matters: reading gives the
 * seed's, writing is ignored. Ignored rather than refused, because a write
 * to a property with no setter throws in strict mode and the bundle is not
 * ours to break.
 *
 * The bundle assigns two others -- projectById and projectOptions -- and
 * those are left alone deliberately: its versions read window.IV.projects,
 * so they behave identically today, and protecting them would swap an
 * implementation for no reason. If one of them ever starts disagreeing,
 * this is the list to add it to. */
['unbilledValue', 'unbilledMinutes', 'billedMinutesShown'].forEach(function (name) {
  var fn = S[name];
  try {
    Object.defineProperty(S, name, {
      configurable: true,
      get: function () { return fn; },
      set: function () { /* the bundle's copy is not the one we want */ },
    });
  } catch (e) { /* a host that will not redefine it keeps the old behaviour */ }
});

S.__seeded = true;
}

/* window.IV stops being a plain property.

   Two scripts assign it: this seed and the design-system bundle, which ships
   its own five-project sample and assigns it unconditionally. Whoever lands
   last used to win, and the bundle's sample has no projectsAll — so the app
   died on projectsAll.forEach. Restoring the seed once at boot covered that
   only because the desk always mounted immediately after boot; now the desk
   mounts when somebody signs in, arbitrarily later, and a re-evaluated helmet
   in between reopens the race.

   So the race is removed rather than raced back: reading window.IV always
   returns the seed, and assigning it only takes effect for an object that IS
   a seed. The store mutates this object in place, so it keeps working
   untouched; the bundle's assignment becomes a no-op. */
if (!window.IV || !window.IV.__seeded) window.IV = window.IV_SEED;
if (!window.IV_GUARDED) {
  try {
    Object.defineProperty(window, 'IV', {
      configurable: true,
      get: function () { return window.IV_SEED; },
      set: function (v) { if (v && v.__seeded) window.IV_SEED = v; },
    });
    window.IV_GUARDED = true;
  } catch (e) { /* a host that will not redefine it keeps the old behaviour */ }
}
