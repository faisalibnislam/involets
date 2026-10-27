/* Two-factor authentication, for real.

   The codes are not simulated: the secret is twenty random bytes in base32,
   the authenticator app is handed the standard otpauth:// URI, and a typed
   code is checked with HMAC-SHA1 through the browser's own crypto — the same
   arithmetic the app on the phone is doing. A code from the previous or next
   thirty-second step is accepted, because two clocks are never exactly
   together and refusing a correct code is worse than a thirty-second window.

   What it protects is deliberate: signing in is unchanged, and the second
   factor is asked for at the two moments that cannot be undone — exporting
   everything, and deleting the account.

   window.IV2FA — the enrolment, the panel in Settings, and the gate. */
/* Pre-created, like every other namespace here, because the file that fills it
   and the files that read it load in parallel and either may be first. */
window.IV2FA = window.IV2FA || {};
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, IconButton, Icon, Badge, Input, Modal, Alert, Divider, Toggle } = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const ISSUER = 'Involets';

/* ---------------------------------------------------------------- base32 --- */
function b32encode(bytes) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function b32decode(str) {
  const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < clean.length; i += 1) {
    value = (value << 5) | ALPHABET.indexOf(clean[i]);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function randomSecret() {
  const bytes = new Uint8Array(20);
  (window.crypto || window.msCrypto).getRandomValues(bytes);
  return b32encode(bytes);
}

function recoveryCodes(n) {
  const bytes = new Uint8Array((n || 10) * 5);
  window.crypto.getRandomValues(bytes);
  const codes = [];
  for (let i = 0; i < (n || 10); i += 1) {
    let s = '';
    for (let j = 0; j < 5; j += 1) s += ALPHABET[bytes[i * 5 + j] & 31];
    codes.push(s.slice(0, 5).toLowerCase() + '-' + b32encode([bytes[i * 5], bytes[i * 5 + 1], bytes[i * 5 + 2]]).slice(0, 5).toLowerCase());
  }
  return codes;
}

/* ------------------------------------------------------------------ totp --- */
async function hotp(secret, counter) {
  const raw = b32decode(secret);
  const key = await window.crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Math.floor(counter / 4294967296));
  view.setUint32(4, counter % 4294967296);
  const sig = new Uint8Array(await window.crypto.subtle.sign('HMAC', key, buf));
  const off = sig[sig.length - 1] & 15;
  const bin = ((sig[off] & 127) << 24) | (sig[off + 1] << 16) | (sig[off + 2] << 8) | sig[off + 3];
  return String(bin % 1000000).padStart(6, '0');
}

const step = () => Math.floor(Date.now() / 30000);

async function currentCode(secret) { return hotp(secret, step()); }

async function verify(secret, typed) {
  const want = String(typed || '').replace(/\D/g, '');
  if (want.length !== 6) return false;
  const c = step();
  const codes = await Promise.all([hotp(secret, c - 1), hotp(secret, c), hotp(secret, c + 1)]);
  return codes.indexOf(want) !== -1;
}

function uri(email, secret) {
  return 'otpauth://totp/' + encodeURIComponent(ISSUER + ':' + email)
    + '?secret=' + secret + '&issuer=' + ISSUER + '&algorithm=SHA1&digits=6&period=30';
}

/* ------------------------------------------------------------------- qr ---
   Drawn by qrcode-generator, loaded beside the design system. If it is not
   there, the key below it is the enrolment path — every authenticator app
   takes a typed secret, so the flow never depends on the picture. */
function QR({ text, size, label, fallback }) {
  const [html, setHtml] = React.useState(null);
  React.useEffect(() => {
    let live = true;
    const draw = () => {
      if (!live || !window.qrcode) return false;
      try {
        const q = window.qrcode(0, 'M');
        q.addData(text);
        q.make();
        setHtml(q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }));
        return true;
      } catch (e) { return false; }
    };
    if (!draw()) {
      const t = setInterval(() => { if (draw()) clearInterval(t); }, 150);
      setTimeout(() => clearInterval(t), 4000);
      return () => { live = false; clearInterval(t); };
    }
    return () => { live = false; };
  }, [text]);

  const box = size || 168;
  if (!html) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: box, height: box, flex: '0 0 auto', background: 'var(--surface-sunken)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', textAlign: 'center', padding: 12 }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
          {fallback || 'Type the key instead. Every authenticator app takes one.'}
        </span>
      </div>
    );
  }
  return (
    <div
      aria-label={label || 'Scan this with your authenticator app'}
      style={{ width: box, height: box, flex: '0 0 auto', padding: 8, background: '#FFFFFF', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function CodeField({ value, onChange, onEnter, invalid, id, labelText }) {
  return (
    <Input
      id={id || 'tf-code'}
      label={labelText || 'Six-digit code'}
      inputMode="numeric"
      autoComplete="one-time-code"
      placeholder="123456"
      value={value}
      error={invalid ? 'That code is not right, or it has expired' : undefined}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) onEnter(); }}
      style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '.18em' }}
    />
  );
}

function download(name, text) {
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------------------------------------------------------- online ---
   Everything below talks to the account: the server holds the factor and
   checks the codes (convex/twofa.ts), every function enforces the rule on
   every read, and this file only draws the questions. Without a backend — the
   design host, a file opened off disk — there is no account to protect, and
   the panels say so rather than pretend. */
const AUTH = () => (window.IVDB && window.IVDB.online && window.IVDB.auth) || null;

const when = (iso) => {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (!isFinite(t)) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 5) return 'Active now';
  if (mins < 60) return mins + ' minutes ago';
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours === 1 ? 'An hour ago' : hours + ' hours ago';
  const days = Math.round(hours / 24);
  if (days < 14) return days === 1 ? 'Yesterday' : days + ' days ago';
  const iv = window.IV;
  return iv && iv.shortDate ? 'Since ' + iv.shortDate(new Date(t).toISOString().slice(0, 10)) : new Date(t).toDateString();
};

/* ---------------------------------------------------------------- step up ---
   The acts that ask for a code again, even on a trusted device: turning 2FA
   off, new recovery codes, a new password or email address. A code raises
   this session to aal2 in Auth, which is what the server checks. */
function StepUp({ what, onPass, onClose }) {
  const [code, setCode] = React.useState('');
  const [bad, setBad] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const submit = () => {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    AUTH().stepUp(code).then((r) => {
      setBusy(false);
      if (r && r.error) { setBad(r.error); setCode(''); return; }
      onClose();
      onPass();
    });
  };
  return (
    <Modal
      open
      width={440}
      title="Enter your code"
      description={what + ' asks for the six digits from your authenticator app.'}
      onClose={onClose}
      footer={(
        <React.Fragment>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={code.length !== 6 || busy} onClick={submit}>{busy ? 'Checking…' : 'Confirm'}</Button>
        </React.Fragment>
      )}
    >
      <CodeField id="tf-stepup" value={code} onChange={(v) => { setCode(v); setBad(''); }} onEnter={submit} invalid={!!bad} />
    </Modal>
  );
}

/* Asks only when it has to: 2FA on, and this session not already through a
   code. Otherwise the act simply runs. */
function useStepUp() {
  const [ask, setAsk] = React.useState(null);
  const request = (what, run) => {
    const A = AUTH();
    if (!A) { run(); return; }
    A.twofa().then((st) => {
      if (!st.on || st.aal === 'aal2') { run(); return; }
      setAsk({ what: what, run: run });
    });
  };
  const node = ask ? <StepUp what={ask.what} onPass={ask.run} onClose={() => setAsk(null)} /> : null;
  return { request: request, node: node };
}

/* Export and account deletion used to be the only places a code was asked,
   checked by the page itself. The code is asked where the server can enforce
   it now — signing in on something unusual, and the acts that change how
   you get in — so these run straight through. The hook stays so the callers
   in Settings keep their shape. */
function useGate() {
  /* One slot, exactly as the stand-in in involets-screens.jsx spends, so the
     two can swap mid-life without shifting Settings' state. */
  React.useState(null);
  return { request: (what, run) => run(), node: null };
}

/* --------------------------------------------------------------- enrolment ---
   The app, then the codes. Auth makes the secret and keeps it; this screen is
   the only time it is shown. */
function Enrol({ onClose, onDone }) {
  const [phase, setPhase] = React.useState('loading');
  const [factor, setFactor] = React.useState(null);
  const [code, setCode] = React.useState('');
  const [bad, setBad] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [codes, setCodes] = React.useState(null);
  const [copied, setCopied] = React.useState(false);
  const email = (window.IV_SESSION && window.IV_SESSION.email) || '';

  React.useEffect(() => {
    AUTH().enroll2fa().then((r) => {
      if (r.error) { setBad(r.error); setPhase('failed'); return; }
      setFactor(r);
      setPhase('scan');
    });
  }, []);

  const check = () => {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    AUTH().confirm2fa(factor.factorId, code).then((r) => {
      setBusy(false);
      if (r.error) { setBad(r.error); setCode(''); return; }
      setCodes(r.codes);
      setPhase('codes');
    });
  };

  if (phase === 'loading' || phase === 'failed') {
    return (
      <Modal open width={460} title="Add Involets to your authenticator" onClose={onClose}
        footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
        {phase === 'failed'
          ? <Alert tone="danger" title="That could not be started">{bad}</Alert>
          : <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>One moment…</span>}
      </Modal>
    );
  }

  if (phase === 'scan') {
    const pretty = String(factor.secret || '').replace(/(.{4})/g, '$1 ').trim();
    return (
      <Modal
        open
        width={560}
        title="Add Involets to your authenticator"
        description="Scan the square, or type the key. Then enter the six digits the app shows."
        onClose={onClose}
        footer={(
          <React.Fragment>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={code.length !== 6 || busy} onClick={check}>{busy ? 'Checking…' : 'Turn it on'}</Button>
          </React.Fragment>
        )}
      >
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <QR text={factor.uri} />
          <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={Object.assign({}, label, { marginBottom: 6 })}>Setup key</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 11px', background: 'var(--surface-sunken)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', letterSpacing: '.06em', color: 'var(--text-body)', overflowWrap: 'anywhere' }}>{pretty}</span>
                <IconButton
                  icon={copied ? 'check' : 'copy'}
                  label="Copy the setup key"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (navigator.clipboard) navigator.clipboard.writeText(factor.secret);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }}
                />
              </div>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
                Time-based · six digits · thirty seconds
              </div>
            </div>
            <CodeField value={code} onChange={(v) => { setCode(v); setBad(''); }} onEnter={check} invalid={!!bad} labelText="The code your app shows" />
          </div>
        </div>
      </Modal>
    );
  }

  const text = 'Involets recovery codes' + (email ? ' for ' + email : '') + '\n'
    + 'Each code works once.\n\n'
    + codes.map((c, i) => (i + 1) + '. ' + c).join('\n') + '\n';

  return (
    <Modal
      open
      width={520}
      title="Keep these somewhere safe"
      description="Ten codes, each good once. They are the way back in if you lose your phone, and this is the only time they are shown."
      onClose={() => { onDone(); onClose(); }}
      footer={(
        <React.Fragment>
          <Button variant="secondary" iconLeft="download" onClick={() => download('involets-recovery-codes.txt', text)}>Download</Button>
          <Button onClick={() => { onDone(); onClose(); }}>I have kept them</Button>
        </React.Fragment>
      )}
    >
      <CodeGrid codes={codes} />
    </Modal>
  );
}

function CodeGrid({ codes }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 8 }}>
      {codes.map((c, i) => (
        <span key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--paper-cream)', border: '1px solid var(--edge-cream)', borderRadius: 'var(--radius-sm)' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', letterSpacing: '.04em', color: 'var(--text-body)' }}>{c}</span>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ the panel ---
   Whether it is on, when it was added, how many recovery codes are left, and
   the two things you can do about it. */
function SecurityPanel({ onToast }) {
  const [st, setSt] = React.useState(null);
  const [enrol, setEnrol] = React.useState(false);
  const [confirmOff, setConfirmOff] = React.useState(false);
  const [fresh, setFresh] = React.useState(null);
  const up = useStepUp();
  const A = AUTH();

  const load = React.useCallback(() => { if (AUTH()) AUTH().twofa().then(setSt); }, []);
  React.useEffect(() => { load(); }, [load]);

  if (!A) {
    return (
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Two-factor authentication protects an account, so it is set up once you are signed in.
      </span>
    );
  }
  if (!st) {
    return <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>One moment…</span>;
  }

  const since = st.since && window.IV && window.IV.shortDate ? window.IV.shortDate(String(st.since).slice(0, 10)) : '';

  const regenerate = () => up.request('Making new recovery codes', () => {
    AUTH().newRecoveryCodes().then((r) => {
      if (r.error) { onToast && onToast({ tone: 'critical', message: r.error === 'stepup' ? 'Enter a code from your app first' : r.error }); return; }
      setFresh(r.codes);
      load();
    });
  });

  const turnOff = () => up.request('Turning off two-factor', () => {
    AUTH().disable2fa().then((r) => {
      setConfirmOff(false);
      if (r.error) { onToast && onToast({ tone: 'critical', message: r.error === 'stepup' ? 'Enter a code from your app first' : r.error }); return; }
      setFresh(null);
      load();
      if (onToast) onToast({ tone: 'neutral', message: 'Two-factor authentication is off' });
    });
  });

  return (
    <React.Fragment>
      {st.resetPending ? (
        <Alert tone="warning" title="Set up your authenticator again" style={{ marginBottom: 16 }}>
          Two-factor now runs on the server, so the code you added before no longer works. Scan a new one. It takes half a minute.
        </Alert>
      ) : null}

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
        <span style={{ flex: 1, minWidth: 220 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Authenticator app</span>
            {st.on ? <Badge tone="success" icon="shield-check">On</Badge> : <Badge tone="neutral">Off</Badge>}
          </span>
          <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            {st.on
              ? (since ? 'Added ' + since + '. ' : '') + 'Involets asks for a code when you sign in on a new device or from somewhere new, and before your password or two-factor changes.'
              : 'A six-digit code from an app on your phone, asked for when a sign-in looks unusual. Your own devices are remembered for thirty days.'}
          </span>
        </span>
        <span style={{ flex: '0 0 auto' }}>
          {st.on
            ? <Button size="sm" variant="secondary" onClick={() => setConfirmOff(true)}>Turn it off</Button>
            : <Button size="sm" iconLeft="shield-check" onClick={() => setEnrol(true)}>Set it up</Button>}
        </span>
      </div>

      {st.on ? (
        <React.Fragment>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, padding: '11px 13px', background: st.left <= 2 ? 'var(--paper-coral)' : 'var(--surface-sunken)', border: '1px solid ' + (st.left <= 2 ? 'var(--edge-coral)' : 'var(--border-hairline)'), borderRadius: 'var(--radius-md)', flexWrap: 'wrap' }}>
            <Icon name="key-round" size={16} color="currentColor" />
            <span style={{ flex: 1, minWidth: 180, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {st.left === 0
                ? 'Every recovery code is spent. Make a new set now. Without one, a lost phone means a lost account.'
                : st.left + ' of 10 recovery codes unspent.'}
            </span>
            <Button size="sm" variant={st.left <= 2 ? 'primary' : 'secondary'} onClick={regenerate}>New codes</Button>
          </div>
          {fresh ? (
            <div style={{ marginTop: 12 }}>
              <div style={Object.assign({}, label, { marginBottom: 8 })}>Your new codes, shown once</div>
              <CodeGrid codes={fresh} />
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <Button size="sm" variant="secondary" iconLeft="download" onClick={() => download('involets-recovery-codes.txt', fresh.join('\n') + '\n')}>Download</Button>
                <Button size="sm" variant="ghost" onClick={() => setFresh(null)}>Hide them</Button>
              </div>
            </div>
          ) : null}
        </React.Fragment>
      ) : null}

      {enrol ? (
        <Enrol
          onClose={() => { setEnrol(false); load(); }}
          onDone={() => { load(); if (onToast) onToast({ tone: 'success', message: 'Two-factor authentication is on' }); }}
        />
      ) : null}

      {confirmOff ? (
        <Modal
          open
          width={440}
          title="Turn off two-factor authentication?"
          description="Only your password would protect the account, and no sign-in would be asked for a code."
          onClose={() => setConfirmOff(false)}
          footer={(
            <React.Fragment>
              <Button variant="ghost" onClick={() => setConfirmOff(false)}>Keep it on</Button>
              <Button tone="danger" onClick={turnOff}>Turn it off</Button>
            </React.Fragment>
          )}
        >
          <Alert tone="warning" title="The recovery codes go too">
            A new set is issued if you turn it on again. The old ones stop working.
          </Alert>
        </Modal>
      ) : null}

      {up.node}
    </React.Fragment>
  );
}

/* ------------------------------------------------------- where you are signed in ---
   auth.sessions, as it is: every live sign-in of this account, with the
   device and the place the server recorded when it was last seen. Signing
   one out deletes the session — its next request is refused, not the one an
   hour later when its token would have run out. */
const KIND_ICON = { desktop: 'monitor', phone: 'smartphone', tablet: 'tablet', extension: 'puzzle', mac: 'laptop' };

/* A session the server never heard from by name (signed in before this
   existed) still has the user agent Auth wrote. */
function labelFromAgent(ua) {
  const s = String(ua || '');
  if (!s) return 'Unknown device';
  const os = /iPad/.test(s) ? 'iPadOS' : /iPhone/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android'
    : /Mac OS X|Macintosh/.test(s) ? 'macOS' : /Windows/.test(s) ? 'Windows' : /Linux/.test(s) ? 'Linux' : '';
  const br = /Edg\//.test(s) ? 'Edge' : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome'
    : /Safari\//.test(s) ? 'Safari' : /node|undici|curl/i.test(s) ? 'A script' : 'A browser';
  return os ? br + ' on ' + os : br;
}

function Sessions({ onToast }) {
  const [rows, setRows] = React.useState(null);
  const [busy, setBusy] = React.useState(null);
  const A = AUTH();
  const load = React.useCallback(() => { if (AUTH()) AUTH().sessions().then(setRows); }, []);
  React.useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  if (!A) {
    return <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Sign in to see where your account is used.</span>;
  }
  if (!rows) {
    return <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>One moment…</span>;
  }
  const others = rows.filter((r) => !r.current);

  return (
    <React.Fragment>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {rows.map((d, i) => {
          const name = d.label || labelFromAgent(d.user_agent);
          const place = d.city && d.country ? d.city + ', ' + d.country : (d.country || 'Place not recorded');
          return (
            <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <Icon name={KIND_ICON[d.kind] || (/iPhone|Android.*Mobile/.test(d.user_agent || '') ? 'smartphone' : 'monitor')} size={17} color="var(--text-muted)" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)' }}>
                  {name}
                  {d.current ? <Badge tone="outline">This device</Badge> : null}
                  {!d.verified && !d.current ? <Badge tone="warning">Waiting for a code</Badge> : null}
                </span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  {place} · {d.current ? 'Active now' : when(d.last_active)}
                </span>
              </span>
              {d.current ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy === d.id}
                  onClick={() => {
                    setBusy(d.id);
                    AUTH().endSession(d.id).then((r) => {
                      setBusy(null);
                      if (r.error) { onToast && onToast({ tone: 'critical', message: r.error }); return; }
                      onToast && onToast({ tone: 'neutral', message: name + ' signed out' });
                      load();
                    });
                  }}
                >{busy === d.id ? 'Signing out…' : 'Sign out'}</Button>
              )}
            </div>
          );
        })}
      </div>
      {others.length ? (
        <Button
          variant="secondary"
          size="sm"
          iconLeft="log-out"
          style={{ marginTop: 16 }}
          disabled={busy === 'all'}
          onClick={() => {
            setBusy('all');
            AUTH().endOtherSessions().then((r) => {
              setBusy(null);
              if (r.error) { onToast && onToast({ tone: 'critical', message: r.error }); return; }
              onToast && onToast({ tone: 'neutral', message: 'Signed out everywhere else' });
              load();
            });
          }}
        >Sign out everywhere else</Button>
      ) : (
        <span style={{ display: 'block', marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>This is the only place you are signed in.</span>
      )}
    </React.Fragment>
  );
}

/* ---------------------------------------------------------------- password ---
   A new password, for real — the form above used to toast "Password updated"
   and change nothing. With 2FA on it asks for a code first; the API refuses
   otherwise. */
function PasswordForm({ onToast }) {
  const [current, setCurrent] = React.useState('');
  const [pw, setPw] = React.useState('');
  const [again, setAgain] = React.useState('');
  const [err, setErr] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const up = useStepUp();
  const A = AUTH();
  /* an account that came in with Google may have no password yet */
  const none = !!(A && A.hasPassword && !A.hasPassword());

  const save = () => {
    if (!none && !current) { setErr('Enter your current password'); return; }
    if (pw.length < 8) { setErr('Eight characters at least'); return; }
    if (pw !== again) { setErr('The two do not match'); return; }
    up.request(none ? 'A password' : 'A new password', () => {
      setBusy(true);
      AUTH().changePassword(pw, none ? undefined : current).then((r) => {
        setBusy(false);
        if (r.error) { setErr(r.error === 'stepup' ? 'Enter a code from your app first' : r.error); return; }
        setCurrent(''); setPw(''); setAgain(''); setErr('');
        /* the server ends every other sign-in with the change */
        onToast && onToast({ tone: 'success', message: r.created ? 'Password set. You can sign in with your email too.' : 'Password updated. Your other devices are signed out.' });
      });
    });
  };

  return (
    <React.Fragment>
      {none ? (
        <p style={{ margin: '0 0 14px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          You sign in with Google. Set a password to sign in with your email address too.
        </p>
      ) : null}
      {none ? null : (
        <div style={{ maxWidth: 320, marginBottom: 16 }}>
          <Input id="s-pw-current" type="password" autoComplete="current-password" label="Current password" value={current} onChange={(e) => { setCurrent(e.target.value); setErr(''); }} />
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16 }}>
        <Input id="s-pw-new" type="password" autoComplete="new-password" label={none ? 'Password' : 'New password'} hint="At least 8 characters" value={pw} error={err || undefined} onChange={(e) => { setPw(e.target.value); setErr(''); }} />
        <Input id="s-pw-conf" type="password" autoComplete="new-password" label={none ? 'Repeat password' : 'Repeat new password'} value={again} onChange={(e) => { setAgain(e.target.value); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
      </div>
      <Button size="sm" style={{ marginTop: 16 }} disabled={!A || busy || !pw} onClick={save}>{busy ? 'Saving…' : (none ? 'Set password' : 'Update password')}</Button>
      {!A ? <span style={{ display: 'block', marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Sign in to change your password.</span> : null}
      {up.node}
    </React.Fragment>
  );
}

/* Closing the account. Settings used to show a toast that said deletion
   was scheduled and did nothing else. This asks for the address typed back
   and, on a 2FA account, a code (the server asks for both; see
   account:deleteAccount), then removes the account and everything in it. */
function DeleteAccount({ onToast }) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState('');
  const [err, setErr] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const up = useStepUp();
  const A = AUTH();
  const email = A ? A.email() : '';
  const match = !!email && typed.trim().toLowerCase() === email.toLowerCase();
  /* The dialog belongs to the whole window, not to the scrolled page it was
     asked from: rendered in place it would sit at the top of the Settings
     scroll, out of view when Delete is pressed at the foot. */
  const here = React.useRef(null);
  const above = (node) => {
    const host = here.current && here.current.closest('[data-part="window"]');
    return host && window.ReactDOM && window.ReactDOM.createPortal ? window.ReactDOM.createPortal(node, host) : node;
  };

  const close = () => { if (busy) return; setOpen(false); setTyped(''); setErr(''); };
  const go = () => {
    if (!match || busy) return;
    up.request('Deleting your account', () => {
      setBusy(true);
      AUTH().deleteAccount(typed).then((r) => {
        setBusy(false);
        if (r.error) { setErr(r.error === 'stepup' ? 'Enter a code from your authenticator app first.' : r.error); return; }
        setOpen(false);
        onToast && onToast({ tone: 'success', message: 'Your account is deleted' });
      });
    });
  };

  return (
    <React.Fragment>
      <span ref={here} hidden />
      <Alert
        tone="danger"
        title="Delete account"
        actionLabel={A ? 'Delete' : undefined}
        onAction={A ? () => setOpen(true) : undefined}
      >
        {A
          ? 'Your projects, clients, time, invoices and settings are removed for good. Export them first if you want a copy.'
          : 'Sign in to delete an account.'}
      </Alert>
      {open ? above(
        <Modal
          open
          width={460}
          title="Delete your account?"
          description="This removes your account and everything in it, and signs out every device, the extension and the Mac app included. It cannot be undone."
          onClose={close}
          footer={(
            <React.Fragment>
              <Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
              <Button tone="danger" iconLeft="trash-2" disabled={!match || busy} onClick={go}>{busy ? 'Deleting…' : 'Delete my account'}</Button>
            </React.Fragment>
          )}
        >
          <ul style={{ margin: '0 0 16px', paddingLeft: 18, listStyle: 'disc', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            <li>Projects, clients, time entries and invoices</li>
            <li>The trash, your settings, brand and installed apps</li>
            <li>Your support tickets and emails</li>
          </ul>
          <Input
            id="s-delete-confirm"
            label="Type your email address to confirm"
            placeholder={email}
            autoComplete="off"
            value={typed}
            error={err || undefined}
            onChange={(e) => { setTyped(e.target.value); setErr(''); }}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
          />
        </Modal>
      ) : null}
      {up.node ? above(up.node) : null}
    </React.Fragment>
  );
}

/* ------------------------------------------------------- connect a phone ---
   Settings → Time tracking. A one-time code (convex/devices.ts, kind 'phone')
   drawn as involets://connect?code=…, which the iPhone and Android apps scan
   from their sign-in screen and the phone's own Camera hands to them. It is
   good once, for five minutes, and a fresh one is a press away; the phone it
   signs in then shows under Settings → Account → Where you are signed in. */
function ConnectPhone({ onClose }) {
  const [state, setState] = React.useState({ phase: 'loading' });
  const [now, setNow] = React.useState(Date.now());
  /* Drawn over the whole window, as DeleteAccount's is: in place it would sit
     at the top of the Settings scroll, out of view from the card below. */
  const [host, setHost] = React.useState(undefined);
  const anchor = React.useCallback((el) => { if (el) setHost(el.closest('[data-part="window"]') || null); }, []);

  const mint = React.useCallback(() => {
    setState({ phase: 'loading' });
    const auth = window.IVDB && window.IVDB.auth;
    if (!auth || !auth.deviceCode) { setState({ phase: 'failed', error: 'Connecting a phone needs you to be signed in.' }); return; }
    auth.deviceCode('phone').then((r) => {
      if (!r || r.error || !r.code) setState({ phase: 'failed', error: (r && r.error) || 'That did not work. Try again.' });
      else setState({ phase: 'ready', code: r.code, expiresAt: r.expiresAt });
    });
  }, []);
  React.useEffect(() => { mint(); }, [mint]);
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const left = state.phase === 'ready' ? Math.max(0, Math.ceil((state.expiresAt - now) / 1000)) : 0;
  const spent = state.phase === 'ready' && left === 0;
  const clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  const step = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-secondary)' };

  if (host === undefined) return <span ref={anchor} style={{ display: 'none' }} />;
  const modal = (
    <Modal
      open
      width={560}
      title="Connect a phone"
      description="Sign in Involets on your iPhone, iPad or Android phone without typing a password."
      onClose={onClose}
      footer={(
        <React.Fragment>
          {spent || state.phase === 'failed' ? <Button variant="secondary" iconLeft="refresh-cw" onClick={mint}>New code</Button> : null}
          <Button variant="ghost" onClick={onClose}>Done</Button>
        </React.Fragment>
      )}
    >
      {state.phase === 'failed' ? (
        <Alert tone="danger" title="No code this time">{state.error}</Alert>
      ) : (
        <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', opacity: spent ? 0.25 : 1 }}>
            {state.phase === 'ready'
              ? <QR text={'involets://connect?code=' + state.code} size={196} label="Scan this with Involets on your phone" fallback="The square could not be drawn. Sign in on the phone with your email instead." />
              : <div style={{ width: 196, height: 196, background: 'var(--surface-sunken)', borderRadius: 'var(--radius-md)' }} />}
          </div>
          <div style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {['Open Involets on your phone.', 'Press Connect from your desk.', 'Point the camera at this square.'].map((t, i) => (
                <li key={i} style={{ ...step, display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ flex: '0 0 auto', width: 22, height: 22, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--surface-sunken)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{i + 1}</span>
                  {t}
                </li>
              ))}
            </ol>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: spent ? 'var(--text-title)' : 'var(--text-muted)' }}>
              {state.phase !== 'ready' ? 'Making a code…' : spent ? 'This code has run out. Make a new one.' : 'Works once, for the next ' + clock + '.'}
            </span>
          </div>
        </div>
      )}
    </Modal>
  );
  return host && window.ReactDOM && window.ReactDOM.createPortal ? window.ReactDOM.createPortal(modal, host) : modal;
}

/* Filled IN PLACE, not assigned — see the note on namespaces in CLAUDE.md. */
Object.assign(window.IV2FA, {
  QR: QR,
  ConnectPhone: ConnectPhone,
  SecurityPanel: SecurityPanel,
  Sessions: Sessions,
  PasswordForm: PasswordForm,
  DeleteAccount: DeleteAccount,
  StepUp: StepUp,
  useStepUp: useStepUp,
  useGate: useGate,
  verify: verify,
  currentCode: currentCode,
  randomSecret: randomSecret,
  recoveryCodes: recoveryCodes,
  uri: uri,
  Loader: () => null,
});
})();
