/* Involets — The staff console — window.IVADMIN.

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


/* ===== admin.jsx =====
   The staff console. Twelve sections, one window, behind a role.

   Three decisions shape everything here.

   · IT IS THE SAME PAPER AS THE PRODUCT. The console used to invert every
     semantic role onto a dark ground; it no longer does. Staff and freelancers
     read the same interface, so there is one theme in this product and no
     second token map to keep in sync. What marks the console out is the STAFF
     badge, the role switch and the audit log — not a colour.

   · IT MANAGES THE REAL REGISTRIES. The app table is the actual catalog, the
     wallpapers are the actual wallpapers, the currencies the actual ISO table.
     An admin console over invented lists is a picture of an admin console.

   · PRIVILEGE IS STRUCTURAL. Support can read and suspend; admin can do
     everything. Destructive controls are ABSENT for support rather than
     greyed, with one line naming who holds them — a disabled button still
     asks to be read. And every privileged action writes to the audit log,
     which is what makes a role mean anything at all. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const S = window.IVS;
const C = window.IVC;
const {
  Card, Button, IconButton, Icon, Badge, Divider, Money, Duration,
  Input, SearchField, Textarea, Toggle, Checkbox, Select, Field,
  SegmentedControl, Tabs, DropdownMenu, Alert, EmptyState, Avatar,
  StatusIndicator, DataTable, KpiCard, Modal,
} = DS;

/* ------------------------------------------------------------ the scope ---
   The console used to invert every semantic role onto a dark ground. It does
   not any more: staff and freelancers read the same paper, so there is one
   theme in this product and no second token map to keep in sync. The scope is
   kept as an (empty) object because the two roots below apply it, and a future
   console-only token belongs here rather than scattered through the screens. */
const SCOPE = {};

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const mono = { fontVariantNumeric: 'tabular-nums' };

/* ------------------------------------------------------------- the roles ---

   Three roles now, and more than one person in each: migration 0017 puts them
   on profiles.role, where they are checked by the database rather than by this
   file. What stays here is what each one may SEE — the console's own sections,
   which is the granularity the owner adjusts.

   A person's row may carry an explicit list, and then that list is the answer.
   Null means "whatever the role allows", which is what almost everybody has.

   GRANTS is kept because the panes still ask can(role, 'wallpapers') and the
   like about what they may DO once they are in a section. A support account
   that has been given the Wallpapers section can open it and read it; setting
   a default is still an admin act. */
const GRANTS = {
  owner: ['read', 'suspend', 'note', 'ticket', 'announce_draft', 'impersonate', 'export', 'delete', 'apps', 'wallpapers', 'currencies', 'flags', 'announce_publish', 'email', 'roles', 'plans'],
  admin: ['read', 'suspend', 'note', 'ticket', 'announce_draft', 'impersonate', 'export', 'delete', 'apps', 'wallpapers', 'currencies', 'flags', 'announce_publish', 'email', 'roles', 'plans'],
  support: ['read', 'suspend', 'note', 'ticket', 'announce_draft'],
};
const can = (role, act) => (GRANTS[role] || []).indexOf(act) !== -1;

/* ------------------------------------------------------------ the people ---
   Tens of thousands, so the list has to be paged and searched for real rather
   than filtered over a handful of rows. Generated once from a seeded
   sequence: user 18,402 is always the same person, which is what lets paging
   and search behave the way they would against a database. */
const FIRST = ['Mira', 'Tomas', 'Ruth', 'Ivy', 'Noor', 'Sanne', 'Ola', 'Yuki', 'Petra', 'Idris', 'Dara', 'Leif', 'Anya', 'Rafa', 'Nia', 'Kwame', 'Elif', 'Milo', 'Suki', 'Ravi', 'Freya', 'Tariq', 'Lena', 'Bo'];
const LAST = ['Alvarez', 'Weber', 'Okafor', 'Chen', 'Haddad', 'de Vries', 'Bergström', 'Tanaka', 'Novak', 'Rahman', 'Kelly', 'Sørensen', 'Petrov', 'Moreau', 'Mensah', 'Adjei', 'Demir', 'Rossi', 'Park', 'Iyer', 'Lind', 'Nasser', 'Fischer', 'Ng'];
const COUNTRY = [['DE', 'Germany'], ['GB', 'United Kingdom'], ['US', 'United States'], ['NG', 'Nigeria'], ['BD', 'Bangladesh'], ['SE', 'Sweden'], ['JP', 'Japan'], ['BR', 'Brazil'], ['IN', 'India'], ['NL', 'Netherlands'], ['PT', 'Portugal'], ['KE', 'Kenya']];
const CUR = ['USD', 'EUR', 'GBP', 'BDT', 'SEK', 'JPY', 'NGN', 'BRL', 'INR'];
const TOTAL = 24812;

let USERS = null;
/* The account holders, from the database, once staff have loaded them.
   Null until then; people() falls back to the invented set only when there is
   no server — which is the design prototype, where inventing them is the
   point. */
/* Who is actually at the console. It said "Dana Ijeoma" to everybody — the
   name of the support person in the sample. */
function staffName() {
  var me = window.IVDB && window.IVDB.auth && window.IVDB.auth.me && window.IVDB.auth.me();
  if (me && (me.name || me.email)) return me.name || me.email;
  var s = window.IV_SESSION;
  return (s && (s.name || s.email)) || 'Dana Ijeoma';
}

/* A stamp from the database is an ISO string; one from the sample is already
   English ("14 minutes ago"). Show whichever it is in the reader's own zone. */
function whenText(v) {
  if (!v) return '';
  if (!/^\d{4}-\d{2}-\d{2}T/.test(String(v))) return String(v);
  var d = new Date(v);
  if (isNaN(d)) return String(v);
  var secs = Math.round((Date.now() - d.getTime()) / 1000);
  if (secs < 45) return 'just now';
  if (secs < 5400) {
    var mins = Math.max(1, Math.round(secs / 60));
    return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
  }
  var sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString(undefined, sameDay
    ? { hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

let REAL_USERS = null;
function setRealUsers(list) { REAL_USERS = list; }
function haveRealUsers() { return Array.isArray(REAL_USERS); }

function people() {
  /* A console with a database behind it shows the people who are actually in
     it. The generated set below stays for the prototype, where there is
     nothing to show and a paging demo is worth more than an empty table. */
  if (Array.isArray(REAL_USERS)) return REAL_USERS;
  if (window.IVDB && window.IVDB.online) return [];
  if (USERS) return USERS;
  /* a small deterministic PRNG, so every render of a page is identical */
  let s = 987654321;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const out = new Array(TOTAL);
  for (let i = 0; i < TOTAL; i += 1) {
    const f = FIRST[Math.floor(r() * FIRST.length)];
    const l = LAST[Math.floor(r() * LAST.length)];
    const c = COUNTRY[Math.floor(r() * COUNTRY.length)];
    const roll = r();
    out[i] = {
      id: 'u' + (100000 + i),
      name: f + ' ' + l,
      email: (f + '.' + l).toLowerCase().replace(/[^a-z.]/g, '') + '@' + ['mail.com', 'studio.co', 'proton.me', 'workmail.de', 'hey.com'][Math.floor(r() * 5)],
      cc: c[0], country: c[1],
      currency: CUR[Math.floor(r() * CUR.length)],
      joined: 2024 + Math.floor(r() * 3),
      /* what an admin may see: counts, never content */
      projects: Math.floor(r() * 34),
      invoices: Math.floor(r() * 180),
      lastSeen: Math.floor(r() * 90),
      state: roll > 0.975 ? 'suspended' : roll > 0.93 ? 'dormant' : roll > 0.06 ? 'active' : 'pending',
      apps: Math.floor(r() * 9),
    };
  }
  USERS = out;
  return out;
}


/* --------------------------------------------------------------- the rail --- */
const SECTIONS = [
  ['overview', 'Overview', 'layout-dashboard'],
  ['users', 'Users', 'users'],
  ['support', 'Support queue', 'life-buoy'],
  ['apps', 'App Store', 'store'],
  ['wallpapers', 'Wallpapers', 'image'],
  ['currencies', 'Currencies', 'coins'],
  ['flags', 'Feature flags', 'toggle-right'],
  ['announce', 'Announcements', 'megaphone'],
  ['emails', 'Email templates', 'mail'],
  ['audit', 'Audit log', 'scroll-text'],
  ['administrative', 'Administrative', 'shield'],
];
const SECTION_IDS = SECTIONS.map(([id]) => id);

/* Administrative is the owner's own section: it is where roles are handed
   out, so an admin who could open it could make themselves an owner. The
   database refuses that regardless — admin_set_role raises unless the caller
   is an owner — but a door that opens onto a refusal is worse than no door. */
const ROLE_SECTIONS = {
  owner: SECTION_IDS,
  admin: SECTION_IDS.filter((id) => id !== 'administrative'),
  support: ['overview', 'users', 'support', 'audit'],
  /* `staff` is a role the schema allows and STAFF in convex/lib/access.ts
     admits; with no entry here a staff account opened onto an empty rail. */
  staff: ['overview', 'users', 'support', 'audit'],
};
/* The permanent owner sees everything, always, whatever any list says. */
const sectionsFor = (person) => {
  if (!person) return [];
  if (person.rootOwner || person.root_owner) return SECTION_IDS;
  const own = person.sections;
  if (own && own.length) return SECTION_IDS.filter((id) => own.indexOf(id) !== -1);
  return ROLE_SECTIONS[person.role] || [];
};


function Rail({ tab, onTab, role, onRole, counts, allowed, live }) {
  const shown = SECTIONS.filter(([id]) => !allowed || allowed.indexOf(id) !== -1);
  return (
    <nav
      aria-label="Admin sections"
      style={{
        width: 214, flex: '0 0 auto', display: 'flex', flexDirection: 'column',
        minHeight: 0, padding: '12px 0', background: 'var(--surface-sunken)',
        overflow: 'hidden',
      }}
    >
      {/* No second lockup. The page header above already carries the
          wordmark and the badge saying which kind of staff you are. */}

      {/* Twelve sections overflow a short window, so they scroll — and the
          role block below is a sibling rather than the end of the same
          column, which is what keeps it on screen at any height. */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
      {shown.map(([id, name, icon]) => {
        const on = tab === id;
        const n = counts[id];
        return (
          <button
            key={id}
            type="button"
            onClick={() => onTab(id)}
            style={{
              /* The selected row is the rail, edge to edge: an inset pill read
                 as a floating chip rather than as the section you are in. */
              display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 38, padding: '0 16px',
              border: 'none', borderLeft: '3px solid ' + (on ? 'var(--accent)' : 'transparent'),
              paddingLeft: 13, borderRadius: 0,
              background: on ? 'var(--surface-card)' : 'transparent',
              boxShadow: on ? 'var(--highlight-soft)' : 'none',
              fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
              fontWeight: on ? 'var(--fw-semibold)' : 'var(--fw-regular)',
              color: on ? 'var(--text-title)' : 'var(--text-secondary)',
              textAlign: 'left', cursor: 'pointer',
            }}
          >
            <Icon name={icon} size={15} color={on ? 'var(--accent)' : 'var(--text-faint)'} />
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
            {n ? <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }, mono)}>{n}</span> : null}
          </button>
        );
      })}

      </div>

      {/* The role is the whole point of the console, so it is legible at all
          times — pinned, not the tail of a scrolling column. */}
      <div style={{ flex: '0 0 auto', padding: '12px 16px 4px', borderTop: '1px solid var(--border-hairline)', marginTop: 12 }}>
        <div style={Object.assign({}, label, { marginBottom: 8 })}>Signed in as</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
          <Avatar name={staffName()} size="xs" shape="circle" tint="lavender" />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{staffName()}</span>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              {role === 'owner' ? 'Owner' : role === 'admin' ? 'Full access' : 'Read and suspend'}
            </span>
          </span>
        </div>
        {/* No role switcher. It was a way to walk the prototype as somebody
            else, and against real roles it can only misdescribe them: the
            sections come from a row in the database, not from this control.
            An owner who wants to see the console as one of their staff does
            it from Administrative, where it is that person's real
            permissions being applied. */}
      </div>
    </nav>
  );
}

/* --------------------------------------------------------------- helpers --- */
function Head({ title, sub, actions }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}>
      <span style={{ flex: '1 1 240px', minWidth: 0 }}>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', fontWeight: 'var(--fw-regular)', letterSpacing: 'var(--ls-title-lg)', color: 'var(--text-title)' }}>{title}</h2>
        {sub ? <p style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{sub}</p> : null}
      </span>
      {actions ? <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</span> : null}
    </div>
  );
}

function Pane({ children, width }) {
  return (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, overflowY: 'auto', padding: '26px 28px 40px' }}>
      <div style={{ maxWidth: width || 980, minWidth: 0 }}>{children}</div>
    </div>
  );
}

function Stat({ k, v, sub, tint }) {
  return (
    <Card padding="md" tint={tint} style={{ minWidth: 0 }}>
      <div style={Object.assign({}, label, tint ? { color: 'currentColor', opacity: 0.85 } : null)}>{k}</div>
      <div style={Object.assign({ marginTop: 5, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', lineHeight: 1.1, color: tint ? 'currentColor' : 'var(--text-title)' }, mono)}>{v}</div>
      {sub ? <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{sub}</div> : null}
    </Card>
  );
}

function Row({ children, first, onClick }) {
  const [h, setH] = React.useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px',
        borderTop: first ? 'none' : '1px solid var(--border-hairline)',
        background: h && onClick ? 'var(--surface-sunken)' : 'transparent',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'background var(--dur-fast) var(--ease-standard)',
      }}
    >{children}</div>
  );
}

function OnlyAdmin({ what }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
      <Icon name="lock" size={13} color="var(--text-faint)" />{what} needs full access
    </span>
  );
}

/* ------------------------------------------------------------- overview --- */
function Overview({ audit, tickets, onTab }) {
  const all = people();
  const by = (s) => all.filter((u) => u.state === s).length;
  const apps = (window.IVADD && window.IVADD.CATALOG) ? window.IVADD.CATALOG.length : 0;
  /* TOTAL is the size of the generated set. With a database behind the
     console, the number of workspaces is the number of rows — quoting 24,812
     over a table of three is the kind of figure somebody makes a decision on. */
  const workspaces = haveRealUsers() || (window.IVDB && window.IVDB.online) ? all.length : TOTAL;
  const open = tickets.filter((t) => t.state !== 'closed').length;
  return (
    <Pane>
      <Head title="Overview" sub="The numbers a Monday morning actually starts with." />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(168px, 1fr))', gap: 12, marginBottom: 14 }}>
        <Stat k="Workspaces" v={workspaces.toLocaleString('en-US')} sub={by('active').toLocaleString('en-US') + ' active'} />
        <Stat k="Unverified" v={by('pending').toLocaleString('en-US')} sub="awaiting an email code" tint="butter" />
        <Stat k="Suspended" v={by('suspended').toLocaleString('en-US')} sub="by staff decision" tint="coral" />
        <Stat k="Open tickets" v={open} sub={open ? 'oldest 2 days' : 'nothing waiting'} tint={open ? 'sky' : undefined} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
        <Card padding="lg">
          <div style={Object.assign({}, label, { marginBottom: 12 })}>Platform</div>
          {[['Apps in the store', apps + ' published'], ['Wallpapers', ((S && S.WALLPAPERS) || []).length + ' available'], ['Currencies', 'every ISO 4217 code']].map(([k, v], i) => (
            <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '9px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{k}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{v}</span>
            </div>
          ))}
        </Card>

        <Card padding="lg">
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
            <span style={label}>Last staff actions</span>
            <span style={{ flex: 1 }} />
            <Button size="sm" variant="ghost" onClick={() => onTab('audit')}>Full log</Button>
          </div>
          {audit.slice(0, 5).map((a, i) => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <Icon name={a.icon} size={14} color="var(--text-faint)" style={{ marginTop: 3 }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-title)', textWrap: 'pretty' }}>{a.what}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{a.who} · {whenText(a.when)}</span>
              </span>
            </div>
          ))}
        </Card>
      </div>

      <Alert tone="info" title="What staff can see" style={{ marginTop: 18 }}>
        Counts, dates and account state only. Nobody here can open a freelancer&rsquo;s invoices,
        clients or tracked time. That needs their explicit consent, and it is written down when
        it happens.
      </Alert>
    </Pane>
  );
}

/* ---------------------------------------------------------------- users --- */
const PER = 25;

/* What each optional column costs, in the order it is given up. Country goes
   first because it is the least load-bearing; the two counts follow. Person,
   state and last-seen never go — they are why the row exists. */
/* Country was never recorded for an account, so its column was always
   empty; the plan is what staff are asked about now. */
const COLS = [
  ['plan', 108, 'Plan'],
  ['projects', 74, 'Projects'],
  ['invoices', 74, 'Invoices'],
];
const FIXED = 18 + 92 + 82;          /* checkbox + state + last seen */
const PERSON_MIN = 210;              /* avatar 34 + gap + a readable email */

function useCols() {
  const ref = React.useRef(null);
  const [w, setW] = React.useState(1200);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setW(el.getBoundingClientRect().width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  /* drop from the end of COLS until Person clears its minimum */
  let keep = COLS.length;
  const cost = (n) => {
    let px = FIXED + PERSON_MIN;
    for (let i = 0; i < n; i += 1) px += COLS[i][1];
    return px + (4 + n) * 12 + 28;   /* gaps + the row's own padding */
  };
  while (keep > 0 && cost(keep) > w) keep -= 1;
  const on = {};
  COLS.slice(0, keep).forEach(([k]) => { on[k] = true; });
  return [ref, on];
}

const STATE_STATUS = {
  active: ['active', 'Active'],
  pending: ['unbilled', 'Unverified'],
  dormant: ['archived', 'Dormant'],
  suspended: ['overdue', 'Suspended'],
  deleted: ['archived', 'Deleted'],
};
const STATE_RANK = { active: 0, pending: 1, dormant: 2, suspended: 3, deleted: 4 };

function Users({ role, onAudit, overrides, onOverride, onOpen }) {
  const [q, setQ] = React.useState('');
  const [state, setState] = React.useState('All');
  const [page, setPage] = React.useState(0);
  const [sel, setSel] = React.useState([]);
  const [sort, setSort] = React.useState({ key: 'lastSeen', dir: 'asc' });
  const [wrapRef, on] = useCols();

  const all = people();
  const needle = q.trim().toLowerCase();
  const stateOf = (u) => overrides[u.id] || u.state;

  const shown = React.useMemo(() => {
    const out = all.filter((u) => {
      if (state !== 'All' && stateOf(u) !== state.toLowerCase()) return false;
      if (!needle) return true;
      return u.name.toLowerCase().indexOf(needle) !== -1
        || u.email.indexOf(needle) !== -1
        || u.id.indexOf(needle) !== -1
        || String(u.country || '').toLowerCase().indexOf(needle) !== -1;
    });
    const k = sort.key;
    const dir = sort.dir === 'desc' ? -1 : 1;
    const val = (u) => (k === 'name' ? u.name : k === 'country' ? (u.country || '') : k === 'state' ? STATE_RANK[stateOf(u)] : u[k]);
    return out.slice().sort((x, y) => {
      const vx = val(x), vy = val(y);
      if (typeof vx === 'string') return vx.localeCompare(vy) * dir;
      return (vx - vy) * dir;
    });
  /* `all` too: the list arrives after the pane mounts, and without it the
     first, empty answer was kept ("Nobody matches that" over a full count). */
  }, [all, needle, state, overrides, sort]);

  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const p = Math.min(page, pages - 1);
  const rows = shown.slice(p * PER, p * PER + PER);

  React.useEffect(() => { setPage(0); setSel([]); }, [needle, state]);

  const bulk = (act) => {
    const n = sel.length + (sel.length === 1 ? ' account' : ' accounts');
    onOverride(sel.reduce((acc, id) => Object.assign(acc, { [id]: act }), {}));
    onAudit({ icon: act === 'suspended' ? 'ban' : 'rotate-ccw', what: (act === 'suspended' ? 'Suspended ' : 'Restored ') + n, target: n });
    setSel([]);
  };

  /* Built from the fold, so a narrow window simply gets a shorter array —
     DataTable does the rest, including the real <th> association it owns. */
  const columns = [
    {
      key: 'name', header: 'Person', wrap: true, sortable: true,
      render: (u) => (
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <Avatar name={u.name} size="xs" shape="circle" tint="lavender" />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{u.name}</span>
            <span style={{ display: 'block', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{u.email}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'state', header: 'State', width: 124, sortable: true,
      render: (u) => {
        const [status, word] = STATE_STATUS[stateOf(u)];
        return <StatusIndicator status={status} label={word} size="sm" />;
      },
    },
  ];
  if (on.plan) {
    columns.push({
      key: 'plan', header: 'Plan', width: 116, sortable: true,
      render: (u) => (u.plan === 'team'
        ? <Badge tone="success">{u.planSource === 'gift' ? 'Company · free' : 'Company'}</Badge>
        : <span style={{ color: 'var(--text-muted)' }}>Personal</span>),
    });
  }
  if (on.projects) columns.push({ key: 'projects', header: 'Projects', width: 82, align: 'right', numeric: true, sortable: true });
  if (on.invoices) columns.push({ key: 'invoices', header: 'Invoices', width: 82, align: 'right', numeric: true, sortable: true });
  columns.push({
    key: 'lastSeen', header: 'Last seen', width: 92, align: 'right', numeric: true, muted: true, sortable: true,
    render: (u) => (u.lastSeen === 0 ? 'today' : u.lastSeen + 'd'),
  });

  return (
    <Pane width={1100}>
      <Head
        title="Users"
        sub={(haveRealUsers() || (window.IVDB && window.IVDB.online) ? all.length : TOTAL).toLocaleString('en-US') + ' workspaces. Search by name, email, account id or country; any column sorts.'}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <span style={{ flex: '1 1 240px', minWidth: 0 }}>
          <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search users" />
        </span>
        <SegmentedControl size="sm" value={state} onChange={setState} options={['All', 'Active', 'Pending', 'Dormant', 'Suspended']} />
      </div>

      {/* Bulk actions appear only when something is selected, and say how
          many — at this scale "apply to selection" without a count is how
          twelve thousand accounts get suspended by accident. */}
      {sel.length ? (
        <Card padding="md" tint="lavender" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 160px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'currentColor' }}>
              {sel.length} selected
            </span>
            <Button size="sm" variant="secondary" iconLeft="ban" onClick={() => bulk('suspended')}>Suspend</Button>
            <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => bulk('active')}>Restore</Button>
            <Button size="sm" variant="ghost" onClick={() => setSel([])}>Clear</Button>
          </div>
        </Card>
      ) : null}

      <div ref={wrapRef}>
        <Card padding="none" style={{ overflow: 'hidden' }}>
          <DataTable
            dense
            selectable
            columns={columns}
            rows={rows}
            selected={sel}
            onSelect={setSel}
            onRowClick={(u) => onOpen(u)}
            sort={sort}
            onSort={(key) => setSort((s) => ({ key: key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))}
            emptyLabel="Nobody matches that"
          />
        </Card>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 14 }}>
        <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          {shown.length.toLocaleString('en-US')} {shown.length === 1 ? 'match' : 'matches'}
          {shown.length > PER ? ' · showing ' + (p * PER + 1).toLocaleString('en-US') + '\u2013' + Math.min(shown.length, p * PER + PER).toLocaleString('en-US') : ''}
        </span>
        <IconButton icon="chevron-left" label="Previous page" variant="secondary" size="sm" disabled={p === 0} onClick={() => setPage(p - 1)} />
        <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }, mono)}>
          {(p + 1).toLocaleString('en-US')} / {pages.toLocaleString('en-US')}
        </span>
        <IconButton icon="chevron-right" label="Next page" variant="secondary" size="sm" disabled={p >= pages - 1} onClick={() => setPage(p + 1)} />
      </div>
    </Pane>
  );
}

/* ----------------------------------------------------------- one person ---
   Metadata only. The consent flow for viewing a workspace is the whole
   interesting part: an admin cannot simply look — they ask, the freelancer
   grants, the grant expires, and the whole exchange is written down. */
function UserDetail({ u, role, onBack, onAudit, overrides, onOverride, consent, onConsent, onToast, onReload }) {
  const st = overrides[u.id] || u.state;
  /* The plan (October 2026): Personal is free; Team is $6 a month or $60 a
     year for a whole team, paid through Stripe or given from here. */
  const [plan, setPlan] = React.useState({ plan: u.plan || 'personal', source: u.planSource || null, interval: u.planInterval || null });
  const [planAsk, setPlanAsk] = React.useState(null);
  const [planBusy, setPlanBusy] = React.useState(false);
  /* Deleting is real: it ends every sign-in and purges the account on the
     server (admin.deleteUser), after the email is typed back. */
  const [delAsk, setDelAsk] = React.useState(false);
  const [delText, setDelText] = React.useState('');
  const [delBusy, setDelBusy] = React.useState(false);
  const deleteNow = () => {
    const db = window.IVDB && window.IVDB.auth;
    if (!db || !db.deleteUser) { if (onToast) onToast({ tone: 'danger', message: 'Deleting needs the server; it is not connected here.' }); return; }
    setDelBusy(true);
    db.deleteUser(u.id, delText).then(() => {
      setDelBusy(false);
      setDelAsk(false);
      set('deleted', { icon: 'trash-2', what: 'Deleted ' + u.name + '\u2019s account', target: u.id });
      if (onToast) onToast({ tone: 'success', message: u.name + '\u2019s account is deleted' });
      if (onReload) onReload();
    }, (e) => {
      setDelBusy(false);
      if (onToast) onToast({ tone: 'danger', message: e.message });
    });
  };
  const planWord = plan.plan === 'team'
    ? 'Company · ' + (plan.source === 'stripe' ? 'paid' + (plan.interval ? ', ' + (plan.interval === 'year' ? '$60 a year' : '$6 a month') : '') : 'given by Involets')
    : 'Personal (free)';
  const changePlan = (next) => {
    const db = window.IVDB && window.IVDB.auth;
    if (!db || !db.setPlan) return;
    setPlanBusy(true);
    db.setPlan(u.id, next).then(() => {
      setPlanBusy(false);
      setPlanAsk(null);
      setPlan(next === 'team' ? { plan: 'team', source: plan.plan === 'team' && plan.source === 'stripe' ? 'stripe' : 'gift', interval: plan.interval } : { plan: 'personal', source: null, interval: null });
      if (onToast) onToast({ tone: 'success', message: next === 'team' ? u.name + ' now has the Company plan, free' : 'The free Company plan for ' + u.name + ' has ended' });
      if (onReload) onReload();
    }, (e) => {
      setPlanBusy(false);
      if (onToast) onToast({ tone: 'danger', message: e.message });
    });
  };
  const [status, word] = STATE_STATUS[st];
  const c = consent[u.id] || { phase: 'none' };

  const set = (next, entry) => { onOverride({ [u.id]: next }); onAudit(entry); };

  return (
    <Pane width={900}>
      <Button size="sm" variant="ghost" iconLeft="chevron-left" onClick={onBack} style={{ marginBottom: 14 }}>All users</Button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 22 }}>
        <Avatar name={u.name} size="lg" shape="circle" tint="lavender" />
        <span style={{ flex: '1 1 200px', minWidth: 0 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{u.name}</h2>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{u.email}</span>
        </span>
        <StatusIndicator status={status} label={word} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
        <Stat k="Projects" v={u.projects} />
        <Stat k="Invoices" v={u.invoices} />
        <Stat k="Apps installed" v={u.apps} />
        <Stat k="Last seen" v={u.lastSeen === 0 ? 'Today' : u.lastSeen + 'd ago'} />
      </div>

      <Card padding="lg" style={{ marginBottom: 18 }}>
        <div style={Object.assign({}, label, { marginBottom: 12 })}>Account</div>
        {[['Account id', u.id], ['Plan', planWord], ['Country', u.country ? (u.country + ' (' + u.cc + ')') : 'Not recorded'], ['Invoicing currency', u.currency || 'Not recorded'], ['Joined', String(u.joined)], ['Email verified', u.state === 'pending' ? 'No' : 'Yes'], ['Two-factor', (() => {
          /* Whether it is on, never the secret: staff can tell somebody their
             account is protected, and nothing more than that. */
          const acc = window.IVACC && window.IVACC.find(u.email);
          if (!acc) return 'Not recorded';
          const tf = acc.twofa;
          if (!tf || !tf.on) return 'Off';
          return 'On since ' + tf.since + ' · ' + tf.codes.filter((x) => !x.used).length + ' recovery codes left';
        })()]].map(([k, v], i) => (
          <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '9px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
            <span style={{ width: 170, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
            <span style={Object.assign({ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)' }, mono)}>{v}</span>
          </div>
        ))}
        <p style={{ marginTop: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
          Counts only. Their invoices, clients and tracked time are not readable from here.
        </p>
      </Card>

      {/* ---- consent-gated access ---- */}
      <Card padding="lg" tint={c.phase === 'active' ? 'butter' : undefined} style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 260px', minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: c.phase === 'active' ? 'currentColor' : 'var(--text-title)' }}>View this workspace</span>
            <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {c.phase === 'none' ? 'Only with their permission. They get an email, and can refuse or revoke it at any time.'
                : c.phase === 'requested' ? 'Waiting for ' + u.name.split(' ')[0] + ' to approve. Nothing is visible until they do.'
                : c.phase === 'granted' ? 'Approved. Access expires in 60 minutes, and every screen opened is logged.'
                : 'You are looking at their workspace. They can see that you are, and so can the log.'}
            </span>
          </span>
          {!can(role, 'impersonate') ? <OnlyAdmin what="Viewing a workspace" /> : c.phase === 'none' ? (
            <Button size="sm" variant="secondary" iconLeft="mail" onClick={() => { onConsent(u.id, { phase: 'requested' }); onAudit({ icon: 'mail', what: 'Requested access to ' + u.name + '\u2019s workspace', target: u.id }); }}>Request access</Button>
          ) : c.phase === 'requested' ? (
            <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="ghost" iconLeft="x" onClick={() => onConsent(u.id, { phase: 'none' })}>Withdraw</Button>
              {/* no mail server behind a prototype, so the approval is shown
                  rather than pretended */}
              <Button size="sm" variant="secondary" iconLeft="check" onClick={() => { onConsent(u.id, { phase: 'granted' }); onAudit({ icon: 'check', what: u.name + ' approved access', target: u.id }); }}>Simulate approval</Button>
            </span>
          ) : c.phase === 'granted' ? (
            <Button size="sm" iconLeft="eye" onClick={() => { onConsent(u.id, { phase: 'active' }); onAudit({ icon: 'eye', what: 'Started viewing ' + u.name + '\u2019s workspace', target: u.id }); }}>View as {u.name.split(' ')[0]}</Button>
          ) : (
            <Button size="sm" variant="secondary" iconLeft="log-out" onClick={() => { onConsent(u.id, { phase: 'none' }); onAudit({ icon: 'log-out', what: 'Ended viewing ' + u.name + '\u2019s workspace', target: u.id }); }}>End session</Button>
          )}
        </div>
        {c.phase === 'requested' ? (
          <div style={{ marginTop: 14 }}>
            <Alert tone="info" title="Demo">No mail is sent from a prototype, so the approval you would wait for is a button.</Alert>
          </div>
        ) : null}
      </Card>

      <Card padding="lg">
        <div style={Object.assign({}, label, { marginBottom: 14 })}>Account actions</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 240px', minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
                {plan.plan === 'team' && plan.source === 'gift' ? 'End the free Company plan' : plan.plan === 'team' ? 'Company plan, paid' : 'Give the Company plan free'}
              </span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                {plan.plan === 'team' && plan.source === 'gift'
                  ? 'Their companies go read-only until they pay for the plan. Nothing in them is deleted.'
                  : plan.plan === 'team'
                    ? 'They pay through Stripe and cancel from Settings → Plan. A free plan given on top keeps their companies open if they stop paying.'
                    : 'They can create companies of up to 30 people each without paying. The change is written to the audit log.'}
              </span>
            </span>
            {!can(role, 'plans') ? <OnlyAdmin what="Changing a plan" /> : (
              plan.plan === 'team' && plan.source === 'gift'
                ? <Button size="sm" variant="secondary" iconLeft="undo-2" onClick={() => setPlanAsk('personal')}>End free plan</Button>
                : <Button size="sm" variant="secondary" iconLeft="gift" onClick={() => setPlanAsk('team')}>{plan.plan === 'team' ? 'Also give it free' : 'Give Company free'}</Button>
            )}
          </div>

          <Divider />
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 240px', minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{st === 'suspended' ? 'Restore this account' : 'Suspend this account'}</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                {st === 'suspended' ? 'They can sign in again. Nothing was deleted while suspended.' : 'They cannot sign in. Their data is untouched and invoices already sent stay valid.'}
              </span>
            </span>
            <Button size="sm" variant="secondary" iconLeft={st === 'suspended' ? 'rotate-ccw' : 'ban'} onClick={() => set(st === 'suspended' ? 'active' : 'suspended', { icon: st === 'suspended' ? 'rotate-ccw' : 'ban', what: (st === 'suspended' ? 'Restored ' : 'Suspended ') + u.name, target: u.id })}>
              {st === 'suspended' ? 'Restore' : 'Suspend'}
            </Button>
          </div>

          <Divider />

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 240px', minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Export their data</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                A machine-readable archive, sent to their own address rather than downloaded here.
              </span>
            </span>
            {can(role, 'export')
              ? <Button size="sm" variant="secondary" iconLeft="download" onClick={() => onAudit({ icon: 'download', what: 'Exported data for ' + u.name, target: u.id })}>Prepare export</Button>
              : <OnlyAdmin what="Exporting data" />}
          </div>

          <Divider />

          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 240px', minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--ink-coral)' }}>Delete permanently</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                Their workspace and every invoice in it. This cannot be undone, and it is the one
                action that asks you to type the account id.
              </span>
            </span>
            {can(role, 'delete')
              ? <Button size="sm" variant="secondary" iconLeft="trash-2" disabled={st === 'deleted'} onClick={() => { setDelText(''); setDelAsk(true); }}>{st === 'deleted' ? 'Deleted' : 'Delete…'}</Button>
              : <OnlyAdmin what="Deleting an account" />}
          </div>
        </div>
      </Card>

      {delAsk ? (
        <Modal
          open
          width={470}
          title={'Delete ' + u.name + '\u2019s account?'}
          description={'Every sign-in ends now, and their projects, time, invoices and settings are removed for good. A company they own passes to its longest-standing member. Type ' + (u.email || 'their email address') + ' to confirm.'}
          onClose={() => (delBusy ? null : setDelAsk(false))}
          footer={(
            <React.Fragment>
              <Button variant="ghost" disabled={delBusy} onClick={() => setDelAsk(false)}>Cancel</Button>
              <Button variant="tinted" tint="coral" iconLeft="trash-2" disabled={delBusy || delText.trim().toLowerCase() !== String(u.email || '').toLowerCase()} onClick={deleteNow}>
                {delBusy ? 'Deleting…' : 'Delete account'}
              </Button>
            </React.Fragment>
          )}
        >
          <Input value={delText} onChange={(e) => setDelText(e.target.value)} placeholder={u.email || 'email address'} autoFocus />
        </Modal>
      ) : null}

      {planAsk ? (
        <Modal
          open
          width={470}
          title={planAsk === 'team' ? 'Give ' + u.name + ' the Company plan free?' : 'End the free Company plan for ' + u.name + '?'}
          description={planAsk === 'team'
            ? 'They will be able to create company spaces of up to 30 people each without paying. You can end it from here at any time.'
            : 'Their companies keep everything in them but stop taking changes until they pay for the plan.'}
          onClose={() => (planBusy ? null : setPlanAsk(null))}
          footer={(
            <React.Fragment>
              <Button variant="ghost" disabled={planBusy} onClick={() => setPlanAsk(null)}>Cancel</Button>
              <Button iconLeft={planAsk === 'team' ? 'gift' : 'undo-2'} disabled={planBusy} onClick={() => changePlan(planAsk)}>
                {planBusy ? 'Saving…' : planAsk === 'team' ? 'Give Company free' : 'End free plan'}
              </Button>
            </React.Fragment>
          )}
        />
      ) : null}
    </Pane>
  );
}


/* ------------------------------------------------------------ app store ---
   The console's own store: everything Involets ships, everything built here,
   and what state each of them is in. The one rule the screen exists to make
   visible is that a build arrives UNLISTED — publishing is an act, taken by a
   person, behind a confirmation. */
function Apps({ role, onAudit, onToast }) {
  const meta = window.IVSTORE.useMeta();
  const B = window.IVBUILD;
  const [q, setQ] = React.useState('');
  const [cat, setCat] = React.useState('All');
  const [filter, setFilter] = React.useState('All');
  const [wizard, setWizard] = React.useState(false);
  const [wb, setWb] = React.useState(null);
  /* A version is typed, so it is held locally until the field is left —
     otherwise every keystroke would publish a new number to the store. */
  const [typed, setTyped] = React.useState({});

  const cat_ = (window.IVADD && window.IVADD.CATEGORIES) ? ['All'].concat(window.IVADD.CATEGORIES) : ['All'];
  const stateOf = (a) => meta.stateOf(a.id, !!a.listing);
  const all = (window.IVADD && window.IVADD.CATALOG) || [];
  const list = all.filter((a) => {
    const s = stateOf(a);
    if (filter !== 'All' && (B.STATUS[s] || [])[0] !== filter && !(filter === 'Draft' && (s === 'draft' || s === 'testing' || s === 'ready'))) return false;
    if (cat !== 'All' && a.category !== cat) return false;
    if (!q.trim()) return true;
    const hay = (a.name + ' ' + a.id + ' ' + meta.identOf(a.id)).toLowerCase();
    return hay.indexOf(q.trim().toLowerCase()) !== -1;
  });

  const count = (name) => all.filter((a) => (B.STATUS[stateOf(a)] || [])[0] === name).length;

  return (
    <Pane width={1040}>
      <Head
        title="App Store"
        sub="Everything in the store and everything on its way there. Open an app to preview, review and publish it."
        actions={can(role, 'apps')
          ? <Button size="md" iconLeft="plus" onClick={() => setWizard(true)}>Add new app</Button>
          : <OnlyAdmin what="Publishing apps" />}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
        {['Published', 'Unlisted', 'Draft', 'Archived'].map((name) => (
          <Card key={name} padding="md">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={Object.assign({ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', color: 'var(--text-title)' }, mono)}>{count(name)}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{name}</span>
            </div>
          </Card>
        ))}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <span style={{ flex: '1 1 200px', minWidth: 0 }}>
          <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search apps, ids" />
        </span>
        <span style={{ width: 170 }}>
          <Select id="ad-cat" size="sm" value={cat} onChange={(e) => setCat(e.target.value)} options={cat_.map((c) => ({ value: c, label: c }))} />
        </span>
      </div>

      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 14 }}>
        {B.FILTERS.map((f) => {
          const on = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, height: 30, padding: '0 12px',
                border: '1px solid ' + (on ? 'var(--accent-edge)' : 'var(--border-subtle)'),
                borderRadius: 'var(--radius-pill)',
                background: on ? 'var(--accent-surface)' : 'var(--surface-card)',
                fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
                fontWeight: on ? 'var(--fw-semibold)' : 'var(--fw-regular)',
                color: on ? 'var(--accent-ink)' : 'var(--text-secondary)', cursor: 'pointer',
              }}
            >
              {f}
              {f !== 'All' ? <span style={Object.assign({ color: 'var(--text-muted)' }, mono)}>{count(f)}</span> : null}
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div style={{ padding: 26 }}>
          <EmptyState
            icon="store"
            tint="sky"
            title={filter === 'All' ? 'Nothing matches' : 'Nothing is ' + filter.toLowerCase()}
            description={filter === 'Generating' ? 'A build in progress appears here while Claude Code works.' : 'Change the filter, or build something new.'}
            action={can(role, 'apps') ? <Button size="sm" iconLeft="plus" onClick={() => setWizard(true)}>Add new app</Button> : undefined}
          />
        </div>
      ) : (
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {list.map((a, i) => {
            const s = stateOf(a);
            const ver = typed[a.id] !== undefined ? typed[a.id] : a.version;
            const commit = () => {
              const next_ = String(typed[a.id] === undefined ? a.version : typed[a.id]).trim();
              setTyped((p) => { const n = Object.assign({}, p); delete n[a.id]; return n; });
              if (!next_ || next_ === a.version) return;
              meta.setVersion(a.id, next_);
              onAudit({ icon: 'tag', what: a.name + ' set to v' + next_, target: a.id });
            };
            return (
              <Row key={a.id} first={i === 0}>
                <button
                  type="button"
                  onClick={() => setWb(a.id)}
                  title={'Open ' + a.name + ' in the workbench'}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '1 1 170px', minWidth: 130, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
                >
                  <window.IVICONS.AppIcon app={'addon:' + (a.art || a.id)} icon={a.icon} tint={a.tint} size={34} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty', overflowWrap: 'anywhere' }}>{a.name}</span>
                      {a.beta ? <window.IVSTORE.BetaChip size="sm" /> : null}
                    </span>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      {a.category} · {a.updated || 'not dated'} · {a.listing && a.listing.builtBy === 'ai' ? 'Claude Code' : a.listing ? 'built in the console' : 'Involets'}
                    </span>
                  </span>
                </button>

                {/* The controls travel together and wrap as a group, so a
                    narrow console makes the row taller rather than pushing its
                    primary action off the card. */}
                <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'flex-end', flex: '0 1 auto' }}>
                {can(role, 'apps') ? (
                  <span style={{ width: 70, flex: '0 0 auto' }}>
                    <Input
                      id={'ver-' + a.id}
                      size="sm"
                      value={ver}
                      aria-label={'Version of ' + a.name}
                      onChange={(e) => setTyped((p) => Object.assign({}, p, { [a.id]: e.target.value }))}
                      onBlur={commit}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
                    />
                  </span>
                ) : (
                  <span style={Object.assign({ width: 70, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }, mono)}>v{a.version}</span>
                )}

                {/* The chip beside the name already says whether this is beta,
                    so the switch needs no caption of its own. */}
                <span style={{ position: 'relative', width: 82, flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 7 }}>
                  {can(role, 'apps') ? (
                    <React.Fragment>
                      <label htmlFor={'beta-' + a.id} style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Beta</label>
                      <Toggle
                        id={'beta-' + a.id}
                        checked={!!a.beta}
                        onChange={() => { meta.setBeta(a.id, !a.beta); onAudit({ icon: 'tag', what: a.name + (a.beta ? ' beta badge removed' : ' marked beta'), target: a.id }); }}
                      />
                    </React.Fragment>
                  ) : null}
                </span>

                <span style={{ width: 112, flex: '0 0 auto' }}><B.StatusChip state={s} /></span>

                <span style={{ width: 72, flex: '0 0 auto', display: 'flex', justifyContent: 'flex-end' }}>
                  <Button size="sm" variant="secondary" onClick={() => setWb(a.id)}>Open</Button>
                </span>
                </span>
              </Row>
            );
          })}
        </Card>
      )}

      <Alert tone="info" title="How an app reaches the store" style={{ marginTop: 16 }}>
        Claude Code may build, update and list; it may not publish. A build lands unlisted, you
        open it, test it and ask for changes, and publishing is your decision.
      </Alert>

      {wizard ? (
        <B.NewApp
          onClose={() => setWizard(false)}
          onAudit={onAudit}
          onDone={(id) => { setWizard(false); setWb(id); if (onToast) onToast({ tone: 'success', message: 'Built and listed as unlisted' }); }}
        />
      ) : null}

      {wb && window.IVWB ? (
        <window.IVWB.Workbench
          id={wb}
          onAudit={onAudit}
          onToast={onToast}
          onClose={() => setWb(null)}
        />
      ) : null}
    </Pane>
  );
}

/* ------------------------------------------------------ administrative ---
 *
 * Who runs the console, and what each of them may open.
 *
 * Nobody is CREATED here. You add a person by their Involets address, and if
 * no account answers to it there is nothing to add — an account is something
 * they make themselves, with a password this console never sees.
 *
 * Every write goes through a SECURITY DEFINER function that checks the caller
 * is an owner. This screen hides what it should not offer, but hiding is not
 * the guard; the guard is in migration 0017.
 */
function Administrative({ role, viewer, onToast, onAudit, onViewAs }) {
  const [team, setTeam] = React.useState([]);
  const [busy, setBusy] = React.useState(true);
  const [email, setEmail] = React.useState('');
  const [found, setFound] = React.useState(null);
  const [looking, setLooking] = React.useState(false);
  const [open, setOpen] = React.useState(null);
  const [rev, setRev] = React.useState(0);

  const api = () => (window.IVDB && window.IVDB.online && window.IVDB.auth) || null;
  const isOwner = role === 'owner';

  React.useEffect(() => {
    let alive = true;
    const a = api();
    if (!a || !a.staffList) { setBusy(false); return undefined; }
    a.staffList()
      .then((rows) => { if (alive) { setTeam(rows); setBusy(false); } })
      .catch((err) => { if (alive) { setBusy(false); if (onToast) onToast({ tone: 'danger', message: err.message }); } });
    return () => { alive = false; };
  }, [rev]);

  const refresh = () => setRev((n) => n + 1);

  const look = async () => {
    const a = api();
    if (!a || !a.findAccount) return;
    setLooking(true);
    setFound(null);
    try {
      const row = await a.findAccount(email);
      /* Not found is the ordinary answer, not an error: most addresses typed
         in here belong to nobody yet. */
      setFound(row || { none: true });
    } catch (err) {
      if (onToast) onToast({ tone: 'danger', message: err.message });
    } finally {
      setLooking(false);
    }
  };

  const give = async (id, next, name) => {
    const a = api();
    if (!a || !a.setStaffRole) return;
    try {
      await a.setStaffRole(id, next);
      if (onAudit) onAudit({ icon: 'shield', what: name + (next === 'user' ? ' removed from the console' : ' is now ' + next), target: id, server: true });
      if (onToast) onToast({ tone: 'success', message: next === 'user' ? name + ' no longer has the console' : name + ' is now ' + next });
      setFound(null);
      setEmail('');
      refresh();
    } catch (err) {
      if (onToast) onToast({ tone: 'danger', message: err.message });
    }
  };

  const setSections = async (person, ids) => {
    const a = api();
    if (!a || !a.setStaffSections) return;
    try {
      await a.setStaffSections(person.id, ids.length ? ids : null);
      if (onAudit) onAudit({ icon: 'shield', what: 'Sections changed for ' + person.name, target: person.id, server: true });
      refresh();
    } catch (err) {
      if (onToast) onToast({ tone: 'danger', message: err.message });
    }
  };

  const ROLE_TONE = { owner: 'success', admin: 'info', support: 'neutral' };

  return (
    <Pane width={1000}>
      <Head
        title="Administrative"
        sub="Who runs the console, and what each of them may open."
      />

      {!api() ? (
        <Alert tone="warning" title="No backend on this deployment">
          Roles live in the database, so this section needs one. Everything below is read from it.
        </Alert>
      ) : null}

      {isOwner && api() ? (
        <Card padding="lg" style={{ marginBottom: 20 }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', marginBottom: 4 }}>Add somebody</div>
          <p style={{ marginBottom: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
            They need an Involets account first. This finds it and does not make one.
          </p>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ flex: '1 1 260px', minWidth: 0 }}>
              <Input
                id="adm-email"
                label="Email address"
                value={email}
                placeholder="them@example.com"
                onChange={(e) => { setEmail(e.target.value); setFound(null); }}
              />
            </span>
            <Button size="md" variant="secondary" disabled={!email.trim() || looking} onClick={look}>
              {looking ? 'Looking…' : 'Find account'}
            </Button>
          </div>

          {found && found.none ? (
            <p style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              No Involets account uses that address. Ask them to sign up first.
            </p>
          ) : null}

          {found && !found.none ? (
            <div style={{ marginTop: 14, padding: '12px 14px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{found.name}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{found.email}</span>
                </span>
                {found.role !== 'user' ? <Badge tone={ROLE_TONE[found.role] || 'neutral'}>already {found.role}</Badge> : null}
                <Button size="sm" variant="secondary" onClick={() => give(found.id, 'support', found.name)}>Make support</Button>
                <Button size="sm" variant="secondary" onClick={() => give(found.id, 'admin', found.name)}>Make admin</Button>
                <Button size="sm" onClick={() => give(found.id, 'owner', found.name)}>Make owner</Button>
              </div>
            </div>
          ) : null}
        </Card>
      ) : null}

      {busy ? (
        <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Reading the team…</p>
      ) : null}

      {!busy && !team.length ? (
        <EmptyState icon="shield" tint="sky" title="Nobody but you" description="Add somebody by their Involets address and they appear here." />
      ) : null}

      {team.map((person) => {
        const allowed = sectionsFor(person);
        const expanded = open === person.id;
        const locked = person.rootOwner;
        return (
          <Card key={person.id} padding="lg" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
                  {person.name}{person.id === (viewer && viewer.id) ? ' (you)' : ''}
                </span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{person.email}</span>
              </span>
              <Badge tone={ROLE_TONE[person.role] || 'neutral'}>{person.role}</Badge>
              {locked ? <Badge tone="neutral">permanent</Badge> : null}
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                {locked ? 'every section' : allowed.length + ' of ' + SECTION_IDS.length + ' sections'}
              </span>
              {onViewAs && !locked ? (
                <Button size="sm" variant="ghost" iconLeft="eye" onClick={() => onViewAs(person)}>View as</Button>
              ) : null}
              {isOwner && !locked ? (
                <Button size="sm" variant="ghost" onClick={() => setOpen(expanded ? null : person.id)}>
                  {expanded ? 'Done' : 'Permissions'}
                </Button>
              ) : null}
            </div>

            {expanded && isOwner && !locked ? (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8, marginBottom: 14 }}>
                  {SECTIONS.map(([id, name]) => {
                    const on = allowed.indexOf(id) !== -1;
                    return (
                      <Checkbox
                        key={id}
                        id={'sec-' + person.id + '-' + id}
                        label={name}
                        checked={on}
                        onChange={() => setSections(person, on ? allowed.filter((x) => x !== id) : allowed.concat([id]))}
                      />
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="ghost" onClick={() => setSections(person, [])}>Back to the {person.role} default</Button>
                  <span style={{ flex: 1 }} />
                  {person.role !== 'support' ? <Button size="sm" variant="ghost" onClick={() => give(person.id, 'support', person.name)}>Make support</Button> : null}
                  {person.role !== 'admin' ? <Button size="sm" variant="ghost" onClick={() => give(person.id, 'admin', person.name)}>Make admin</Button> : null}
                  {person.role !== 'owner' ? <Button size="sm" variant="ghost" onClick={() => give(person.id, 'owner', person.name)}>Make owner</Button> : null}
                  <Button size="sm" variant="ghost" onClick={() => give(person.id, 'user', person.name)}>Remove from console</Button>
                </div>
              </div>
            ) : null}
          </Card>
        );
      })}

      <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
        Only an owner can change any of this, and the database enforces that rather than this screen. The permanent owner cannot be demoted or restricted by anyone, including themselves.
      </p>
    </Pane>
  );
}

/* ---------------------------------------------------------- wallpapers --- */
function Wallpapers({ role, hidden, onHide, def, onDefault, onAudit }) {
  const list = (S && S.WALLPAPERS) || [];
  return (
    <Pane width={1000}>
      <Head title="Wallpapers" sub="What a new workspace opens on, and what the rest may choose from." />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
        {list.map((w) => {
          const off = hidden.indexOf(w.id) !== -1;
          const isDef = (def || (list.filter((x) => x.isDefault)[0] || {}).id) === w.id;
          return (
            <Card key={w.id} padding="none" style={{ overflow: 'hidden', opacity: off ? 0.5 : 1 }}>
              <div style={{ position: 'relative', height: 104, overflow: 'hidden', borderBottom: '1px solid var(--border-hairline)' }}>
                {S && S.WallLayers ? <S.WallLayers w={w} thumb /> : null}
              </div>
              <div style={{ padding: '11px 13px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 9 }}>
                  <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.label}</span>
                  {isDef ? <Badge tone="info">Default</Badge> : null}
                </div>
                {can(role, 'wallpapers') ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Button size="sm" variant="ghost" disabled={isDef} onClick={() => { onDefault(w.id); onAudit({ icon: 'image', what: w.label + ' set as the default wallpaper', target: w.id }); }}>Make default</Button>
                    <Button size="sm" variant="ghost" disabled={isDef} onClick={() => { onHide(w.id); onAudit({ icon: off ? 'eye' : 'eye-off', what: w.label + (off ? ' restored' : ' withdrawn'), target: w.id }); }}>{off ? 'Restore' : 'Withdraw'}</Button>
                  </div>
                ) : <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>Read only</span>}
              </div>
            </Card>
          );
        })}
      </div>
      <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
        Withdrawing one leaves it on the desks of anyone already using it, so nobody&rsquo;s desk
        changes under them. The default cannot be withdrawn.
      </p>
    </Pane>
  );
}

/* ---------------------------------------------------------- currencies --- */
function Currencies({ role, off, onOff, onAudit }) {
  const [q, setQ] = React.useState('');
  const src = window.IVCUR || {};
  const all = Array.isArray(src.LIST) ? src.LIST
    : src.ALL ? Object.keys(src.ALL).map((k) => Object.assign({ code: k }, src.ALL[k]))
    : src.CURRENCIES ? Object.keys(src.CURRENCIES).map((k) => Object.assign({ code: k }, src.CURRENCIES[k]))
    : [];
  const list = all.filter((c) => {
    if (!q.trim()) return true;
    const n = q.trim().toLowerCase();
    return String(c.code || '').toLowerCase().indexOf(n) !== -1 || String(c.name || '').toLowerCase().indexOf(n) !== -1;
  });
  return (
    <Pane width={880}>
      <Head title="Currencies" sub={all.length + ' ISO 4217 codes. Withdraw one only if it genuinely cannot be invoiced in.'} />
      <div style={{ marginBottom: 14, maxWidth: 320 }}>
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search code or name" />
      </div>
      <Card padding="none" style={{ overflow: 'hidden', maxHeight: 460, overflowY: 'auto' }}>
        {list.slice(0, 200).map((c, i) => {
          const gone = off.indexOf(c.code) !== -1;
          return (
            <Row key={c.code} first={i === 0}>
              <span style={Object.assign({ width: 52, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }, mono)}>{c.code}</span>
              <span style={{ width: 42, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-secondary)' }}>{c.symbol || c.sym || ''}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: gone ? 'var(--text-faint)' : 'var(--text-body)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
              {c.withdrawn ? <Badge tone="neutral">Withdrawn</Badge> : null}
              {can(role, 'currencies') ? (
                <Button size="sm" variant="ghost" onClick={() => { onOff(c.code); onAudit({ icon: 'coins', what: c.code + (gone ? ' restored' : ' withdrawn'), target: c.code }); }}>{gone ? 'Restore' : 'Withdraw'}</Button>
              ) : null}
            </Row>
          );
        })}
      </Card>
      {list.length > 200 ? (
        <p style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          Showing the first 200 of {list.length.toLocaleString('en-US')}. Narrow the search.
        </p>
      ) : null}
    </Pane>
  );
}

/* --------------------------------------------------------- feature flags --- */
const FLAGS_SEED = [
  { id: 'team-seats', name: 'Team seats', blurb: 'A second person on one workspace. Contradicts the product brief; kept for evaluation.', pct: 0, state: 'off' },
  { id: 'recurring', name: 'Recurring invoices', blurb: 'Issue the same invoice monthly without rebuilding it.', pct: 12, state: 'partial' },
  { id: 'bank-feed', name: 'Bank matching', blurb: 'Mark an invoice paid when a matching payment arrives.', pct: 3, state: 'partial' },
  { id: 'mobile-widgets', name: 'Home-screen widgets on mobile', blurb: 'The timer widget outside the app.', pct: 100, state: 'on' },
];

function Flags({ role, flags, onFlag, onAudit }) {
  return (
    <Pane width={860}>
      <Head title="Feature flags" sub="What is switched on, and for how many." />
      <Card padding="none" style={{ overflow: 'hidden' }}>
        {flags.map((f, i) => (
          <div key={f.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '15px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{f.name}</span>
                <Badge tone={f.state === 'on' ? 'success' : f.state === 'partial' ? 'info' : 'neutral'}>
                  {f.state === 'on' ? 'Everyone' : f.state === 'partial' ? f.pct + '% of workspaces' : 'Off'}
                </Badge>
              </span>
              <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{f.blurb}</span>
              <span style={Object.assign({ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }, mono)}>{f.id}</span>
            </span>
            {can(role, 'flags') ? (
              <span style={{ width: 150, flex: '0 0 auto' }}>
                <Select
                  id={'fl-' + f.id}
                  size="sm"
                  value={f.state}
                  onChange={(e) => { onFlag(f.id, e.target.value); onAudit({ icon: 'toggle-right', what: f.name + ' → ' + e.target.value, target: f.id, server: true }); }}
                  options={[{ value: 'off', label: 'Off' }, { value: 'partial', label: 'Gradual' }, { value: 'on', label: 'Everyone' }]}
                />
              </span>
            ) : <OnlyAdmin what="Changing a flag" />}
          </div>
        ))}
      </Card>
    </Pane>
  );
}

/* -------------------------------------------------------- announcements --- */
function Announce({ role, items, onPost, onAudit }) {
  const [title, setTitle] = React.useState('');
  const [body, setBody] = React.useState('');
  const [who, setWho] = React.useState('Everyone');
  return (
    <Pane width={900}>
      <Head title="Announcements" sub="A line in the Notification Centre of the desks you choose. Never an email." />
      <Card padding="lg" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field id="an-t" label="Headline" hint="Six words or fewer reads best in the centre.">
            <Input id="an-t" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Recurring invoices are here" />
          </Field>
          <Field id="an-b" label="One sentence">
            <Textarea id="an-b" rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Issue the same invoice each month without rebuilding it." />
          </Field>
          <Field id="an-w" label="Who sees it">
            <Select id="an-w" value={who} onChange={(e) => setWho(e.target.value)} options={['Everyone', 'Active workspaces only', 'Workspaces that invoice in EUR', 'New this month'].map((v) => ({ value: v, label: v }))} />
          </Field>
          <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
            {can(role, 'announce_publish') ? (
              <Button size="md" iconLeft="megaphone" disabled={!title.trim()} onClick={() => { onPost({ title: title.trim(), body: body.trim(), who: who, state: 'live' }); onAudit({ icon: 'megaphone', what: 'Published “' + title.trim() + '” to ' + who.toLowerCase(), target: 'announcement', server: true }); setTitle(''); setBody(''); }}>Publish</Button>
            ) : null}
            <Button size="md" variant="secondary" disabled={!title.trim()} onClick={() => { onPost({ title: title.trim(), body: body.trim(), who: who, state: 'draft' }); setTitle(''); setBody(''); }}>Save as draft</Button>
            {can(role, 'announce_publish') ? null : <OnlyAdmin what="Publishing" />}
          </div>
        </div>
      </Card>

      <div style={Object.assign({}, label, { marginBottom: 10 })}>Posted</div>
      <Card padding="none" style={{ overflow: 'hidden' }}>
        {items.length === 0 ? (
          <div style={{ padding: 26 }}><EmptyState icon="megaphone" tint="cream" title="Nothing announced yet" description="The first one usually explains a feature nobody asked for." /></div>
        ) : items.map((a, i) => (
          <Row key={a.id} first={i === 0}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{a.title}</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{a.body || 'No body'} · {a.who}</span>
            </span>
            <Badge tone={a.state === 'live' ? 'success' : 'neutral'}>{a.state === 'live' ? 'Live' : 'Draft'}</Badge>
          </Row>
        ))}
      </Card>
    </Pane>
  );
}

/* ------------------------------------------------------ email templates --- */
const MAILS = [
  ['verify', 'Verification code', 'Your Involets code', 'Six digits, valid for ten minutes. Nothing else in the email.'],
  ['overdue', 'Invoice went overdue', 'INV-0142 passed its due date', 'One nudge, the day after. Never a second.'],
  ['weekly', 'Weekly summary', 'Your week in Involets', 'Hours tracked and what is unbilled. Monday morning, opt-in.'],
  ['export', 'Your data export', 'Your Involets archive is ready', 'A link that expires in 24 hours, to their own address.'],
  ['consent', 'Support access request', 'Involets support would like to open your workspace', 'Names the person asking, and the refuse button is first.'],
];

function Emails({ role, onAudit, templates }) {
  const [pick, setPick] = React.useState('verify');
  const [tab, setTab] = React.useState('Templates');
  const [mailRev, setMailRev] = React.useState(0);
  React.useEffect(() => (window.IVMAIL ? window.IVMAIL.subscribe(setMailRev) : undefined), []);
  const sent = React.useMemo(() => (window.IVMAIL ? window.IVMAIL.all() : []), [mailRev]);
  const m = MAILS.filter((x) => x[0] === pick)[0];

  /* The real templates, fetched from the deployment. MAILS below is a set of
     invented bodies with an editable box beside them — somebody could change
     it, watch it "save", and believe they had altered an email a customer
     receives. The ones that actually send are drawn by the server
     (convex/auth.ts, convex/account.ts) from api/_lib/auth-mail.js through
     api/_lib/email.js; these are previews of exactly that. So this shows
     them, read-only, and says where they are edited. */
  const [tplPick, setTplPick] = React.useState(null);
  if (templates && tab === 'Templates') {
    const chosen = templates.filter((t) => t.id === (tplPick || templates[0].id))[0] || templates[0];
    return (
      <Pane width={960}>
        <Head
          title="Emails"
          sub="The messages Involets actually sends. Edited in the repository and deployed by CI, so what you see here is what went out."
          actions={<SegmentedControl size="sm" value={tab} onChange={setTab} options={['Templates', 'Outbox']} />}
        />
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Card padding="none" style={{ flex: '0 0 250px', overflow: 'hidden' }}>
            {templates.map((t, i) => (
              <Row key={t.id} first={i === 0} onClick={() => setTplPick(t.id)} selected={chosen && chosen.id === t.id}>
                <Icon name="mail" size={15} color="var(--text-faint)" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{t.name}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{t.note}</span>
                </span>
              </Row>
            ))}
          </Card>
          <Card padding="lg" style={{ flex: '1 1 380px', minWidth: 300 }}>
            {chosen && chosen.ok ? (
              <React.Fragment>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>
                  As it arrives
                </div>
                <iframe
                  title={chosen.name}
                  srcDoc={chosen.html}
                  style={{ width: '100%', height: 420, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', background: '#F0EBE1' }}
                />
                <p style={{ margin: '12px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  Edit the copy in <code>api/_lib/auth-mail.js</code>, run <code>scripts/build-auth-templates.mjs</code> to refresh these previews, and commit. The server sends from the same copy. There is no editor here on purpose: a box that saved to this screen and nowhere else would be worse than none.
                </p>
              </React.Fragment>
            ) : (
              <EmptyState icon="mail" tint="butter" title="Template not published" description="The deployment does not carry this file. Run scripts/build-auth-templates.mjs and deploy." />
            )}
          </Card>
        </div>
      </Pane>
    );
  }

  if (tab === 'Outbox') {
    return (
      <Pane width={960}>
        <Head
          title="Emails"
          sub="Everything the product has sent, newest first. The freelancer sees the same messages in their Support app."
          actions={<SegmentedControl size="sm" value={tab} onChange={setTab} options={['Templates', 'Outbox']} />}
        />
        {sent.length === 0 ? (
          <div style={{ padding: 26 }}><EmptyState icon="mail" tint="sky" title="Nothing sent yet" description="Verification links, ticket receipts and replies land here as they go out." /></div>
        ) : (
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {sent.map((x, i) => (
              <Row key={x.id} first={i === 0}>
                <Icon name={x.kind === 'verify' ? 'shield-check' : x.kind === 'security' ? 'lock' : x.kind === 'reply' ? 'life-buoy' : 'mail'} size={15} color="var(--text-faint)" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty' }}>{x.subject}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{x.lines[0]}</span>
                </span>
                <span style={{ width: 210, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.to}</span>
                <span style={{ width: 66, flex: '0 0 auto' }}>{x.read ? <Badge tone="success">Read</Badge> : <Badge tone="neutral">Unread</Badge>}</span>
                <span style={{ width: 132, flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{whenText(x.when)}</span>
              </Row>
            ))}
          </Card>
        )}
      </Pane>
    );
  }

  return (
    <Pane width={960}>
      <Head
        title="Email templates"
        sub="Five transactional emails. Involets sends nothing else."
        actions={<SegmentedControl size="sm" value={tab} onChange={setTab} options={['Templates', 'Outbox']} />}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 260px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {MAILS.map(([id, name], i) => (
            <Row key={id} first={i === 0} onClick={() => setPick(id)}>
              <Icon name="mail" size={14} color={pick === id ? 'var(--accent)' : 'var(--text-faint)'} />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: pick === id ? 'var(--fw-semibold)' : 'var(--fw-regular)', color: 'var(--text-title)' }}>{name}</span>
            </Row>
          ))}
        </Card>

        <Card padding="lg" style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field id="em-s" label="Subject">
              <Input id="em-s" defaultValue={m[2]} disabled={!can(role, 'email')} />
            </Field>
            <Field id="em-b" label="Body" hint={m[3]}>
              <Textarea id="em-b" rows={5} disabled={!can(role, 'email')} defaultValue={'Hello {{first_name}},\n\n' + m[3] + '\n\nInvolets'} />
            </Field>
            {can(role, 'email')
              ? <span style={{ display: 'flex', gap: 9 }}>
                  <Button size="sm" onClick={() => onAudit({ icon: 'mail', what: 'Edited the “' + m[1] + '” template', target: m[0] })}>Save</Button>
                  <Button size="sm" variant="secondary" iconLeft="send">Send me a test</Button>
                </span>
              : <OnlyAdmin what="Editing an email" />}
          </div>
        </Card>
      </div>
    </Pane>
  );
}

/* -------------------------------------------------------- support queue --- */
/* -------------------------------------------------------- support queue ---
   The queue and its threads live in app/involets-support.jsx: the freelancer's
   Support app draws the same conversation from the same store, and a reply
   bubble drawn twice is how two surfaces drift apart. This is the console's
   mount point for it. */
function Support({ role, onAudit, onToast }) {
  const UI = window.IVSUPUI;
  if (!UI) {
    return (
      <Pane width={900}>
        <Head title="Support queue" sub="Opening the conversations…" />
      </Pane>
    );
  }
  return <UI.ConsoleSupport role={role} onAudit={onAudit} onToast={onToast} />;
}

/* ------------------------------------------------------------ audit log ---
   The spine. A role only means something if what it permits is written down,
   so every privileged action in this console lands here — with who, what,
   when and against whom, and no way to delete an entry from inside. */
function Audit({ items }) {
  const [q, setQ] = React.useState('');
  const shown = items.filter((a) => !q.trim() || (a.what + ' ' + a.who + ' ' + (a.target || '')).toLowerCase().indexOf(q.trim().toLowerCase()) !== -1);
  return (
    <Pane width={900}>
      <Head title="Audit log" sub="Every staff action, permanently. Nobody can remove an entry from here." />
      <div style={{ marginBottom: 14, maxWidth: 320 }}>
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search the log" />
      </div>
      <Card padding="none" style={{ overflow: 'hidden' }}>
        {shown.length === 0 ? (
          <div style={{ padding: 26 }}><EmptyState icon="scroll-text" tint="cream" title="Nothing logged yet" description="Privileged actions appear here as they happen." /></div>
        ) : shown.map((a, i) => (
          <Row key={a.id} first={i === 0}>
            <Icon name={a.icon} size={15} color="var(--text-faint)" />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-title)', textWrap: 'pretty' }}>{a.what}</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                {a.who} · {a.role} · {whenText(a.when)}{a.target ? ' · ' + a.target : ''}
              </span>
            </span>
          </Row>
        ))}
      </Card>
    </Pane>
  );
}

/* ----------------------------------------------------------------- shell --- */

const AUDIT_SEED = [
  { id: 'a3', icon: 'ban', what: 'Suspended Rafa Moreau', who: 'Dana Ijeoma', role: 'admin', when: '11:04', target: 'u104228' },
  { id: 'a2', icon: 'store', what: 'Mailbox set to Unlisted', who: 'Dana Ijeoma', role: 'admin', when: '10:41', target: 'mailbox' },
  { id: 'a1', icon: 'megaphone', what: 'Published “Multi-currency reports” to everyone', who: 'Sam Oduya', role: 'admin', when: 'Yesterday 16:20', target: 'announcement' },
];

function AdminScreen({ role: roleProp, onRole, onToast, tab: tabProp, onTab }) {
  /* WHO IS ACTUALLY LOOKING.

     The console's role was a prop fed by a useState('admin') on the page —
     a switch for walking through the prototype, not a fact about anybody.
     With a backend it is the account's own role, and the sections it may open
     come with it. Read at call time: the session arrives after this file. */
  const live = (() => {
    const a = (window.IVDB && window.IVDB.online && window.IVDB.auth) || null;
    if (!a || !a.staffRole) return null;
    const r = a.staffRole();
    if (!r) return null;
    return {
      id: (a.me && a.me() && a.me().id) || null,
      role: r,
      sections: a.staffSections ? a.staffSections() : null,
      rootOwner: a.isRootOwner ? a.isRootOwner() : false,
    };
  })();
  const mine = (live && live.role) || roleProp;
  const viewer = live || { id: null, role: roleProp, sections: null, rootOwner: false };

  /* VIEWING AS SOMEBODY ELSE.
   *
   * An owner can look at the console the way one of their staff sees it. It
   * is a view, not an impersonation: nothing is done as that person and every
   * write still goes out under the owner's own session, which is what the
   * database checks. What changes is which sections are drawn — their real
   * permissions, applied to your screen, so "what can Ruth actually see" is a
   * question you answer by looking rather than by reasoning.
   *
   * Only an owner, and never while already viewing as somebody. */
  const [viewAs, setViewAs] = React.useState(null);
  const acting = mine === 'owner' ? viewAs : null;
  const role = acting ? acting.role : mine;
  const allowed = acting
    ? sectionsFor(acting)
    : (live ? sectionsFor(live) : SECTION_IDS);
  /* The page hosting the console keeps the section in the URL, so the tab is
     controlled when it is given and self-managed when it is not. */
  const [ownTab, setOwnTab] = React.useState('overview');
  const asked = tabProp !== undefined ? tabProp : ownTab;
  /* Reaching a section by URL is still reaching it, so the guard is here and
     not only on the buttons that lead to it. */
  const tab = allowed.indexOf(asked) === -1 ? (allowed[0] || 'overview') : asked;
  const setTab = (t) => { if (tabProp === undefined) setOwnTab(t); if (onTab) onTab(t); };
  const [user, setUser] = React.useState(null);
  /* Load the real account holders. Until this answers the table is empty
     rather than full of invented people — an empty list is a true statement
     about a young product; 24,812 strangers is not. */
  const [usersRev, setUsersRev] = React.useState(0);
  const [usersError, setUsersError] = React.useState(null);
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.online || !window.IVDB.auth || !window.IVDB.auth.userList) return;
    let live = true;
    window.IVDB.auth.userList()
      .then((list) => { if (!live) return; setRealUsers(list); setUsersRev((n) => n + 1); })
      .catch((e) => { if (live) setUsersError(e.message); });
    return () => { live = false; };
  }, []);
  /* After a change made from a user's page (their plan), the list catches up. */
  const reloadUsers = () => {
    if (!window.IVDB || !window.IVDB.auth || !window.IVDB.auth.userList) return;
    window.IVDB.auth.userList().then((list) => { setRealUsers(list); setUsersRev((n) => n + 1); }, () => {});
  };

  /* The four that were arrays in this file. Each starts empty with a server
     behind it and falls back to its sample only when there is none — the
     prototype still has to demonstrate itself off disk. */
  const ONLINE = () => !!(window.IVDB && window.IVDB.online && window.IVDB.auth);
  const [audit, setAudit] = React.useState(ONLINE() ? [] : AUDIT_SEED);
  const [templates, setTemplates] = React.useState(null);

  const reloadAudit = React.useCallback(() => {
    if (!ONLINE() || !window.IVDB.auth.audit) return;
    window.IVDB.auth.audit().then(setAudit).catch(() => {});
  }, []);

  /* Every staff action asks for a line. It is written to the table, then read
     back, so what the log shows is what was actually stored rather than what
     this component believes it stored. */
  const note = React.useCallback((entry) => {
    if (!ONLINE() || !window.IVDB.auth.recordAudit) {
      setAudit((prev) => [{ id: 'a' + Date.now(), icon: entry.icon || 'scroll-text', what: entry.what, who: staffName(), role: 'admin', when: 'just now', target: entry.target }].concat(prev));
      return;
    }
    window.IVDB.auth.recordAudit(entry).then(reloadAudit);
  }, [reloadAudit]);

  React.useEffect(() => {
    if (!ONLINE()) return;
    reloadAudit();
    if (window.IVDB.auth.flags) window.IVDB.auth.flags().then(setFlags).catch(() => {});
    if (window.IVDB.auth.announcements) window.IVDB.auth.announcements().then(setPosts).catch(() => {});
    if (window.IVDB.auth.emailTemplates) window.IVDB.auth.emailTemplates().then(setTemplates).catch(() => {});
  }, [reloadAudit]);
  const [overrides, setOverrides] = React.useState({});
  const [consent, setConsent] = React.useState({});
  const [wallHidden, setWallHidden] = React.useState([]);
  const [wallDefault, setWallDefault] = React.useState(null);
  const [curOff, setCurOff] = React.useState([]);
  const [flags, setFlags] = React.useState(ONLINE() ? [] : FLAGS_SEED);
  const [posts, setPosts] = React.useState([]);
  /* The queue is the support store, not console state: the freelancer's own
     Support app writes into the same place. */
  const [supRev, setSupRev] = React.useState(0);
  React.useEffect(() => (window.IVSUP ? window.IVSUP.subscribe(setSupRev) : undefined), []);
  const tickets = React.useMemo(
    () => (window.IVSUP ? window.IVSUP.all().map((t) => ({ id: t.id, subject: t.subject, state: t.status === 'closed' ? 'closed' : 'open' })) : []),
    [supRev]
  );
  /* A reply landing while somebody is looking at another section is worth a
     word: the bell counts it, and the toast says which thread. */
  const seenReply = React.useRef(null);
  React.useEffect(() => {
    if (!window.IVSUP) return;
    const newest = window.IVSUP.all()
      .map((t) => ({ t: t, m: t.messages[t.messages.length - 1] }))
      .filter((x) => x.m && x.m.side === 'user')
      .sort((a, b) => b.m.at - a.m.at)[0];
    if (!newest) return;
    if (seenReply.current === null) { seenReply.current = newest.m.id; return; }
    if (seenReply.current !== newest.m.id) {
      seenReply.current = newest.m.id;
      if (onToast) onToast({ tone: 'neutral', message: newest.t.who.name + ' replied on ' + newest.t.id });
    }
  }, [supRev]);

  const now = () => {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  /* Every staff action passes through here. With a server it is appended to
     audit_log — a table with no update and no delete policy — and read back,
     so the log shows what was stored rather than what this component believes
     it stored. The name on the line is whoever is signed in; it used to be
     "Dana Ijeoma" whoever you were. */
  const log = (e) => {
    /* `server` marks a change the server writes to the log itself, in the
       same transaction (roles, sections, flags, announcements): only the
       toast is ours. The log is read back now, and again by the flag and
       announcement handlers once their change has landed. */
    if (e.server && ONLINE()) {
      reloadAudit();
      if (onToast) onToast({ tone: 'neutral', message: e.what });
      return;
    }
    if (ONLINE() && window.IVDB.auth.recordAudit) {
      window.IVDB.auth.recordAudit(e).then(reloadAudit);
    } else {
      setAudit((prev) => [Object.assign({ id: 'a' + Date.now() + Math.round(Math.random() * 99), who: staffName(), role: role, when: now() }, e)].concat(prev).slice(0, 200));
    }
    if (onToast) onToast({ tone: 'neutral', message: e.what });
  };

  const counts = {
    users: (function () {
      /* The badge beside Users read 24.8k on a console with two accounts in
         it — the size of the generated set, not of the product. */
      var n = people().length;
      if (!haveRealUsers() && !(window.IVDB && window.IVDB.online)) n = TOTAL;
      return n > 999 ? (n / 1000).toFixed(1) + 'k' : n;
    })(),
    apps: ((window.IVADD && window.IVADD.CATALOG) || []).length,
    support: window.IVSUP ? window.IVSUP.unreadFor('staff') || window.IVSUP.counts().us : 0,
    audit: audit.length,
    announce: posts.length || null,
  };

  const pane = () => {
    if (tab === 'overview') return <Overview audit={audit} tickets={tickets} onTab={setTab} />;
    if (tab === 'users') {
      return user
        ? <UserDetail u={user} role={role} onBack={() => setUser(null)} onAudit={log} onToast={onToast} onReload={() => { reloadUsers(); reloadAudit(); }} overrides={overrides} onOverride={(o) => setOverrides((p) => Object.assign({}, p, o))} consent={consent} onConsent={(id, c) => setConsent((p) => Object.assign({}, p, { [id]: c }))} />
        : <Users role={role} onAudit={log} overrides={overrides} onOverride={(o) => setOverrides((p) => Object.assign({}, p, o))} onOpen={setUser} />;
    }
    if (tab === 'support') return <Support role={role} onAudit={log} onToast={onToast} />;
    if (tab === 'apps') return <Apps role={role} onAudit={log} onToast={onToast} />;
    if (tab === 'wallpapers') return <Wallpapers role={role} hidden={wallHidden} onHide={(id) => setWallHidden((p) => (p.indexOf(id) === -1 ? p.concat([id]) : p.filter((x) => x !== id)))} def={wallDefault} onDefault={setWallDefault} onAudit={log} />;
    if (tab === 'currencies') return <Currencies role={role} off={curOff} onOff={(c) => setCurOff((p) => (p.indexOf(c) === -1 ? p.concat([c]) : p.filter((x) => x !== c)))} onAudit={log} />;
    if (tab === 'flags') return <Flags role={role} flags={flags} onFlag={(id, st) => {
      const pct = st === 'on' ? 100 : st === 'off' ? 0 : (flags.filter((f) => f.id === id)[0] || {}).pct || 10;
      setFlags((p) => p.map((f) => (f.id === id ? Object.assign({}, f, { state: st, pct: pct }) : f)));
      if (ONLINE() && window.IVDB.auth.setFlag) {
        window.IVDB.auth.setFlag(id, { state: st, pct: pct })
          .then(reloadAudit)
          .catch((err) => { if (onToast) onToast({ tone: 'danger', message: 'The flag was not saved: ' + err.message }); });
      }
    }} onAudit={log} />;
    if (tab === 'announce') return <Announce role={role} items={posts} onPost={(a) => {
      if (ONLINE() && window.IVDB.auth.postAnnouncement) {
        window.IVDB.auth.postAnnouncement(a)
          .then(() => { reloadAudit(); return window.IVDB.auth.announcements(); })
          .then(setPosts)
          .catch((err) => { if (onToast) onToast({ tone: 'danger', message: 'Not posted: ' + err.message }); });
        return;
      }
      setPosts((p) => [Object.assign({ id: 'p' + Date.now() }, a)].concat(p));
    }} onAudit={log} />;
    if (tab === 'emails') return <Emails role={role} onAudit={log} templates={templates} />;
    if (tab === 'audit') return <Audit items={audit} />;
    if (tab === 'administrative') return <Administrative role={role} viewer={viewer} onToast={onToast} onAudit={log} onViewAs={mine === 'owner' ? setViewAs : null} />;
    return null;
  };

  const active = Object.keys(consent).filter((k) => consent[k].phase === 'active')[0];

  return (
    <div
      data-admin=""
      style={Object.assign({ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--bg-page)', color: 'var(--text-body)' }, SCOPE)}
    >
      {/* While staff are inside someone's workspace, the fact is on screen —
          not in a log they would have to go and read. */}
      {active ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 16px', flex: '0 0 auto', background: 'var(--paper-butter)', color: 'var(--ink-butter)', borderBottom: '1px solid var(--edge-butter)' }}>
          <Icon name="eye" size={15} />
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', textWrap: 'pretty' }}>
            Viewing a freelancer&rsquo;s workspace with their permission. They can see this session, and so can the log.
          </span>
          <Button size="sm" variant="secondary" onClick={() => setConsent((p) => Object.assign({}, p, { [active]: { phase: 'none' } }))}>End</Button>
        </div>
      ) : null}

      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Rail tab={tab} onTab={(t) => { setTab(t); setUser(null); }} role={role} onRole={onRole} counts={counts} allowed={allowed} live={!!live} />
        {acting ? (
          /* Pinned, because viewing as a support account can take
             Administrative out of the sidebar — and with it the button that
             would have put things back. */
          <div
            style={{
              position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 50,
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              padding: '10px 18px', background: 'var(--accent-surface)',
              borderTop: '1px solid var(--accent-edge)',
              fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--accent-ink)',
            }}
          >
            <Icon name="eye" size={15} />
            <span style={{ flex: 1, minWidth: 0 }}>
              Seeing the console as <strong>{acting.name}</strong> ({acting.role}, {sectionsFor(acting).length} of {SECTION_IDS.length} sections). Nothing you do here is done as them.
            </span>
            <Button size="sm" variant="secondary" onClick={() => setViewAs(null)}>Stop</Button>
          </div>
        ) : null}
        {pane()}
      </div>
    </div>
  );
}

Object.assign(window.IVADMIN, { AdminScreen: AdminScreen, can: can, SCOPE: SCOPE });
})();
