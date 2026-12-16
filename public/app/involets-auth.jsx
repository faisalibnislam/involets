/* ===== involets-auth.jsx =====
   The desk before anyone signs in — which is also the landing page.

   Involets is a desktop environment, so its landing page is not a web page
   about the app: it is the app's own desk, logged out. The same menu bar, the
   same wallpaper and colours, live widgets down the left, and a dock
   that opens the product's REAL screens against sample data. The marketing
   copy lives in a window, because on this desk that is what a document is.

   Nothing here is a picture of the app. Every screen the dock opens is the
   component the signed-in desk renders, reached through window.IVS, so a
   change to the product cannot leave the landing page describing an older
   one. What the demo windows lack is not fidelity but consequence: their
   navigation handlers are inert, and nothing is written back.

   Signing in mounts the desk proper; signing up mounts the empty one. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Button, Input, Checkbox, Icon, Logo, Badge, Card, Duration, Money, TimerButton, StatusIndicator } = DS;

const AUTH_W = 428;
const BASE_DATE = new Date(2026, 8, 7, 14, 20, 0);
/* One column, one gutter: every widget sits this far from the desk's edge and
   this far from the one above it. */
const WIDGET_LEFT = 24;
const WIDGET_TOP = 24;
const WIDGET_GAP = 24;
const DOCK = { bottom: 12, height: 70 };
const DOCK_RESERVE = DOCK.bottom + DOCK.height;
const WIDGET_ORDER = ['timer', 'week'];
/* The right rail: a widget that belongs beside the windows rather than above
   them, as on the signed-in desk. It only appears once the desk is wide
   enough to give it a column of its own. */
const WIDGET_RAIL = ['unpaid'];
const RAIL_MIN = 1360;
/* Only until the real height arrives — see Widget's ref callback. */
const WIDGET_EST = 172;
/* Below this the desk stops pretending: the widget column and the dock's
   labels go, and a window takes the whole desk. The app derives the same
   figure from the same three parts — widget column, narrowest useful window,
   pinned reserve. */
const FOLD = 820;
/* Above this the dock has room to name its apps, the way the signed-in dock
   does. Below it the tiles stand alone. */
const ROOMY = 1014;

/* ---------------------------------------------------------------- copy ---
   Lifted verbatim from involet.app rather than rewritten, so the landing desk
   and the marketing site cannot drift into two voices. */
const HERO = {
  eyebrow: 'For freelancers and small companies',
  headline: ['Simple time tracking.', 'Invoicing, alone or together.'],
  sub: 'Track your hours, turn them into invoices and spend less time on paperwork.',
  marks: [['gift', 'Free for personal use, every feature'], ['building-2', 'Company: $6 a month for every company you run']],
};

/* icon, title, body, tint — and the app whose real screen sits above the
   words. A claim about a product is worth what the product shows. */
const FEATURES = [
  ['timer', 'Time tracking', 'A timer on your desk, a week at a glance, and entries you can edit after the fact.', 'sky', 'time'],
  ['folder', 'Projects & billing', 'Hourly or fixed price, with tracked hours and remaining value on the same folder.', 'butter', 'projects'],
  ['file-text', 'Invoices & PDF', 'Build invoices from tracked work and export a PDF to send however you like.', 'sage', 'invoices'],
  ['building-2', 'Clients', 'Each client\u2019s name, a contact and what they owe you.', 'peach', 'clients'],
  ['chart-no-axes-column', 'Reports', 'What you billed, what is still owed and the rate you earned for each hour you worked.', 'cream', 'reports'],
  ['layout-dashboard', 'A desk, not a dashboard', 'Windows, widgets and a dock. Arrange it once and it stays where you put it.', 'lavender', 'dashboard'],
];

const STEPS = [
  ['clock', 'Track it once', 'Pick a project and press start on the widget on your desk. That widget is all you need to track time.'],
  ['file-text', 'Bill what you tracked', 'Pick the unbilled hours and they become the invoice lines, at the project\u2019s own rate. Fixed-price work bills against what is left.'],
  ['landmark', 'Tell them how to pay', 'We print your bank details or your own payment link on the invoice. Involets never handles the money.'],
  ['circle-check', 'Mark it paid', 'The figure moves out of unbilled and into your reports, in the currency it was issued in.'],
];

const NOT = ['ERP', 'CRM pipeline', 'approval chains', 'per-seat pricing', 'chart of accounts', 'onboarding call'];

/* the apps the dock offers, in the order the signed-in dock keeps them */
const DEMO_APPS = ['dashboard', 'time', 'projects', 'clients', 'invoices', 'reports', 'appstore'];
/* Signed out, the two legal documents are public pages at their own addresses
   rather than windows on somebody's desk — so they open in a tab of their own,
   from the dock and from the logo menu alike. */
/* The pages that exist whether or not anybody is signed in. One list, because
   the href is the kind of thing that gets written twice and then drifts.
   `dock: false` keeps Support out of the landing dock — it belongs in the
   menu, where somebody goes looking for help, rather than as a third tile
   beside the two legal ones. */
const PUBLIC_PAGES = [
  { id: 'support', label: 'Support', icon: 'life-buoy', tint: 'lavender', href: '/support', dock: false },
  { id: 'privacy', label: 'Privacy', icon: 'shield', tint: 'sky', href: '/privacy' },
  { id: 'terms', label: 'Terms', icon: 'scale', tint: 'cream', href: '/terms' },
];
const openPage = (id) => {
  const p = PUBLIC_PAGES.filter((x) => x.id === id)[0];
  if (p) window.open(p.href, '_blank', 'noopener');
};

/* ---------- small type roles, used in more than one place ---------- */
const eyebrowCss = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };
const bodyCss = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' };

/* Eyebrow, heading and standfirst in one block, so both sections below are
   set to the same rhythm instead of each inventing its own margins. */
function SectionHead({ eyebrow, title, sub }) {
  return (
    <div style={{ maxWidth: 560, marginBottom: 22 }}>
      <div style={eyebrowCss}>{eyebrow}</div>
      <h2 style={{ margin: '10px 0 0', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', lineHeight: 1.18, fontWeight: 'var(--fw-regular)', letterSpacing: 'var(--ls-title-lg)', color: 'var(--text-title)', textWrap: 'pretty' }}>{title}</h2>
      {sub ? <p style={{ margin: '10px 0 0', ...bodyCss }}>{sub}</p> : null}
    </div>
  );
}

function Pill({ icon, children }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 26, padding: '0 11px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-secondary)' }}>
      {icon ? <Icon name={icon} size={13} color="var(--text-faint)" /> : null}
      {children}
    </span>
  );
}

/* ---------------------------------------------------------- the auth card ---
   One window, five views. Only the primary action changes between creating and
   returning, so the fields, the order and the chrome stay put. */
const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());

function strengthOf(pw) {
  const s = String(pw || '');
  if (!s) return null;
  if (s.length < 8) return { n: 0, word: 'Too short', tip: 'Eight characters at least', tone: 'coral' };
  let n = 1;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s)) n += 1;
  if (/\d/.test(s)) n += 1;
  if (/[^A-Za-z0-9]/.test(s)) n += 1;
  const missing = !/[A-Z]/.test(s) ? 'Try a capital' : !/\d/.test(s) ? 'Try a number' : !/[^A-Za-z0-9]/.test(s) ? 'Try a symbol' : 'That will hold';
  return { n: n, word: n === 1 ? 'Weak' : n === 2 ? 'Fair' : n === 3 ? 'Good' : 'Strong', tip: missing, tone: n === 1 ? 'coral' : n === 2 ? 'butter' : 'sage' };
}

function Strength({ pw }) {
  const s = strengthOf(pw);
  return (
    <div style={{ marginTop: 9, minHeight: 30 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: s && i < s.n ? 'var(--mount-' + s.tone + ')' : 'var(--surface-sunken)', boxShadow: 'var(--shadow-inset-hairline)', transition: 'background var(--dur-fast) var(--ease-standard)' }} />
        ))}
      </div>
      {s ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
          <span style={eyebrowCss}>{s.word}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{s.tip}</span>
        </div>
      ) : (
        <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Eight characters at least.</div>
      )}
    </div>
  );
}

/* The number of boxes is not a constant here any more: the server mints
   the code (convex/auth.ts), eight digits. Reading the length from the
   caller rather than baking six in means the screen and the server cannot
   disagree — a six-box row against an eight-digit code is a screen nobody can
   complete. */
/* Both are read at CALL time, never captured: this file evaluates while the
   page is still assembling, and involets-backend.js resolves whether there is
   a server a moment later. A snapshot taken here would freeze "offline". */
const ONLINE = () => !!(window.IVDB && window.IVDB.online);
const CODE_LEN = () => (window.IVDB && window.IVDB.OTP_LENGTH) || 6;

function CodeRow({ value, onChange, invalid, length = 6 }) {
  const refs = React.useRef([]);
  const digits = String(value || '').padEnd(length, ' ').slice(0, length).split('');
  const put = (i, ch) => {
    const next = digits.slice();
    next[i] = ch || ' ';
    onChange(next.join('').replace(/\s/g, ''));
  };
  return (
    <div style={{ display: 'flex', gap: 8 }} onPaste={(e) => {
      const t = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, length);
      if (!t) return;
      e.preventDefault();
      onChange(t);
      const at = Math.min(length - 1, t.length);
      if (refs.current[at]) refs.current[at].focus();
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          inputMode="numeric"
          maxLength={1}
          aria-label={'Digit ' + (i + 1)}
          value={d.trim()}
          onChange={(e) => {
            const ch = (e.target.value || '').replace(/\D/g, '').slice(-1);
            put(i, ch);
            if (ch && refs.current[i + 1]) refs.current[i + 1].focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !e.target.value && refs.current[i - 1]) refs.current[i - 1].focus();
            if (e.key === 'ArrowLeft' && refs.current[i - 1]) refs.current[i - 1].focus();
            if (e.key === 'ArrowRight' && refs.current[i + 1]) refs.current[i + 1].focus();
          }}
          style={{
            flex: 1, minWidth: 0, height: 52, padding: 0, textAlign: 'center',
            fontFamily: 'var(--font-sans)', fontSize: 21, fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums',
            color: 'var(--text-title)', background: 'var(--surface-paper)',
            border: '1px solid ' + (invalid ? 'var(--danger)' : 'var(--border-subtle)'),
            borderRadius: 'var(--radius-input)', boxShadow: 'var(--shadow-inset-hairline)', outline: 'none',
          }}
        />
      ))}
    </div>
  );
}

function Quiet({ onClick, children }) {
  const [on, setOn] = React.useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setOn(true)}
      onMouseLeave={() => setOn(false)}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--accent)', textDecoration: on ? 'underline' : 'none' }}
    >
      {children}
    </button>
  );
}

function AuthHead({ title, sub }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', fontWeight: 'var(--fw-regular)', letterSpacing: '-0.016em', color: 'var(--text-title)' }}>{title}</h1>
      {sub ? <p style={{ margin: '7px 0 0', ...bodyCss }}>{sub}</p> : null}
    </div>
  );
}

/* Continue with Apple and Continue with Google, at the top of the sign-in
   and sign-up cards, with "or" between them and the email fields. The secondary pill with Google's
   own four-colour mark, which Google's brand rules ask for: the one place
   colours outside the palette appear, because they are Google's, not ours.
   Each leaves the page for Apple's or Google's; the trip back is
   involets-backend.js's. */
function GoogleButton({ onError }) {
  const [busy, setBusy] = React.useState('');
  /* Google is off until Google has verified the app, Apple off only where
     Apple cannot send people back (api/config.js, involets-backend.js);
     config arrives with the backend, so look again once it is ready */
  const offered = () => {
    const a = window.IVDB && window.IVDB.auth;
    return { google: !!(a && a.googleOn && a.googleOn()), apple: !!(a && a.appleOn && a.appleOn()) };
  };
  const [on, setOn] = React.useState(offered);
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.ready) return undefined;
    let live = true;
    window.IVDB.ready.then(() => { if (live) setOn(offered()); });
    return () => { live = false; };
  }, []);
  const go = (which) => {
    if (busy || !ONLINE() || !window.IVDB.auth[which]) return;
    setBusy(which);
    window.IVDB.auth[which]().catch((e) => { setBusy(''); if (onError) onError(e.message); });
  };
  if (!on.google && !on.apple) return null;
  return (
    <React.Fragment>
      {/* Apple's mark in black on the white pill, as Apple's rules for a
          custom button allow; first, as Apple asks of the buttons beside it */}
      {on.apple ? (
        <Button type="button" variant="secondary" fullWidth size="lg" disabled={!!busy} onClick={() => go('apple')}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <svg width="16" height="18" viewBox="0 0 814 1000" aria-hidden="true" style={{ flex: '0 0 auto', marginTop: -2 }}>
              <path fill="currentColor" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z" />
            </svg>
            {busy === 'apple' ? 'Opening Apple\u2026' : 'Continue with Apple'}
          </span>
        </Button>
      ) : null}
      {on.google ? (
      <Button type="button" variant="secondary" fullWidth size="lg" disabled={!!busy} onClick={() => go('google')}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" style={{ flex: '0 0 auto' }}>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          {busy === 'google' ? 'Opening Google\u2026' : 'Continue with Google'}
        </span>
      </Button>
      ) : null}
      <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '2px 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        <span style={{ flex: 1, height: 1, background: 'var(--border-hairline)' }} />or<span style={{ flex: 1, height: 1, background: 'var(--border-hairline)' }} />
      </div>
    </React.Fragment>
  );
}

/* `stack` sets the line above a full-width button (the way between signing
   in and signing up is a secondary button, not a link). */
function AuthFoot({ children, stack }) {
  return (
    <div style={{ marginTop: 18, paddingTop: 15, borderTop: '1px solid var(--border-hairline)', display: 'flex', flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', justifyContent: 'center', gap: stack ? 10 : 6, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
      {children}
    </div>
  );
}

function AuthCard({ start, onDone, onHeight }) {
  /* 'picture' is how the desk asks an account that got in by the email link
     to finish the two steps that route skipped. */
  const [view, setView] = React.useState(
    start === 'signup' ? 'signup' : (start === 'picture' ? 'picture' : (start === '2fa' ? 'twofa' : 'login'))
  );
  const [email, setEmail] = React.useState('');
  const [pw, setPw] = React.useState('');
  const [showPw, setShowPw] = React.useState(false);
  const [name, setName] = React.useState('');
  const [stay, setStay] = React.useState(true);
  const [code, setCode] = React.useState('');
  const [resent, setResent] = React.useState(false);
  /* The gate's own state: whether the address was confirmed in this sitting. */
  const [confirmed, setConfirmed] = React.useState(false);
  /* One of the sixteen is offered to begin with — a chosen picture beats a
     grey circle, and an uploaded one beats both. */
  const [avatar, setAvatar] = React.useState(() => (window.IVAV ? window.IVAV.pick() : 'av-01'));
  const [avatarPhoto, setAvatarPhoto] = React.useState('');
  const photoInput = React.useRef(null);
  const takePhoto = (file) => {
    if (!file || !/^image\//.test(file.type)) return;
    const r = new FileReader();
    r.onload = () => setAvatarPhoto(String(r.result));
    r.readAsDataURL(file);
  };
  const [cur, setCur] = React.useState('USD');
  const [taxName, setTaxName] = React.useState('Tax');
  const [taxRate, setTaxRate] = React.useState('0%');
  const [err, setErr] = React.useState({});
  const [busy, setBusy] = React.useState(false);

  const go = (next) => { setErr({}); setBusy(false); setView(next); };

  /* Clicking the link in a reset email lands here with a recovery session
     already adopted, and nothing on screen asking for a password — which is
     how a reset used to complete and change nothing at all. */
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.ready) return undefined;
    /* And a session that the server has asked for a code — a reload in the
       middle of signing in lands back on the code, not on the desk. */
    const check = () => {
      const fromGoogle = window.IVDB.auth && window.IVDB.auth.takeGoogleError ? window.IVDB.auth.takeGoogleError() : '';
      if (fromGoogle) setErr({ google: fromGoogle });
      if (window.IVDB.recovering) go('newpassword');
      else if (window.IVDB.needs2fa) setView((v) => (v === 'twofa' || v === 'recover' ? v : 'twofa'));
    };
    window.IVDB.ready.then(check);
    return window.IVDB.subscribe ? window.IVDB.subscribe(check) : undefined;
  }, []);

  const finish = (skip) => {
    const rate = parseFloat(String(taxRate).replace(/[^0-9.]/g, '')) || 0;
    /* after Continue with Google the form never had a name or an address:
       they are the account's, from the session */
    const who = { name: name.trim() || (window.IV_SESSION && window.IV_SESSION.name) || '', email: String(email).trim().toLowerCase() || (window.IV_SESSION && window.IV_SESSION.email) || '' };
    window.IV_SESSION = Object.assign({}, window.IV_SESSION, who);
    window.IV_NEWACCOUNT = skip
      ? { name: who.name, email: who.email }
      : { name: who.name, email: who.email, currencyCode: cur, taxLabel: String(taxName).trim() || 'Tax', taxRate: rate };
    window.IV_NEWACCOUNT.avatar = avatar;
    window.IV_NEWACCOUNT.avatarPhoto = avatarPhoto;
    setBusy(true);

    /* Everything above wrote to a global that dies with the tab. With an
       account behind it, the currency, the tax label and the picture are
       written to the account — they were collected and then dropped. */
    const done = () => setTimeout(() => onDone && onDone({ mode: 'fresh' }), 520);
    if (ONLINE() && window.IVDB.auth.completeOnboarding) {
      window.IVDB.auth.completeOnboarding(skip ? { name: who.name, avatar: avatar } : {
        name: who.name, avatar: avatar,
        /* The rest of the app stores a SYMBOL here, not a code — the seed
           holds '$'. Writing 'USD' renders money as "USD150.00". */
        currency: (window.IVCUR && window.IVCUR.symbol ? window.IVCUR.symbol(cur) : null) || '$',
        currencyCode: cur,
        taxLabel: String(taxName).trim() || 'Tax',
        taxRate: rate,
      }).catch((e) => {
        if (window.console) console.warn('Involets: setup was not saved.', e.message);
      }).then(done);
      return;
    }
    done();
  };

  const submit = (e) => {
    if (e) e.preventDefault();
    if (busy) return;
    const bad = {};
    if (view === 'login') {
      if (!emailOk(email)) bad.email = 'That address looks incomplete';
      else if (!pw) bad.pw = 'Enter your password';
      if (Object.keys(bad).length) { setErr(bad); return; }
      const A = window.IVACC;
      /* An account that has never proved its address does not get a desk. The
         refusal is a screen with the one action that fixes it, not an error
         on the password field. */
      if (A && !A.isVerified(email)) {
        if (!A.pendingVerification(email)) A.sendVerification(email);
        setConfirmed(false);
        setResent(false);
        go('gate');
        return;
      }
      setBusy(true);
      if (ONLINE()) {
        window.IVDB.auth.signIn(email, pw)
          .then(() => {
            /* The password was right, and this sign-in looks unusual to the
               server: a code before the desk. */
            if (window.IVDB.needs2fa) { setPw(''); setCode(''); go('twofa'); return; }
            if (onDone) onDone({ mode: 'seeded' });
          })
          .catch((e) => {
            setBusy(false);
            /* An unconfirmed account is the one failure worth naming, because
               there is an action that fixes it. */
            if (e.needsVerification) { setConfirmed(false); setResent(false); go('gate'); return; }
            setErr({ pw: e.message });
          });
        return;
      }
      if (A) A.ensure(email, '', true);
      window.IV_SESSION = { name: (A && A.find(email) && A.find(email).name) || '', email: String(email).trim().toLowerCase() };
      setTimeout(() => onDone && onDone({ mode: 'seeded' }), 520);
      return;
    }
    if (view === 'gate') { go('login'); return; }
    if (view === 'signup') {
      if (!name.trim()) bad.name = 'Enter your name. It goes on your invoices';
      else if (!emailOk(email)) bad.email = 'That address looks incomplete';
      else if (String(pw).length < 8) bad.pw = 'Eight characters at least';
      if (Object.keys(bad).length) { setErr(bad); return; }
      setBusy(true);
      if (ONLINE()) {
        window.IVDB.auth.signUp(email, pw, name.trim())
          .then(() => go('verify'))
          .catch((e) => { setBusy(false); setErr({ email: e.message }); });
        return;
      }
      if (window.IVACC) window.IVACC.sendVerification(email, name.trim());
      setTimeout(() => go('verify'), 520);
      return;
    }
    if (view === 'verify') {
      if (code.length < CODE_LEN()) { setErr({ code: 'Enter the whole code' }); return; }
      setBusy(true);
      /* With a server the code is spent against it; without one this
         stays the prototype's own step, so the DC still walks end to end off
         disk. */
      if (ONLINE()) {
        window.IVDB.auth.verifyCode(email, code, 'signup')
          .then(() => go('picture'))
          .catch((e) => { setBusy(false); setErr({ code: e.message }); });
        return;
      }
      if (window.IVACC) window.IVACC.markVerified(email);
      setTimeout(() => go('picture'), 520);
      return;
    }
    /* The reset code, typed for the same reason as the sign-up one. */
    if (view === 'sent') {
      if (!code) { go('login'); return; }
      if (code.length < CODE_LEN()) { setErr({ code: 'Enter the whole code' }); return; }
      setBusy(true);
      window.IVDB.auth.verifyCode(email, code, 'recovery')
        .then(() => go('newpassword'))
        .catch((e) => { setBusy(false); setErr({ code: e.message }); });
      return;
    }
    if (view === 'twofa') {
      const typed = String(code || '').replace(/\s/g, '');
      if (typed.length !== 6) { setErr({ code: 'Type the six digits from your authenticator app' }); return; }
      setBusy(true);
      window.IVDB.auth.verify2fa(typed).then((r) => {
        if (r && r.error) { setBusy(false); setCode(''); setErr({ code: r.error }); return; }
        if (onDone) onDone({ mode: 'seeded' });
      });
      return;
    }
    if (view === 'recover') {
      if (String(code || '').replace(/[^A-Za-z0-9]/g, '').length < 8) { setErr({ code: 'Type the whole code, with or without the dash' }); return; }
      setBusy(true);
      window.IVDB.auth.recover2fa(code).then((r) => {
        if (r && r.error) { setBusy(false); setErr({ code: r.error }); return; }
        if (onDone) onDone({ mode: 'seeded' });
      });
      return;
    }
    if (view === 'newpassword') {
      if (String(pw).length < 8) { setErr({ pw: 'Eight characters at least' }); return; }
      setBusy(true);
      window.IVDB.auth.setPassword(pw)
        .then(() => { setPw(''); go('login'); })
        .catch((e) => { setBusy(false); setErr({ pw: e.message }); });
      return;
    }
    if (view === 'picture') { go('setup'); return; }
    if (view === 'setup') { finish(); return; }
    if (view === 'forgot') {
      if (!emailOk(email)) { setErr({ email: 'That address looks incomplete' }); return; }
      setBusy(true);
      if (ONLINE()) {
        /* The answer is the same whether or not the address has an account —
           this screen must not become a way to ask which addresses exist. */
        window.IVDB.auth.resetPassword(email).catch(() => {}).then(() => { setCode(''); go('sent'); });
        return;
      }
      setTimeout(() => go('sent'), 520);
      return;
    }
  };

  const pwField = (label) => (
    <Input
      id="auth-pw"
      label={label}
      type={showPw ? 'text' : 'password'}
      autoComplete={view === 'login' ? 'current-password' : 'new-password'}
      value={pw}
      error={err.pw}
      onChange={(e) => { setPw(e.target.value); if (err.pw) setErr({}); }}
      suffix={
        <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'} style={{ padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-muted)' }}>
          {showPw ? 'Hide' : 'Show'}
        </button>
      }
    />
  );

  let body = null;
  if (view === 'login') {
    body = (
      <React.Fragment>
        <AuthHead title="Welcome back" sub="Sign in to your desk." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <GoogleButton onError={(m) => setErr({ google: m })} />
          {err.google ? <span role="alert" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--danger)', textWrap: 'pretty' }}>{err.google}</span> : null}
          <Input id="auth-email" label="Email address" type="email" autoComplete="email" placeholder="you@studio.com" value={email} error={err.email} onChange={(e) => { setEmail(e.target.value); if (err.email) setErr({}); }} />
          {pwField('Password')}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Checkbox id="auth-stay" checked={stay} onChange={setStay} label="Stay signed in" />
            <Quiet onClick={() => go('forgot')}>Forgot password?</Quiet>
          </div>
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Opening your desk…' : 'Log in'}</Button>
        </div>
        <AuthFoot stack>
          <span>New to Involets?</span>
          <Button type="button" variant="secondary" fullWidth size="lg" onClick={() => go('signup')}>Create an account</Button>
        </AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'signup') {
    body = (
      <React.Fragment>
        <div style={{ ...eyebrowCss, marginBottom: 8 }}>Step 1 of 4</div>
        <AuthHead title="Create your desk" sub="Time tracking and invoicing for freelancers and small companies." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <GoogleButton onError={(m) => setErr({ google: m })} />
          {err.google ? <span role="alert" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--danger)', textWrap: 'pretty' }}>{err.google}</span> : null}
          <Input id="auth-name" label="Your name" hint="This is the name your clients see on an invoice" autoComplete="name" placeholder="Mira Alvarez" value={name} error={err.name} onChange={(e) => { setName(e.target.value); if (err.name) setErr({}); }} />
          <Input id="auth-email" label="Email address" type="email" autoComplete="email" placeholder="you@studio.com" value={email} error={err.email} onChange={(e) => { setEmail(e.target.value); if (err.email) setErr({}); }} />
          <div>
            {pwField('Password')}
            <Strength pw={pw} />
          </div>
          <p style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
            By creating an account you agree to our <a href="#terms" style={{ color: 'var(--accent)' }}>terms of service</a> and <a href="#privacy" style={{ color: 'var(--accent)' }}>privacy policy</a>.
          </p>
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</Button>
        </div>
        <AuthFoot stack>
          <span>Already have an account?</span>
          <Button type="button" variant="secondary" fullWidth size="lg" onClick={() => go('login')}>Log in</Button>
        </AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'verify') {
    body = (
      <React.Fragment>
        <div style={{ ...eyebrowCss, marginBottom: 8 }}>Step 2 of 4</div>
        <AuthHead
          title="Check your inbox"
          sub={'We sent a link and a ' + CODE_LEN() + '-digit code to ' + (email || 'your address') + '. Either one works.'}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <CodeRow value={code} onChange={(v) => { setCode(v); if (err.code) setErr({}); }} invalid={!!err.code} length={CODE_LEN()} />
          {err.code ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--danger)' }}>{err.code}</span> : null}
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Checking…' : 'Verify email'}</Button>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
            {resent ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}><Icon name="check" size={13} />Sent again just now</span>
            ) : (
              <React.Fragment><span>Nothing arrived?</span><Quiet onClick={() => {
                setResent(true);
                if (ONLINE()) window.IVDB.auth.resend(email, 'signup').catch((e) => { setResent(false); setErr({ code: e.message }); });
              }}>Send it again</Quiet></React.Fragment>
            )}
          </div>
        </div>
        <AuthFoot><Quiet onClick={() => go('signup')}>Use a different email</Quiet></AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'gate') {
    const pending = window.IVACC ? window.IVACC.pendingVerification(email) : null;
    body = (
      <React.Fragment>
        <AuthHead
          title={confirmed ? 'That address is confirmed' : 'Confirm your email to sign in'}
          sub={confirmed
            ? 'Your desk is ready. Sign in with your password.'
            : 'We can\u2019t open a desk for ' + (email || 'that address') + ' until you confirm it.'}
        />
        {confirmed ? (
          <Button type="button" fullWidth size="lg" onClick={() => go('login')}>Log in</Button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* The message as it was sent. Nothing leaves this browser, so the
                inbox is shown here rather than implied. */}
            <div style={{ padding: '14px 15px 15px', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 10, marginBottom: 11, borderBottom: '1px solid var(--border-hairline)' }}>
                <Icon name="mail" size={14} color="var(--text-muted)" />
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {pending ? pending.subject : 'Confirm your email address'}
                </span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>Involets</span>
              </div>
              {(pending ? pending.lines : ['Confirm this address is yours and your desk is ready.']).map((l) => (
                <p key={l} style={{ margin: '0 0 8px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{l}</p>
              ))}
              <Button
                type="button"
                size="sm"
                iconLeft="circle-check"
                onClick={() => { if (window.IVACC) window.IVACC.markVerified(email); setConfirmed(true); }}
              >
                Verify my email
              </Button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
              {resent ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}><Icon name="check" size={13} />Sent again just now</span>
              ) : (
                <React.Fragment>
                  <span>Nothing arrived?</span>
                  <Quiet onClick={() => { if (window.IVACC) window.IVACC.sendVerification(email); setResent(true); }}>Send the link again</Quiet>
                </React.Fragment>
              )}
            </div>
          </div>
        )}
        <AuthFoot><Quiet onClick={() => go('login')}>Use a different address</Quiet></AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'picture') {
    const AV = window.IVAV;
    body = (
      <React.Fragment>
        <div style={{ ...eyebrowCss, marginBottom: 8 }}>Step 3 of 4</div>
        <AuthHead title="Pick a picture" sub="Only you see it. It sits on your desk, not on your invoices." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            {AV ? <AV.UserAvatar round id={avatar} photo={avatarPhoto} size={64} /> : null}
            <div style={{ flex: '1 1 200px', minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button type="button" variant="secondary" size="sm" iconLeft="upload" onClick={() => photoInput.current && photoInput.current.click()}>
                  {avatarPhoto ? 'Choose another' : 'Upload a photo'}
                </Button>
                {avatarPhoto ? <Button type="button" variant="ghost" size="sm" onClick={() => setAvatarPhoto('')}>Remove</Button> : null}
              </div>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                Square JPG or PNG, at least 240px. If you upload a photo, we use it instead of the pictures below.
              </div>
            </div>
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              aria-label="Upload a profile photo"
              onChange={(e) => takePhoto(e.target.files && e.target.files[0])}
              style={{ display: 'none' }}
            />
          </div>

          {AV ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))', gap: 10 }}>
              {AV.LIST.map((a) => {
                const on = !avatarPhoto && a.id === avatar;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => { setAvatar(a.id); setAvatarPhoto(''); }}
                    aria-pressed={on}
                    aria-label={'Picture ' + a.n}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4,
                      background: on ? 'var(--accent-surface)' : 'transparent',
                      border: '1.5px solid ' + (on ? 'var(--accent)' : 'transparent'),
                      borderRadius: 'var(--radius-md)', cursor: 'pointer',
                      transition: 'background var(--dur-fast) var(--ease-standard), border-color var(--dur-fast) var(--ease-standard)',
                    }}
                  >
                    <AV.UserAvatar round id={a.id} size={44} />
                  </button>
                );
              })}
            </div>
          ) : null}

          <Button type="submit" fullWidth size="lg">Continue</Button>
        </div>
      </React.Fragment>
    );
  } else if (view === 'setup') {
    const CP = window.IVCUR && window.IVCUR.CurrencyPicker;
    body = (
      <React.Fragment>
        <div style={{ ...eyebrowCss, marginBottom: 8 }}>Step 4 of 4</div>
        <AuthHead title="Money and tax" sub="The currency and tax your invoices use. You can change both later in Settings." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {CP ? <CP id="auth-cur" label="Currency" hint="We save the ISO code, so a symbol like $ never points at the wrong currency" value={cur} recent={['USD', 'EUR', 'GBP']} onChange={setCur} /> : null}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
            <Input id="auth-taxname" label="Tax name" placeholder="VAT" value={taxName} onChange={(e) => setTaxName(e.target.value)} />
            <Input id="auth-taxrate" label="Tax rate" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
          </div>
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Setting up your desk…' : 'Open my desk'}</Button>
        </div>
      </React.Fragment>
    );
  } else if (view === 'forgot') {
    body = (
      <React.Fragment>
        <AuthHead title="Reset your password" sub={'We\u2019ll email you a one-time link that signs you in.'} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input id="auth-email" label="Email address" type="email" autoComplete="email" placeholder="you@studio.com" value={email} error={err.email} onChange={(e) => { setEmail(e.target.value); if (err.email) setErr({}); }} />
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</Button>
        </div>
        <AuthFoot><Quiet onClick={() => go('login')}>Back to log in</Quiet></AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'twofa') {
    /* Asked only when the server thinks this sign-in is unusual — a device
       that has not given a code in thirty days, or a country the account has
       not been seen in — so the reason is said, and ordinary sign-ins on your
       own machines never see this screen. */
    const gate = (window.IVDB && window.IVDB.needs2fa) || {};
    const why = gate.reason === 'new country'
      ? 'You\u2019re signing in from somewhere new' + (gate.place ? ' (' + gate.place + ')' : '') + '.'
      : 'You haven\u2019t used this device with your account lately.';
    body = (
      <React.Fragment>
        <AuthHead title="Enter your code" sub={why + ' Open your authenticator app and type the six digits for Involets.'} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <CodeRow value={code} onChange={(v) => { setCode(v); if (err.code) setErr({}); }} invalid={!!err.code} length={6} />
          {err.code ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--danger)' }}>{err.code}</span> : null}
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</Button>
        </div>
        <AuthFoot>
          <Quiet onClick={() => { setCode(''); go('recover'); }}>Lost your phone?</Quiet>
          <Quiet onClick={() => { window.IVDB.auth.signOut().then(() => { setCode(''); go('login'); }); }}>Sign out</Quiet>
        </AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'recover') {
    body = (
      <React.Fragment>
        <AuthHead title="Use a recovery code" sub="Type one of the ten codes you saved when you turned on two-factor. Each one works once, and you set up your authenticator again right after." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input id="auth-recovery" label="Recovery code" autoComplete="one-time-code" placeholder="XXXXX-XXXXX" value={code} error={err.code} onChange={(e) => { setCode(e.target.value.toUpperCase()); if (err.code) setErr({}); }} />
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Checking…' : 'Use this code'}</Button>
        </div>
        <AuthFoot><Quiet onClick={() => { setCode(''); go('twofa'); }}>Back to the six-digit code</Quiet></AuthFoot>
      </React.Fragment>
    );
  } else if (view === 'newpassword') {
    /* Reached two ways: clicking the link in the email, which hands back a
       recovery session, or typing the code on the screen before this one.
       Either way the session is good for exactly this. */
    body = (
      <React.Fragment>
        <AuthHead title="Choose a new password" sub="This replaces the old one everywhere. You stay signed in on this desk." />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {pwField('New password')}
          <Button type="submit" fullWidth size="lg" disabled={busy}>{busy ? 'Saving…' : 'Save the password'}</Button>
        </div>
        <AuthFoot><Quiet onClick={() => { setPw(''); go('login'); }}>Back to log in</Quiet></AuthFoot>
      </React.Fragment>
    );
  } else {
    body = (
      <React.Fragment>
        <AuthHead
          title="Check your inbox"
          sub={'We sent a link and a ' + CODE_LEN() + '-digit code to ' + (email || 'your address') + '. Use either one within the hour. Each works once.'}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* The code is here because the link does not always survive the
              journey: corporate mail scanners follow every URL in an incoming
              message, which spends a one-time token before anybody has read
              the email. The code is the way through when that happens. */}
          {ONLINE() ? (
            <React.Fragment>
              <CodeRow value={code} onChange={(v) => { setCode(v); if (err.code) setErr({}); }} invalid={!!err.code} length={CODE_LEN()} />
              {err.code ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--danger)' }}>{err.code}</span> : null}
            </React.Fragment>
          ) : null}
          <Button type="submit" fullWidth size="lg" disabled={busy}>
            {busy ? 'Checking…' : (code ? 'Choose a new password' : 'Back to log in')}
          </Button>
        </div>
      </React.Fragment>
    );
  }

  /* Each view is a different length — login is short, sign-up carries a
     strength meter and a terms line — so the window is told what this one
     needs rather than holding one height that fits the tallest. */
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!ref.current || !onHeight) return undefined;
    const report = () => onHeight(ref.current.offsetHeight);
    report();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(report);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [view]);

  return (
    <form ref={ref} onSubmit={submit} aria-label={view === 'signup' || view === 'verify' || view === 'picture' || view === 'setup' ? 'Create an Involets account' : 'Sign in to Involets'} style={{ padding: '22px 28px 24px' }}>
      {body}
    </form>
  );
}

/* --------------------------------------------------------- the marketing ---
   A document in a window. It scrolls inside its own frame the way every
   Involets screen does, so reading the page and using the app are the same
   gesture.

   The page is set as full-bleed bands rather than one column on white: the
   tint changes where the subject changes, which is what tells you a new
   section has started without a rule to announce it. Two grounds and paper,
   no more — the app must stay quiet even when it is selling itself. */
/* ------------------------------------------------------- feature shots ---
   A screenshot that is not a screenshot.

   The six cards used to be words about the product. A picture would say more,
   and the honest way to get one here is not to photograph the app and paste a
   PNG: that is a file to keep, a file to re-cut every time a screen changes,
   and a file that is a lie the day after it stops matching. The app is already
   on this page — the demo windows render the real screens against the real
   seed — so the card shows the SCREEN, scaled down, running on the same eight
   projects and five clients the live demo uses. It cannot go stale, because
   there is nothing to go stale.

   Rendered at a fixed logical size and scaled to the card, so every card
   frames the same amount of screen whatever the column width turns out to be.
   Inert: pointer-events off, every handler a no-op, aria-hidden so a screen
   reader is not walked through an entire application inside a marketing card
   whose text says the same thing in one line.

   Mounted only when it is nearly in view. Six live screens built during the
   first paint is a bill the hero should not pay, and most visitors never
   scroll this far. */
const SHOT_W = 1040;
const SHOT_H = 660;
const SHOT_H_CSS = 168;

function Shot({ app, tint }) {
  const S = window.IVS;
  const Screen = S && S[DEMO_SCREEN[app]];
  const box = React.useRef(null);
  const [width, setWidth] = React.useState(0);
  const [near, setNear] = React.useState(false);

  React.useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const read = () => setWidth(el.clientWidth);
    read();
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(read); ro.observe(el); }
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return () => { if (ro) ro.disconnect(); };
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: '300px' });
    io.observe(el);
    return () => { if (ro) ro.disconnect(); io.disconnect(); };
  }, []);

  const scale = width ? width / SHOT_W : 0;
  return (
    <div
      ref={box}
      aria-hidden="true"
      style={{
        position: 'relative', height: SHOT_H_CSS, flex: '0 0 auto', overflow: 'hidden',
        borderRadius: 'var(--radius-md)',
        background: 'var(--surface-paper)',
        border: '1px solid var(--edge-' + tint + ')',
        boxShadow: 'var(--highlight-soft)',
        pointerEvents: 'none', userSelect: 'none',
      }}
    >
      {near && Screen && scale ? (
        <div style={{
          position: 'absolute', left: 0, top: 0, width: SHOT_W, height: SHOT_H,
          transform: 'scale(' + scale + ')', transformOrigin: 'top left',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          background: 'var(--surface-paper)',
        }}>
          <Screen {...demoProps(null)} />
        </div>
      ) : null}
    </div>
  );
}

function Band({ tint, wash, children, last }) {
  return (
    <section
      style={{
        position: 'relative',
        background: tint ? 'var(--paper-' + tint + ')' : 'transparent',
        borderTop: tint ? '1px solid var(--edge-' + tint + ')' : 'none',
        borderBottom: tint && !last ? '1px solid var(--edge-' + tint + ')' : 'none',
      }}
    >
      {wash ? (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute', inset: 0, pointerEvents: 'none',
            background: 'radial-gradient(90% 80% at 12% 0%, var(--paper-lavender) 0%, rgba(0,0,0,0) 62%), radial-gradient(70% 70% at 96% 8%, var(--paper-sky) 0%, rgba(0,0,0,0) 58%)',
            opacity: 0.85,
          }}
        />
      ) : null}
      <div style={{ position: 'relative', maxWidth: 700, margin: '0 auto', padding: '34px 30px 38px' }}>
        {children}
      </div>
    </section>
  );
}

function WelcomeBody({ onSignup, onLogin, onDemo }) {
  return (
    <div>
      <Band tint="cream" wash>
        <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}>
          {window.IVC && window.IVC.Wordmark ? <window.IVC.Wordmark height={26} /> : null}
        </span>
        <h1 style={{ margin: '20px 0 0', fontFamily: 'var(--font-serif)', fontSize: 'clamp(30px, 4.4vw, 44px)', lineHeight: 1.06, letterSpacing: '-0.022em', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', textWrap: 'pretty' }}>
          {HERO.headline[0]}<br />{HERO.headline[1]}
        </h1>
        <p style={{ margin: '16px 0 0', fontFamily: 'var(--font-sans)', fontSize: 17, lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty', maxWidth: 520 }}>{HERO.sub}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 24 }}>
          <Button size="lg" iconRight="arrow-right" onClick={onSignup}>Sign up</Button>
          <Button size="lg" variant="secondary" onClick={onLogin}>Log in</Button>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 18 }}>
          {HERO.marks.map(([ic, t]) => (
            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              <Icon name={ic} size={14} color="var(--text-faint)" />{t}
            </span>
          ))}
        </div>

        {/* the dock below is the demo, so the page points at it rather than
            carrying a second copy of the app inside itself */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 26, padding: '14px 16px', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
          <span style={{ flex: 1, minWidth: 210 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>The dock at the bottom is live</span>
            <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Open any app and use it with sample data.</span>
          </span>
          <Button size="sm" variant="secondary" iconLeft="clock" onClick={() => onDemo('time')}>Open the timesheet</Button>
        </div>
      </Band>

      <Band>
        <SectionHead
          eyebrow="What is in it"
          title="What Involets does"
          sub="What a freelancer or a small company needs to bill clients, without the extras an accounting department would want."
        />
        {/* Wider than it was: a card carrying a picture of a screen needs the
            width to frame one, so two columns where there were three. */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(292px, 1fr))', gap: 12 }}>
          {FEATURES.map(([ic, t, body, tint, app]) => (
            <div
              key={t}
              style={{
                display: 'flex', flexDirection: 'column', gap: 12, padding: 12,
                background: 'var(--paper-' + tint + ')',
                border: '1px solid var(--edge-' + tint + ')',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--highlight-soft)',
              }}
            >
              <Shot app={app} tint={tint} />
              <div style={{ display: 'flex', gap: 10, padding: '0 4px 6px' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--edge-' + tint + ')', color: 'var(--ink-' + tint + ')' }}>
                  <Icon name={ic} size={16} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{t}</span>
                  <span style={{ display: 'block', marginTop: 5, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{body}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </Band>

      <Band tint="cream">
        <SectionHead
          eyebrow="How it works"
          title="From a running timer to a paid invoice."
          sub="Four steps, three of them one click. You never type the hours in twice, export them or reconcile two tools that disagree."
        />
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
          {STEPS.map(([ic, t, body], i) => (
            <li key={t} style={{ display: 'flex', gap: 16, alignItems: 'stretch' }}>
              {/* the rail: a numbered marker and the line to the next step */}
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: '0 0 auto', width: 38 }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, flex: '0 0 auto', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', border: '1px solid var(--edge-cream)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)', fontFamily: 'var(--font-serif)', fontSize: 17, fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>
                  {i + 1}
                </span>
                {i < STEPS.length - 1 ? (
                  <span aria-hidden="true" style={{ flex: 1, width: 1, minHeight: 18, background: 'var(--edge-cream)' }} />
                ) : null}
              </span>
              <span style={{ flex: 1, minWidth: 0, paddingBottom: i < STEPS.length - 1 ? 22 : 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 38 }}>
                  <Icon name={ic} size={15} color="var(--text-muted)" />
                  <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{t}</span>
                </span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty', maxWidth: 480 }}>{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </Band>

      <Band>
        <SectionHead
          eyebrow="Why it exists"
          title="Built for people who work for themselves, and the few they work with."
          sub="Most invoicing software is made for big companies and sold to you with the company parts switched off. Involets has no"
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {NOT.map((t) => (
            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 11px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              <Icon name="x" size={12} color="var(--text-faint)" />
              <span style={{ textDecoration: 'line-through', textDecorationColor: 'var(--text-faint)' }}>{t}</span>
            </span>
          ))}
        </div>
      </Band>

      <Band tint="sage" last>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-xl)', lineHeight: 1, color: 'var(--text-title)' }}>Free</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', color: 'var(--text-secondary)' }}>for personal use</span>
          <span style={{ flex: 1 }} />
          {/* On the sage band the success badge would be painting sage on sage —
             its own surface colour — so it takes a paper ground, the way the
             feature tiles put their icon on paper inside the tint. */}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 28, padding: '0 12px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', border: '1px solid var(--edge-sage)', boxShadow: 'var(--highlight-soft)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--ink-sage)' }}>
            <Icon name="check" size={13} />No card
          </span>
        </div>
        <p style={{ margin: '16px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty', maxWidth: 520 }}>
          Everything Involets does is free when you work on your own. The Company plan adds a shared space for up to 30 people, at $6 a month or $60 a year for the whole company.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
          <Button size="lg" iconRight="arrow-right" onClick={onSignup}>Sign up</Button>
          <Button size="lg" variant="secondary" onClick={onLogin}>Log in</Button>
        </div>
      </Band>
    </div>
  );
}

/* -------------------------------------------------------------- the demo ---
   The product's own screens, with every navigation handler inert. A demo that
   navigates away from itself is not a demo of the screen you opened. */
const noop = () => {};
/* Inert: they only change what the open screen is showing. */
const DEMO_INERT = { onToast: noop, onConfirm: noop, onBack: noop, onRowMenu: noop, onProjectMenu: noop };
/* Every one of these is an offer to do something to somebody's data. */
const DEMO_LOCKED = [
  'onView', 'onOpenProject', 'onOpenInvoice', 'onOpenClient', 'onOpenInNewWindow',
  'onNewProject', 'onNewClient', 'onEditClient', 'onCreateInvoice', 'onPreview',
  'onCreated', 'onExport', 'onArchive', 'onRestore', 'onDelete', 'onPurge',
  'onNewFirst', 'onToggleRunning', 'onResumeEntry', 'onOpenSheet', 'onStartTimer',
  'onAddTime', 'onCurrency', 'onGetExtension', 'onGetMac', 'onGetIos',
];
const demoProps = (onLocked) => {
  const p = Object.assign({}, DEMO_INERT, {
    running: true, timerMinutes: 137, projectState: { archived: [], deleted: [] },
  });
  DEMO_LOCKED.forEach((k) => { p[k] = () => onLocked && onLocked(); });
  return p;
};
const DEMO_SCREEN = {
  dashboard: 'DashboardScreen', time: 'TimeScreen', projects: 'ProjectsScreen',
  clients: 'ClientsScreen', invoices: 'InvoicesScreen', reports: 'ReportsScreen',
  appstore: 'AppStoreScreen',
};
/* The store takes its own contract — an install state per app and a context to
   read from — so it is browsable here without anything actually installing. */
/* The same host contract a signed-in app receives, minus consequence: every
   app's page renders a live preview of itself, so a partial context (one that
   carries `IV` alone) takes the whole desk down the moment a preview reads
   `ctx.projects`. */
const demoCtx = () => ({
  get projects() { return (window.IV && window.IV.projects) || []; },
  get clients() { return (window.IV && window.IV.clients) || []; },
  get invoices() { return (window.IV && window.IV.invoices) || []; },
  currency: (window.IV && window.IV.business && window.IV.business.currency) || '$',
  today: '2026-09-09',
  now: new Date(2026, 8, 9, 14, 20, 0).getTime(),
  openClient: noop, openProject: noop, openInvoice: noop, newInvoice: noop,
  toast: noop, open: noop, toggleTimer: noop,
  running: true, minutes: 137,
  get IV() { return window.IV; },
});
const STORE_PROPS = {
  online: true, installing: null,
  /* 'locked' renders no install control at all — there is no desk to install
     onto yet. Every app's own page still opens. */
  stateOf: () => ({ phase: 'locked' }),
  dataFor: () => undefined,
  onInstall: noop, onUpdate: noop, onRetry: noop, onDismissFailure: noop,
  onOpen: noop, onUninstall: undefined,
};

function DemoBody({ app, onSignup, onLocked }) {
  const S = window.IVS;
  const Screen = S && S[DEMO_SCREEN[app]];
  /* Which app's page the store is showing — its own state, so browsing the
     store in the demo works exactly as it does signed in. */
  const [storeView, setStoreView] = React.useState(null);
  const extra = app === 'appstore'
    ? Object.assign({}, STORE_PROPS, { ctx: demoCtx(), view: storeView, onView: setStoreView })
    : null;
  return (
    <React.Fragment>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: '0 0 auto', padding: '8px 14px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)' }}>
        <Icon name="eye" size={14} color="var(--ink-butter)" />
        <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
          Sample data. Nothing here is saved.
        </span>
        <Button size="sm" onClick={onSignup}>Sign up</Button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {Screen ? <Screen {...demoProps(onLocked)} {...(extra || {})} /> : null}
      </div>
    </React.Fragment>
  );
}

/* ------------------------------------------------------------- widgets ---
   Chromeless cards on the wallpaper, exactly as on the signed-in desk — and
   the timer one actually runs, because a still picture of a timer is the one
   thing that cannot demonstrate a timer. */
/* Every widget on this desk is the desk's own DesktopWidget2 — so it drags,
   snaps to the same 24px grid, pins above windows and carries the same ⋯
   menu. Only the bodies below are local. */
function Widget({ id, title, icon, tint, pos, bounds, z, pinned, onPin, onMove, onMenu, actions, onHeight, note = true, children }) {
  const C = window.IVC;
  const ro = React.useRef(null);
  /* The widget itself is absolutely positioned, so the wrapper has no height
     of its own — the child is what gets measured. */
  const attach = React.useCallback((el) => {
    if (ro.current) { ro.current.disconnect(); ro.current = null; }
    const box = el && (el.firstElementChild || el);
    if (!box || !onHeight) return;
    onHeight(box.offsetHeight);
    if (typeof ResizeObserver === 'undefined') return;
    ro.current = new ResizeObserver(() => onHeight(box.offsetHeight));
    /* border-box, not the default content-box: offsetHeight is what the stack
       below is spaced from, and that includes padding and borders. */
    try { ro.current.observe(box, { box: 'border-box' }); } catch (e) { ro.current.observe(box); }
  }, []);
  if (!C || !C.DesktopWidget2) return null;
  return (
    <div ref={attach} data-widget={id}>
      <C.DesktopWidget2
        title={title}
        icon={icon}
        tint={tint}
        pos={pos}
        width={226}
        grid={24}
        bounds={bounds}
        zIndex={z}
        pinned={pinned}
        onPin={onPin}
        onMove={onMove}
        onMenu={onMenu}
        actions={actions}
      >
        {children}
        {/* Nothing on this desk is anybody's real work — say so on the widget
            rather than leaving the figures to be taken at face value. */}
        {note ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 10, paddingTop: 9, borderTop: '1px solid rgb(var(--shadow-ink) / .08)', fontFamily: 'var(--font-sans)', fontSize: 12, letterSpacing: '0.01em', color: 'currentColor' }}>
            <Icon name="info" size={12} />Sample data
          </span>
        ) : null}
      </C.DesktopWidget2>
    </div>
  );
}

function TimerWidget({ onSignup, frame }) {
  const [mins, setMins] = React.useState(137);
  const [run, setRun] = React.useState(true);
  React.useEffect(() => {
    if (!run) return undefined;
    const t = setInterval(() => setMins((m) => Math.min(720, m + 1)), 5000);
    return () => clearInterval(t);
  }, [run]);
  return (
    <Widget {...frame} note={false} title={run ? 'Tracking' : 'Paused'} icon="clock" tint="lavender">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="iv-timer" style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 30, fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em', color: 'var(--text-title)' }}>
            {Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0')}
          </span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Website Rewrite
          </span>
        </span>
        <TimerButton running={run} size="md" onClick={() => setRun(!run)} label={run ? 'Stop timer' : 'Start timer'} />
      </div>
      <Button size="sm" variant="ghost" fullWidth iconLeft="plus" style={{ marginTop: 10 }} onClick={onSignup}>Track your own</Button>
    </Widget>
  );
}

function WeekWidget({ frame }) {
  const days = [['M', 318], ['T', 262], ['W', 401], ['T', 137], ['F', 0], ['S', 0], ['S', 0]];
  const peak = 401;
  const total = days.reduce((a, d) => a + d[1], 0);
  return (
    <Widget {...frame} title="This week" icon="chart-no-axes-column" tint="sky">
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 50 }}>
        {days.map(([d, m], i) => (
          <span key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
            {/* black on the widget's blue: a blue bar disappears into it */}
            <span style={{ width: '100%', height: Math.max(3, Math.round((m / peak) * 40)), borderRadius: 3, background: m ? 'var(--p-black)' : 'rgb(0 0 0 / .1)' }} />
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{d}</span>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
        <span style={eyebrowCss}>Tracked</span>
        <Duration minutes={total} size="lg" />
      </div>
    </Widget>
  );
}

function UnpaidWidget({ onDemo, frame }) {
  const rows = [['Foldwell Logistics', 2380, 'sent'], ['Palewood Press', 1800, 'overdue']];
  return (
    <Widget {...frame} title="Waiting on" icon="circle-dashed" tint="sage">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {rows.map(([who, amt, st]) => (
          <span key={who} style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{who}</span>
              <StatusIndicator status={st} size="sm" />
            </span>
            <Money amount={amt} currency="$" size="sm" />
          </span>
        ))}
      </div>
      <Button size="sm" variant="ghost" fullWidth iconLeft="file-text" style={{ marginTop: 10 }} onClick={() => onDemo('invoices')}>See invoices</Button>
    </Widget>
  );
}

/* ----------------------------------------------------------- the menu bar ---
   The signed-in bar itself: the same 38px glass strip, the same C.Wordmark at
   the left, and every item a C.BarMenu — so they hover, open, dismiss on
   Escape and outside click, and clamp their panels against the same
   data-part="menubar" ceiling every popover on the desk measures from.

   What changes is what the bar offers. There is no timer to show and no
   account to manage, so the items are the page, the demo and the two ways
   in. */
function Bar({ onNav, onDemo, onLogin, onSignup }) {
  const C = window.IVC || {};
  const APPS = (window.IVS && window.IVS.APPS) || {};
  /* One instance, for the life of the desk, as on the signed-in bar — but
     keyed to the chrome being present: memoising on [] froze whatever was
     available at the first render, which on a cold load was the fallback. */
  const logoMark = React.useMemo(
    () => <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}><C.Wordmark height={18} /></span>,
    [!!C.Wordmark]
  );
  const BM = C.BarMenu;
  const MI = C.MenuItems;
  if (!BM || !MI) return null;

  return (
    <div data-part="menubar" style={{
      position: 'relative', zIndex: 900, display: 'flex', alignItems: 'center', gap: 14,
      height: 38, padding: '0 12px 0 14px', flex: '0 0 auto',
      background: 'rgb(255 253 249 / .38)',
      backdropFilter: 'blur(26px) saturate(1.8)',
      WebkitBackdropFilter: 'blur(26px) saturate(1.8)',
      borderBottom: '1px solid var(--border-glass)',
      boxShadow: 'var(--highlight-top), var(--bar-drop, 0 .5px 0 rgb(var(--shadow-ink) / .012), 0 5px 10px -6px rgb(var(--shadow-ink) / .09))',
      fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)',
      userSelect: 'none',
    }}>
      <BM
        label={logoMark}
        panelWidth={228}
        render={(dismiss) => (
          <MI
            onClose={dismiss}
            items={[
              { id: 'top', label: 'Overview', icon: 'feather', onSelect: () => onNav('welcome') },
              { id: 'features', label: 'What is in it', icon: 'layout-dashboard', onSelect: () => onNav('features') },
              { id: 'loop', label: 'How it works', icon: 'clock', onSelect: () => onNav('loop') },
              { id: 'price', label: 'Pricing', icon: 'gift', onSelect: () => onNav('pricing') },
              { divider: true },
              { id: 'start', label: 'Sign up', icon: 'arrow-right', accent: true, onSelect: onSignup },
              { id: 'login', label: 'Log in', icon: 'log-in', onSelect: onLogin },
              { divider: true },
              { id: 'support', label: 'Support', icon: 'life-buoy', hint: 'New tab', onSelect: () => openPage('support') },
              { id: 'privacy', label: 'Privacy policy', icon: 'shield', hint: 'New tab', onSelect: () => openPage('privacy') },
              { id: 'terms', label: 'Terms of service', icon: 'scale', hint: 'New tab', onSelect: () => openPage('terms') },
            ]}
          />
        )}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
        <span aria-hidden="true" style={{ width: 1, height: 15, flex: '0 0 auto', marginRight: 10, background: 'var(--border-subtle)' }} />
        <BM
          label="Live demo"
          panelWidth={236}
          render={(dismiss) => (
            <MI
              onClose={dismiss}
              items={DEMO_APPS.map((id) => ({
                id: id,
                label: (APPS[id] && APPS[id].label) || id,
                icon: (APPS[id] && APPS[id].icon) || 'square',
                onSelect: () => onDemo(id),
              })).concat([
                { divider: true },
                { id: 'note', label: 'All of it runs on sample data', icon: 'eye', disabled: true },
              ])}
            />
          )}
        />
        <BM
          label="Pricing"
          panelWidth={244}
          render={(dismiss) => (
            <div style={{ padding: '4px 6px 6px' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 9, padding: '4px 6px 8px' }}>
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', color: 'var(--text-title)' }}>Free</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>for personal use</span>
              </div>
              <MI
                onClose={dismiss}
                items={[
                  { id: 'card', label: 'No card to start', icon: 'gift', disabled: true },
                  { id: 'team', label: 'Company: $6/mo, up to 30 people each', icon: 'building-2', disabled: true },
                  { divider: true },
                  { id: 'read', label: 'Read the detail', icon: 'arrow-down', onSelect: () => onNav('pricing') },
                  { id: 'start', label: 'Sign up', icon: 'arrow-right', accent: true, onSelect: onSignup },
                ]}
              />
            </div>
          )}
        />
      </div>

      <BM
        align="right"
        panelWidth={252}
        label={window.IVC && window.IVC.LiveClock ? <window.IVC.LiveClock /> : null}
        render={() => (
          <div style={{ padding: 12 }}>
            {C.AnalogClock ? <C.AnalogClock base={BASE_DATE} /> : null}
            {C.MiniCalendar ? (
              <React.Fragment>
                <div style={{ height: 1, background: 'var(--border-hairline)', margin: '14px 0' }} />
                <C.MiniCalendar base={BASE_DATE} minutesFor={() => 0} onOpenDay={() => onDemo('time')} />
              </React.Fragment>
            ) : null}
          </div>
        )}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- dock ----
   The desk's own dock: it names its apps, compresses rather than clipping,
   reorders by drag and carries a menu per tile. */
function DeskDock({ open, onItemMenu, activeId, order, onReorder, hidden, pages = true }) {
  const C = window.IVC;
  const APPS = (window.IVS && window.IVS.APPS) || {};
  if (!C || !C.Dock2) return null;
  const items = order.map((id) => ({
    id: id,
    label: (APPS[id] && APPS[id].label) || id,
    icon: (APPS[id] && APPS[id].icon) || 'square',
    tint: (APPS[id] && APPS[id].tint) || 'sky',
    running: activeId === id,
  })).concat(pages ? [{ divider: true }].concat(PUBLIC_PAGES.filter((p) => p.dock !== false).map((p) => ({
    id: p.id, label: p.label, icon: p.icon, tint: p.tint, fixed: true,
  }))) : []);
  return (
    <div
      data-part="dock"
      aria-hidden={hidden ? 'true' : undefined}
      style={{
        position: 'absolute', left: 0, right: 0, bottom: DOCK.bottom,
        display: 'flex', justifyContent: 'center',
        zIndex: (C.Z && C.Z.dock) || 520,
        opacity: hidden ? 0 : 1,
        pointerEvents: hidden ? 'none' : 'auto',
        transform: hidden ? 'translateY(8px)' : 'none',
        transition: 'opacity var(--dur-base) var(--ease-standard), transform var(--dur-base) var(--ease-standard)',
      }}
    >
      <C.Dock2 items={items} activeId={activeId} onOpen={open} onItemMenu={onItemMenu} onReorder={onReorder} />
    </div>
  );
}

/* ----------------------------------------------------------- the desk ----- */
/* The desk measures itself rather than reading the viewport: this desk sits
   inside a preview pane, and the fold that matters is its own width. Declared
   locally so the hook count never depends on whether the app module has
   finished loading. */
function useChrome() {
  const ready = () => (window.IVC && window.IVC.WindowFrame2 ? window.IVC : null);
  const [C, setC] = React.useState(ready);
  React.useEffect(() => {
    if (C) return undefined;
    let raf = 0;
    const look = () => {
      const now = ready();
      if (now) { setC(now); return; }
      raf = requestAnimationFrame(look);
    };
    raf = requestAnimationFrame(look);
    return () => cancelAnimationFrame(raf);
  }, [C]);
  return C;
}

function useBox() {
  const ref = React.useRef(null);
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  return [ref, box.w, box.h];
}

let SEQ = 1;

function LandingDesk({ onDone, start }) {
  const C = useChrome() || {};
  const APPS = (window.IVS && window.IVS.APPS) || {};
  const [deskRef, measuredW, measuredH] = useBox();
  const deskW = measuredW || 1280;
  const deskH = measuredH || 760;
  const wide = deskW >= FOLD;
  const roomy = deskW >= ROOMY;

  const geomFor = (kind, app, nth) => {
    const railL = wide ? 274 : 18;
    const railR = railed ? 274 : (wide ? 32 : 36);
    const availW = Math.max(300, deskW - railL - railR);
    const availH = Math.max(280, deskH - 22 - DOCK_RESERVE);
    if (kind === 'auth') {
      /* titlebar plus the frame's own two 1px edges — leave those out and the
         card is two pixels short of fitting and scrolls for no reason. */
      const want = (authH || 470) + 40;
      const h = Math.min(want, Math.max(280, deskH - 10));
      return {
        x: Math.max(12, Math.round((deskW - AUTH_W) / 2)),
        y: Math.max(5, Math.round((deskH - h) / 2)),
        w: Math.min(AUTH_W, deskW - 24),
        h: h,
      };
    }
    if (kind === 'welcome') {
      const w = Math.min(760, availW);
      const h = Math.min(650, availH);
      return { x: Math.min(railL + Math.max(0, Math.round((availW - w) / 2)), Math.max(railL, deskW - w - railR)), y: 22, w: w, h: h };
    }
    const a = APPS[app] || { w: 940, h: 600 };
    const w = Math.min(a.w, availW);
    const h = Math.min(a.h, availH);
    const step = ((nth || 0) % 3) * 16;
    /* The cascade offsets within the gutter it was given, never past it: a
       window already as wide as the desk allows has nowhere to step to. */
    const gutter = railed ? 274 : (wide ? 16 : 18);
    const x = Math.min(railL + Math.max(0, Math.round((availW - w) / 2)) + step, Math.max(railL, deskW - w - gutter));
    return { x: x, y: Math.min(22 + (((nth || 0) % 3) * 14), Math.max(12, deskH - h - DOCK_RESERVE)), w: w, h: h };
  };

  /* One window on arrival: the page itself — except inside the home page's
     hero (/app?demo, see site/site.js), where the page around the frame has
     already said everything the welcome window says, so the desk opens on
     the Overview instead, and the dock keeps to the apps (the home page
     links Privacy and Terms itself). Read once: the parameter only names
     the first window. */
  const first = React.useRef((function () {
    try { return /[?&]demo(=|&|$)/.test(window.location.search) ? 'demo:dashboard' : 'welcome'; } catch (e) { return 'welcome'; }
  }())).current;
  const [wins, setWins] = React.useState(first === 'welcome'
    ? [{ id: 'welcome', kind: 'welcome', nth: 0, z: 100 }]
    : [{ id: first, kind: 'demo', app: 'dashboard', nth: 0, z: 100 }]);
  const [focus, setFocus] = React.useState(first);
  /* Only what the visitor has moved or resized. Everything else is derived. */
  const [geoms, setGeoms] = React.useState({});
  /* The page is one document, so Pricing scrolls to its foot rather than
     opening a second window that says the same thing. */
  const pageRef = React.useRef(null);
  /* Widgets are furniture: where they were put is state, and so is whether
     they were pinned above the windows. */
  const [widgetPos, setWidgetPos] = React.useState({});
  const [onTop, setOnTop] = React.useState({});
  const [widgetH, setWidgetH] = React.useState({});
  /* Where a widget sits if it has not been dragged: one column, one constant
     gap, each start measured from the one above rather than from a declared
     height that goes stale the moment a body changes. */
  const railed = deskW >= RAIL_MIN;
  const homeFor = (id) => {
    if (WIDGET_RAIL.indexOf(id) !== -1) {
      return { x: Math.max(WIDGET_LEFT, deskW - 226 - WIDGET_LEFT), y: WIDGET_TOP };
    }
    let y = WIDGET_TOP;
    for (let i = 0; i < WIDGET_ORDER.length; i += 1) {
      if (WIDGET_ORDER[i] === id) break;
      y += (widgetH[WIDGET_ORDER[i]] || WIDGET_EST) + WIDGET_GAP;
    }
    return { x: WIDGET_LEFT, y: y };
  };
  const reportH = (id) => (h) => setWidgetH((p) => (Math.abs((p[id] || 0) - h) > 1 ? Object.assign({}, p, { [id]: h }) : p));
  const showWidget = (id) => {
    if (widgetPos[id]) return true;
    if (WIDGET_RAIL.indexOf(id) !== -1 && !railed) return false;
    return homeFor(id).y + (widgetH[id] || WIDGET_EST) <= deskH - DOCK_RESERVE;
  };
  /* What the auth card says it needs, so its window has no dead space under
     the last button. */
  const [authH, setAuthH] = React.useState(0);
  const [dockOrder, setDockOrder] = React.useState(DEMO_APPS);
  const [menu, setMenu] = React.useState(null);
  const toLocal = (pt) => {
    const r = deskRef.current ? deskRef.current.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: pt.x - r.left, y: pt.y - r.top };
  };
  const openMenu = (pt, spec) => setMenu(Object.assign({}, spec, toLocal(pt)));
  const widgetFrame = (id, label) => ({
    id: id,
    onHeight: reportH(id),
    pos: widgetPos[id] || homeFor(id),
    bounds: { w: deskW, h: deskH },
    z: onTop[id] ? ((C.Z && C.Z.widgetPinned) || 300) : ((C.Z && C.Z.widget) || 20),
    pinned: !!onTop[id],
    onPin: () => setOnTop((p) => Object.assign({}, p, { [id]: !p[id] })),
    onMove: (pos) => setWidgetPos((p) => Object.assign({}, p, { [id]: pos })),
    onMenu: (pt) => openMenu(pt, { title: label, items: [
      { id: 'top', label: onTop[id] ? 'Stop keeping on top' : 'Always on top', icon: 'pin', onSelect: () => setOnTop((p) => Object.assign({}, p, { [id]: !p[id] })) },
      { divider: true },
      { id: 'start', label: 'Sign up', icon: 'arrow-right', accent: true, onSelect: () => openAuth('signup') },
    ] }),
  });

  const raise = (id) => {
    setFocus(id);
    setWins((p) => p.map((w) => (w.id === id ? Object.assign({}, w, { z: 100 + (SEQ += 1) }) : w)));
  };
  const close = (id) => {
    setWins((p) => p.filter((w) => w.id !== id));
  };
  const openWin = (kind, app) => {
    const id = kind === 'auth' || kind === 'welcome' ? kind : 'demo:' + app;
    setWins((p) => {
      if (p.some((w) => w.id === id)) return p.map((w) => (w.id === id ? Object.assign({}, w, { z: 100 + (SEQ += 1) }) : w));
      SEQ += 1;
      return p.concat([{ id: id, kind: kind, app: app, nth: p.length, z: 100 + SEQ }]);
    });
    setFocus(id);
  };

  const openAuth = (start) => {
    SEQ += 1;
    /* a reopened sign-in window is laid out fresh, not where it was left */
    setGeoms((g) => { const next = Object.assign({}, g); delete next.auth; return next; });
    setWins((p) => p.filter((w) => w.id !== 'auth').concat([{ id: 'auth', kind: 'auth', start: start, nth: 0, z: 100 + SEQ }]));
    setFocus('auth');
  };

  /* An account that got in by the email link is signed in but has never been
     asked the last two questions. The desk opens on the step it stopped at
     rather than showing it the marketing page it has already bought. */
  const askedForStart = React.useRef(false);
  React.useEffect(() => {
    if (!start || askedForStart.current) return;
    askedForStart.current = true;
    openAuth(start);
  }, [start]);

  const nav = (where) => {
    if (where === 'demo') { openWin('demo', 'time'); return; }
    openWin('welcome');
    if (where === 'pricing') {
      setTimeout(() => { if (pageRef.current) pageRef.current.scrollTop = pageRef.current.scrollHeight; }, 80);
    }
  };

  /* Inside the home page's hero (/app?demo) the desk stands on Bliss MLS 1,
     at its 4K cut: the demo is a 1440px desk drawn smaller, so the 6K one
     would be weight nobody sees. */
  const baseWall = (window.IVS && window.IVS.defaultWall) || null;
  const bliss = ((window.IVS && window.IVS.WALLPAPERS) || []).filter((w) => w.id === 'bliss-mls-1')[0] || baseWall;
  const wall = bliss && IN_HERO ? Object.assign({}, bliss, { cuts: null, src: 'app/wallpapers/bliss-mls-1-4k.jpg' }) : baseWall;
  const WL = window.IVS && window.IVS.WallLayers;

  return (
    <div
      data-part="auth-desk"
      style={Object.assign({
        position: 'relative', display: 'flex', flexDirection: 'column',
        height: '100%', minHeight: 520, overflow: 'hidden',
        background: 'var(--bg-page-deep)',
      })}
    >
      {/* The wallpaper is painted once behind the WHOLE desk, bar included. The
          bar's glass had nothing behind it to blur while the wallpaper lived in
          the sibling below it, which is exactly why it read as a flat colour.
          Windows stay confined to the desk child, so they still cannot slide
          under the bar. */}
      {WL && wall ? (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <WL w={wall} />
        </div>
      ) : null}

      <Bar onNav={nav} onDemo={(a) => openWin('demo', a)} onLogin={() => openAuth('login')} onSignup={() => openAuth('signup')} />

      <div ref={deskRef} style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>

        {wide ? (
          <React.Fragment>
            {showWidget('timer') ? <TimerWidget onSignup={() => openAuth('signup')} frame={widgetFrame('timer', 'Timer')} /> : null}
            {showWidget('week') ? <WeekWidget frame={widgetFrame('week', 'This week')} /> : null}
            {showWidget('unpaid') ? <UnpaidWidget onDemo={(a) => openWin('demo', a)} frame={widgetFrame('unpaid', 'Waiting on')} /> : null}
          </React.Fragment>
        ) : null}

        {C.WindowFrame2 ? wins.map((w) => {
          const g = geoms[w.id] || geomFor(w.kind, w.app, w.nth || 0);
          const active = focus === w.id;
          const title = w.kind === 'welcome' ? 'Welcome to Involets'
            : w.kind === 'auth' ? (w.start === 'signup' ? 'Create an account' : 'Sign in')
            : (APPS[w.app] && APPS[w.app].label) || w.app;
          return (
            <div key={w.id} data-win={w.id}>
              <C.WindowFrame2
                title={title}
                icon={w.kind === 'welcome' ? 'feather' : w.kind === 'auth' ? 'lock' : (APPS[w.app] && APPS[w.app].icon)}
                app={w.kind === 'demo' ? w.app : undefined}
                geom={g}
                bounds={{ w: deskW, h: deskH }}
                minWidth={w.kind === 'auth' ? 320 : 420}
                minHeight={280}
                bottomInset={DOCK_RESERVE}
                active={active}
                zIndex={w.z}
                resizable={roomy}
                onFocus={() => raise(w.id)}
                closable={w.kind !== 'welcome'}
                onClose={w.kind === 'welcome' ? undefined : () => close(w.id)}
                onGeom={(patch) => setGeoms((prev) => Object.assign({}, prev, { [w.id]: Object.assign({}, g, patch) }))}
                onReset={() => setGeoms((prev) => { const next = Object.assign({}, prev); delete next[w.id]; return next; })}
                onMenu={(pt) => openMenu(pt, { items: [
                  { id: 'front', label: 'Bring to front', icon: 'square-arrow-up', onSelect: () => raise(w.id) },
                  { id: 'reset', label: 'Reset the size', icon: 'rotate-ccw', onSelect: () => setGeoms((prev) => { const next = Object.assign({}, prev); delete next[w.id]; return next; }) },
                ].concat(w.kind === 'welcome' ? [] : [{ id: 'close', label: 'Close', icon: 'x', danger: true, onSelect: () => close(w.id) }]) })}
              >
                {w.kind === 'welcome' ? (
                  <div ref={pageRef} data-scroll style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
                    <WelcomeBody
                      onSignup={() => openAuth('signup')}
                      onLogin={() => openAuth('login')}
                      onDemo={(a) => openWin('demo', a)}
                    />
                  </div>
                ) : w.kind === 'auth' ? (
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                    <AuthCard start={w.start} onDone={onDone} onHeight={setAuthH} />
                  </div>
                ) : (
                  <DemoBody app={w.app} onSignup={() => openAuth('signup')} onLocked={() => openAuth('login')} />
                )}
              </C.WindowFrame2>
            </div>
          );
        }) : null}

        <DeskDock
          pages={first === 'welcome'}
          hidden={wins.some((w) => w.kind === 'auth')}
          open={(a) => (PUBLIC_PAGES.some((p) => p.id === a) ? openPage(a) : openWin('demo', a))}
          activeId={focus && focus.indexOf('demo:') === 0 ? focus.slice(5) : null}
          order={dockOrder}
          onReorder={setDockOrder}
          onItemMenu={(it, pt) => openMenu(pt, { title: it.label, items: [
            PUBLIC_PAGES.some((p) => p.id === it.id)
              ? { id: 'open', label: 'Open ' + it.label, icon: it.icon, hint: 'New tab', onSelect: () => openPage(it.id) }
              : { id: 'open', label: 'Open ' + it.label, icon: it.icon, onSelect: () => openWin('demo', it.id) },
            { divider: true },
            { id: 'start', label: 'Sign up', icon: 'arrow-right', accent: true, onSelect: () => openAuth('signup') },
          ] })}
        />
        {menu && C.ContextMenu ? <C.ContextMenu menu={menu} bounds={{ w: deskW, h: deskH }} onClose={() => setMenu(null)} /> : null}
      </div>
    </div>
  );
}

function Loader() { return null; }

/* THE SIGN-IN SCREEN. The way in is: the landing page (/), then this, then
   the desk. A signed-out visit to /app used to open a second, desk-shaped
   landing page around the login window; now it is just the sign-in card on
   the wallpaper, with the wordmark at the card's top left (a link back to
   the site). The
   desk-shaped landing page lives on only inside the home page's hero
   (/app?demo), where it is the live demo. */
function SignInScreen({ onDone, start: asked }) {
  const S = window.IVS || {};
  /* The site's "Start free" links to /app?signup; anything the app asks for
     (setup, the two-factor code) outranks it. */
  const start = asked || (/[?&]signup(=|&|$)/.test(window.location.search) ? 'signup' : undefined);
  /* Getting in plays the power-on sequence onto the desk (app.html), the
     same one a signed-in refresh plays. */
  const enter = (r) => {
    if (onDone) onDone(r);
    /* only when the desk is next: an account still owing setup or a
       two-factor code is held at this screen, and a sequence waiting for a
       desk that is not coming would sit there until its failsafe */
    const db = window.IVDB;
    const held = !!(db && ((db.auth && db.auth.needsOnboarding && db.auth.needsOnboarding()) || db.needs2fa));
    if (!held && window.IVPowerOn && window.IVPowerOn.play) window.IVPowerOn.play();
  };
  const wall = S.defaultWall;
  return (
    <div data-part="signin-screen" style={{ position: 'relative', height: '100%', minHeight: 520, overflow: 'auto', background: 'var(--bg-page-deep)', fontFamily: 'var(--font-sans)' }}>
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        {S.WallLayers && wall ? <S.WallLayers w={wall} /> : null}
      </div>
      <div style={{ position: 'relative', zIndex: 1, minHeight: '100%', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, padding: '48px 16px' }}>
        <div style={{ width: '100%', maxWidth: 420, boxSizing: 'border-box', background: 'var(--surface-card)', borderRadius: 'var(--radius-xl)', boxShadow: '0 .5px 1px rgb(0 0 0 / .03), 0 2px 6px -1px rgb(0 0 0 / .035), 0 12px 28px -9px rgb(0 0 0 / .14)', overflow: 'hidden' }}>
          {/* the wordmark sits in the card, at its top left (a link back to the site) */}
          <a href="/" aria-label="Involets home" style={{ display: 'inline-block', margin: '26px 28px 0', color: 'var(--text-title)' }}>
            <span role="img" aria-label="Involets" style={{ display: 'block', width: 112, height: 23, background: 'currentColor', WebkitMask: 'url("app/logo/involets-full.svg") left center / contain no-repeat', mask: 'url("app/logo/involets-full.svg") left center / contain no-repeat' }} />
          </a>
          {/* keyed on the step the app asks for (sign in, sign up, setup,
              the two-factor code), so a change of step reopens the card there */}
          <AuthCard key={start || 'login'} start={start} onDone={enter} />
        </div>
      </div>
    </div>
  );
}

/* What the app mounts when nobody is signed in: the sign-in screen, or the
   demo desk inside the home page's hero. Read once. */
const IN_HERO = (function () {
  try { return /[?&]demo(=|&|$)/.test(window.location.search); } catch (e) { return false; }
}());
/* /app?store: the real App Store, alone and full size, for the home page's
   App Store section (site/home.mjs). Everything works as it does signed in,
   installing included, except that nothing is kept: the installs live in
   this component and go with the page. */
const IN_STORE = (function () {
  try { return /[?&]store(=|&|$)/.test(window.location.search); } catch (e) { return false; }
}());
const STORE_STEPS = ['Preparing files\u2026', 'Setting things up\u2026', 'Making some space on your desk\u2026', 'Almost there\u2026'];
function StoreEmbed() {
  const [, setRev] = React.useState(0);
  const [view, setView] = React.useState(null);
  const [installed, setInstalled] = React.useState([]);
  const [installing, setInstalling] = React.useState(null);
  const S = window.IVS;
  const ready = !!(S && S.AppStoreScreen && window.IVADD && window.IVADD.byId);
  /* The modules arrive in parallel; wait for the two this needs. */
  React.useEffect(() => {
    if (ready) return undefined;
    const t = setInterval(() => setRev((r) => r + 1), 120);
    return () => clearInterval(t);
  }, [ready]);
  const stateOf = (id) => {
    if (installing && installing.id === id) return { phase: 'installing', pct: installing.pct, message: installing.message, mode: 'install' };
    const app = window.IVADD.byId(id);
    if (app && app.unavailable) return { phase: 'unavailable' };
    if (installed.indexOf(id) === -1 && !(app && app.bundled)) return { phase: 'available' };
    return { phase: 'installed', version: app && app.version, update: null };
  };
  const install = (app) => {
    if (installing || installed.indexOf(app.id) !== -1) return;
    const started = Date.now(), total = 1600;
    setInstalling({ id: app.id, pct: 0, message: STORE_STEPS[0] });
    const tick = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / total);
      const pct = Math.round((1 - Math.pow(1 - t, 2)) * 100);
      setInstalling({ id: app.id, pct: pct, message: STORE_STEPS[Math.min(STORE_STEPS.length - 1, Math.floor(t * STORE_STEPS.length))] });
      if (t >= 1) {
        clearInterval(tick);
        setInstalled((prev) => prev.concat([app.id]));
        setInstalling(null);
      }
    }, 120);
  };
  return (
    <div data-part="store-embed" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)' }}>
      {ready ? (
        <S.AppStoreScreen
          view={view}
          onView={setView}
          stateOf={stateOf}
          ctx={demoCtx()}
          dataFor={() => undefined}
          installing={installing ? { id: installing.id, phase: 'installing', pct: installing.pct, message: installing.message, mode: 'install' } : null}
          online
          onInstall={install}
          onOpen={(app) => setView({ id: app.id })}
          onUninstall={(app) => setInstalled((prev) => prev.filter((id) => id !== app.id))}
          onUpdate={noop}
          onRetry={noop}
          onDismissFailure={() => setInstalling(null)}
        />
      ) : null}
    </div>
  );
}

function AuthEntry(props) {
  if (IN_STORE) return <StoreEmbed />;
  return IN_HERO ? <LandingDesk {...props} /> : <SignInScreen {...props} />;
}

/* AuthDesk is the name the app mounts: the sign-in screen, or in the home
   page's hero, the demo desk. */
/* AuthCard is exported as well as the desk it normally sits in. It is a plain
   <form> with no width of its own and no window around it, so the phone build
   mounts the same one inside a phone-shaped screen: sign-in, sign-up, the
   verification code, the unconfirmed-address gate, the reset and the four
   setup steps are one flow with two frames, not two flows that have to be
   kept in step. */
window.IVAUTH = { AuthDesk: AuthEntry, LandingDesk: LandingDesk, SignInScreen: SignInScreen, AuthCard: AuthCard, Loader: Loader, strengthOf: strengthOf };
})();
