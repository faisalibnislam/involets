/* Involets — The staff console as its own page — window.IVADMINPAGE.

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



/* ===== admin-page.jsx =====
   The staff console as its own page rather than a window on the freelancer's
   desktop.

   The console was always the wrong shape for the desktop metaphor: it belongs
   to Involets, not to the person whose wallpaper it was floating over, and it
   is the one surface in the product that wants the whole screen. Moving it out
   gives it three things a window could not: its own URL, a section per URL, and
   a header that says whose tool this is.

   The console itself is unchanged — this file is the shell around it. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, Logo, Avatar, Button, Toast } = DS;

const SECTIONS = ['overview', 'users', 'support', 'apps', 'wallpapers', 'assistant', 'currencies', 'flags', 'announce', 'emails', 'audit'];
const TITLES = {
  overview: 'Overview', users: 'People', support: 'Support', apps: 'App Store',
  wallpapers: 'Wallpapers', assistant: 'Assistant', currencies: 'Currencies',
  flags: 'Feature flags', announce: 'Announcements', emails: 'Emails',
  audit: 'Audit log',
};

/* The URL is the state. A section is a hash rather than a path because the
   prototype is a static file — but it behaves the way a path would: reload,
   back, forward and a pasted link all land in the same place. */
function readHash() {
  let h = '';
  try { h = (window.location.hash || '').replace(/^#\/?/, ''); } catch (e) { /* no location */ }
  return SECTIONS.indexOf(h) !== -1 ? h : 'overview';
}

/* A guard makes the object EXIST, not its members — the rule in CLAUDE.md,
   and this page was breaking it. `window.IVADMIN` is pre-created by the block
   at the top of this very file, so it is truthy from the first script onwards,
   while `AdminScreen` only arrives when involets-admin.jsx finishes. The two
   load in parallel, so the console rendered `<undefined />` — React error #130
   — whenever this file won the race.

   The desk already solved this: involets-desktop.jsx waits on its NEEDS list
   rather than on the namespaces. This is that wait, for one member. */
function useGlobalMember(ns, member) {
  const get = () => (window[ns] && window[ns][member]) || null;
  const [Found, setFound] = React.useState(get);
  React.useEffect(() => {
    if (Found) return undefined;
    const t = setInterval(() => {
      const g = get();
      /* setState treats a function argument as an updater, so a component has
         to be handed back inside one. */
      if (g) { clearInterval(t); setFound(() => g); }
    }, 40);
    return () => clearInterval(t);
  }, [Found]);
  return Found;
}

function AdminPage() {
  const [tab, setTab] = React.useState(readHash);
  /* The role used to be a switch: useState('admin'), flipped by a control in
     the sidebar. It is the account's now, and the switch has gone with it —
     see the Rail. Without a backend there is no account to ask, and the
     prototype opens as an admin so the console can still be walked through. */
  const [role, setRole] = React.useState('admin');
  const [toast, setToast] = React.useState(null);
  const [allowed, setAllowed] = React.useState(null);

  /* WHO MAY SEE THIS PAGE AT ALL.
   *
   * Not staff — signed out, or an ordinary account — and this is not a page
   * you are told about. No explanation, no "you do not have access", nothing
   * that confirms /admin is a thing that exists: just the front door.
   *
   * The screen is the courtesy, not the security. Every table is behind RLS
   * and every console function raises unless is_staff(), so this hides the
   * door rather than locking it — the lock is in the database.
   */
  React.useEffect(() => {
    let alive = true;
    const leave = () => { try { window.location.replace('/'); } catch (e) { /* no location */ } };

    const decide = () => {
      const db = window.IVDB;
      /* No backend at all is the prototype, opened off a checkout. There is
         nobody to refuse, so refusing everybody would make it unopenable. */
      if (!db || !db.online) { if (alive) { setAllowed(true); } return true; }
      if (!db.hydrated) return false;          /* still adopting the session */
      const auth = db.auth;
      const ok = !!(auth && auth.isStaff && auth.isStaff());
      if (!alive) return true;
      if (!ok) { leave(); return true; }
      setAllowed(true);
      if (auth.staffRole && auth.staffRole()) setRole(auth.staffRole());
      return true;
    };

    if (decide()) return () => { alive = false; };
    /* The session arrives after this mounts, so wait for it rather than
       bouncing somebody who is staff but not adopted yet. */
    const off = window.IVDB && window.IVDB.subscribe ? window.IVDB.subscribe(() => { decide(); }) : null;
    const giveUp = setTimeout(() => { if (alive && allowed === null) decide(); }, 8000);
    return () => { alive = false; clearTimeout(giveUp); if (off) off(); };
  }, []);

  React.useEffect(() => {
    const on = () => setTab(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  React.useEffect(() => {
    try {
      document.title = 'Involets staff · ' + (TITLES[tab] || 'Console');
      if (readHash() !== tab) window.location.hash = '/' + tab;
    } catch (e) { /* no document title in some hosts */ }
  }, [tab]);

  React.useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const SCOPE = window.IVADMIN.SCOPE;
  const AdminScreen = useGlobalMember('IVADMIN', 'AdminScreen');
  const SupportBell = useGlobalMember('IVSUPUI', 'Bell');

  /* Blank while deciding, and blank on the way out. A console that paints
     itself and then vanishes has already shown itself to the wrong person. */
  if (allowed !== true) {
    return <div style={Object.assign({ height: '100vh', background: 'var(--bg-page)' }, SCOPE)} />;
  }

  return (
    <div style={Object.assign({
      display: 'flex', flexDirection: 'column', height: '100vh', minHeight: 0,
      background: 'var(--bg-page)', color: 'var(--text-body)',
    }, SCOPE)}
    >
      <header
        style={{
          flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 14,
          height: 56, padding: '0 20px',
          background: 'var(--surface-sunken)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        {/* The product's own wordmark, the one the desk draws. This was the
            design system's mark beside the word set in the serif face — a
            second lockup, drifting from the first every time the real one
            changed. */}
        <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-title)' }}>
          {window.IVC && window.IVC.Wordmark
            ? <window.IVC.Wordmark height={19} />
            : <Logo variant="full" height={19} base="app/logo/" />}
        </span>
        {/* What this person actually is, rather than the word STAFF for
            everybody. The console has three roles now and which one you are
            decides what is in the sidebar beside this. */}
        <span
          style={{
            display: 'inline-flex', alignItems: 'center', height: 19, padding: '0 8px',
            borderRadius: 'var(--radius-xs)', background: 'var(--accent-surface)', color: 'var(--accent-ink)',
            fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)',
            letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase',
          }}
        >
          {role === 'owner' ? 'Owner' : role === 'support' ? 'Support' : 'Admin'}
        </span>
        <span style={{ flex: 1 }}></span>
        {SupportBell ? <SupportBell onOpenSupport={() => setTab('support')} /> : null}
        <a
          href="/"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7,
            fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
            color: 'var(--text-secondary)', textDecoration: 'none',
          }}
        >
          <Icon name="arrow-left" size={15} />
          Back to the app
        </a>
        {/* Signing out of the console signs you out, full stop — the console
            and the desk are one account. It ends the session and sends you to
            the front door rather than leaving a staff page open on nothing. */}
        <Button
          size="sm"
          variant="ghost"
          iconLeft="log-out"
          onClick={async () => {
            try {
              if (window.IVDB && window.IVDB.auth && window.IVDB.auth.signOut) await window.IVDB.auth.signOut();
            } catch (e) { /* already gone; leaving is still the right answer */ }
            try { window.location.href = '/'; } catch (e) { /* no location */ }
          }}
        >Log out</Button>
      </header>

      <div style={{ flex: 1, minHeight: 0 }}>
        {AdminScreen ? (
          <AdminScreen
            role={role}
            onRole={setRole}
            onToast={setToast}
            tab={tab}
            onTab={setTab}
          />
        ) : null}
      </div>

      {toast ? (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 22, display: 'flex', justifyContent: 'center', zIndex: 400, pointerEvents: 'none' }}>
          <span style={{ pointerEvents: 'auto' }}>
            <Toast tone={toast.tone || 'neutral'} message={toast.message} onDismiss={() => setToast(null)} />
          </span>
        </div>
      ) : null}
    </div>
  );
}

/* Signed in, but not staff.

   This used to be static markup in admin.html: "Your account does not have
   console access", without saying WHICH account and with no way to leave it.
   Somebody who had signed in as the wrong account — or who had forgotten they
   were signed in at all — read it as the page being broken, because from that
   screen there was nothing to do but guess.

   So it names the account and offers the door out. */
function ConsoleRefused({ email, name, onSignOut }) {
  const [busy, setBusy] = React.useState(false);
  const who = (name && name !== email) ? name + ' (' + email + ')' : email;
  return (
    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ maxWidth: 430, padding: '28px 30px', background: 'var(--surface-paper, #FFFDF8)', border: '1px solid var(--border-hairline, #E8E2D6)', borderRadius: 16 }}>
        <h1 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>
          This is the staff console
        </h1>
        <p style={{ margin: '0 0 8px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          {who ? <React.Fragment>You are signed in as <strong style={{ fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{who}</strong>, which does not have console access.</React.Fragment>
               : 'This account does not have console access.'}
          {' '}Nothing is wrong with it — this page is for the people who answer support.
        </p>
        <p style={{ margin: '0 0 18px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          Your own desk is at <a href="/" style={{ color: 'var(--ink-lavender)' }}>involets.com</a>.
        </p>
        <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
          <Button size="md" variant="secondary" iconLeft="log-out" disabled={busy} onClick={() => {
            setBusy(true);
            const done = () => window.location.reload();
            if (window.IVDB && window.IVDB.auth && window.IVDB.auth.signOut) {
              window.IVDB.auth.signOut().then(done).catch(done);
            } else { done(); }
            if (onSignOut) onSignOut();
          }}>{busy ? 'Signing out…' : 'Sign in as someone else'}</Button>
          <Button size="md" variant="ghost" onClick={() => { window.location.href = '/'; }}>Open my desk</Button>
        </div>
      </div>
    </div>
  );
}

Object.assign(window.IVADMINPAGE, { AdminPage: AdminPage, ConsoleRefused: ConsoleRefused });
})();
