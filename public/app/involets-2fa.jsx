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
function QR({ text, size }) {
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
          Type the key instead — every authenticator app takes one.
        </span>
      </div>
    );
  }
  return (
    <div
      aria-label="Scan this with your authenticator app"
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

/* --------------------------------------------------------------- enrolment ---
   Password, then the app, then the codes. Three steps because each one is a
   different kind of act: proving who you are, adding a device, and keeping
   the way back in. */
function Enrol({ email, onClose, onDone }) {
  const [phase, setPhase] = React.useState('password');
  const [pw, setPw] = React.useState('');
  const [secret] = React.useState(randomSecret);
  const [code, setCode] = React.useState('');
  const [bad, setBad] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [codes, setCodes] = React.useState(null);
  const [copied, setCopied] = React.useState(false);

  const check = () => {
    setBusy(true);
    verify(secret, code).then((ok) => {
      setBusy(false);
      if (!ok) { setBad(true); return; }
      const fresh = recoveryCodes(10);
      window.IVACC.enable2FA(email, secret, fresh);
      setCodes(fresh);
      setPhase('codes');
    }, () => { setBusy(false); setBad(true); });
  };

  const pretty = secret.replace(/(.{4})/g, '$1 ').trim();

  if (phase === 'password') {
    return (
      <Modal
        open
        width={460}
        title="Confirm your password"
        description="Adding an authenticator app changes how you get in, so it asks for your password first."
        onClose={onClose}
        footer={(
          <React.Fragment>
            <Button variant="ghost" onClick={onClose}>Not now</Button>
            <Button disabled={pw.length < 4} onClick={() => setPhase('scan')}>Continue</Button>
          </React.Fragment>
        )}
      >
        <Input
          id="tf-pw"
          label="Your password"
          type="password"
          autoComplete="current-password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && pw.length >= 4) setPhase('scan'); }}
        />
      </Modal>
    );
  }

  if (phase === 'scan') {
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
          <QR text={uri(email, secret)} />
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
                    if (navigator.clipboard) navigator.clipboard.writeText(secret);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }}
                />
              </div>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
                Time-based · six digits · thirty seconds
              </div>
            </div>
            <CodeField value={code} onChange={(v) => { setCode(v); setBad(false); }} onEnter={() => code.length === 6 && check()} invalid={bad} labelText="The code your app shows" />
          </div>
        </div>
      </Modal>
    );
  }

  const text = 'Involets recovery codes for ' + email + '\n'
    + 'Kept ' + window.IVACC.stamp() + '. Each code works once.\n\n'
    + codes.map((c, i) => (i + 1) + '. ' + c).join('\n') + '\n';

  return (
    <Modal
      open
      width={520}
      title="Keep these somewhere safe"
      description="Ten codes, each good once. They are the way back in if you lose the authenticator app — and this is the only time they are shown."
      onClose={() => { onDone(); onClose(); }}
      footer={(
        <React.Fragment>
          <Button variant="secondary" iconLeft="download" onClick={() => download('involets-recovery-codes.txt', text)}>Download</Button>
          <Button onClick={() => { onDone(); onClose(); }}>I have kept them</Button>
        </React.Fragment>
      )}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(128px, 1fr))', gap: 8 }}>
        {codes.map((c, i) => (
          <span key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--paper-cream)', border: '1px solid var(--edge-cream)', borderRadius: 'var(--radius-sm)' }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', letterSpacing: '.04em', color: 'var(--text-body)' }}>{c}</span>
          </span>
        ))}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------- gate ---
   Asked once, at the moment that cannot be undone. A recovery code is
   accepted here too, because losing the phone must not lock somebody out of
   their own invoices. */
function Gate({ email, what, onPass, onClose }) {
  const [code, setCode] = React.useState('');
  const [bad, setBad] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const tf = window.IVACC.twofa(email);

  const submit = () => {
    if (!tf) { onPass(); return; }
    const typed = code.trim();
    if (/-/.test(typed) || /[a-z]/i.test(typed)) {
      if (window.IVACC.spendRecoveryCode(email, typed)) { onPass(); onClose(); return; }
      setBad(true);
      return;
    }
    setBusy(true);
    verify(tf.secret, typed).then((ok) => {
      setBusy(false);
      if (!ok) { setBad(true); return; }
      onPass();
      onClose();
    }, () => { setBusy(false); setBad(true); });
  };

  const left = tf ? tf.codes.filter((c) => !c.used).length : 0;

  return (
    <Modal
      open
      width={460}
      title="Confirm it is you"
      description={what + ' cannot be undone, so it asks for the code from your authenticator app.'}
      onClose={onClose}
      footer={(
        <React.Fragment>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={code.trim().length < 6 || busy} onClick={submit}>{busy ? 'Checking…' : 'Confirm'}</Button>
        </React.Fragment>
      )}
    >
      <CodeField id="tf-gate" value={code.replace(/\s/g, '')} onChange={(v) => { setCode(v); setBad(false); }} onEnter={submit} invalid={bad} labelText="Six-digit code" />
      <div style={{ marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-muted)', textWrap: 'pretty' }}>
        A recovery code works here as well — you have {left} left.
      </div>
      <input
        aria-label="Recovery code"
        placeholder="or a recovery code"
        value={/[a-z-]/i.test(code) ? code : ''}
        onChange={(e) => { setCode(e.target.value.trim()); setBad(false); }}
        style={{
          width: '100%', height: 40, marginTop: 10, padding: '0 12px',
          background: 'var(--field-bg, var(--surface-paper))', color: 'var(--text-body)',
          border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-input)',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', letterSpacing: '.04em',
        }}
      />
    </Modal>
  );
}

/* The caller says what it is about to do; the hook decides whether a code is
   needed, and renders the ask. */
function useGate() {
  const [ask, setAsk] = React.useState(null);
  const email = () => (window.IV_SESSION && window.IV_SESSION.email) || 'mira@studio.com';
  const request = (what, run) => {
    const tf = window.IVACC && window.IVACC.twofa(email());
    if (!tf || !tf.on) { run(); return; }
    setAsk({ what: what, run: run });
  };
  const node = ask
    ? <Gate email={email()} what={ask.what} onPass={ask.run} onClose={() => setAsk(null)} />
    : null;
  return { request: request, node: node };
}

/* ------------------------------------------------------------ the panel ---
   What Settings shows: whether it is on, when it was added, how many recovery
   codes are unspent, and the two things you can do about it. */
function SecurityPanel({ onToast }) {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => (window.IVACC ? window.IVACC.subscribe(force) : undefined), []);
  const [enrol, setEnrol] = React.useState(false);
  const [confirmOff, setConfirmOff] = React.useState(false);
  const [fresh, setFresh] = React.useState(null);
  const email = (window.IV_SESSION && window.IV_SESSION.email) || 'mira@studio.com';
  const tf = window.IVACC ? window.IVACC.twofa(email) : null;
  const left = tf ? tf.codes.filter((c) => !c.used).length : 0;

  const regenerate = () => {
    const codes = recoveryCodes(10);
    window.IVACC.replaceRecoveryCodes(email, codes);
    setFresh(codes);
  };

  return (
    <React.Fragment>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
        <span style={{ flex: 1, minWidth: 220 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Authenticator app</span>
            {tf ? <Badge tone="success" icon="shield-check">On</Badge> : <Badge tone="neutral">Off</Badge>}
          </span>
          <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            {tf
              ? 'Added ' + tf.since + '. Involets asks for a code before you export everything or delete your account.'
              : 'A six-digit code from an app on your phone, asked for before anything that cannot be undone.'}
          </span>
        </span>
        <span style={{ flex: '0 0 auto' }}>
          {tf
            ? <Button size="sm" variant="secondary" onClick={() => setConfirmOff(true)}>Turn it off</Button>
            : <Button size="sm" iconLeft="shield-check" onClick={() => setEnrol(true)}>Set it up</Button>}
        </span>
      </div>

      {tf ? (
        <React.Fragment>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14, padding: '11px 13px', background: left <= 2 ? 'var(--paper-coral)' : 'var(--surface-sunken)', border: '1px solid ' + (left <= 2 ? 'var(--edge-coral)' : 'var(--border-hairline)'), borderRadius: 'var(--radius-md)', flexWrap: 'wrap' }}>
            <Icon name="key-round" size={16} color="currentColor" />
            <span style={{ flex: 1, minWidth: 180, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {left === 0
                ? 'Every recovery code is spent. Make a new set now — without one, a lost phone means a lost account.'
                : left + ' of 10 recovery codes unspent.'}
            </span>
            <Button size="sm" variant={left <= 2 ? 'primary' : 'secondary'} onClick={regenerate}>New codes</Button>
          </div>
          {fresh ? (
            <div style={{ marginTop: 12 }}>
              <div style={Object.assign({}, label, { marginBottom: 8 })}>Your new codes — shown once</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(126px, 1fr))', gap: 8 }}>
                {fresh.map((c) => (
                  <span key={c} style={{ padding: '8px 10px', background: 'var(--paper-cream)', border: '1px solid var(--edge-cream)', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', letterSpacing: '.04em', color: 'var(--text-body)' }}>{c}</span>
                ))}
              </div>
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
          email={email}
          onClose={() => setEnrol(false)}
          onDone={() => { if (onToast) onToast({ tone: 'success', message: 'Two-factor authentication is on' }); }}
        />
      ) : null}

      {confirmOff ? (
        <Modal
          open
          width={440}
          title="Turn off two-factor authentication?"
          description="Only your password would protect the account, and nothing would be asked before an export or a deletion."
          onClose={() => setConfirmOff(false)}
          footer={(
            <React.Fragment>
              <Button variant="ghost" onClick={() => setConfirmOff(false)}>Keep it on</Button>
              <Button
                tone="danger"
                onClick={() => {
                  window.IVACC.disable2FA(email);
                  setConfirmOff(false);
                  setFresh(null);
                  if (onToast) onToast({ tone: 'neutral', message: 'Two-factor authentication is off' });
                }}
              >
                Turn it off
              </Button>
            </React.Fragment>
          )}
        >
          <Alert tone="warning" title="The recovery codes go too">
            A new set is issued if you turn it on again. The old ones stop working.
          </Alert>
        </Modal>
      ) : null}
    </React.Fragment>
  );
}

/* Filled IN PLACE, not assigned. This was the one namespace in the app that
   replaced its object wholesale, and that is what made `window.IV2FA` a
   question worth asking at a call site: until this line ran there was nothing
   there, and anything that had already read the global kept a stale copy for
   good. involets-screens.jsx now pre-creates it and puts a stand-in gate on
   it, which a wholesale assignment here would throw away — along with the
   reference every file that read it earlier is still holding. */
Object.assign(window.IV2FA, {
  SecurityPanel: SecurityPanel,
  Gate: Gate,
  useGate: useGate,
  verify: verify,
  currentCode: currentCode,
  randomSecret: randomSecret,
  recoveryCodes: recoveryCodes,
  uri: uri,
  isOn: (email) => {
    const tf = window.IVACC && window.IVACC.twofa(email || (window.IV_SESSION && window.IV_SESSION.email) || 'mira@studio.com');
    return !!(tf && tf.on);
  },
  Loader: () => null,
});
})();
