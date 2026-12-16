/* The Chrome extension.

   THE MENU BAR'S TIMER, IN THE TOOLBAR. Not a likeness of it: the popup
   mounts the desk's own IVC.TimerPanel and the desk's own IVC.TimerSheet, and
   answers them with the same handlers the menu bar does — play on a row
   resumes that sitting, play on a new project asks through the sheet, the ⋯
   and a right-click open Edit timer / Delete entry, delete asks first, Add
   time files work already done on whichever day the strip is showing, and
   the week goes back as far as the account does. Somebody who uses the desk
   has already learnt every part of it.

   What the extension adds is only what a browser needs and a desk does not:
   a way to sign in (email and password, or Connect to pick up the desk's own
   session), whose account this is and a way to log out of it, and a word when
   the connection is gone.

   The popup is also the live demonstration on /extension, where there is no
   worker behind it. Every act therefore goes to the store first — exactly as
   the desk's does — and then, when a host is given, to the host, which writes
   it to the account and fills the store again from what the server kept.

   window.IVEXT */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Button, IconButton, Icon, Badge, Duration, Input, Logo, Alert, ConfirmDialog, Toast } = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
/* The menu bar's panel is 330px wide with 12px of paper round the timer, and
   this is that panel. */
const W = 330;
/* One sitting, not one epoch — the desk's TIMER_CEILING. */
const CEILING = 720;
/* How long the popup is allowed to be while a sheet or a question is open.
   Chrome sizes the popup window to its content and never past 600px; a sheet
   is an overlay and adds no height of its own, so without this it would be
   drawn into whatever height the week happened to need. */
const TALL = 568;

/* ---------- the popup's frame ----------
   `flush` is the installed extension; without it this is the illustration of
   one on the /extension page.

   Chrome draws the toolbar popup's own window, and that window has square
   corners. A rounded card inside it does not round the window — it just
   insets the paper, leaving four corners of whatever is behind it. The frame
   belongs to Chrome there, so the app gives it up: no radius, no border, no
   shadow. On the page it stays a card, because there it genuinely is one. */
function Shell({ children, width, flush, tall }) {
  return (
    <div
      style={Object.assign(
        {
          position: 'relative',
          display: 'flex', flexDirection: 'column', width: width || W,
          minHeight: tall ? TALL : undefined,
          background: 'var(--surface-raised)', overflow: 'hidden',
          /* The sheet and the question are position: fixed, which escapes a
             card on the page. The transform makes this box their containing
             block, so they cover the popup and not the whole page. */
          transform: flush ? undefined : 'translateZ(0)',
        },
        flush ? null : {
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--highlight-soft), var(--shadow-float)',
        }
      )}
    >
      {children}
    </div>
  );
}

/* WHOSE WEEK THIS IS.
 *
 * The popup is a window onto one account. Name over address, then the
 * picture: the words answer "which account", and the address is the half of
 * it that tells two Miras apart. The whole block is the button, and behind it
 * are the two things that belong there — going to the desk, and logging out. */
function Who({ who, onSignOut, onOpen }) {
  const [open, setOpen] = React.useState(false);
  const [hot, setHot] = React.useState(false);
  const [hotItem, setHotItem] = React.useState(null);
  const ref = React.useRef(null);

  React.useEffect(() => {
    if (!open) { setHotItem(null); return undefined; }
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  if (!who || !(who.name || who.email)) return null;
  const first = String(who.name || '').trim().split(' ')[0] || String(who.email || '').split('@')[0];
  const AV = window.IVAV && window.IVAV.UserAvatar;
  let version = '';
  try { version = chrome.runtime.getManifest().version_name || ''; } catch (e) { /* the site's drawn popup has no manifest */ }

  /* Lit the way MenuItems lights a row on the desk — same accent mix, same
     radius, same coral for the one that ends something. In state, because the
     popup carries none of the desk's stylesheet to put :hover in. */
  const item = (i, icon, text, onSelect, danger) => (
    <button
      key={text}
      type="button"
      role="menuitem"
      onClick={() => { setOpen(false); if (onSelect) onSelect(); }}
      onPointerEnter={() => setHotItem(i)}
      onPointerLeave={() => setHotItem((cur) => (cur === i ? null : cur))}
      onFocus={() => setHotItem(i)}
      onBlur={() => setHotItem((cur) => (cur === i ? null : cur))}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, width: '100%',
        minHeight: 32, padding: '0 10px', border: 'none', borderRadius: 'var(--radius-xs)',
        background: hotItem === i ? 'color-mix(in oklab, var(--accent) 16%, transparent)' : 'transparent',
        textAlign: 'left',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
        color: danger ? 'var(--ink-coral)' : 'var(--text-body)',
      }}
    >
      <span style={{ display: 'flex', width: 16, flex: '0 0 auto', color: danger ? 'var(--ink-coral)' : 'var(--text-muted)' }}>
        <Icon name={icon} size={14} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>{text}</span>
    </button>
  );

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', minWidth: 0 }}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open ? 'true' : 'false'}
        aria-label={'Account: ' + (who.email || first)}
        title={who.email || first}
        onClick={() => setOpen((v) => !v)}
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
        onFocus={() => setHot(true)}
        onBlur={() => setHot(false)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0,
          padding: '3px 3px 3px 9px', border: 'none', borderRadius: 999,
          background: (hot || open) ? 'var(--surface-sunken)' : 'transparent',
          textAlign: 'right',
          transition: 'background var(--dur-fast) var(--ease-standard)',
        }}
      >
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: 0, lineHeight: 1.25 }}>
          <span style={{ maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
            {first}
          </span>
          {who.email ? (
            <span style={{ maxWidth: 170, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>
              {who.email}
            </span>
          ) : null}
        </span>
        {AV ? <AV round id={who.avatar || undefined} photo={who.photo || undefined} size={26} /> : <Icon name="user" size={16} />}
      </button>
      {open ? (
        <span
          role="menu"
          style={{
            position: 'absolute', top: 34, right: 0, zIndex: 40, width: 172, padding: 5,
            background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)',
            display: 'flex', flexDirection: 'column', gap: 1,
          }}
        >
          {item(0, 'external-link', 'Open Involets', onOpen)}
          {item(1, 'log-out', 'Log out', onSignOut, true)}
          {/* the one version every platform shares (version.json) */}
          {version ? (
            <span style={{ padding: '6px 9px 3px', borderTop: '1px solid var(--border-hairline)', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
              Version {version}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

/* WHICH SPACE (October 2026).
 *
 * The desk shows one space at a time, your own or a team's, and so does the
 * popup now: a pill under the head, drawn only when there is a team to
 * switch to, that opens the same list the desk's menu bar does (Personal,
 * then each team, a tick on the one you are in). Switching asks the worker,
 * which files new timers and entries in that space from then on. A timer
 * still running in another space is said, since Stop reaches it from here. */
function SpaceRow({ spaces, onSpace }) {
  const [open, setOpen] = React.useState(false);
  const [hot, setHot] = React.useState(null);
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); };
  }, [open]);
  const teams = (spaces && spaces.teams) || [];
  if (!teams.length) return null;
  const here = (spaces && spaces.space) || '';
  const cur = here ? teams.filter((t) => t.id === here)[0] : null;
  const mark = (t, size) => (t
    ? (t.mark
      ? <img src={t.mark} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: 4, objectFit: 'cover', flex: '0 0 auto', outline: '1px solid rgb(var(--shadow-ink) / .1)', outlineOffset: -1 }} />
      : <span style={{ display: 'grid', placeItems: 'center', width: size, height: size, borderRadius: 4, flex: '0 0 auto', background: 'var(--p-black)', color: 'var(--p-white)', fontFamily: 'var(--font-sans)', fontSize: Math.round(size * 0.55), fontWeight: 'var(--fw-medium)' }}>{String(t.name || '?').slice(0, 1).toUpperCase()}</span>)
    : <span style={{ display: 'flex', color: 'var(--text-muted)', flex: '0 0 auto' }}><Icon name="user" size={size - 2} /></span>);
  const pick = (id) => { setOpen(false); if (id !== here && onSpace) onSpace(id); };
  const row = (i, id, label, t, hint) => (
    <button key={id || 'me'} type="button" role="menuitemradio" aria-checked={id === here}
      onClick={() => pick(id)} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot((c) => (c === i ? null : c))}
      style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', minHeight: 34, padding: '0 10px', border: 'none', borderRadius: 'var(--radius-xs)', background: hot === i ? 'color-mix(in oklab, var(--accent) 16%, transparent)' : 'transparent', textAlign: 'left', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
      {mark(t, 18)}
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      {hint ? <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{hint}</span> : null}
      <span style={{ display: 'flex', width: 14, color: 'var(--text-title)' }}>{id === here ? <Icon name="check" size={14} /> : null}</span>
    </button>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px 0' }}>
      <span ref={ref} style={{ position: 'relative', display: 'inline-flex', minWidth: 0 }}>
        <button type="button" aria-haspopup="menu" aria-expanded={open ? 'true' : 'false'} aria-label={'Space: ' + (cur ? cur.name : 'Personal')}
          onClick={() => setOpen((v) => !v)}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, maxWidth: 200, height: 30, padding: '0 10px 0 7px', borderRadius: 999, border: '1px solid var(--border-subtle)', background: open ? 'var(--surface-sunken)' : 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
          {mark(cur, 18)}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cur ? cur.name : 'Personal'}</span>
          <span style={{ display: 'flex', color: 'var(--text-muted)' }}><Icon name="chevrons-up-down" size={13} /></span>
        </button>
        {open ? (
          <span role="menu" style={{ position: 'absolute', top: 36, left: 0, zIndex: 40, width: 220, padding: 5, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ padding: '4px 10px 3px', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>Spaces</span>
            {row(0, '', 'Personal', null)}
            {teams.map((t, n) => row(n + 1, t.id, t.name, t, t.active === false ? 'plan ended' : ''))}
          </span>
        ) : null}
      </span>
      {spaces.elsewhere ? (
        <span style={{ flex: 1, minWidth: 0, textAlign: 'right', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Timer running in {spaces.elsewhere.name}
        </span>
      ) : null}
    </div>
  );
}

function Head({ right, onClose, who, onSignOut, onOpenApp }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', minHeight: 48, boxSizing: 'border-box', padding: '8px 10px 8px 14px', borderBottom: '1px solid var(--border-hairline)' }}>
      <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}>
        {window.IVC && window.IVC.Wordmark
          ? <window.IVC.Wordmark height={16} />
          : <Logo variant="full" height={16} base="_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/logo/" />}
      </span>
      <span style={{ flex: 1 }} />
      {right}
      <Who who={who} onSignOut={onSignOut} onOpen={onOpenApp} />
      {onClose ? <IconButton icon="x" label="Close" variant="ghost" size="sm" onClick={onClose} /> : null}
    </div>
  );
}

/* ---------- signing in ----------
 *
 * Two doors, and either is enough. The account's email and password, which
 * the worker spends against the same sign-in the desk uses and never writes
 * down; or Connect, for somebody already signed in on the desk, which hands
 * that session over without a password at all. Creating an account and
 * resetting a password stay on the site, where the verification mail and
 * the codes already live. */
function SignIn({ onSignIn, onConnect, onOpenApp, onClose, width, flush }) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const ready = /\S+@\S+\.\S+/.test(email.trim()) && password.length > 0 && !busy;

  const submit = async (e) => {
    if (e) e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    let out = null;
    try { out = onSignIn ? await onSignIn(email.trim(), password) : { ok: true }; }
    catch (err) { out = { ok: false, error: String((err && err.message) || err) }; }
    /* On success this screen is replaced by the week, so nothing more to
       set; on failure the password is cleared and the address kept, the way
       every sign-in form that respects the person does it. */
    if (!out || !out.ok) {
      setBusy(false);
      setPassword('');
      setError((out && out.error) || 'That didn\'t work. Try again.');
    }
  };

  /* The design system's Button is always type="button", so this form has no
     default button and Enter would do nothing on its own. */
  const enter = (e) => { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); submit(); } };

  const quiet = {
    display: 'inline', padding: 0, border: 'none', background: 'transparent',
    fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--accent)',
  };

  return (
    <Shell width={width} flush={flush}>
      {/* Nobody to name here, and nowhere to log out of. */}
      <Head onClose={onClose} />
      <form onSubmit={submit} aria-label="Sign in to Involets" style={{ padding: '18px 16px 16px' }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, margin: '0 auto 10px', borderRadius: 'var(--radius-md)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', transform: 'rotate(-4deg)' }}>
          <Icon name="timer" size={18} />
        </span>
        <span style={{ display: 'block', textAlign: 'center', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Sign in to track time</span>
        <span style={{ display: 'block', margin: '5px auto 0', maxWidth: 262, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          The timer tracks against the projects on your desk.
        </span>

        {error ? <Alert tone="danger" style={{ marginTop: 14 }}>{error}</Alert> : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          <Input
            id="ext-email"
            size="sm"
            type="email"
            label="Email"
            autoComplete="username"
            /* In the toolbar the field is the first thing wanted. On the
               page it would drag the whole document up to the demo. */
            autoFocus={!!flush}
            value={email}
            disabled={busy}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={enter}
            placeholder="you@studio.com"
          />
          <Input
            id="ext-password"
            size="sm"
            type="password"
            label="Password"
            autoComplete="current-password"
            value={password}
            disabled={busy}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={enter}
          />
          <Button size="sm" fullWidth disabled={!ready} onClick={submit}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
          <span style={{ flex: 1, height: 1, background: 'var(--border-hairline)' }} />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>or</span>
          <span style={{ flex: 1, height: 1, background: 'var(--border-hairline)' }} />
        </div>

        <Button type="button" size="sm" variant="secondary" iconLeft="link" fullWidth disabled={busy} onClick={() => onConnect && onConnect()}>Connect to your desk</Button>
        <span style={{ display: 'block', marginTop: 7, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
          Already signed in on the desk? Press Connect and you won’t need a password.
        </span>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-hairline)' }}>
          <button type="button" style={quiet} onClick={() => onOpenApp && onOpenApp()}>Create an account</button>
          <button type="button" style={quiet} onClick={() => onOpenApp && onOpenApp()}>Forgot your password?</button>
        </div>
      </form>
    </Shell>
  );
}

/* ---------- the code, when a sign-in looks unusual ----------
 *
 * The same step the desk asks for (migration 0029): a device that has not
 * given a code in thirty days, or a country the account has not been seen
 * in. The account's work is refused by the database until it is answered,
 * so there is nothing behind this screen to peek at. */
function CodeStep({ reason, place, onVerify, onSignOut, onOpenApp, width, flush }) {
  const [code, setCode] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const submit = async (e) => {
    if (e) e.preventDefault();
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError('');
    const out = onVerify ? await onVerify(code) : { ok: true };
    if (!out || !out.ok) {
      setBusy(false);
      setCode('');
      setError((out && out.error) || 'That code isn\'t right.');
    }
  };
  const why = reason === 'new country'
    ? 'You\'re signing in from somewhere new' + (place ? ' (' + place + ')' : '') + '.'
    : 'This is the first time you\'ve used the extension with your account here.';
  return (
    <Shell width={width} flush={flush}>
      <Head />
      <form onSubmit={submit} aria-label="Enter your code" style={{ padding: '18px 16px 16px' }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, margin: '0 auto 10px', borderRadius: 'var(--radius-md)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', transform: 'rotate(-4deg)' }}>
          <Icon name="shield-check" size={18} />
        </span>
        <span style={{ display: 'block', textAlign: 'center', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Enter your code</span>
        <span style={{ display: 'block', margin: '5px auto 0', maxWidth: 270, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          {why} Type the six digits your authenticator app shows for Involets.
        </span>
        {error ? <Alert tone="danger" style={{ marginTop: 14 }}>{error}</Alert> : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          <Input
            id="ext-code"
            size="sm"
            label="Six-digit code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus={!!flush}
            value={code}
            disabled={busy}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); submit(); } }}
            style={{ letterSpacing: '.18em', fontVariantNumeric: 'tabular-nums' }}
          />
          <Button size="sm" fullWidth disabled={code.length !== 6 || busy} onClick={submit}>{busy ? 'Checking\u2026' : 'Continue'}</Button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)' }}>
          <button type="button" style={{ padding: 0, border: 'none', background: 'transparent', color: 'var(--accent)', font: 'inherit' }} onClick={() => onOpenApp && onOpenApp()}>Lost your phone?</button>
          <button type="button" style={{ padding: 0, border: 'none', background: 'transparent', color: 'var(--accent)', font: 'inherit' }} onClick={() => onSignOut && onSignOut()}>Sign out</button>
        </div>
      </form>
    </Shell>
  );
}

/* ---------- the popup ---------- */

/* "2h 05m" — the spelling the desk's own toasts and confirm use. */
const hmText = (m) => Math.floor(m / 60) + 'h ' + String(Math.round(m % 60)).padStart(2, '0') + 'm';

function Popup(props) {
  const { state, offline, width, flush, who, today, host, onSignIn, onConnect, onSignOut, onOpenApp, onClose, onState, twofa, onVerify2fa, spaces, onSpace } = props;
  const IV = window.IV;
  const C = window.IVC;

  /* The store is the one thing this draws from, so the popup redraws when it
     changes — a fill from the server, or an act taken here. */
  const [, setRev] = React.useState(0);
  React.useEffect(() => (IV && IV.subscribe ? IV.subscribe(() => setRev((r) => r + 1)) : undefined), [IV]);

  /* ELAPSED TIME IS DERIVED, NEVER COUNTED.
     Each running sitting has an anchor: the wall-clock moment its clock
     would have read zero. The host supplies one from the server's figure;
     anywhere else it is placed the first time the sitting is seen, from the
     minutes it already carries — which is exactly how the desk resumes a
     sitting (startClock(e.minutes)). The figure on screen is now − anchor. */
  const anchors = React.useRef({});
  /* `now` only makes the popup redraw on the tick; the figure itself reads
     the clock at render. A tick up to five seconds old, measured against an
     anchor placed a moment ago, read a minute short. */
  const [, setNow] = React.useState(Date.now());
  const now = Date.now();
  const entries = (IV && IV.entries) || [];
  const live = entries.filter((e) => e.running)[0] || null;
  if (live) {
    if (live.anchor) anchors.current[live.id] = live.anchor;
    else if (anchors.current[live.id] == null) anchors.current[live.id] = Date.now() - (live.minutes || 0) * 60000;
  }
  const running = !!live;
  const minutes = live ? Math.max(0, Math.min(CEILING, Math.floor((now - anchors.current[live.id]) / 60000))) : 0;
  React.useEffect(() => {
    if (!running) return undefined;
    /* Every second, so a minute turns over when the badge's does rather
       than up to five seconds after it. */
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  /* What the clock is on, or was last on: the desk's timerProject and
     timerWhat. The panel starts a fresh row from these. */
  const lastEntry = entries[entries.length - 1] || null;
  const [lastProject, setLastProject] = React.useState(() => ((live || lastEntry || {}).project) || '');
  const [lastWhat, setLastWhat] = React.useState(() => (live ? live.description || '' : ''));
  const timerProject = live ? live.project : lastProject;
  const timerWhat = live ? (live.description || '') : lastWhat;

  const [sheet, setSheet] = React.useState(null);
  const [confirm, setConfirm] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  React.useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const open = (which) => {
    if (onOpenApp) { onOpenApp(which); return; }
    try { window.location.href = which ? '/?app=' + encodeURIComponent(which) : '/'; } catch (e) { /* no location */ }
  };

  /* Every act goes to the store first — the desk's own handlers, so the row
     redraws at once — and then to the host. What the host answers decides
     what is left on screen: it fills the store again from the server. */
  const send = (method, arg) => {
    if (!host || !host[method]) return;
    Promise.resolve(host[method](arg)).then((out) => {
      if (out && out.ok === false) {
        setToast({ tone: 'danger', message: out.error || 'We couldn\'t save that to your account. Try again.' });
      }
    });
  };

  /* Banking the sitting on the clock, which every start and every resume
     does first: one person, one clock. The desk's store switches by marking
     the old sitting stopped, which leaves it without the minutes it reached;
     here they are written down before the next one begins. */
  const bankLive = () => {
    if (!live) return;
    IV.commitTimer(live.project, minutes, live.description || '');
    delete anchors.current[live.id];
  };

  const toggle = () => {
    if (live) {
      const p = IV.projectById(live.project);
      const kept = minutes;
      setLastProject(live.project);
      setLastWhat(live.description || '');
      bankLive();
      send('stop');
      setToast({ tone: 'success', message: hmText(kept) + ' saved to ' + ((p && p.name) || 'that project') });
      return;
    }
    /* Time is tracked against a project, and the desk refuses to start
       against nothing rather than ticking into the void. */
    let pid = timerProject;
    if (!IV.projectById(pid)) {
      if (!IV.projects.length) {
        setToast({ tone: 'neutral', message: 'You track time against a project. Create one first.' });
        open('projects');
        return;
      }
      pid = IV.projects[0].id;
    }
    IV.startTimer(pid, timerWhat);
    setLastProject(pid);
    send('start', { project: pid, description: timerWhat });
    setToast({ tone: 'success', message: 'Timer started' });
  };

  /* Play on a sitting that exists picks THAT one back up, and its clock
     carries on from the minutes it already has. */
  const resume = (e) => {
    if (!e || (live && live.id === e.id)) return;
    bankLive();
    IV.resumeEntry(e.id);
    anchors.current[e.id] = Date.now() - (e.minutes || 0) * 60000;
    setNow(Date.now());
    setLastProject(e.project);
    setLastWhat(e.description || '');
    send('start', { project: e.project, description: e.description || '', entry: e.id });
  };

  /* Editing "the timer" means editing the entry it is running against; with
     nothing running there is nothing to correct, so it starts one instead. */
  const edit = (row) => {
    const e = (row && row.target) || live;
    if (!e) { setSheet(C.timerSheetDraft({ mode: 'start', project: timerProject })); return; }
    const draft = C.timerSheetDraft({ mode: 'edit', entry: e });
    /* The running entry's own figure is the clock's, not the one it was
       filed with. */
    if (e.running) draft.minutes = minutes;
    setSheet(draft);
  };

  /* The desk's submitSheet, act for act. */
  const submitSheet = (v) => {
    const mins = C.sheetMinutes(v);
    if (C.sheetIntent(v) === 'start') {
      bankLive();
      IV.startTimer(v.project, v.description);
      setLastProject(v.project);
      setLastWhat(v.description || '');
      send('start', { project: v.project, description: v.description || '', billable: v.billable !== false });
      setToast({ tone: 'success', message: 'Timer started' });
    } else if (v.id) {
      IV.updateEntry(v.id, { project: v.project, description: v.description, date: v.date, minutes: mins, billable: v.billable });
      /* Editing the running entry's duration moves the anchor with it, so
         the clock carries on from the figure that was just typed. */
      if (v.running) {
        anchors.current[v.id] = Date.now() - mins * 60000;
        setNow(Date.now());
        setLastProject(v.project);
        setLastWhat(v.description || '');
      }
      send('saveEntry', { id: v.id, project: v.project, description: v.description || '', minutes: mins, billable: v.billable !== false, day: v.date });
      setToast({ tone: 'success', message: 'Time entry saved' });
    } else {
      IV.addEntry({ project: v.project, description: v.description, date: v.date, minutes: mins, billable: v.billable });
      send('saveEntry', { id: null, project: v.project, description: v.description || '', minutes: mins, billable: v.billable !== false, day: v.date });
      setToast({ tone: 'success', message: 'Time entry added' });
    }
    setSheet(null);
  };

  const askDelete = (e, p) => {
    const m = e.running ? minutes : (e.minutes || 0);
    setConfirm({
      title: 'Delete this time entry?',
      description: Math.floor(m / 60) + 'h ' + (m % 60) + 'm on ' + p.name + '. This can’t be undone.',
      confirmLabel: 'Delete',
      cancelLabel: 'Keep it',
      onConfirm: () => {
        IV.deleteEntry(e.id);
        delete anchors.current[e.id];
        send('deleteEntry', e.id);
        setToast({ tone: 'neutral', message: 'Time entry deleted' });
      },
    });
  };

  const phase = state === 'signedout' || state === 'loading' || state === 'twofa' ? state : 'ready';
  const off = !!offline || state === 'offline';

  if (phase === 'signedout') {
    return (
      <SignIn
        width={width}
        flush={flush}
        onClose={onClose}
        onOpenApp={() => open()}
        /* On the page there is no account to sign in to; either door just
           brings the demonstration back. */
        onSignIn={onSignIn || (() => { if (onState) onState('running'); return { ok: true }; })}
        onConnect={onConnect || (() => onState && onState('running'))}
      />
    );
  }

  if (phase === 'twofa') {
    return (
      <CodeStep
        width={width}
        flush={flush}
        reason={twofa && twofa.reason}
        place={twofa && twofa.place}
        onVerify={onVerify2fa}
        onSignOut={onSignOut}
        /* A recovery code is spent on the desk, which then walks through
           setting up a new authenticator. */
        onOpenApp={() => open()}
      />
    );
  }

  if (phase === 'loading') {
    return (
      <Shell width={width} flush={flush}>
        <Head onClose={onClose} who={who} />
        <div style={{ padding: '22px 16px', minHeight: 140, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>One moment…</div>
      </Shell>
    );
  }

  return (
    <Shell width={width} flush={flush} tall={!!sheet || !!confirm}>
      <Head
        onClose={onClose}
        who={who}
        onSignOut={onSignOut}
        onOpenApp={() => open()}
        right={off ? <Badge tone="warning" icon="cloud-off" style={{ height: 20 }}>Offline</Badge> : null}
      />

      {off ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '8px 14px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-secondary)' }}>
          <Icon name="cloud-off" size={12} />
          {running ? 'The clock keeps running and syncs when you\'re back online.' : 'We keep your starts and stops here and send them when you\'re back online.'}
        </div>
      ) : null}

      <SpaceRow spaces={spaces} onSpace={onSpace} />

      {/* The desk's panel, with the desk's padding round it. */}
      <div style={{ padding: 12 }}>
        {C && C.TimerPanel ? (
          <C.TimerPanel
            today={today}
            running={running}
            minutes={minutes}
            project={timerProject}
            what={timerWhat}
            onToggle={toggle}
            onPick={(id) => setSheet(C.timerSheetDraft({ mode: 'start', project: id }))}
            onResume={resume}
            onEdit={edit}
            onAdd={(pid, iso) => setSheet(C.timerSheetDraft({ mode: 'add', project: pid, date: iso }))}
            onOpenTime={() => open('time')}
            onNewProject={() => open('projects')}
            onDeleteEntry={askDelete}
            onWeek={(monday, offset) => { if (offset !== 0 && host && host.week) host.week(monday); }}
          />
        ) : (
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</span>
        )}
      </div>

      {toast ? (
        <div style={{ position: 'absolute', left: 10, right: 10, bottom: 10, display: 'flex', justifyContent: 'center', zIndex: 30, pointerEvents: 'none' }}>
          <span style={{ pointerEvents: 'auto', maxWidth: '100%' }}>
            <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} />
          </span>
        </div>
      ) : null}

      {/* The desk's one timer editor: start a timer, add time by hand, or
          correct an entry — same sheet, and the duration field decides. */}
      {sheet && C && C.TimerSheet ? (
        <C.TimerSheet draft={sheet} liveMinutes={minutes} onCancel={() => setSheet(null)} onSubmit={submitSheet} />
      ) : null}

      <ConfirmDialog
        open={!!confirm}
        title={confirm ? confirm.title : ''}
        description={confirm ? confirm.description : ''}
        confirmLabel={confirm ? confirm.confirmLabel : 'Delete'}
        cancelLabel={confirm ? confirm.cancelLabel : 'Keep it'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const c = confirm; setConfirm(null); if (c && c.onConfirm) c.onConfirm(); }}
      />
    </Shell>
  );
}

/* ---------- the browser, only as much as is needed ----------
   The design system's extension kit frames its popup in a small browser: a
   bar with three lights and the toolbar the popup hangs from. Same shape
   here, plus the extension's own button, because the badge on it is part of
   the design. */
function Browser({ children, badge, onToggle, open }) {
  return (
    <div style={{ width: '100%', maxWidth: 880, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-float)', background: 'var(--surface-sunken)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 42, padding: '0 12px', background: 'var(--warm-200)', borderBottom: '1px solid var(--border-subtle)' }}>
        <span style={{ display: 'flex', gap: 6 }}>
          {['coral', 'butter', 'sage'].map((t) => <span key={t} style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--mount-' + t + ')' }} />)}
        </span>
        <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, height: 26, padding: '0 12px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          <Icon name="lock" size={11} />northgateclinic.com/brief
        </span>
        {/* the extension's own button, wearing the elapsed time */}
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={!!open}
            aria-label={open ? 'Close the Involets popup' : 'Open the Involets popup'}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, padding: 0, borderRadius: 'var(--radius-sm)', background: open ? 'var(--accent-surface)' : 'var(--surface-paper)', border: '1px solid ' + (open ? 'var(--accent-edge)' : 'var(--border-subtle)'), color: 'var(--accent)', cursor: 'pointer' }}
          >
            <Icon name="clock" size={15} />
          </button>
          {badge ? (
            <span style={{ position: 'absolute', bottom: -4, right: -8, padding: '0 5px', height: 16, display: 'flex', alignItems: 'center', borderRadius: 999, background: 'var(--status-running)', color: 'var(--surface-paper)', fontSize: 11 }}>
              <Duration minutes={badge} size="sm" format="clock" tone="inherit" style={{ fontSize: 11, fontWeight: 'var(--fw-semibold)' }} />
            </span>
          ) : null}
        </span>
      </div>
      <div style={{ position: 'relative', minHeight: 580, padding: 18, background: 'var(--bg-page)' }}>
        {/* the page behind, in outline only: the popup is the subject */}
        <div style={{ maxWidth: 420, opacity: 0.55 }}>
          <div style={{ height: 13, width: '62%', borderRadius: 4, background: 'var(--border-subtle)', marginBottom: 12 }} />
          {[92, 86, 74, 88, 52].map((w, i) => (
            <div key={i} style={{ height: 8, width: w + '%', borderRadius: 4, background: 'var(--border-hairline)', marginBottom: 9 }} />
          ))}
        </div>
        <div style={{ position: 'absolute', top: 10, right: 14 }}>{children}</div>
      </div>
    </div>
  );
}

function Note({ icon, title, body }) {
  return (
    <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--surface-sunken)', color: 'var(--text-secondary)' }}>
        <Icon name={icon} size={14} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{title}</span>
        <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{body}</span>
      </span>
    </div>
  );
}

/* STATES and KEEPS_OUT went with the design review they existed for: the
   five-popup gallery under "Every state" and the list of things the popup
   will not do, spelled out as a sentence of bullet points. The page says both
   of those in prose now, and this file is carried whole into the extension —
   so what is not used here is dead weight in the popup too. */

/* What the toolbar shows: the entry on the clock, or nothing — the real
   badge is blank while nothing runs. */
function badgeMinutes() {
  const IV = window.IV;
  const live = ((IV && IV.entries) || []).filter((e) => e.running)[0];
  return live ? Math.max(1, live.minutes || 0) : null;
}

/* The preview is a picture of a 330px popup in a browser frame, and a phone is 375px wide, so
   on a narrow screen the popup ran out of its own browser frame — the
   wordmark was cut off mid-word. It is scaled to fit rather than clipped: a
   transform does not change layout height, so the height the scaled copy
   actually occupies is measured and given to the box around it, or the page
   would keep a gap the size of the unscaled one. */
function FitWidth({ min, children }) {
  const box = React.useRef(null);
  const inner = React.useRef(null);
  const [scale, setScale] = React.useState(1);
  const [height, setHeight] = React.useState(null);

  React.useEffect(() => {
    const outer = box.current;
    if (!outer) return undefined;
    const measure = () => {
      const avail = outer.clientWidth;
      const next = avail && avail < min ? avail / min : 1;
      setScale(next);
      const el = inner.current;
      if (el) setHeight(next < 1 ? el.offsetHeight * next : null);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, [min]);

  return (
    <div ref={box} style={{ width: '100%', height: height || undefined, overflow: scale < 1 ? 'hidden' : undefined }}>
      <div
        ref={inner}
        style={scale < 1
          ? { width: min, transformOrigin: 'top left', transform: 'scale(' + scale + ')' }
          : { width: '100%' }}
      >
        {children}
      </div>
    </div>
  );
}

/* A step in the install list. Numbered, because the order matters and
   because "turn on Developer mode" before "Load unpacked" is the whole
   difficulty of doing this by hand. */
function Step({ n, title, children }) {
  return (
    <li style={{ display: 'flex', gap: 14, padding: '14px 0', borderTop: n === 1 ? 'none' : '1px solid var(--border-hairline)' }}>
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, flex: '0 0 auto', borderRadius: 999,
          background: 'var(--accent-surface)', color: 'var(--accent-ink)',
          border: '1px solid var(--accent-edge)',
          fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-semibold)',
        }}
      >{n}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{title}</span>
        <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{children}</span>
      </span>
    </li>
  );
}

/* Something you are meant to type or click, set apart from the prose around
   it so chrome://extensions is not mistaken for a sentence. */
function Key({ children }) {
  return (
    <code style={{
      padding: '1px 6px', borderRadius: 'var(--radius-xs)',
      background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.92em',
      color: 'var(--text-title)', whiteSpace: 'nowrap',
    }}>{children}</code>
  );
}

/* THE PAGE SOMEBODY ARRIVES ON WANTING THE EXTENSION.
 *
 * It used to be a design review of one: a switcher labelled "Try the design",
 * the same popup drawn five times under "Every state", and a closing note
 * explaining that packaging it as an extension was still ahead — written
 * before the extension existed, and still there after it shipped, directly
 * beneath the button that downloads it.
 *
 * What a person needs here is three things: what it is, the file, and how to
 * install something that is not on the Web Store yet. The live popup stays,
 * because pressing Start on it is a better description than a paragraph. */
function Extension() {
  const [state, setState] = React.useState('running');
  const [open, setOpen] = React.useState(true);
  /* The badge follows the store, which the popup writes to. */
  const [, setRev] = React.useState(0);
  React.useEffect(() => (window.IV && window.IV.subscribe ? window.IV.subscribe(() => setRev((r) => r + 1)) : undefined), []);

  /* Everything on this page is a demonstration -- pressing Stop in the hero
     is not work. Said before the first render can reach the store, because
     the popup here is the real component writing to the real one. */
  React.useMemo(() => { if (window.IV && window.IV.demoOnly) window.IV.demoOnly(); }, []);

  /* The signed-out pages' blue, and the wash behind them, read from the
     module that owns both. Without it this page kept its own warm ground and
     the product looked like two products either side of a link. */
  const P = window.IVPAGES || {};
  const wash = P.PAGE_WASH || 'var(--accent-surface)';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: P.Panel ? '#E9F5FB' : wash, color: 'var(--text-body)' }}>
      {/* The signed-out bar every page outside the desk shares
          (IVPAGES.SiteHeader); this page's own header is the fallback for
          when that module has not arrived. */}
      {P.SiteHeader ? <P.SiteHeader page="extension" /> : (
      <header
        style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '0 22px', height: 62,
          position: 'sticky', top: 0, zIndex: 20,
          background: 'var(--surface-glass)', backdropFilter: 'blur(18px)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <a href="/" aria-label="Involets" style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-title)' }}>
          {window.IVC && window.IVC.Wordmark
            ? <window.IVC.Wordmark height={19} />
            : <Logo variant="full" height={19} base="app/logo/" />}
        </a>
        <span style={{ flex: 1 }} />
        <a href="/support" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Support</a>
        <Button size="sm" variant="secondary" iconRight="arrow-right" onClick={() => { window.location.href = '/'; }}>Open Involets</Button>
      </header>
      )}

      {(() => {
        /* the page's content, in the shared panel when there is one */
        const content = (
        <div style={{ flex: '1 0 auto', padding: '38px 22px 64px' }}>
          <div style={{ maxWidth: 1080, margin: '0 auto' }}>

            {/* ---- what it is, and the file ---- */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 40, alignItems: 'start', marginBottom: 46 }}>
              <div style={{ minWidth: 0 }}>
                <span style={Object.assign({}, label, { display: 'block', marginBottom: 8, color: 'var(--text-secondary)' })}>Involets for Chrome</span>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 'var(--fw-regular)', letterSpacing: '-0.02em', lineHeight: 1.12, color: 'var(--text-title)' }}>
                  Your timer, one click from any tab.
                </h1>
                <p style={{ margin: '14px 0 0', fontFamily: 'var(--font-subtitle)', fontSize: 'var(--fs-body-lg)', lineHeight: 1.6, color: 'var(--p-black)', textWrap: 'pretty' }}>
                  Start and stop the clock without leaving what you are doing, and see what today
                  comes to. It is the same timer as the one on your desk, with the same projects and the
                  same figures, so there is nothing new to learn and nowhere for a second set of
                  numbers to appear.
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
                  <Button iconLeft="download" onClick={() => { window.location.href = '/involets-extension.zip'; }}>
                    Download for Chrome
                  </Button>
                  <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                    Free, and works in Chrome, Edge and Brave.
                  </span>
                </div>

                <p style={{ margin: '16px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-muted)', textWrap: 'pretty' }}>
                  You will need an Involets account. Sign in with it in the popup, or press Connect
                  to pick up the desk you are already signed in to.
                </p>
              </div>

              {/* Pressing Start on this is a better description than a
                  paragraph about it would be. */}
              <div style={{ minWidth: 0 }}>
                {/* 380 is the frame with the 330px popup inside it and room to
                    breathe; under that it scales rather than clips. */}
                <FitWidth min={380}>
                  <Browser
                    badge={state !== 'signedout' ? badgeMinutes() : null}
                    open={open}
                    onToggle={() => setOpen((v) => !v)}
                  >
                    {/* The account block is half of what this popup now looks
                        like, and the mock was drawing the popup without one —
                        a picture of an older product. The sample persona is
                        the same Mira the live demo runs on. */}
                    {open ? (
                      <Popup
                        live
                        state={state}
                        onState={setState}
                        who={{ name: 'Mira Alvarez', email: 'mira@studio.com', avatar: 'av-07' }}
                        onSignOut={() => setState('signedout')}
                        onClose={() => setOpen(false)}
                      />
                    ) : null}
                  </Browser>
                </FitWidth>
                <p style={{ margin: '12px 2px 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                  This one is live, and it is the timer from your menu bar: press play on a row,
                  open the ⋯ beside it, or step back a week. Logging out from the account block is
                  real too, and signing in brings it back.
                </p>
              </div>
            </div>

            {/* ---- installing it ---- */}
            <div
              style={{
                padding: '24px 26px 10px', marginBottom: 46,
                background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)',
              }}
            >
              <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>
                Installing it takes about a minute
              </h2>
              <p style={{ margin: '8px 0 4px', maxWidth: 620, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                Involets is not on the Chrome Web Store yet, so it installs the way developers install
                extensions: from a folder on your computer. Chrome calls this <strong>unpacked</strong>.
                It is a normal, supported thing to do; it just takes four steps instead of one.
              </p>

              <ol style={{ margin: '14px 0 0', padding: 0, listStyle: 'none' }}>
                <Step n={1} title="Download and unzip it">
                  Put the folder somewhere you will not delete by accident. Chrome reads the
                  extension from that folder every time it starts, so it has to stay put.
                </Step>
                <Step n={2} title="Open Chrome's extensions page">
                  Go to <Key>chrome://extensions</Key> and turn on <strong>Developer mode</strong> with
                  the switch at the top right.
                </Step>
                <Step n={3} title="Load unpacked">
                  Press <strong>Load unpacked</strong>, then choose the folder you just unzipped.
                  Involets appears in your toolbar. Pin it if it is hiding under the puzzle piece.
                </Step>
                <Step n={4} title="Sign in">
                  Open the popup and sign in with your Involets email and password, or press
                  <strong> Connect to your desk</strong> to take the session from the desk you are
                  already signed in to, with no password at all.
                </Step>
              </ol>

              <p style={{ margin: '4px 0 18px', paddingTop: 14, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-muted)', textWrap: 'pretty' }}>
                Chrome may remind you about developer-mode extensions each time it opens. That notice
                is about where the extension came from, not about what it does, and it will go once
                Involets is on the Web Store.
              </p>
            </div>

            {/* ---- what it does, and what it will not ---- */}
            <h2 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>
              What it does
            </h2>
            <p style={{ margin: '0 0 20px', maxWidth: 620, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              One job, done properly, and a short list of things it deliberately leaves to the desk.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, marginBottom: 40 }}>
              <Note icon="keyboard" title="A shortcut, not a hunt" body="Alt+Shift+T opens the popup with the field focused, and the same keys stop a running timer." />
              <Note icon="badge-check" title="The toolbar wears the clock" body="While something is running the button carries the elapsed time, so whatever tab you are on is enough to see it." />
              <Note icon="cloud-off" title="Offline is normal" body="The clock keeps going. An entry made offline lands on the desk when the connection comes back." />
              <Note icon="folder" title="It never invents a project" body="You start from work already on your desk. There is no way to make a project, a client or an invoice from here." />
              <Note icon="user" title="It says whose desk it is" body="Your name, your address and your picture sit in the head, so two accounts are never mistaken for one. Press them to open the desk, or to log out. Logging out leaves nothing of yours in the browser." />
              <Note icon="bell-off" title="It does not interrupt" body="No notifications, no nudges, no prompts about idle time. The one thing it will do is keep counting." />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 22, borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                Something not working?
              </span>
              <a href="/support" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)' }}>Get help</a>
            </div>
          </div>
        </div>
        );
        return P.Panel ? <P.Panel>{content}</P.Panel> : content;
      })()}
      {P.SiteFooter ? <P.SiteFooter /> : null}
    </div>
  );
}

window.IVEXT = { Extension: Extension, Popup: Popup, Loader: () => null };
})();
