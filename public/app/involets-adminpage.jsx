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

function AdminPage() {
  const [tab, setTab] = React.useState(readHash);
  const [role, setRole] = React.useState('admin');
  const [toast, setToast] = React.useState(null);

  React.useEffect(() => {
    const on = () => setTab(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  React.useEffect(() => {
    try {
      document.title = 'Involet staff · ' + (TITLES[tab] || 'Console');
      if (readHash() !== tab) window.location.hash = '/' + tab;
    } catch (e) { /* no document title in some hosts */ }
  }, [tab]);

  React.useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const SCOPE = window.IVADMIN.SCOPE;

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
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: 'var(--text-title)' }}>
          <Logo variant="mark" height={20} base="_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/logo/" />
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Involet</span>
        </span>
        <span
          style={{
            display: 'inline-flex', alignItems: 'center', height: 19, padding: '0 8px',
            borderRadius: 'var(--radius-xs)', background: 'var(--accent-surface)', color: 'var(--accent-ink)',
            fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)',
            letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase',
          }}
        >
          Staff
        </span>
        <span style={{ flex: 1 }}></span>
        {window.IVSUPUI ? <window.IVSUPUI.Bell onOpenSupport={() => setTab('support')} /> : null}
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
        <span style={{ width: 1, height: 22, background: 'var(--border-hairline)' }}></span>
        {/* Whoever is actually at the console, not the sample's support person. */}
        <Avatar name={(window.IVDB && window.IVDB.auth && window.IVDB.auth.me && window.IVDB.auth.me() && (window.IVDB.auth.me().name || window.IVDB.auth.me().email)) || (window.IV_SESSION && (window.IV_SESSION.name || window.IV_SESSION.email)) || ''} size="sm" />
      </header>

      <div style={{ flex: 1, minHeight: 0 }}>
        <window.IVADMIN.AdminScreen
          role={role}
          onRole={setRole}
          onToast={setToast}
          tab={tab}
          onTab={setTab}
        />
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

Object.assign(window.IVADMINPAGE, { AdminPage: AdminPage });
})();
