/* Involets — Settings → Connections — window.IVKEYS.

   Apps let into the space on screen with Allow (convex/oauth.ts), and keys
   that do the same for an app that asks for one: its name, clients and
   invoices, nothing else (convex/publicApi.ts). With its switch on, off by
   default, a key also makes clients and draft invoices and moves a status
   forward (convex/publicWrite.ts). It is shown once, when it is made. In a company's space only its owner and
   admins see this list. */
(function () {
window.IVKEYS = window.IVKEYS || {};

const { Card, Button, Input, Toggle } = window.DaylineDesignSystem_8d2489;

const db = () => window.IVDB || {};
const h2 = { fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', margin: '0 0 4px' };
const body = { margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' };
const small = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' };
const strong = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' };

const dateOf = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function usedOf(ms) {
  if (!ms) return 'Never used';
  const mins = Math.floor((Date.now() - ms) / 60000);
  if (mins < 2) return 'Used just now';
  if (mins < 60) return 'Used ' + mins + ' minutes ago';
  if (mins < 120) return 'Used an hour ago';
  if (mins < 1440) return 'Used ' + Math.floor(mins / 60) + ' hours ago';
  return 'Last used ' + dateOf(ms);
}

function NewKey({ made, onDone, onToast }) {
  const box = React.useRef(null);
  const copy = () => {
    const no = () => {
      if (box.current) window.getSelection().selectAllChildren(box.current);
      onToast({ tone: 'warning', message: 'We could not copy it. The key is selected, so you can copy it yourself.' });
    };
    if (!navigator.clipboard) { no(); return; }
    navigator.clipboard.writeText(made.key).then(() => onToast({ tone: 'success', message: 'Key copied' }), no);
  };
  return (
    <div role="status" style={{ marginTop: 16, padding: 16, borderRadius: 'var(--radius-lg)', background: 'var(--surface-sunken)' }}>
      <span style={{ ...strong, display: 'block' }}>Your key for {made.name}</span>
      <p style={{ ...body, margin: '2px 0 12px' }}>Copy it now and paste it into {made.name}. You won't see it here again.</p>
      <code ref={box} style={{ display: 'block', padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--surface-card)', color: 'var(--text-title)', fontSize: 'var(--fs-body-sm)', overflowWrap: 'anywhere', userSelect: 'all' }}>{made.key}</code>
      <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginTop: 12 }}>
        <Button size="sm" iconLeft="copy" onClick={copy}>Copy key</Button>
        <Button size="sm" variant="secondary" onClick={onDone}>I've copied it</Button>
      </div>
    </div>
  );
}

function Connections({ company, canEdit, onToast }) {
  const [keys, setKeys] = React.useState(null);
  const [failed, setFailed] = React.useState(false);
  const [name, setName] = React.useState('');
  const [write, setWrite] = React.useState(false);
  const [pay, setPay] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [made, setMade] = React.useState(null);
  const [asking, setAsking] = React.useState(null);
  const [apps, setApps] = React.useState([]);
  const online = !!db().online && !!db().keys;
  React.useEffect(() => {
    if (!online || !canEdit) return undefined;
    const endKeys = db().keys.watch((rows) => { setFailed(false); setKeys(rows); }, () => setFailed(true));
    /* a server without connected apps yet: the keys are shown alone */
    const endApps = db().keys.watchApps(setApps, () => setApps([]));
    return () => { endKeys(); endApps(); };
  }, [online, canEdit]);

  const space = company ? company.name : 'your personal space';
  const wrong = (e) => onToast({ tone: 'danger', message: e.message });
  const create = () => {
    const title = name.trim();
    if (!title || busy) return;
    setBusy(true);
    db().keys.create(title, write, pay).then(
      (r) => { setBusy(false); setName(''); setWrite(false); setPay(false); setMade({ id: r.id, key: r.key, name: title }); },
      (e) => { setBusy(false); wrong(e); },
    );
  };
  const remove = (k) => {
    setAsking(null);
    db().keys.remove(k.id).then(() => {
      setMade((m) => (m && m.id === k.id ? null : m));
      onToast({ tone: 'neutral', message: k.host ? k.name + ' is no longer connected.' : 'Key removed. ' + k.name + ' can no longer use it.' });
    }, wrong);
  };

  const row = (k) => (
    <div key={k.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 0', borderTop: '1px solid var(--border-hairline)' }}>
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <span style={{ ...strong, display: 'block', overflowWrap: 'anywhere' }}>{k.name}</span>
        <span style={small}>{k.write ? 'Reads and creates' : 'Only reads'}{k.lines === false ? ', without invoice lines' : ''}{k.pay ? ', sees payment details' : ''} · {k.host ? k.host + ' · Connected ' : 'Ends in ' + k.ending + ' · Made '}{company ? 'by ' + (k.mine ? 'you' : k.by) + ' ' : ''}on {dateOf(k.createdAt)} · {usedOf(k.lastUsedAt)}</span>
      </div>
      {asking === k.id ? (
        <div role="group" aria-label={(k.host ? 'Remove ' : 'Remove the key for ') + k.name} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={small}>It stops working at once.</span>
          <Button size="sm" variant="danger" onClick={() => remove(k)}>{k.host ? 'Remove app' : 'Remove key'}</Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking(null)}>Keep it</Button>
        </div>
      ) : <Button size="sm" variant="ghost" onClick={() => setAsking(k.id)} aria-label={(k.host ? 'Remove ' : 'Remove the key for ') + k.name}>Remove</Button>}
    </div>
  );

  let inside;
  if (!canEdit) inside = <p style={body}>Only {company.name}'s owner and admins can connect other apps to it.</p>;
  else if (!online) inside = <p style={body}>Sign in to connect another app.</p>;
  else if (failed) inside = <p style={body}>We can't show your connections right now. Try again in a few minutes.</p>;
  else if (!keys) inside = <p style={body}>Loading your connections…</p>;
  else {
    inside = (
      <React.Fragment>
        <p style={body}>Other apps, such as Crossway, can read the invoices in {space}, with each client's name and email and the lines on each invoice{company ? ' and whose project it is' : ''}, and create new ones if you let them. They can't see time you haven't invoiced or invoice notes, and they see payment details only if you allow that.</p>
        <p style={{ ...body, marginTop: 10 }}>To connect one, press Connect in that app, then Allow.</p>
        {apps.length ? <div style={{ marginTop: 16 }}>{apps.map(row)}</div> : null}
        <h3 style={{ ...strong, margin: '24px 0 4px', paddingTop: 20, borderTop: '1px solid var(--border-hairline)' }}>Connect with a key</h3>
        <p style={body}>For an app that asks you to paste a key.</p>
        {made ? <NewKey made={made} onDone={() => setMade(null)} onToast={onToast} /> : (
          <div style={{ marginTop: 16 }}>
            <label htmlFor="key-name" style={{ ...strong, display: 'block', fontSize: 'var(--fs-body-sm)', marginBottom: 6 }}>Which app is it for?</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 220px' }}>
                <Input id="key-name" placeholder="The app's name" maxLength={60} value={name}
                  onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(); }} />
              </div>
              <Button iconLeft="key-round" disabled={busy || !name.trim()} onClick={create}>{busy ? 'Making the key…' : 'Make a key'}</Button>
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Toggle id="key-pay" checked={pay} onChange={setPay} label="Let it see how clients pay you"
                description="The payment methods on each invoice: links, and bank details such as your account number. Leave this off unless the app shows clients how to pay." />
              <Toggle id="key-write" checked={write} onChange={setWrite} label="Let it create clients and invoices"
                description="Its invoices start as drafts, with your default payment methods on them. It can also mark invoices sent, paid or void, and undo sent or paid. Leave this off if the app only needs to read." />
            </div>
          </div>
        )}
        {keys.length ? (
          <div style={{ marginTop: 20 }}>
            {keys.map(row)}
          </div>
        ) : null}
      </React.Fragment>
    );
  }
  return (
    <div style={{ maxWidth: 720 }}>
      <Card padding="lg">
        <h2 style={h2}>Connections</h2>
        {inside}
      </Card>
    </div>
  );
}

Object.assign(window.IVKEYS, { Connections, Loader: () => null });
})();
