/* Involets — The second wave of App Store apps — window.IVADD2.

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


/* ===== addons2.jsx =====
   The second wave of App Store apps. Same contract as addons.jsx — each one
   gets `data`, `save` and `ctx`, and each is a working app rather than a shell,
   because the store renders these components live as its own screenshots.

   The twelve here lean in two directions. Half of them are calculators and
   tools a freelancer reaches for between jobs (late fees, income goals, tax,
   units, currency). The other half are desk furniture that any small computer
   ought to have (a terminal, a stopwatch, checklists, bookmarks, clocks).
   Everything that can read the freelancer's real data does. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const {
  Card, Button, IconButton, Input, Textarea, Field, Icon, Badge, Money, Duration,
  EmptyState, SearchField, SegmentedControl, MoneyInput, Divider, Checkbox, Toggle,
} = DS;

const PAD = 24;
const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };
const figure = { fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-lg)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' };

function Head({ title, sub, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ flex: '1 1 180px', minWidth: 0 }}>
        <div style={label}>{sub}</div>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', marginTop: 3 }}>{title}</div>
      </div>
      {right}
    </div>
  );
}
function Body({ children, pad }) {
  return <div style={{ height: '100%', overflowY: 'auto', padding: pad == null ? PAD : pad }}>{children}</div>;
}
const money = (n, c) => (c || '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => 'x' + Math.random().toString(36).slice(2, 9);

/* ============================ 1. Terminal ============================
   A real command line over the app's own data. Every command that lists
   something reads live IV state, and the ones that act call through ctx — so
   `timer start` starts the actual timer and `invoice create` opens the actual
   builder. Unknown input gets a short, unfussy correction rather than a stack
   trace. */
const TERM_HELP = [
  ['invoice list', 'every invoice with its status'],
  ['invoice show <id>', 'one invoice in detail'],
  ['invoice create', 'open the invoice builder'],
  ['client list', 'your clients and what they owe'],
  ['project list', 'projects, rates and unbilled value'],
  ['timer start|stop|status', 'the running timer'],
  ['payment list', 'what has been paid, newest first'],
  ['search <text>', 'across projects, clients and invoices'],
  ['open <app>', 'open an app window'],
  ['clear', 'clear the screen'],
  ['help', 'this list'],
];

function TerminalApp({ data, save, ctx }) {
  const IV = ctx.IV;
  const [lines, setLines] = React.useState(() => (data && data.lines) || [
    { k: 'sys', t: 'Involets terminal · type help' },
  ]);
  const [input, setInput] = React.useState('');
  const [hist, setHist] = React.useState([]);
  const [hi, setHi] = React.useState(-1);
  const endRef = React.useRef(null);
  const inputRef = React.useRef(null);

  React.useEffect(() => { save({ lines: lines.slice(-120) }); }, [lines]);
  React.useEffect(() => {
    const box = endRef.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines]);

  const out = (t, k) => setLines((prev) => prev.concat([{ k: k || 'out', t: t }]));
  const table = (rows) => setLines((prev) => prev.concat(rows.map((r) => ({ k: 'out', t: r }))));

  const run = (raw) => {
    const cmd = raw.trim();
    if (!cmd) return;
    setLines((prev) => prev.concat([{ k: 'in', t: cmd }]));
    setHist((h) => [cmd].concat(h).slice(0, 40));
    setHi(-1);
    const parts = cmd.split(/\s+/);
    const a = (parts[0] || '').toLowerCase();
    const b = (parts[1] || '').toLowerCase();
    const rest = parts.slice(1).join(' ');

    if (a === 'help' || a === '?') {
      table(TERM_HELP.map((h) => '  ' + h[0].padEnd(24) + h[1]));
      return;
    }
    if (a === 'clear') { setLines([]); return; }

    if (a === 'invoice') {
      if (b === 'list' || !b) {
        table(IV.invoices.map((i) => '  ' + i.id + '  ' + i.status.toUpperCase().padEnd(8) + money(i.total, IV.business.currency).padStart(11) + '  ' + i.client));
        out('  ' + IV.invoices.length + ' invoices', 'dim');
        return;
      }
      if (b === 'show') {
        const inv = IV.invoices.filter((i) => i.id.toLowerCase() === rest.toLowerCase())[0];
        if (!inv) { out('  no invoice ' + rest, 'err'); return; }
        table([
          '  ' + inv.id + '  ' + inv.status,
          '  client   ' + inv.client,
          '  project  ' + inv.project,
          '  issued   ' + inv.issued + '   due ' + inv.due,
          '  total    ' + money(inv.total, IV.business.currency),
        ]);
        return;
      }
      if (b === 'create') { out('  opening the invoice builder…', 'dim'); ctx.open('createInvoice'); return; }
      out('  invoice: list, show <id>, create', 'err');
      return;
    }

    if (a === 'client') {
      if (b === 'list' || !b) {
        table(IV.clients.map((c) => '  ' + c.name.padEnd(20) + money(c.outstanding, IV.business.currency).padStart(11) + ' outstanding'));
        return;
      }
      out('  client: list', 'err');
      return;
    }

    if (a === 'project') {
      if (b === 'list' || !b) {
        table(IV.projects.map((p) => '  ' + p.name.padEnd(22) + (p.model === 'hourly' ? (IV.business.currency + p.rate + '/h').padEnd(9) : 'fixed'.padEnd(9)) + money(IV.unbilledValue(p), IV.business.currency).padStart(11) + ' unbilled'));
        return;
      }
      out('  project: list', 'err');
      return;
    }

    if (a === 'timer') {
      if (b === 'start') { if (ctx.running) { out('  already running', 'dim'); } else { ctx.toggleTimer(); out('  timer started', 'ok'); } return; }
      if (b === 'stop') { if (!ctx.running) { out('  timer is not running', 'dim'); } else { ctx.toggleTimer(); out('  timer stopped', 'ok'); } return; }
      const m = ctx.minutes || 0;
      out('  ' + (ctx.running ? 'running · ' : 'stopped · ') + Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm', 'ok');
      return;
    }

    if (a === 'payment') {
      const paid = IV.invoices.filter((i) => i.status === 'paid');
      if (!paid.length) { out('  nothing paid yet', 'dim'); return; }
      table(paid.map((i) => '  ' + (i.paidOn || i.issued).padEnd(14) + money(i.total, IV.business.currency).padStart(11) + '  ' + i.client));
      return;
    }

    if (a === 'search') {
      if (!rest) { out('  search <text>', 'err'); return; }
      const q = rest.toLowerCase();
      const hits = []
        .concat(IV.projects.filter((p) => (p.name + p.client).toLowerCase().indexOf(q) !== -1).map((p) => '  project  ' + p.name))
        .concat(IV.clients.filter((c) => c.name.toLowerCase().indexOf(q) !== -1).map((c) => '  client   ' + c.name))
        .concat(IV.invoices.filter((i) => (i.id + i.client).toLowerCase().indexOf(q) !== -1).map((i) => '  invoice  ' + i.id + '  ' + i.client));
      if (!hits.length) { out('  nothing matches ' + rest, 'dim'); return; }
      table(hits);
      return;
    }

    if (a === 'open') {
      const known = { time: 'time', projects: 'projects', clients: 'clients', invoices: 'invoices', reports: 'reports', settings: 'settings', store: 'appstore', overview: 'dashboard' };
      const target = known[b];
      if (!target) { out('  open: ' + Object.keys(known).join(', '), 'err'); return; }
      ctx.open(target);
      out('  opening ' + b, 'dim');
      return;
    }

    out('  ' + a + ': not a command. try help', 'err');
  };

  const key = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); run(input); setInput(''); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); const n = Math.min(hist.length - 1, hi + 1); if (n >= 0) { setHi(n); setInput(hist[n]); } }
    else if (e.key === 'ArrowDown') { e.preventDefault(); const n = hi - 1; setHi(n); setInput(n >= 0 ? hist[n] : ''); }
    else if (e.key === 'l' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setLines([]); }
  };

  const tone = { in: '#8FE28F', out: '#5FBF5F', ok: '#B6F0B6', err: '#F0A0A0', dim: '#3E8A3E', sys: '#B6F0B6' };
  return (
    <div
      onClick={() => inputRef.current && inputRef.current.focus()}
      style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#07120A', cursor: 'text' }}
    >
      {/* the scanline sheen: one gradient, not an animation, so it costs nothing */}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <div ref={endRef} style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: '18px 20px 4px' }}>
          {lines.map((l, i) => (
            <div key={i} style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 13, lineHeight: 1.62, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: tone[l.k] || tone.out }}>
              {l.k === 'in' ? '> ' + l.t : l.t}
            </div>
          ))}
        </div>
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'repeating-linear-gradient(180deg, rgba(255,255,255,.028) 0 1px, transparent 1px 3px)' }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px 16px' }}>
        <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, color: '#8FE28F' }}>&gt;</span>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={key}
          spellCheck="false"
          aria-label="Terminal input"
          style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'ui-monospace, monospace', fontSize: 13, color: '#B6F0B6', caretColor: '#8FE28F' }}
        />
        <span aria-hidden="true" style={{ width: 8, height: 15, background: '#8FE28F', animation: 'iv-pulse 1.05s steps(2, end) infinite' }} />
      </div>
    </div>
  );
}

/* ======================= 2. Late Fee Calculator =======================
   Interest on an overdue invoice, worked out the way a contract states it:
   a percentage per period, or a flat charge. It reads your actual overdue
   invoices so the sum is about a real debt rather than a hypothetical. */
function LateFeeApp({ data, save, ctx }) {
  const IV = ctx.IV;
  const overdue = IV.invoices.filter((i) => i.status === 'overdue');
  const d = data || {};
  const [pick, setPick] = React.useState(d.pick || (overdue[0] ? overdue[0].id : ''));
  const [amount, setAmount] = React.useState(d.amount != null ? d.amount : (overdue[0] ? overdue[0].total : 1000));
  const [days, setDays] = React.useState(d.days != null ? d.days : (overdue[0] ? overdue[0].daysOverdue : 14));
  const [mode, setMode] = React.useState(d.mode || 'Percentage');
  const [rate, setRate] = React.useState(d.rate != null ? d.rate : 8);
  const [per, setPer] = React.useState(d.per || 'Month');
  const [flat, setFlat] = React.useState(d.flat != null ? d.flat : 40);

  React.useEffect(() => { save({ pick: pick, amount: amount, days: days, mode: mode, rate: rate, per: per, flat: flat }); }, [pick, amount, days, mode, rate, per, flat]);

  const useInvoice = (inv) => { setPick(inv.id); setAmount(inv.total); setDays(inv.daysOverdue || 0); };

  const periods = per === 'Day' ? days : per === 'Week' ? days / 7 : per === 'Year' ? days / 365 : days / 30;
  const fee = mode === 'Percentage' ? amount * (rate / 100) * periods : flat;
  const total = amount + fee;
  const cur = IV.business.currency;

  return (
    <Body>
      <Head sub={overdue.length ? overdue.length + ' invoices overdue' : 'Nothing overdue'} title="Late fee" />

      {overdue.length ? (
        <Card padding="md" style={{ marginBottom: 16 }}>
          <div style={Object.assign({}, label, { marginBottom: 10 })}>Start from an overdue invoice</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {overdue.map((i) => (
              <Button key={i.id} size="sm" variant={pick === i.id ? 'primary' : 'secondary'} onClick={() => useInvoice(i)}>
                {i.id} · {i.daysOverdue}d
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 16, alignItems: 'start' }}>
        <Card padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Field id="lf-amt" label="Invoice amount">
              <MoneyInput id="lf-amt" currency={cur} value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
            </Field>
            <Field id="lf-days" label="Days overdue">
              <Input id="lf-days" type="number" value={days} onChange={(e) => setDays(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <SegmentedControl size="sm" value={mode} onChange={setMode} options={['Percentage', 'Fixed amount']} />
            {mode === 'Percentage' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <Field id="lf-rate" label="Rate" hint="%">
                  <Input id="lf-rate" type="number" value={rate} onChange={(e) => setRate(Number(e.target.value) || 0)} />
                </Field>
                <Field id="lf-per" label="Per">
                  <window.IVC.PickerField id="lf-per" value={per} onChange={setPer} options={['Day', 'Week', 'Month', 'Year']} />
                </Field>
              </div>
            ) : (
              <Field id="lf-flat" label="Fixed charge">
                <MoneyInput id="lf-flat" currency={cur} value={flat} onChange={(e) => setFlat(Number(e.target.value) || 0)} />
              </Field>
            )}
          </div>
        </Card>

        <Card padding="lg" tint="coral">
          <div style={Object.assign({}, label, { color: 'currentColor', marginBottom: 12 })}>What you could charge</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>Original amount</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{money(amount, cur)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
                Late fee{mode === 'Percentage' ? ' · ' + rate + '% per ' + per.toLowerCase() : ''}
              </span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums', color: 'currentColor' }}>+{money(fee, cur)}</span>
            </div>
            <div style={{ height: 1, background: 'var(--border-strong)' }} />
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'currentColor' }}>New total</span>
              <span style={figure}>{money(total, cur)}</span>
            </div>
          </div>
          <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            Only charge what your contract states. Most freelancers name a late fee and never apply it — having the figure makes the conversation easier either way.
          </p>
        </Card>
      </div>
    </Body>
  );
}

/* ========================== 3. Income Goal ==========================
   A target for the month against what has actually been paid. It counts real
   settled invoices, and it says what is left rather than what share is done —
   the same rule the rest of the app follows about money. */
function IncomeGoalApp({ data, save, ctx }) {
  const IV = ctx.IV;
  const d = data || {};
  const [goal, setGoal] = React.useState(d.goal != null ? d.goal : 5000);
  const [count, setCount] = React.useState(d.count || 'Paid only');
  React.useEffect(() => { save({ goal: goal, count: count }); }, [goal, count]);

  const paid = IV.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const sent = IV.invoices.filter((i) => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + i.total, 0);
  const current = count === 'Paid only' ? paid : paid + sent;
  const remaining = Math.max(0, goal - current);
  const pct = goal ? Math.min(100, (current / goal) * 100) : 0;
  const cur = IV.business.currency;
  const met = current >= goal && goal > 0;

  return (
    <Body>
      <Head sub="September 2026" title="Income goal" right={<SegmentedControl size="sm" value={count} onChange={setCount} options={['Paid only', 'Include sent']} />} />

      <Card padding="lg" tint={met ? 'sage' : 'lavender'} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-xl)', lineHeight: 1, fontVariantNumeric: 'tabular-nums', color: 'currentColor' }}>{money(current, cur)}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', color: 'var(--text-secondary)' }}>of {money(goal, cur)}</span>
        </div>
        <div style={{ height: 14, marginTop: 18, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: pct + '%', borderRadius: 999, background: met ? 'var(--bar-billed)' : 'var(--mount-lavender)', transition: 'width var(--dur-slow) var(--ease-standard)' }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'currentColor' }}>
            {met ? 'Goal met — anything now is ahead' : money(remaining, cur) + ' to go'}
          </span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{Math.round(pct)}%</span>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(230px,1fr))', gap: 16 }}>
        <Card padding="lg">
          <Field id="ig-goal" label="Monthly goal" hint="What you want to bring in each month">
            <MoneyInput id="ig-goal" currency={cur} value={goal} onChange={(e) => setGoal(Number(e.target.value) || 0)} />
          </Field>
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            {[3000, 5000, 8000, 12000].map((g) => (
              <Button key={g} size="sm" variant={goal === g ? 'primary' : 'secondary'} onClick={() => setGoal(g)}>{money(g, cur).replace('.00', '')}</Button>
            ))}
          </div>
        </Card>
        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 12 })}>Where it stands</div>
          {[['Paid', paid, 'sage'], ['Sent, not yet paid', sent, 'sky'], ['Still needed', remaining, 'butter']].map(([k, v, t]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ width: 9, height: 9, borderRadius: '50%', flex: '0 0 auto', background: 'var(--mount-' + t + ')' }} />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{k}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{money(v, cur)}</span>
            </div>
          ))}
        </Card>
      </div>
    </Body>
  );
}

/* ========================= 4. Tax Calculator =========================
   An estimate, labelled as one. Income, a rate, and deductions in — estimated
   tax and what is left after it out. It offers your real settled income as a
   starting figure rather than making you look it up. */
function TaxCalcApp({ data, save, ctx }) {
  const IV = ctx.IV;
  const realIncome = IV.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const d = data || {};
  const [income, setIncome] = React.useState(d.income != null ? d.income : Math.round(realIncome));
  const [rate, setRate] = React.useState(d.rate != null ? d.rate : 30);
  const [deduct, setDeduct] = React.useState(d.deduct != null ? d.deduct : 1200);
  React.useEffect(() => { save({ income: income, rate: rate, deduct: deduct }); }, [income, rate, deduct]);

  const taxable = Math.max(0, income - deduct);
  const tax = taxable * (rate / 100);
  const after = income - tax;
  const cur = IV.business.currency;

  return (
    <Body>
      <Head sub="An estimate, not advice" title="Tax calculator" />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))', gap: 16, alignItems: 'start' }}>
        <Card padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Field id="tx-inc" label="Income" hint={realIncome ? 'Your settled invoices come to ' + money(realIncome, cur) : undefined}>
              <MoneyInput id="tx-inc" currency={cur} value={income} onChange={(e) => setIncome(Number(e.target.value) || 0)} />
            </Field>
            {realIncome && Math.round(realIncome) !== income ? (
              <Button size="sm" variant="secondary" iconLeft="download" onClick={() => setIncome(Math.round(realIncome))}>Use my settled income</Button>
            ) : null}
            <Field id="tx-rate" label="Tax rate" hint="Your marginal or flat rate, whichever applies">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <input
                  id="tx-rate"
                  type="range"
                  min="0" max="60" step="1"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  style={{ flex: 1, accentColor: 'var(--accent)' }}
                />
                <span style={{ width: 46, textAlign: 'right', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{rate}%</span>
              </div>
            </Field>
            <Field id="tx-ded" label="Deductible costs" hint="Equipment, software, travel, the accountant">
              <MoneyInput id="tx-ded" currency={cur} value={deduct} onChange={(e) => setDeduct(Number(e.target.value) || 0)} />
            </Field>
          </div>
        </Card>

        <Card padding="lg" tint="butter">
          <div style={Object.assign({}, label, { color: 'currentColor', marginBottom: 14 })}>Estimated</div>
          <div style={{ marginBottom: 18 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>Tax to set aside</div>
            <div style={figure}>{money(tax, cur)}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[['Income', income], ['Less deductions', -deduct], ['Taxable', taxable]].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{k}</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{v < 0 ? '−' : ''}{money(v, cur)}</span>
              </div>
            ))}
            <div style={{ height: 1, background: 'var(--border-strong)' }} />
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'currentColor' }}>Left after tax</span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'currentColor' }}>{money(after, cur)}</span>
            </div>
          </div>
          <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            A rough figure to plan with. It knows nothing about your brackets, allowances or local rules — an accountant does.
          </p>
        </Card>
      </div>
    </Body>
  );
}

/* =========================== 5. Reminder ===========================
   Small, dated reminders that surface in the app's own Notification Centre.
   Anything due today or earlier and still open is what the centre shows. */
function ReminderApp({ data, save }) {
  const rows = (data && data.rows) || [];
  const [what, setWhat] = React.useState('');
  const [date, setDate] = React.useState('2026-09-10');
  const [at, setAt] = React.useState('09:00');

  const add = () => {
    if (!what.trim()) return;
    save({ rows: rows.concat([{ id: uid(), what: what.trim(), date: date, at: at, done: false }]) });
    setWhat('');
  };
  const patch = (id, next) => save({ rows: rows.map((r) => (r.id === id ? Object.assign({}, r, next) : r)) });
  const drop = (id) => save({ rows: rows.filter((r) => r.id !== id) });

  const sorted = rows.slice().sort((a, b) => (a.done === b.done ? (a.date + a.at).localeCompare(b.date + b.at) : a.done ? 1 : -1));
  const open = rows.filter((r) => !r.done);

  return (
    <Body>
      <Head sub={open.length ? open.length + ' still to do' : 'All clear'} title="Reminders" />

      <Card padding="md" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <span style={{ flex: '1 1 200px', minWidth: 0 }}>
            <Field id="rm-what" label="Remind me to">
              <Input id="rm-what" value={what} onChange={(e) => setWhat(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} placeholder="Chase the Foldwell balance" />
            </Field>
          </span>
          <span style={{ width: 148 }}>
            <Field id="rm-date" label="Date">
              <Input id="rm-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </span>
          <span style={{ width: 116 }}>
            <Field id="rm-at" label="Time">
              <Input id="rm-at" type="time" value={at} onChange={(e) => setAt(e.target.value)} />
            </Field>
          </span>
          <Button size="md" iconLeft="plus" onClick={add} disabled={!what.trim()}>Add</Button>
        </div>
      </Card>

      {!rows.length ? (
        <EmptyState icon="bell" tint="butter" title="Nothing to remember" description="Add one and it will turn up in your Notification Centre when it is due." />
      ) : (
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {sorted.map((r, i) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none', opacity: r.done ? 0.55 : 1 }}>
              <Checkbox id={'rm-' + r.id} checked={r.done} onChange={(v) => patch(r.id, { done: v })} label="" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)', textDecoration: r.done ? 'line-through' : 'none' }}>{r.what}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{r.date} · {r.at}</span>
              </span>
              <IconButton icon="trash-2" label={'Delete ' + r.what} variant="ghost" size="sm" onClick={() => drop(r.id)} />
            </div>
          ))}
        </Card>
      )}
    </Body>
  );
}

/* =========================== 6. Stopwatch ===========================
   Deliberately not the app's timer: nothing here is billable, nothing is
   saved to a project. Start, pause, reset, lap. */
function StopwatchApp({ data, save }) {
  const d = data || {};
  const [ms, setMs] = React.useState(d.ms || 0);
  const [going, setGoing] = React.useState(false);
  const [laps, setLaps] = React.useState(d.laps || []);
  const anchor = React.useRef(0);

  React.useEffect(() => {
    if (!going) return undefined;
    anchor.current = Date.now() - ms;
    let raf;
    const step = () => { setMs(Date.now() - anchor.current); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [going]);

  React.useEffect(() => { if (!going) save({ ms: ms, laps: laps }); }, [going, laps]);

  const fmt = (t) => {
    const cs = Math.floor((t % 1000) / 10);
    const s = Math.floor(t / 1000) % 60;
    const m = Math.floor(t / 60000);
    return m + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  };
  const lap = () => {
    const prev = laps.length ? laps[0].at : 0;
    setLaps([{ id: uid(), n: laps.length + 1, at: ms, split: ms - prev }].concat(laps));
  };

  return (
    <Body>
      <Head sub="Not billable — just a stopwatch" title="Stopwatch" />
      <Card padding="lg" tint={going ? 'lavender' : 'cream'} style={{ marginBottom: 16, textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 62, lineHeight: 1, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums', color: 'currentColor' }}>{fmt(ms)}</div>
        <div style={{ display: 'flex', gap: 9, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
          <Button size="md" iconLeft={going ? 'pause' : 'play'} onClick={() => setGoing(!going)}>{going ? 'Pause' : ms ? 'Resume' : 'Start'}</Button>
          <Button size="md" variant="secondary" iconLeft="flag" onClick={lap} disabled={!going}>Lap</Button>
          <Button size="md" variant="ghost" iconLeft="rotate-ccw" onClick={() => { setGoing(false); setMs(0); setLaps([]); }} disabled={!ms}>Reset</Button>
        </div>
      </Card>

      {laps.length ? (
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {laps.map((l, i) => (
            <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <span style={{ width: 34, fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>#{l.n}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>+{fmt(l.split)}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{fmt(l.at)}</span>
            </div>
          ))}
        </Card>
      ) : null}
    </Body>
  );
}

/* =========================== 7. Checklist ===========================
   Reusable lists, because the same five things happen at the start of every
   job. Ships with a new-client list; you can add your own and reset one to
   run it again. */
const CHECK_SEED = [
  { id: 'c1', name: 'New client', items: [
    { id: 'i1', t: 'Contract signed', done: true },
    { id: 'i2', t: 'Deposit received', done: true },
    { id: 'i3', t: 'Project created in Involets', done: false },
    { id: 'i4', t: 'Assets and access received', done: false },
    { id: 'i5', t: 'Kickoff call done', done: false },
  ] },
  { id: 'c2', name: 'Wrapping up a project', items: [
    { id: 'j1', t: 'Final files delivered', done: false },
    { id: 'j2', t: 'All time logged', done: false },
    { id: 'j3', t: 'Final invoice sent', done: false },
    { id: 'j4', t: 'Ask for a testimonial', done: false },
  ] },
];

function ChecklistApp({ data, save }) {
  const lists = (data && data.lists) || CHECK_SEED;
  const [sel, setSel] = React.useState(lists[0] ? lists[0].id : null);
  const [adding, setAdding] = React.useState('');
  const [newList, setNewList] = React.useState('');

  const list = lists.filter((l) => l.id === sel)[0] || lists[0];
  const put = (next) => save({ lists: next });
  const patchItem = (iid, done) => put(lists.map((l) => (l.id === list.id ? Object.assign({}, l, { items: l.items.map((it) => (it.id === iid ? Object.assign({}, it, { done: done }) : it)) }) : l)));
  const addItem = () => {
    if (!adding.trim()) return;
    put(lists.map((l) => (l.id === list.id ? Object.assign({}, l, { items: l.items.concat([{ id: uid(), t: adding.trim(), done: false }]) }) : l)));
    setAdding('');
  };
  const dropItem = (iid) => put(lists.map((l) => (l.id === list.id ? Object.assign({}, l, { items: l.items.filter((it) => it.id !== iid) }) : l)));
  const resetList = () => put(lists.map((l) => (l.id === list.id ? Object.assign({}, l, { items: l.items.map((it) => Object.assign({}, it, { done: false })) }) : l)));
  const addList = () => {
    if (!newList.trim()) return;
    const id = uid();
    put(lists.concat([{ id: id, name: newList.trim(), items: [] }]));
    setSel(id);
    setNewList('');
  };
  const dropList = () => {
    const rest = lists.filter((l) => l.id !== list.id);
    put(rest);
    setSel(rest[0] ? rest[0].id : null);
  };

  if (!list) {
    return (
      <Body>
        <Head sub="No lists" title="Checklists" />
        <Card padding="md">
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <span style={{ flex: 1 }}><Field id="ck-new" label="New checklist"><Input id="ck-new" value={newList} onChange={(e) => setNewList(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addList(); }} placeholder="Monthly admin" /></Field></span>
            <Button size="md" iconLeft="plus" onClick={addList}>Create</Button>
          </div>
        </Card>
      </Body>
    );
  }

  const done = list.items.filter((i) => i.done).length;
  return (
    <div style={{ height: '100%', display: 'flex', minHeight: 0 }}>
      {/* the lists themselves down the left, because switching between them is
          the whole point of reusable checklists */}
      <div style={{ width: 190, flex: '0 0 auto', borderRight: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)', overflowY: 'auto', padding: 10 }}>
        <div style={Object.assign({}, label, { padding: '4px 8px 8px' })}>Checklists</div>
        {lists.map((l) => {
          const on = l.id === list.id;
          const d2 = l.items.filter((i) => i.done).length;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setSel(l.id)}
              style={{ display: 'block', width: '100%', padding: '9px 10px', marginBottom: 4, textAlign: 'left', border: '1px solid ' + (on ? 'var(--border-subtle)' : 'transparent'), borderRadius: 'var(--radius-sm)', background: on ? 'var(--surface-card)' : 'transparent', boxShadow: on ? 'var(--shadow-xs)' : 'none', cursor: 'pointer' }}
            >
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: on ? 'var(--fw-semibold)' : 'var(--fw-regular)', color: 'var(--text-title)' }}>{l.name}</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{d2} of {l.items.length}</span>
            </button>
          );
        })}
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <Input id="ck-add-list" size="sm" value={newList} onChange={(e) => setNewList(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addList(); }} placeholder="New list" />
          <IconButton icon="plus" label="Add checklist" variant="secondary" size="sm" onClick={addList} />
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: PAD }}>
        <Head
          sub={done + ' of ' + list.items.length + ' done'}
          title={list.name}
          right={
            <span style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={resetList} disabled={!done}>Reset</Button>
              <IconButton icon="trash-2" label={'Delete ' + list.name} variant="ghost" size="sm" onClick={dropList} />
            </span>
          }
        />
        <div style={{ height: 8, marginBottom: 16, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: (list.items.length ? (done / list.items.length) * 100 : 0) + '%', borderRadius: 999, background: 'var(--bar-billed)', transition: 'width var(--dur-base) var(--ease-standard)' }} />
        </div>

        <Card padding="none" style={{ overflow: 'hidden', marginBottom: 14 }}>
          {list.items.map((it, i) => (
            <div key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <Checkbox id={'ck-' + it.id} checked={it.done} onChange={(v) => patchItem(it.id, v)} label="" />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: it.done ? 'var(--text-muted)' : 'var(--text-title)', textDecoration: it.done ? 'line-through' : 'none' }}>{it.t}</span>
              <IconButton icon="x" label={'Remove ' + it.t} variant="ghost" size="sm" onClick={() => dropItem(it.id)} />
            </div>
          ))}
          {!list.items.length ? <div style={{ padding: '22px 14px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Nothing on this list yet.</div> : null}
        </Card>

        <div style={{ display: 'flex', gap: 9 }}>
          <Input id="ck-item" value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addItem(); }} placeholder="Add a step" />
          <Button size="md" iconLeft="plus" onClick={addItem} disabled={!adding.trim()}>Add</Button>
        </div>
      </div>
    </div>
  );
}

/* =========================== 8. Bookmarks =========================== */
const BM_SEED = [
  { id: 'b1', name: 'Companies House', url: 'https://find-and-update.company-information.service.gov.uk', cat: 'Admin' },
  { id: 'b2', name: 'Contract templates', url: 'https://stationery.example/contracts', cat: 'Admin' },
  { id: 'b3', name: 'Type foundry', url: 'https://fonts.example', cat: 'Resources' },
];

function BookmarksApp({ data, save }) {
  const rows = (data && data.rows) || BM_SEED;
  const [q, setQ] = React.useState('');
  const [edit, setEdit] = React.useState(null);
  const [form, setForm] = React.useState({ name: '', url: '', cat: '' });

  const put = (next) => save({ rows: next });
  const shown = rows.filter((r) => !q || (r.name + r.url + (r.cat || '')).toLowerCase().indexOf(q.toLowerCase()) !== -1);
  const cats = shown.reduce((m, r) => { const k = r.cat || 'Unsorted'; (m[k] = m[k] || []).push(r); return m; }, {});

  const submit = () => {
    if (!form.name.trim() || !form.url.trim()) return;
    const url = form.url.indexOf('://') === -1 ? 'https://' + form.url.trim() : form.url.trim();
    if (edit && edit !== 'new') put(rows.map((r) => (r.id === edit ? Object.assign({}, r, { name: form.name.trim(), url: url, cat: form.cat.trim() }) : r)));
    else put(rows.concat([{ id: uid(), name: form.name.trim(), url: url, cat: form.cat.trim() }]));
    setEdit(null);
  };

  return (
    <Body>
      <Head
        sub={rows.length + ' saved'}
        title="Bookmarks"
        right={
          <span style={{ display: 'flex', gap: 8 }}>
            <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find" style={{ width: 150 }} />
            <Button size="sm" iconLeft="plus" onClick={() => { setForm({ name: '', url: '', cat: '' }); setEdit('new'); }}>Add</Button>
          </span>
        }
      />

      {edit ? (
        <Card padding="md" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 12 }}>
            <Field id="bm-name" label="Name"><Input id="bm-name" value={form.name} onChange={(e) => setForm(Object.assign({}, form, { name: e.target.value }))} placeholder="Companies House" /></Field>
            <Field id="bm-url" label="Address"><Input id="bm-url" value={form.url} onChange={(e) => setForm(Object.assign({}, form, { url: e.target.value }))} placeholder="example.com" /></Field>
            <Field id="bm-cat" label="Category" hint="Optional"><Input id="bm-cat" value={form.cat} onChange={(e) => setForm(Object.assign({}, form, { cat: e.target.value }))} placeholder="Admin" /></Field>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" onClick={submit} disabled={!form.name.trim() || !form.url.trim()}>{edit === 'new' ? 'Add bookmark' : 'Save'}</Button>
            <Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
          </div>
        </Card>
      ) : null}

      {!shown.length ? (
        <EmptyState icon="bookmark" tint="sky" title={q ? 'Nothing matches that' : 'No bookmarks yet'} description={q ? 'Try a different word.' : 'The pages you keep going back to.'} />
      ) : Object.keys(cats).sort().map((k) => (
        <div key={k} style={{ marginBottom: 16 }}>
          <div style={Object.assign({}, label, { marginBottom: 8 })}>{k}</div>
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {cats[k].map((r, i) => (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-sky)', color: 'var(--ink-sky)' }}>
                  <Icon name="globe" size={15} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{r.name}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.url.replace(/^https?:\/\//, '')}</span>
                </span>
                <Button size="sm" variant="secondary" iconRight="arrow-up-right" as="a" href={r.url} target="_blank" rel="noreferrer">Open</Button>
                <IconButton icon="pencil" label={'Edit ' + r.name} variant="ghost" size="sm" onClick={() => { setForm({ name: r.name, url: r.url, cat: r.cat || '' }); setEdit(r.id); }} />
                <IconButton icon="trash-2" label={'Delete ' + r.name} variant="ghost" size="sm" onClick={() => put(rows.filter((x) => x.id !== r.id))} />
              </div>
            ))}
          </Card>
        </div>
      ))}
    </Body>
  );
}

/* ================= 9 & 13. Time zones and World Clock =================
   Both read from one table of cities, because they are two views of the same
   fact: what time it is somewhere else. The converter answers "if it is 3pm
   here, what is it there"; the clock just shows now.

   Offsets come from the browser's timezone database, so they follow daylight
   saving on their own. */
/* Every zone in the world, named by a city in it — and the offset is no
   longer a hand-typed number. It is read from the browser's own timezone
   database through Intl, so it follows daylight saving: London is +1 in July
   and +0 in January without anybody editing this list. The value is cached
   for a quarter of an hour, which is the coarsest any zone ever changes. */
const ZONES = [
  ['Abidjan', 'CI', 'Africa/Abidjan'], ['Accra', 'GH', 'Africa/Accra'],
  ['Addis Ababa', 'ET', 'Africa/Addis_Ababa'], ['Adelaide', 'AU', 'Australia/Adelaide'],
  ['Algiers', 'DZ', 'Africa/Algiers'], ['Almaty', 'KZ', 'Asia/Almaty'],
  ['Amman', 'JO', 'Asia/Amman'], ['Amsterdam', 'NL', 'Europe/Amsterdam'],
  ['Anchorage', 'US', 'America/Anchorage'], ['Ankara', 'TR', 'Europe/Istanbul'],
  ['Antananarivo', 'MG', 'Indian/Antananarivo'], ['Apia', 'WS', 'Pacific/Apia'],
  ['Asunción', 'PY', 'America/Asuncion'], ['Athens', 'GR', 'Europe/Athens'],
  ['Auckland', 'NZ', 'Pacific/Auckland'], ['Baghdad', 'IQ', 'Asia/Baghdad'],
  ['Baku', 'AZ', 'Asia/Baku'], ['Bangkok', 'TH', 'Asia/Bangkok'],
  ['Barcelona', 'ES', 'Europe/Madrid'], ['Beirut', 'LB', 'Asia/Beirut'],
  ['Belgrade', 'RS', 'Europe/Belgrade'], ['Bengaluru', 'IN', 'Asia/Kolkata'],
  ['Berlin', 'DE', 'Europe/Berlin'], ['Bogotá', 'CO', 'America/Bogota'],
  ['Boston', 'US', 'America/New_York'], ['Brasília', 'BR', 'America/Sao_Paulo'],
  ['Bratislava', 'SK', 'Europe/Bratislava'], ['Brisbane', 'AU', 'Australia/Brisbane'],
  ['Brussels', 'BE', 'Europe/Brussels'], ['Bucharest', 'RO', 'Europe/Bucharest'],
  ['Budapest', 'HU', 'Europe/Budapest'], ['Buenos Aires', 'AR', 'America/Argentina/Buenos_Aires'],
  ['Cairo', 'EG', 'Africa/Cairo'], ['Calgary', 'CA', 'America/Edmonton'],
  ['Cape Town', 'ZA', 'Africa/Johannesburg'], ['Caracas', 'VE', 'America/Caracas'],
  ['Casablanca', 'MA', 'Africa/Casablanca'], ['Chicago', 'US', 'America/Chicago'],
  ['Chișinău', 'MD', 'Europe/Chisinau'], ['Colombo', 'LK', 'Asia/Colombo'],
  ['Copenhagen', 'DK', 'Europe/Copenhagen'], ['Dakar', 'SN', 'Africa/Dakar'],
  ['Dallas', 'US', 'America/Chicago'], ['Dar es Salaam', 'TZ', 'Africa/Dar_es_Salaam'],
  ['Delhi', 'IN', 'Asia/Kolkata'], ['Denver', 'US', 'America/Denver'],
  ['Dhaka', 'BD', 'Asia/Dhaka'], ['Doha', 'QA', 'Asia/Qatar'],
  ['Dubai', 'AE', 'Asia/Dubai'], ['Dublin', 'IE', 'Europe/Dublin'],
  ['Durban', 'ZA', 'Africa/Johannesburg'], ['Edinburgh', 'GB', 'Europe/London'],
  ['Fiji', 'FJ', 'Pacific/Fiji'], ['Frankfurt', 'DE', 'Europe/Berlin'],
  ['Guatemala City', 'GT', 'America/Guatemala'], ['Guayaquil', 'EC', 'America/Guayaquil'],
  ['Halifax', 'CA', 'America/Halifax'], ['Hanoi', 'VN', 'Asia/Ho_Chi_Minh'],
  ['Harare', 'ZW', 'Africa/Harare'], ['Havana', 'CU', 'America/Havana'],
  ['Helsinki', 'FI', 'Europe/Helsinki'], ['Ho Chi Minh City', 'VN', 'Asia/Ho_Chi_Minh'],
  ['Hong Kong', 'HK', 'Asia/Hong_Kong'], ['Honolulu', 'US', 'Pacific/Honolulu'],
  ['Houston', 'US', 'America/Chicago'], ['Islamabad', 'PK', 'Asia/Karachi'],
  ['Istanbul', 'TR', 'Europe/Istanbul'], ['Jakarta', 'ID', 'Asia/Jakarta'],
  ['Jerusalem', 'IL', 'Asia/Jerusalem'], ['Johannesburg', 'ZA', 'Africa/Johannesburg'],
  ['Kabul', 'AF', 'Asia/Kabul'], ['Kampala', 'UG', 'Africa/Kampala'],
  ['Karachi', 'PK', 'Asia/Karachi'], ['Kathmandu', 'NP', 'Asia/Kathmandu'],
  ['Khartoum', 'SD', 'Africa/Khartoum'], ['Kigali', 'RW', 'Africa/Kigali'],
  ['Kingston', 'JM', 'America/Jamaica'], ['Kinshasa', 'CD', 'Africa/Kinshasa'],
  ['Kolkata', 'IN', 'Asia/Kolkata'], ['Kuala Lumpur', 'MY', 'Asia/Kuala_Lumpur'],
  ['Kuwait City', 'KW', 'Asia/Kuwait'], ['Kyiv', 'UA', 'Europe/Kyiv'],
  ['Lagos', 'NG', 'Africa/Lagos'], ['Lahore', 'PK', 'Asia/Karachi'],
  ['La Paz', 'BO', 'America/La_Paz'], ['Las Vegas', 'US', 'America/Los_Angeles'],
  ['Lima', 'PE', 'America/Lima'], ['Lisbon', 'PT', 'Europe/Lisbon'],
  ['Ljubljana', 'SI', 'Europe/Ljubljana'], ['London', 'GB', 'Europe/London'],
  ['Los Angeles', 'US', 'America/Los_Angeles'], ['Luanda', 'AO', 'Africa/Luanda'],
  ['Luxembourg', 'LU', 'Europe/Luxembourg'], ['Madrid', 'ES', 'Europe/Madrid'],
  ['Managua', 'NI', 'America/Managua'], ['Manama', 'BH', 'Asia/Bahrain'],
  ['Manila', 'PH', 'Asia/Manila'], ['Maputo', 'MZ', 'Africa/Maputo'],
  ['Marrakesh', 'MA', 'Africa/Casablanca'], ['Melbourne', 'AU', 'Australia/Melbourne'],
  ['Mexico City', 'MX', 'America/Mexico_City'], ['Miami', 'US', 'America/New_York'],
  ['Milan', 'IT', 'Europe/Rome'], ['Minneapolis', 'US', 'America/Chicago'],
  ['Minsk', 'BY', 'Europe/Minsk'], ['Montevideo', 'UY', 'America/Montevideo'],
  ['Montréal', 'CA', 'America/Toronto'], ['Moscow', 'RU', 'Europe/Moscow'],
  ['Mumbai', 'IN', 'Asia/Kolkata'], ['Munich', 'DE', 'Europe/Berlin'],
  ['Muscat', 'OM', 'Asia/Muscat'], ['Nairobi', 'KE', 'Africa/Nairobi'],
  ['Nashville', 'US', 'America/Chicago'], ['Nassau', 'BS', 'America/Nassau'],
  ['New Orleans', 'US', 'America/Chicago'], ['New York', 'US', 'America/New_York'],
  ['Nicosia', 'CY', 'Asia/Nicosia'], ['Nouméa', 'NC', 'Pacific/Noumea'],
  ['Novosibirsk', 'RU', 'Asia/Novosibirsk'], ['Oslo', 'NO', 'Europe/Oslo'],
  ['Ottawa', 'CA', 'America/Toronto'], ['Panama City', 'PA', 'America/Panama'],
  ['Paramaribo', 'SR', 'America/Paramaribo'], ['Paris', 'FR', 'Europe/Paris'],
  ['Perth', 'AU', 'Australia/Perth'], ['Phnom Penh', 'KH', 'Asia/Phnom_Penh'],
  ['Phoenix', 'US', 'America/Phoenix'], ['Port Moresby', 'PG', 'Pacific/Port_Moresby'],
  ['Portland', 'US', 'America/Los_Angeles'], ['Porto', 'PT', 'Europe/Lisbon'],
  ['Prague', 'CZ', 'Europe/Prague'], ['Pretoria', 'ZA', 'Africa/Johannesburg'],
  ['Pyongyang', 'KP', 'Asia/Pyongyang'], ['Quito', 'EC', 'America/Guayaquil'],
  ['Rabat', 'MA', 'Africa/Casablanca'], ['Reykjavík', 'IS', 'Atlantic/Reykjavik'],
  ['Riga', 'LV', 'Europe/Riga'], ['Rio de Janeiro', 'BR', 'America/Sao_Paulo'],
  ['Riyadh', 'SA', 'Asia/Riyadh'], ['Rome', 'IT', 'Europe/Rome'],
  ['Saint Petersburg', 'RU', 'Europe/Moscow'], ['Samarkand', 'UZ', 'Asia/Samarkand'],
  ['San Diego', 'US', 'America/Los_Angeles'], ['San Francisco', 'US', 'America/Los_Angeles'],
  ['San José', 'CR', 'America/Costa_Rica'], ['San Juan', 'PR', 'America/Puerto_Rico'],
  ['San Salvador', 'SV', 'America/El_Salvador'], ['Santiago', 'CL', 'America/Santiago'],
  ['Santo Domingo', 'DO', 'America/Santo_Domingo'], ['São Paulo', 'BR', 'America/Sao_Paulo'],
  ['Sarajevo', 'BA', 'Europe/Sarajevo'], ['Seattle', 'US', 'America/Los_Angeles'],
  ['Seoul', 'KR', 'Asia/Seoul'], ['Shanghai', 'CN', 'Asia/Shanghai'],
  ['Shenzhen', 'CN', 'Asia/Shanghai'], ['Singapore', 'SG', 'Asia/Singapore'],
  ['Skopje', 'MK', 'Europe/Skopje'], ['Sofia', 'BG', 'Europe/Sofia'],
  ['Stockholm', 'SE', 'Europe/Stockholm'], ['Suva', 'FJ', 'Pacific/Fiji'],
  ['Sydney', 'AU', 'Australia/Sydney'], ['Taipei', 'TW', 'Asia/Taipei'],
  ['Tallinn', 'EE', 'Europe/Tallinn'], ['Tashkent', 'UZ', 'Asia/Tashkent'],
  ['Tbilisi', 'GE', 'Asia/Tbilisi'], ['Tehran', 'IR', 'Asia/Tehran'],
  ['Tel Aviv', 'IL', 'Asia/Jerusalem'], ['Tirana', 'AL', 'Europe/Tirane'],
  ['Tokyo', 'JP', 'Asia/Tokyo'], ['Toronto', 'CA', 'America/Toronto'],
  ['Tripoli', 'LY', 'Africa/Tripoli'], ['Tunis', 'TN', 'Africa/Tunis'],
  ['Ulaanbaatar', 'MN', 'Asia/Ulaanbaatar'], ['Vancouver', 'CA', 'America/Vancouver'],
  ['Vienna', 'AT', 'Europe/Vienna'], ['Vilnius', 'LT', 'Europe/Vilnius'],
  ['Warsaw', 'PL', 'Europe/Warsaw'], ['Washington', 'US', 'America/New_York'],
  ['Wellington', 'NZ', 'Pacific/Auckland'], ['Windhoek', 'NA', 'Africa/Windhoek'],
  ['Winnipeg', 'CA', 'America/Winnipeg'], ['Yangon', 'MM', 'Asia/Yangon'],
  ['Yerevan', 'AM', 'Asia/Yerevan'], ['Zagreb', 'HR', 'Europe/Zagreb'],
  ['Zürich', 'CH', 'Europe/Zurich'],
];

/* Hours east of UTC for a zone, right now. Cached, because reading it is a
   formatter construction and the grid asks for it once per card per tick. */
const OFFSETS = {};
let offsetsAt = 0;
function offsetOf(zone) {
  const now = Date.now();
  if (now - offsetsAt > 900000) { Object.keys(OFFSETS).forEach((k) => { delete OFFSETS[k]; }); offsetsAt = now; }
  if (OFFSETS[zone] != null) return OFFSETS[zone];
  let off = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(new Date());
    const name = (parts.filter((p) => p.type === 'timeZoneName')[0] || {}).value || 'GMT';
    const m = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
    if (m) off = (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) + (parseInt(m[3] || '0', 10) / 60));
  } catch (e) { off = 0; }
  OFFSETS[zone] = off;
  return off;
}

/* A stable id that survives a renamed city, and never collides. */
const slug = (name, cc) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') + '-' + cc.toLowerCase();

const CITIES = ZONES.map(([name, cc, zone]) => {
  const c = { id: slug(name, cc), name: name, cc: cc, zone: zone };
  /* `off` is read as a plain number all over the app; keeping it a getter
     means every one of those reads is DST-correct without being rewritten. */
  Object.defineProperty(c, 'off', { get: () => offsetOf(zone), enumerable: true });
  return c;
});

/* The ids this app shipped with, so a desk saved before the list grew still
   opens on the cities it had. */
const LEGACY = {
  dhaka: 'dhaka-bd', london: 'london-gb', newyork: 'newyork-us', berlin: 'berlin-de',
  sf: 'sanfrancisco-us', tokyo: 'tokyo-jp', sydney: 'sydney-au', dubai: 'dubai-ae',
  saopaulo: 'saopaulo-br', lagos: 'lagos-ng', mumbai: 'mumbai-in', singapore: 'singapore-sg',
  toronto: 'toronto-ca', paris: 'paris-fr', auckland: 'auckland-nz',
};

const cityById = (id) => CITIES.filter((c) => c.id === id)[0] || CITIES.filter((c) => c.id === LEGACY[id])[0];

/* minutes-since-midnight in a city, from a UTC instant */
const localMinutes = (utcMs, off) => {
  const m = Math.floor(utcMs / 60000) + off * 60;
  return ((m % 1440) + 1440) % 1440;
};
const hhmm = (mins) => {
  const h = Math.floor(mins / 60) % 24;
  const m = Math.floor(mins % 60);
  const ap = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + ap;
};
const dayPart = (mins) => (mins < 360 ? 'night' : mins < 720 ? 'morning' : mins < 1080 ? 'afternoon' : mins < 1320 ? 'evening' : 'night');

function CityPicker({ used, onAdd }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState('');
  const ref = React.useRef(null);
  const field = React.useRef(null);
  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); };
  }, [open]);
  /* A hundred and eighty cities is a list you type at, not one you scroll, so
     the field takes the caret the moment the panel opens. */
  React.useEffect(() => {
    if (!open) { setQ(''); return; }
    const t = setTimeout(() => { if (field.current) field.current.focus(); }, 30);
    return () => clearTimeout(t);
  }, [open]);

  const left = CITIES.filter((c) => used.indexOf(c.id) === -1);
  const term = q.trim().toLowerCase();
  /* Name, country code and zone all match, so "asia", "IN" and "kolkata"
     each find Kolkata — and a typed offset finds a whole column of the map. */
  const shown = !term ? left : left.filter((c) => {
    const off = 'utc' + (c.off >= 0 ? '+' : '−') + c.off;
    return (c.name + ' ' + c.cc + ' ' + c.zone.replace(/[_/]/g, ' ') + ' ' + off).toLowerCase().indexOf(term) !== -1;
  });
  const add = (id) => { onAdd(id); setOpen(false); };

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <Button size="sm" iconLeft="plus" onClick={() => setOpen((v) => !v)} disabled={!left.length}>Add a city</Button>
      {open ? (
        <span style={{ position: 'absolute', top: 38, right: 0, zIndex: 30, display: 'flex', flexDirection: 'column', width: 268, maxHeight: 322, padding: 5, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
          <span style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 7, padding: '2px 8px 7px', borderBottom: '1px solid var(--border-hairline)', marginBottom: 4 }}>
            <Icon name="search" size={14} color="var(--text-muted)" />
            <input
              ref={field}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && shown.length) { e.preventDefault(); add(shown[0].id); } }}
              placeholder="City, country or zone"
              aria-label="Search cities"
              style={{ flex: 1, minWidth: 0, height: 26, padding: 0, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}
            />
            {q ? (
              <button type="button" onClick={() => { setQ(''); if (field.current) field.current.focus(); }} aria-label="Clear the search"
                style={{ display: 'flex', padding: 2, border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <Icon name="x" size={13} />
              </button>
            ) : null}
          </span>
          <span style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {shown.length === 0 ? (
              <span style={{ display: 'block', padding: '14px 10px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                Nothing matches “{q.trim()}”.
              </span>
            ) : shown.map((c) => (
              <button key={c.id} type="button" onClick={() => add(c.id)}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-sunken)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, minHeight: 34, padding: '0 9px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>{c.cc} · {c.zone.split('/')[0]}</span>
                </span>
                <span style={{ flex: '0 0 auto', fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)' }}>UTC{c.off >= 0 ? '+' : '−'}{Math.abs(c.off)}</span>
              </button>
            ))}
          </span>
          {!term ? (
            <span style={{ flex: '0 0 auto', padding: '6px 9px 3px', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
              {left.length} cities. Type to narrow it.
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

function TimeZoneApp({ data, save }) {
  const d = data || {};
  const [home, setHome] = React.useState(d.home || 'berlin');
  const [cities, setCities] = React.useState(d.cities || ['london', 'newyork', 'dhaka']);
  const [at, setAt] = React.useState(d.at || '15:00');
  React.useEffect(() => { save({ home: home, cities: cities, at: at }); }, [home, cities, at]);

  const H = cityById(home) || CITIES[0];
  const [hh, mm] = at.split(':').map(Number);
  /* the chosen wall-clock time at home, expressed as a UTC instant */
  const utcMins = (hh * 60 + (mm || 0)) - H.off * 60;

  return (
    <Body>
      <Head
        sub="Offsets follow daylight saving where the zone keeps it"
        title="Time zones"
        right={<CityPicker used={cities.concat([home])} onAdd={(id) => setCities(cities.concat([id]))} />}
      />

      <Card padding="md" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 14 }}>
          <Field id="tz-home" label="When it is">
            <Input id="tz-home" type="time" value={at} onChange={(e) => setAt(e.target.value)} />
          </Field>
          <Field id="tz-city" label="in">
            <window.IVC.PickerField id="tz-city" value={home} onChange={setHome} options={CITIES.map((c) => ({ value: c.id, label: c.name }))} />
          </Field>
        </div>
      </Card>

      <Card padding="none" style={{ overflow: 'hidden' }}>
        {cities.map((id, i) => {
          const c = cityById(id);
          if (!c) return null;
          const mins = ((utcMins + c.off * 60) % 1440 + 1440) % 1440;
          const part = dayPart(mins);
          const dayShift = Math.floor((utcMins + c.off * 60) / 1440);
          return (
            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: part === 'night' ? 'var(--paper-lavender)' : 'var(--paper-butter)', color: part === 'night' ? 'var(--ink-lavender)' : 'var(--ink-butter)' }}>
                <Icon name={part === 'night' ? 'moon' : part === 'morning' ? 'sunrise' : part === 'evening' ? 'sunset' : 'sun'} size={16} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{c.name}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  UTC{c.off >= 0 ? '+' : ''}{c.off} · {part}{dayShift > 0 ? ' · next day' : dayShift < 0 ? ' · previous day' : ''}
                </span>
              </span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{hhmm(mins)}</span>
              <IconButton icon="x" label={'Remove ' + c.name} variant="ghost" size="sm" onClick={() => setCities(cities.filter((x) => x !== id))} />
            </div>
          );
        })}
      </Card>
    </Body>
  );
}

function WorldClockApp({ data, save }) {
  const d = data || {};
  const [cities, setCities] = React.useState(d.cities || ['berlin', 'london', 'newyork', 'tokyo']);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { save({ cities: cities }); }, [cities]);
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  return (
    <Body>
      <Head sub={cities.length + ' cities'} title="World clock" right={<CityPicker used={cities} onAdd={(id) => setCities(cities.concat([id]))} />} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(196px,1fr))', gap: 14 }}>
        {cities.map((id) => {
          const c = cityById(id);
          if (!c) return null;
          const mins = localMinutes(now, c.off);
          const part = dayPart(mins);
          const night = part === 'night';
          const date = new Date(now + c.off * 3600000);
          return (
            <Card key={id} padding="md" tint={night ? 'lavender' : 'butter'} style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', top: 8, right: 8 }}>
                <IconButton icon="x" label={'Remove ' + c.name} variant="ghost" size="sm" onClick={() => setCities(cities.filter((x) => x !== id))} />
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Icon name={night ? 'moon' : part === 'morning' ? 'sunrise' : part === 'evening' ? 'sunset' : 'sun'} size={15} />
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'currentColor' }}>{c.cc}</span>
              </div>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{c.name}</div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1.15, letterSpacing: '-.016em', fontVariantNumeric: 'tabular-nums', color: 'currentColor' }}>{hhmm(mins)}</div>
              <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
                {date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}
              </div>
            </Card>
          );
        })}
      </div>
    </Body>
  );
}

/* ========================= 10. Unit Converter ========================= */
const UNITS = {
  Length: { base: 'm', list: [['mm', 0.001], ['cm', 0.01], ['m', 1], ['km', 1000], ['in', 0.0254], ['ft', 0.3048], ['yd', 0.9144], ['mi', 1609.344]] },
  Weight: { base: 'kg', list: [['g', 0.001], ['kg', 1], ['t', 1000], ['oz', 0.0283495], ['lb', 0.453592], ['st', 6.35029]] },
  Area: { base: 'm²', list: [['cm²', 0.0001], ['m²', 1], ['ha', 10000], ['km²', 1000000], ['ft²', 0.092903], ['ac', 4046.86]] },
  Volume: { base: 'l', list: [['ml', 0.001], ['l', 1], ['m³', 1000], ['fl oz', 0.0295735], ['pt', 0.473176], ['gal', 3.78541]] },
  Time: { base: 's', list: [['s', 1], ['min', 60], ['h', 3600], ['d', 86400], ['wk', 604800]] },
  Temperature: { base: '°C', list: [['°C', 1], ['°F', 1], ['K', 1]] },
};
const UNIT_KINDS = Object.keys(UNITS);

function UnitApp({ data, save }) {
  const d = data || {};
  const [kind, setKind] = React.useState(d.kind || 'Length');
  const [from, setFrom] = React.useState(d.from || 'm');
  const [to, setTo] = React.useState(d.to || 'ft');
  const [val, setVal] = React.useState(d.val != null ? d.val : 1);
  React.useEffect(() => { save({ kind: kind, from: from, to: to, val: val }); }, [kind, from, to, val]);

  const U = UNITS[kind];
  const factor = (u) => (U.list.filter((x) => x[0] === u)[0] || U.list[0])[1];

  /* Temperature is not a ratio, so it gets its own conversion rather than
     being forced through the factor table. */
  const convert = (n) => {
    if (kind !== 'Temperature') return (n * factor(from)) / factor(to);
    const c = from === '°C' ? n : from === '°F' ? (n - 32) * 5 / 9 : n - 273.15;
    return to === '°C' ? c : to === '°F' ? c * 9 / 5 + 32 : c + 273.15;
  };
  const result = convert(Number(val) || 0);
  const pretty = (n) => (Math.abs(n) >= 1000 || (Math.abs(n) < 0.001 && n !== 0) ? n.toPrecision(6) : String(Math.round(n * 1e6) / 1e6));

  const switchKind = (k) => {
    setKind(k);
    setFrom(UNITS[k].list[0][0]);
    setTo(UNITS[k].list[Math.min(1, UNITS[k].list.length - 1)][0]);
  };

  return (
    <Body>
      <Head sub="Six kinds" title="Unit converter" />
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 16 }}>
        {UNIT_KINDS.map((k) => (
          <Button key={k} size="sm" variant={kind === k ? 'primary' : 'secondary'} onClick={() => switchKind(k)}>{k}</Button>
        ))}
      </div>

      <Card padding="lg">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr)) auto repeat(auto-fit,minmax(180px,1fr))', gap: 14, alignItems: 'end' }}>
          <div>
            <Field id="un-val" label="From">
              <Input id="un-val" type="number" value={val} onChange={(e) => setVal(e.target.value)} />
            </Field>
            <div style={{ marginTop: 10 }}>
              <window.IVC.PickerField id="un-from" value={from} onChange={setFrom} options={U.list.map((u) => u[0])} />
            </div>
          </div>
          <IconButton icon="arrow-right-left" label="Swap the units" variant="secondary" size="md" onClick={() => { setFrom(to); setTo(from); }} style={{ marginBottom: 6 }} />
          <div>
            <div style={Object.assign({}, label, { marginBottom: 6 })}>To</div>
            <div style={{ minHeight: 44, display: 'flex', alignItems: 'center', padding: '0 14px', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-input)', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>
              {pretty(result)}
            </div>
            <div style={{ marginTop: 10 }}>
              <window.IVC.PickerField id="un-to" value={to} onChange={setTo} options={U.list.map((u) => u[0])} />
            </div>
          </div>
        </div>
        <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
          {pretty(Number(val) || 0)} {from} = {pretty(result)} {to}
        </p>
      </Card>
    </Body>
  );
}

/* Every circulating currency, ISO 4217 — 140 of them — each with its symbol
   and a rate per US dollar. The rates are a fixed snapshot and the app says so;
   the LIST is complete, so nobody has to work in a currency Involets forgot. */
/* ---------- indicative rates ----------
 *
 * Units per US dollar, and the only thing this file still says about a
 * currency. What a currency IS — its name, its symbol, how many decimals it
 * takes and which side the symbol goes on — belongs to window.IVCUR, which
 * carries every code in ISO 4217 and is what the rest of the product invoices
 * in. This app used to keep its own parallel table of a hundred and fifty-four,
 * and the two had already drifted: it listed NIS, which is not an ISO code at
 * all (the shekel is ILS), and ZWL, which Zimbabwe replaced with ZWG in 2024.
 *
 * These are sample figures, shown as "indicative" on their own row wherever
 * the European Central Bank does not publish the pair. Five of them — KPW,
 * MRU, SLE, SVC, ZWG — are new here because IVCUR knows codes the old table
 * had never heard of.
 */
const PER = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 157, CNY: 7.24, CHF: 0.88,
  CAD: 1.36, AUD: 1.51, NZD: 1.64, SEK: 10.5, NOK: 10.7, DKK: 6.87,
  ISK: 138, PLN: 3.97, CZK: 23.2, HUF: 358, RON: 4.58, BGN: 1.8,
  HRK: 6.93, RSD: 108, TRY: 32.3, RUB: 89, UAH: 40.2, BYN: 3.27,
  GEL: 2.69, AMD: 388, AZN: 1.7, KZT: 450, UZS: 12700, INR: 83.4,
  PKR: 278, BDT: 119.5, LKR: 300, NPR: 133, AFN: 71, MVR: 15.4,
  BTN: 83.4, MMK: 2100, THB: 36.5, VND: 25400, LAK: 21500, KHR: 4100,
  MYR: 4.7, SGD: 1.34, IDR: 16200, PHP: 58.3, BND: 1.34, KRW: 1370,
  TWD: 32.3, HKD: 7.81, MOP: 8.04, MNT: 3400, AED: 3.67, SAR: 3.75,
  QAR: 3.64, KWD: 0.31, BHD: 0.38, OMR: 0.38, JOD: 0.71, ILS: 3.7,
  LBP: 89500, IQD: 1310, IRR: 42000, SYP: 13000, YER: 250, EGP: 48.5,
  LYD: 4.85, TND: 3.12, DZD: 134, MAD: 9.9, ZAR: 18.2, NGN: 1580,
  GHS: 15.6, KES: 129, TZS: 2700, UGX: 3700, RWF: 1320, ETB: 119,
  XOF: 604, XAF: 604, ZMW: 26.5, MWK: 1740, MZN: 63.9, AOA: 912,
  BWP: 13.6, NAD: 18.2, MUR: 46.5, SCR: 14.3, MGA: 4550, SDG: 601,
  SOS: 571, CDF: 2850, MXN: 18.6, BRL: 5.42, ARS: 965, CLP: 945,
  COP: 4150, PEN: 3.74, UYU: 40.5, PYG: 7500, BOB: 6.91, VES: 36.6,
  CRC: 520, GTQ: 7.72, HNL: 24.8, NIO: 36.8, PAB: 1, DOP: 60.2,
  JMD: 157, TTD: 6.78, BBD: 2, BSD: 1, BZD: 2.01, XCD: 2.7,
  CUP: 24, HTG: 132, GYD: 209, SRD: 34.4, FJD: 2.25, PGK: 3.92,
  SBD: 8.5, VUV: 119, WST: 2.75, TOP: 2.36, XPF: 110, ALL: 93,
  MKD: 56.8, MDL: 17.6, BAM: 1.8, GIP: 0.79, KGS: 85, TJS: 10.7,
  TMT: 3.5, ERN: 15, DJF: 178, GMD: 68, GNF: 8600, LRD: 195,
  SLL: 22500, SZL: 18.2, LSL: 18.2, CVE: 101, STN: 22.5, KMF: 452,
  BIF: 2880, SSP: 1300, AWG: 1.79, ANG: 1.79, KYD: 0.83, BMD: 1,
  FKP: 0.79, SHP: 0.79, KPW: 900, MRU: 39.8, SLE: 22.5, SVC: 8.75,
  ZWG: 26,
};

/* Read off window at call time, never captured: this file is evaluated while
   the page is still assembling. Withdrawn codes are left out — IVCUR keeps
   them so an invoice raised in kuna still renders, but converting INTO a
   currency that no longer exists is not a thing to offer. */
const curAll = () => ((window.IVCUR && window.IVCUR.ALL) || []).filter((c) => !c.legacy);
const curOne = (code) => (window.IVCUR ? window.IVCUR.get(code) : { code: code, name: code, symbol: '', decimals: 2, suffix: false });
const curKnown = (code) => !!(window.IVCUR && window.IVCUR.BY_CODE[code] && !window.IVCUR.BY_CODE[code].legacy);
const curFormat = (amount, code) => (window.IVCUR ? window.IVCUR.format(amount, code) : String(Math.round(amount)));

/* ---------- live rates ----------
 *
 * Frankfurter (frankfurter.dev) republishes the European Central Bank's daily
 * reference rates: no key, no quota, CORS open to anyone. Asked with base=USD
 * it answers in units per dollar, which is exactly what `per` above already
 * means — so a live figure drops into the same slot rather than needing a
 * second kind of arithmetic.
 *
 * It quotes THIRTY currencies. The picker offers every code in circulation.
 * So live is an overlay, not a replacement: a currency the ECB publishes shows
 * today's figure, the rest fall back to the indicative table above and say so
 * on their own row, and the few with neither say that instead of inventing a
 * number. A blanket "not a live feed" would now be wrong about most of what
 * is on screen, and a silent swap would be wrong about the rest.
 *
 * One request per desk, not one per window: the promise IS the cache, so a
 * second Currency window and the desk widget beside it join the first request
 * instead of starting their own. The ECB publishes once each working day
 * around 16:00 CET, so an hour is a conservative lifetime. A failure clears
 * the cache so the next mount — or the refresh button — genuinely retries.
 */
const RATES_URL = 'https://api.frankfurter.dev/v1/latest?base=USD';
const RATES_TTL = 3600000;
let ratesCache = null;

function fetchRates(force) {
  if (!force && ratesCache && Date.now() - ratesCache.at < RATES_TTL) return ratesCache.promise;
  const entry = { at: Date.now(), promise: null };
  entry.promise = fetch(RATES_URL, { cache: 'no-store' })
    .then((r) => {
      if (!r.ok) throw new Error('The rates service answered ' + r.status + '.');
      return r.json();
    })
    .then((j) => {
      if (!j || !j.rates) throw new Error('The rates service sent nothing usable.');
      /* the base is not in its own reply, and it is always exactly 1 */
      return { rates: Object.assign({ USD: 1 }, j.rates), date: j.date };
    })
    .catch((err) => {
      if (ratesCache === entry) ratesCache = null;
      throw err;
    });
  ratesCache = entry;
  return entry.promise;
}

/* The day the rates are for, in the product's own wording. Read off window at
   call time, because the console mounts this app without the store beside it. */
const rateDay = (iso) => ((window.IV && window.IV.shortDate && window.IV.shortDate(iso)) || iso);

/* Shared by the app and its widget, so both tell the same story about the
   same numbers. Resolution after unmount is ignored rather than warned about. */
function useRates() {
  const [state, setState] = React.useState({ live: null, error: null, busy: true });
  const alive = React.useRef(true);
  React.useEffect(() => () => { alive.current = false; }, []);
  const load = React.useCallback((force) => {
    setState((s) => Object.assign({}, s, { busy: true }));
    fetchRates(force).then(
      (live) => { if (alive.current) setState({ live: live, error: null, busy: false }); },
      (err) => { if (alive.current) setState((s) => ({ live: s.live, error: err.message || 'Rates unavailable.', busy: false })); }
    );
  }, []);
  React.useEffect(() => { load(false); }, [load]);
  return { live: state.live, error: state.error, busy: state.busy, reload: () => load(true) };
}

function CurrencyApp({ data, save, ctx }) {
  const IV = ctx.IV;
  const d = data || {};
  const [base, setBase] = React.useState(d.base || 'USD');
  const [amount, setAmount] = React.useState(d.amount != null ? d.amount : 1000);
  const [list, setList] = React.useState(d.list || ['EUR', 'GBP', 'BDT']);
  const [open, setOpen] = React.useState(false);
  const [find, setFind] = React.useState('');
  const ref = React.useRef(null);
  /* How wide the LIST actually is, not how wide the window is: this view runs
     in a desk window, in the workbench at six sizes and on a phone, and only
     the box it is in knows which. 420 is where the four-across row stops
     having room for the sentence in the middle of it. */
  const listRef = React.useRef(null);
  const [narrow, setNarrow] = React.useState(false);
  React.useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const read = () => setNarrow(el.offsetWidth > 0 && el.offsetWidth < 420);
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);

  const { live, error, busy, reload } = useRates();
  const all = curAll();
  /* A saved desk can name a code this app no longer offers — NIS and ZWL were
     both in its own old table — so what was stored is filtered against what
     IVCUR knows rather than indexed into blind. */
  const from = curKnown(base) ? base : 'USD';
  const rows = list.filter(curKnown);

  /* Below the two lines above, because the dependency array is evaluated
     during render and `rows` would still be in its temporal dead zone.
     What is written back is what is SHOWN, not what was read: a desk carrying
     a code this app no longer offers is cleaned up the first time it opens
     rather than filtered on every render for ever. */
  const keys = rows.join(',');
  React.useEffect(() => { save({ base: from, amount: amount, list: rows }); }, [from, amount, keys]);

  /* today's figure where the ECB has one, the indicative figure where it does
     not, and nothing at all where there is neither — a row can say which of
     the three it is rather than printing a number it cannot stand behind */
  const quoted = (k) => !!(live && live.rates[k] != null);
  const per = (k) => (quoted(k) ? live.rates[k] : (PER[k] == null ? null : PER[k]));
  const priced = (k) => per(k) != null;
  const conv = (to) => (amount / per(from)) * per(to);
  const left = all.filter((c) => c.code !== from && rows.indexOf(c.code) === -1);
  const needle = find.trim().toLowerCase();
  /* code, name, symbol and country, because people look for "taka", "BDT"
     and "Bangladesh" interchangeably — the same four the invoicing picker
     searches. */
  const hits = needle
    ? left.filter((c) => (c.code + ' ' + c.name + ' ' + c.symbol + ' ' + (c.where || '')).toLowerCase().indexOf(needle) !== -1)
    : left;
  const outstanding = IV.clients.reduce((s, c) => s + c.outstanding, 0);

  return (
    <Body>
      <Head
        sub={error ? 'Rates unavailable — showing indicative figures'
          : live ? 'European Central Bank · ' + rateDay(live.date)
          : busy ? 'Fetching today’s rates' : 'Indicative figures'}
        title="Currency"
        right={
          <span ref={ref} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <IconButton icon="rotate-cw" label="Refresh the rates" variant="ghost" size="sm" disabled={busy} onClick={() => reload()} />
            <Button size="sm" iconLeft="plus" onClick={() => setOpen((v) => !v)} disabled={!left.length}>Add a currency</Button>
            {open ? (
              <span style={{ position: 'absolute', top: 38, right: 0, zIndex: 30, width: 274, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', overflow: 'hidden' }}>
                <span style={{ display: 'block', padding: 8, borderBottom: '1px solid var(--border-hairline)' }}>
                  <Input id="cu-find" autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder={'Search ' + all.length + ' currencies'} />
                </span>
                <span style={{ display: 'block', maxHeight: 264, overflowY: 'auto', padding: 5 }}>
                  {hits.length === 0 ? (
                    <span style={{ display: 'block', padding: '18px 10px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>No currency matches that.</span>
                  ) : hits.map((c) => (
                    <button key={c.code} type="button" onClick={() => { setList(rows.concat([c.code])); setOpen(false); setFind(''); }}
                      style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, minHeight: 32, padding: '0 9px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
                      <span style={{ width: 22, flex: '0 0 auto', color: 'var(--text-muted)' }}>{c.symbol}</span>
                      <span style={{ width: 34, flex: '0 0 auto', fontWeight: 'var(--fw-semibold)' }}>{c.code}</span>
                      <span style={{ flex: 1, minWidth: 0, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                    </button>
                  ))}
                </span>
              </span>
            ) : null}
          </span>
        }
      />

      <Card padding="lg" tint="sky" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: 14, alignItems: 'end' }}>
          <Field id="cu-amt" label="Amount">
            <Input id="cu-amt" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
          </Field>
          <Field id="cu-base" label="Currency">
            <window.IVC.PickerField id="cu-base" searchable value={from} onChange={setBase} options={all.map((c) => ({ value: c.code, label: c.code, sub: c.name, meta: c.symbol }))} />
          </Field>
        </div>
        {outstanding ? (
          <Button size="sm" variant="secondary" iconLeft="download" style={{ marginTop: 14 }} onClick={() => setAmount(Math.round(outstanding))}>
            Use my outstanding total ({money(outstanding, IV.business.currency)})
          </Button>
        ) : null}
      </Card>

      {/* Four things across one line is right on a desk and wrong on a
          phone: the middle column got about 120px there and "Euro · 1 USD =
          0.8726 EUR" came out over four lines, once per row. Narrow, the row
          keeps the two things you SCAN on the first line -- the code and the
          amount -- and gives the whole width to the sentence underneath.
          Measured rather than guessed at a viewport, because this same view
          runs in a desk window, in the workbench at six sizes and on a
          phone, and only the box it is in knows which. */}
      <div ref={listRef}>
      <Card padding="none" style={{ overflow: 'hidden' }}>
        {rows.map((k, i) => {
          const c = curOne(k);
          const pair = priced(k) && priced(from);
          const line = (
            <React.Fragment>
              {c.name}
              {pair ? ' · 1 ' + from + ' = ' + (per(k) / per(from)).toFixed(4) + ' ' + k : null}
              {pair && !(quoted(k) && quoted(from)) ? <span style={{ color: 'var(--text-faint)' }}> · indicative</span> : null}
            </React.Fragment>
          );
          const code = <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{k}</span>;
          const amount = (
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: pair ? 'var(--text-title)' : 'var(--text-faint)' }}>
              {pair ? curFormat(conv(k), k) : 'No rate'}
            </span>
          );
          const remove = <IconButton icon="x" label={'Remove ' + k} variant="ghost" size="sm" onClick={() => setList(rows.filter((x) => x !== k))} />;
          if (narrow) {
            return (
              <div key={k} style={{ padding: '12px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ flex: '0 0 auto' }}>{code}</span>
                  <span style={{ flex: 1 }} />
                  {amount}
                  <span style={{ flex: '0 0 auto', alignSelf: 'center' }}>{remove}</span>
                </div>
                <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.45, color: 'var(--text-muted)', textWrap: 'pretty' }}>{line}</div>
              </div>
            );
          }
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <span style={{ width: 44 }}>{code}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{line}</span>
              {amount}
              {remove}
            </div>
          );
        })}
        {!rows.length ? <div style={{ padding: '24px 16px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Add a currency to compare.</div> : null}
      </Card>
      </div>
    </Body>
  );
}

/* ---------- widgets ---------- */

function RevenueWidget({ ctx }) {
  const IV = ctx.IV;
  const billedFor = (c) => IV.invoices.filter((i) => i.clientId === c.id).reduce((s, i) => s + i.total, 0);
  const ranked = IV.clients.map((c) => Object.assign({}, c, { billed: billedFor(c) })).sort((x, y) => y.billed - x.billed);
  const top = ranked[0];
  if (!top) return <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>No clients yet.</div>;
  const total = ranked.reduce((s, c) => s + c.billed, 0) || 1;
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{top.name}</div>
      <div style={{ marginTop: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{money(top.billed, IV.business.currency)}</div>
      <div style={{ display: 'flex', gap: 3, marginTop: 10 }}>
        {ranked.slice(0, 5).map((c) => (
          <span key={c.id} title={c.name} style={{ flex: Math.max(0.35, c.billed / total), height: 8, borderRadius: 2, background: c.id === top.id ? 'var(--bar-billed)' : 'var(--bar-track)' }} />
        ))}
      </div>
      <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        {Math.round((top.billed / total) * 100)}% of everything billed
      </div>
    </div>
  );
}

function CalendarWidget({ data, ctx }) {
  const events = ((data && data.events) || (window.IVADD.byId('calendar').demo || {}).events || []).slice()
    .sort((x, y) => (x.date + x.at).localeCompare(y.date + y.at));
  const today = ctx.today || '2026-09-07';
  const next = events.filter((e) => e.date >= today).slice(0, 2);
  const d = new Date(today + 'T00:00:00');
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <div style={{ flex: '0 0 auto', width: 46, textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--ink-coral)' }}>{d.toLocaleString('en-GB', { month: 'short' })}</div>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 26, lineHeight: 1.1, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{d.getDate()}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center' }}>
        {next.length === 0 ? (
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Nothing ahead.</span>
        ) : next.map((e) => (
          <span key={e.id} style={{ display: 'block', minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.what}</span>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)' }}>{e.date === today ? 'today' : e.date.slice(8) + ' ' + new Date(e.date + 'T00:00:00').toLocaleString('en-GB', { month: 'short' })} · {e.at}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* The stopwatch widget runs the same stored clock the app does, so starting it
   here and opening the app shows one stopwatch rather than two. */
function StopwatchWidget({ data, save }) {
  const d = data || {};
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    if (!d.startedAt) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, [d.startedAt]);
  const elapsed = (d.elapsed || 0) + (d.startedAt ? Date.now() - d.startedAt : 0);
  const cs = Math.floor(elapsed / 10) % 100;
  const s = Math.floor(elapsed / 1000) % 60;
  const m = Math.floor(elapsed / 60000);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    <div>
      <div className="iv-timer" style={{ fontSize: 30, color: d.startedAt ? 'var(--status-running)' : 'var(--text-title)' }}>
        {pad(m)}:{pad(s)}<span style={{ fontSize: 18, opacity: 0.62 }}>.{pad(cs)}</span>
      </div>
      <div style={{ display: 'flex', gap: 7, marginTop: 10 }}>
        <Button size="sm" variant={d.startedAt ? 'secondary' : 'primary'} fullWidth iconLeft={d.startedAt ? 'pause' : 'play'}
          onClick={() => save(d.startedAt
            ? { elapsed: elapsed, startedAt: null, laps: d.laps || [] }
            : { elapsed: d.elapsed || 0, startedAt: Date.now(), laps: d.laps || [] })}
        >{d.startedAt ? 'Pause' : 'Start'}</Button>
        <Button size="sm" variant="ghost" iconLeft="rotate-ccw" onClick={() => save({ elapsed: 0, startedAt: null, laps: [] })}>Reset</Button>
      </div>
    </div>
  );
}

function ZonesWidget({ data }) {
  const ids = ((data && data.zones) || ['london', 'newyork']).slice(0, 2);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  const here = cityById((data && data.home) || 'berlin');
  const rows = [here].concat(ids.map(cityById)).filter(Boolean).slice(0, 3);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {rows.map((c, i) => {
        const mins = localMinutes(now, c.off);
        return (
          <div key={c.id} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: i ? 'var(--fw-regular)' : 'var(--fw-medium)', color: i ? 'var(--text-secondary)' : 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}{i ? '' : ' · you'}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{hhmm(mins)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* The widget is the app's own reading, not a second opinion. It shows the
   amount the app is set to, in the currency the app is based on, and then
   every currency the app is comparing against it — same list, same order,
   same rates, same arithmetic. A widget that showed only the first row, and
   always against 1,000, disagreed with the window beside it whenever either
   of those was not what you had set.

   Which makes it as tall as the list is long, and the desk packs widgets by
   reserving a height BEFORE it draws them, so the catalog entry's widgetH is
   a function of this data rather than a number. */
/* Measured on the desk, not guessed, and measured with the pin and menu
   buttons present — a widget on the wallpaper carries them and is 8px taller
   than the same card without. 161px at one row, 235 at four, 284 at six: a
   row is 24.6 and everything else is 136.4. Both rounded UP, because a
   reservation a pixel tall leaves a hairline gap and one a pixel short puts
   the next widget through this one. */
const CUR_WIDGET_BASE = 137;   /* padding, title row, the amount, the footer */
const CUR_WIDGET_ROW = 25;

function currencyWidgetHeight(data) {
  const d = data || {};
  const rows = (d.list || []).filter(curKnown);
  return CUR_WIDGET_BASE + Math.max(1, rows.length) * CUR_WIDGET_ROW;
}

function CurrencyWidget({ data }) {
  const { live } = useRates();
  const d = data || {};
  const base = curKnown(d.base) ? d.base : 'USD';
  const amount = d.amount == null ? 1000 : d.amount;
  const rows = (d.list || ['EUR']).filter(curKnown);
  const per = (k) => ((live && live.rates[k] != null) ? live.rates[k] : (PER[k] == null ? null : PER[k]));
  const priced = (k) => per(k) != null && per(base) != null;
  const conv = (k) => (amount / per(base)) * per(k);
  /* "ECB" only when every pair on show came from the ECB; one indicative row
     makes the whole card indicative, because the footer speaks for all of it. */
  const allLive = !!live && per(base) != null && live.rates[base] != null
    && rows.length > 0 && rows.every((k) => live.rates[k] != null);
  const anyPriced = rows.some(priced);

  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>
        {curFormat(amount, base)}
      </div>
      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {rows.length === 0 ? (
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Add a currency in the app.</span>
        ) : rows.map((k) => (
          <span key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums' }}>
            <span style={{ flex: '0 0 auto', width: 34, color: 'var(--text-muted)' }}>{k}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'right', color: priced(k) ? 'var(--text-secondary)' : 'var(--text-faint)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {priced(k) ? curFormat(conv(k), k) : 'No rate'}
            </span>
          </span>
        ))}
      </div>
      <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>
        {allLive ? 'ECB · ' + rateDay(live.date) : anyPriced ? 'Indicative rates' : 'No rates'}
      </div>
    </div>
  );
}

function BookmarksWidget({ data }) {
  const rows = ((data && data.rows) || BM_SEED).slice(0, 4);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {rows.map((b) => (
        <a
          key={b.id}
          href={b.url}
          target="_blank"
          rel="noreferrer"
          style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 26, padding: '0 6px', borderRadius: 'var(--radius-xs)', color: 'var(--text-secondary)', textDecoration: 'none', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)' }}
        >
          <Icon name="link" size={12} color="var(--text-faint)" />
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.name}</span>
          <Icon name="arrow-up-right" size={12} color="var(--text-faint)" />
        </a>
      ))}
    </div>
  );
}

/* One line of the terminal, on the desk. It runs the real command set, shows
   the first line of the answer, and opens the app for anything longer. */
function TerminalWidget({ data }) {
  const lines = ((data && data.lines) || []).filter((l) => l.k !== 'sys').slice(-4);
  return (
    <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: '#0E1310', border: '1px solid rgb(0 0 0 / .4)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .06)', minHeight: 76 }}>
      {lines.length === 0 ? (
        <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, color: '#5EE08A' }}>&gt; <span style={{ color: '#4E8F66' }}>type help</span></div>
      ) : lines.map((l, i) => (
        <div key={i} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, lineHeight: 1.55, color: l.k === 'in' ? '#B8F5CC' : l.k === 'dim' ? '#4E8F66' : '#7FCF9B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'pre' }}>
          {l.k === 'in' ? '> ' + l.t : l.t}
        </div>
      ))}
    </div>
  );
}

function NotesWidget({ data }) {
  const d = data || {};
  const seed = (window.IVADD.byId('notes') || {}).demo || {};
  const rows = d.notes || d.rows || seed.notes || seed.rows || [];
  const n = rows[0];
  if (!n) return <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>No notes yet.</div>;
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.title}</div>
      <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</div>
      <div style={{ marginTop: 7, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>{rows.length} {rows.length === 1 ? 'note' : 'notes'}</div>
    </div>
  );
}

function IncomeGoalWidget({ data, ctx }) {
  const IV = ctx.IV;
  const goal = (data && data.goal) || 5000;
  const paid = IV.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const pct = goal ? Math.min(100, (paid / goal) * 100) : 0;
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{money(paid, IV.business.currency)}</div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>of {money(goal, IV.business.currency)} this month</div>
      <div style={{ height: 8, marginTop: 10, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: pct + '%', borderRadius: 999, background: 'var(--bar-billed)' }} />
      </div>
    </div>
  );
}

function WorldClockWidget({ data }) {
  const cities = ((data && data.cities) || ['london', 'newyork']).slice(0, 3);
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t); }, []);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {cities.map((id) => {
        const c = cityById(id);
        if (!c) return null;
        const mins = localMinutes(now, c.off);
        return (
          <div key={id} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <Icon name={dayPart(mins) === 'night' ? 'moon' : 'sun'} size={13} color="var(--text-muted)" />
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{hhmm(mins)}</span>
          </div>
        );
      })}
    </div>
  );
}

function ReminderWidget({ data }) {
  const rows = ((data && data.rows) || []).filter((r) => !r.done).slice(0, 3);
  if (!rows.length) return <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Nothing to remember.</div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
      {rows.map((r) => (
        <div key={r.id} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--mount-butter)', flex: '0 0 auto' }} />
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.what}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)' }}>{r.at}</span>
        </div>
      ))}
    </div>
  );
}

function ChecklistWidget({ data }) {
  const lists = (data && data.lists) || CHECK_SEED;
  const l = lists[0];
  if (!l) return null;
  const done = l.items.filter((i) => i.done).length;
  const next = l.items.filter((i) => !i.done)[0];
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{l.name}</div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{done} of {l.items.length} done</div>
      {next ? <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>Next: {next.t}</div> : null}
    </div>
  );
}

/* Three of these widgets belong to apps defined in the first wave, which is
   loaded after this file — so they are published here for it to pick up. */
Object.assign(window.IVADD2W, { RevenueWidget: RevenueWidget, CalendarWidget: CalendarWidget, NotesWidget: NotesWidget });

/* ---------- the catalog entries ---------- */
window.IVADD2 = [
  {
    id: 'terminal', name: 'Terminal', tagline: 'Your invoices, on a command line', category: 'Retro',
    icon: 'terminal', tint: 'sage', w: 820, h: 560, view: TerminalApp, widget: TerminalWidget, widgetTitle: 'Terminal', widgetIcon: 'terminal', widgetH: 116,
    featured: true, version: '1.0.0', updated: '9 September 2026', size: '52 KB', publisher: 'Involets Labs',
    blurb: 'A green-screen terminal that runs real commands against your own projects, clients and invoices.',
    overview: 'Every list you can see in Involets you can also ask for in one line. It is faster than clicking for anyone who already thinks in commands, and it is the only place in the app where you can start a timer, look up an invoice and search everything without moving the mouse.',
    features: [
      { icon: 'terminal', title: 'Real commands', body: 'invoice list, client list, timer start — against live data.' },
      { icon: 'arrow-up', title: 'History', body: 'Up and down through what you have typed.' },
      { icon: 'search', title: 'Search everything', body: 'One command across projects, clients and invoices.' },
    ],
    uses: [
      { title: 'Check a total without leaving the keyboard', body: 'invoice show INV-0142 prints the whole thing in one line.' },
      { title: 'Start work instantly', body: 'timer start, and the app’s real timer is running.' },
    ],
    integration: ['Reads your real projects, clients and invoices', 'Starts and stops the app’s own timer', 'Opens any Involets window by name'],
  },
  {
    id: 'latefee', name: 'Late Fee Calculator', tagline: 'What the delay is costing', category: 'Finance',
    icon: 'clock-alert', tint: 'coral', w: 880, h: 620, view: LateFeeApp,
    version: '1.0.1', updated: '8 September 2026', size: '44 KB', publisher: 'Involets Labs',
    blurb: 'Work out the late fee your contract allows, starting from an invoice that is actually overdue.',
    overview: 'A percentage per period or a flat charge, applied to a real overdue invoice. It exists mostly to make an awkward conversation concrete: here is the amount, here is the delay, here is what the contract says.',
    features: [
      { icon: 'clock-alert', title: 'Starts from real invoices', body: 'One tap fills the amount and the days late.' },
      { icon: 'percent', title: 'Either model', body: 'Interest per day, week, month or year — or a fixed fee.' },
      { icon: 'receipt-text', title: 'The new total', body: 'Original, fee and total, stated plainly.' },
    ],
    uses: [
      { title: 'Price a reminder', body: 'Know the figure before you write the email.' },
      { title: 'Sanity-check your terms', body: 'See what 8% a month actually comes to on a real invoice.' },
    ],
    integration: ['Reads your overdue invoices', 'Uses the currency from your invoicing settings'],
  },
  {
    id: 'goal', name: 'Income Goal', tagline: 'A target, and what is left of it', category: 'Finance',
    icon: 'target', tint: 'lavender', w: 820, h: 600, view: IncomeGoalApp,
    widget: IncomeGoalWidget, widgetTitle: 'Goal', widgetIcon: 'target', widgetH: 128,
    featured: true, popular: true, version: '1.1.0', updated: '9 September 2026', size: '48 KB', publisher: 'Involets Labs',
    blurb: 'Set what you want to earn each month and watch it fill from your real settled invoices.',
    overview: 'One figure, one bar, and the amount still to go. It counts what has actually been paid by default, because a goal met on paper is not a goal met — and it can include sent invoices when you want the optimistic view.',
    features: [
      { icon: 'target', title: 'Your number', body: 'Set it once; the bar does the rest.' },
      { icon: 'circle-check', title: 'Paid or promised', body: 'Count settled invoices only, or include what is sent.' },
      { icon: 'layout-dashboard', title: 'Desk widget', body: 'The month at a glance without opening anything.' },
    ],
    uses: [
      { title: 'Decide whether to take the job', body: 'If the month is already met, you can be choosier.' },
      { title: 'See the gap early', body: 'Two weeks in is a better time to notice than four.' },
    ],
    integration: ['Built from your real invoices', 'Uses your invoicing currency', 'Offers a desktop widget'],
  },
  {
    id: 'taxcalc', name: 'Tax Calculator', tagline: 'A rough number to plan with', category: 'Finance',
    icon: 'landmark', tint: 'butter', w: 880, h: 640, view: TaxCalcApp,
    version: '1.0.2', updated: '7 September 2026', size: '42 KB', publisher: 'Involets Labs',
    blurb: 'Income, a rate and your deductions in; an estimate of the tax and what is left after it.',
    overview: 'Deliberately simple, and labelled as an estimate everywhere it appears. It offers your real settled income as a starting figure so the sum is about your year rather than a hypothetical one.',
    features: [
      { icon: 'landmark', title: 'One rate', body: 'Your marginal or flat rate on a slider.' },
      { icon: 'receipt-text', title: 'Deductions', body: 'Take costs off before the rate is applied.' },
      { icon: 'download', title: 'Your real income', body: 'One tap to use what you have actually been paid.' },
    ],
    uses: [
      { title: 'Know what to set aside', body: 'A figure to move into a separate account each month.' },
      { title: 'Test a rate change', body: 'See what moving up a band would cost you.' },
    ],
    integration: ['Reads your settled invoices', 'Uses your invoicing currency', 'Pairs with Tax Set-aside for per-invoice amounts'],
  },
  {
    id: 'reminder', name: 'Reminder', tagline: 'Small things, at the right time', category: 'Productivity',
    icon: 'bell', tint: 'butter', w: 820, h: 600, view: ReminderApp,
    widget: ReminderWidget, widgetTitle: 'Reminders', widgetIcon: 'bell', widgetH: 122,
    popular: true, version: '1.2.0', updated: '9 September 2026', size: '46 KB', publisher: 'Involets Labs',
    blurb: 'Dated reminders that turn up in the Involets Notification Centre when they are due.',
    overview: 'Not a task manager. A short list of things with times against them, so the call you have to make at four o’clock arrives in the same place as everything else the app tells you.',
    features: [
      { icon: 'bell', title: 'In the Notification Centre', body: 'Due reminders appear with your other notices.' },
      { icon: 'calendar-days', title: 'Date and time', body: 'Both, because "Thursday" is not a time.' },
      { icon: 'circle-check', title: 'Tick it off', body: 'Done items drop to the bottom and stay there.' },
    ],
    uses: [
      { title: 'Chase on the right day', body: 'Not the day you happen to remember.' },
      { title: 'Remember the boring thing', body: 'The VAT return, the renewal, the insurance.' },
    ],
    integration: ['Feeds the app’s Notification Centre', 'Offers a desktop widget', 'Persists with your session'],
    notify: (data) => {
      const rows = ((data && data.rows) || []).filter((r) => !r.done);
      if (!rows.length) return null;
      const next = rows.slice().sort((a, b) => (a.date + a.at).localeCompare(b.date + b.at))[0];
      return { icon: 'bell', tint: 'butter', title: next.what, body: 'Due ' + next.date + ' at ' + next.at, when: next.at };
    },
  },
  {
    id: 'stopwatch', name: 'Stopwatch', tagline: 'Start, lap, reset', category: 'Time',
    icon: 'timer', tint: 'sky', w: 720, h: 560, view: StopwatchApp, widget: StopwatchWidget, widgetTitle: 'Stopwatch', widgetIcon: 'timer', widgetH: 138,
    version: '1.0.0', updated: '5 September 2026', size: '34 KB', publisher: 'Involets Labs',
    blurb: 'A plain stopwatch with laps, for the timing that has nothing to do with billing.',
    overview: 'The Involets timer belongs to a project and ends up on an invoice. This one does not: it is for the eight minutes you gave yourself to write an email, or the run you took at lunch.',
    features: [
      { icon: 'play', title: 'Start and pause', body: 'Hundredths, in tabular figures that never jump.' },
      { icon: 'flag', title: 'Laps', body: 'Each split and the total beside it.' },
      { icon: 'circle-slash', title: 'Never billable', body: 'Nothing here reaches a project or an invoice.' },
    ],
    uses: [
      { title: 'Box a task', body: 'Ten minutes on the inbox, then stop.' },
      { title: 'Time something that is not work', body: 'The kettle, the run, the pasta.' },
    ],
    integration: ['Opens as a normal desktop window', 'Deliberately separate from billable time'],
  },
  {
    id: 'checklist', name: 'Checklist', tagline: 'The same five things, every time', category: 'Productivity',
    icon: 'list-checks', tint: 'sage', w: 900, h: 620, view: ChecklistApp,
    widget: ChecklistWidget, widgetTitle: 'Checklist', widgetIcon: 'list-checks', widgetH: 122,
    featured: true, version: '1.1.0', updated: '8 September 2026', size: '54 KB', publisher: 'Involets Labs',
    blurb: 'Reusable checklists for the routines every job repeats — onboarding, wrapping up, month end.',
    overview: 'Starting a client is the same five steps each time, and forgetting the deposit is expensive. Keep the list once, run it whenever, reset it for the next one.',
    features: [
      { icon: 'list-checks', title: 'Many lists', body: 'One per routine, switched from the rail.' },
      { icon: 'rotate-ccw', title: 'Reset to run again', body: 'Clear the ticks without losing the list.' },
      { icon: 'plus', title: 'Yours to change', body: 'Add, remove and rename any step.' },
    ],
    uses: [
      { title: 'New client onboarding', body: 'Contract, deposit, project, assets, kickoff.' },
      { title: 'Closing a project properly', body: 'Files, time, final invoice, testimonial.' },
    ],
    integration: ['Offers a desktop widget', 'Persists with your session'],
  },
  {
    id: 'bookmarks', name: 'Bookmarks', tagline: 'The pages you keep going back to', category: 'Utilities',
    icon: 'bookmark', tint: 'sky', w: 860, h: 620, view: BookmarksApp, widget: BookmarksWidget, widgetTitle: 'Bookmarks', widgetIcon: 'bookmark', widgetH: 140,
    version: '1.0.3', updated: '3 September 2026', size: '40 KB', publisher: 'Involets Labs',
    blurb: 'A small bookmark manager with categories, kept beside your work rather than in a browser.',
    overview: 'The five links that matter to the business — the tax portal, the contract templates, the client’s brand guidelines — without hunting through a browser full of everything else.',
    features: [
      { icon: 'bookmark', title: 'Name and address', body: 'Grouped by a category you choose.' },
      { icon: 'pencil', title: 'Edit anything', body: 'Rename, recategorise, remove.' },
      { icon: 'arrow-up-right', title: 'Opens in a tab', body: 'A real link, not a preview.' },
    ],
    uses: [
      { title: 'Keep admin links to hand', body: 'The portal you use twice a year and never remember.' },
      { title: 'One place per client', body: 'Their brand folder, their staging site, their invoice portal.' },
    ],
    integration: ['Opens as a normal desktop window', 'Persists with your session'],
  },
  {
    id: 'timezone', name: 'Time Zone Converter', tagline: 'What time is it for them', category: 'Clients',
    icon: 'globe', tint: 'lavender', w: 880, h: 620, view: TimeZoneApp, widget: ZonesWidget, widgetTitle: 'Zones', widgetIcon: 'globe', widgetH: 118,
    popular: true, version: '1.1.1', updated: '6 September 2026', size: '44 KB', publisher: 'Involets Labs',
    blurb: 'Pick a time in your city and see it in every city you work with.',
    overview: 'Built for the one question that matters when you propose a call: is three o’clock here a reasonable hour there. Fifteen cities to choose from, day and night marked on each.',
    features: [
      { icon: 'globe', title: 'One time, many cities', body: 'Set it once; every row follows.' },
      { icon: 'sun', title: 'Day or night', body: 'A glyph per row, so an unkind hour is obvious.' },
      { icon: 'calendar-days', title: 'Day shifts', body: 'Says when it lands on the next day.' },
    ],
    uses: [
      { title: 'Propose a call time', body: 'Check it before you send the invitation.' },
      { title: 'Know when they will read it', body: 'Sending at 6pm here may be 2am there.' },
    ],
    integration: ['Opens as a normal desktop window', 'Shares the app’s time formats'],
  },
  {
    id: 'units', name: 'Unit Converter', tagline: 'Six kinds, one box', category: 'Utilities',
    icon: 'ruler', tint: 'cream', w: 800, h: 540, view: UnitApp,
    version: '1.0.1', updated: '2 September 2026', size: '38 KB', publisher: 'Involets Labs',
    blurb: 'Length, weight, area, volume, time and temperature, with a swap button.',
    overview: 'The conversion you need once a fortnight and never remember. Temperature is handled properly rather than as a ratio, which is the bug in most small converters.',
    features: [
      { icon: 'ruler', title: 'Six kinds', body: 'Length, weight, area, volume, time, temperature.' },
      { icon: 'arrow-right-left', title: 'Swap', body: 'Reverse the conversion in one tap.' },
      { icon: 'check', title: 'Correct temperature', body: 'Celsius, Fahrenheit and Kelvin, not scaled.' },
    ],
    uses: [
      { title: 'Print sizes', body: 'Millimetres to inches, for a client who works the other way.' },
      { title: 'Shipping weights', body: 'Kilograms to pounds without a search.' },
    ],
    integration: ['Opens as a normal desktop window'],
  },
  {
    id: 'currency', name: 'Currency Converter', tagline: 'What it comes to over there', category: 'Clients',
    icon: 'coins', tint: 'sage', w: 880, h: 620, view: CurrencyApp, widget: CurrencyWidget, widgetTitle: 'Rate', widgetIcon: 'coins', widgetH: currencyWidgetHeight,
    /* Part of Involets, not an optional extra: it arrives installed and has no
       uninstall. Anything that converts a figure you are about to put on an
       invoice belongs with the invoicing, not in a drawer you might empty. */
    bundled: true,
    featured: true, version: '1.3.0', updated: '20 September 2026', size: '46 KB', publisher: 'Involets Labs',
    blurb: 'One amount in every currency you invoice in, with your outstanding total one tap away.',
    overview: 'For the freelancer whose clients pay in three currencies. Add the ones you deal in, and see any figure across all of them at once. Rates come from the European Central Bank’s daily reference figures; the currencies the ECB does not publish keep an indicative number and say so on their own row.',
    features: [
      { icon: 'coins', title: 'Every currency there is', body: 'The whole of ISO 4217 to add and remove.' },
      { icon: 'download', title: 'Your real total', body: 'One tap to convert what you are owed.' },
      { icon: 'percent', title: 'The rate on show', body: 'Each row states the pair it used, and where the figure came from.' },
    ],
    uses: [
      { title: 'Quote in their currency', body: 'Know what your rate looks like from their side.' },
      { title: 'Check what you are owed', body: 'Outstanding, in the currency you bank in.' },
    ],
    integration: ['Reads your outstanding total', 'Uses your invoicing currency as a base', 'Shares the currency list the rest of Involets invoices in', 'Live daily rates from the European Central Bank'],
  },
  {
    id: 'worldclock', name: 'World Clock', tagline: 'Everywhere you work, now', category: 'Time',
    icon: 'clock', tint: 'sky', w: 860, h: 580, view: WorldClockApp,
    widget: WorldClockWidget, widgetTitle: 'World clock', widgetIcon: 'globe', widgetH: 128,
    /* On the desk from the first sitting — but yours to remove, unlike a
       `bundled` app. A desk that uninstalls it keeps it uninstalled; it is
       offered once, not re-added on every reload. */
    preinstalled: true,
    popular: true, version: '1.1.0', updated: '7 September 2026', size: '42 KB', publisher: 'Involets Labs',
    blurb: 'A card per city with its time, date and whether it is day or night there.',
    overview: 'The wall of clocks in a newsroom, sized for a desk. Add the cities your clients are in and the tinted cards tell you at a glance who is awake.',
    features: [
      { icon: 'clock', title: 'A card each', body: 'Time, date and day-or-night per city.' },
      { icon: 'moon', title: 'Night is obvious', body: 'The card changes colour after dark.' },
      { icon: 'layout-dashboard', title: 'Desk widget', body: 'Three cities in the widget column.' },
    ],
    uses: [
      { title: 'Know who is awake', body: 'Before you pick up the phone.' },
      { title: 'Plan a delivery day', body: 'Their Friday may already be your Saturday.' },
    ],
    integration: ['Offers a desktop widget', 'Shares the app’s display serif and tabular figures'],
  },
];
})();
