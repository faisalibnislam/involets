/* Involets — The first wave of App Store apps, and the catalog — window.IVADD.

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


/* ===== addons.jsx =====
   The apps a freelancer can install from the App Store. Each one is a real,
   working app with its own persisted state — nothing here is a placeholder,
   because the App Store's detail pages render these very components as their
   screenshots, so a fake would show.

   Every app receives the same three props:
     data  — its own persisted slice, whatever shape it declared
     save  — (next) => void, writes that slice back
     ctx   — the host: live IV data, and the actions that reach the core app
   That contract is what makes an app feel installed rather than embedded:
   it can read the freelancer's real projects, clients and invoices. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, IconButton, Input, Textarea, Field, Icon, Badge, Money, Duration, EmptyState, SearchField, SegmentedControl, MoneyInput, Divider, Avatar, Alert, Tag } = DS;

/* ---------- small shared pieces ---------- */
const PAD = 20;

function Head({ title, sub, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ flex: '1 1 180px', minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{sub}</div>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', marginTop: 3 }}>{title}</div>
      </div>
      {right}
    </div>
  );
}

function Body({ children, pad }) {
  return <div style={{ height: '100%', overflowY: 'auto', padding: pad == null ? PAD : pad }}>{children}</div>;
}

const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };
const money = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' };

/* ================= FINANCE ================= */

const EXPENSE_CATS = [
  { id: 'software', label: 'Software', icon: 'monitor', tint: 'sky' },
  { id: 'hardware', label: 'Hardware', icon: 'keyboard', tint: 'lavender' },
  { id: 'office', label: 'Office', icon: 'lamp-desk', tint: 'butter' },
  { id: 'travel', label: 'Travel', icon: 'train-front', tint: 'peach' },
  { id: 'fees', label: 'Fees', icon: 'landmark', tint: 'cream' },
  { id: 'other', label: 'Other', icon: 'circle-dashed', tint: 'sage' },
];

function ExpenseTracker({ data, save, ctx }) {
  const rows = (data && data.rows) || [];
  const [form, setForm] = React.useState({ what: '', amount: '', cat: 'software', date: ctx.today });
  const add = () => {
    const amt = parseFloat(String(form.amount).replace(/[^0-9.]/g, ''));
    if (!form.what.trim() || !amt) return;
    save({ rows: [{ id: 'e' + Date.now(), what: form.what.trim(), amount: amt, cat: form.cat, date: form.date }].concat(rows) });
    setForm({ what: '', amount: '', cat: form.cat, date: ctx.today });
  };
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const month = rows.filter((r) => String(r.date).slice(0, 7) === String(ctx.today).slice(0, 7));
  const monthTotal = month.reduce((s, r) => s + r.amount, 0);
  const byCat = EXPENSE_CATS.map((c) => ({ c: c, sum: rows.filter((r) => r.cat === c.id).reduce((s, r) => s + r.amount, 0) })).filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum);

  return (
    <Body>
      <Head sub="Expenses" title="What you have spent" right={<div style={{ textAlign: 'right' }}><div style={label}>This month</div><Money amount={monthTotal} size="lg" /></div>} />

      <Card padding="md" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(140px,2fr) minmax(96px,1fr) minmax(120px,1fr) auto', gap: 10, alignItems: 'end' }}>
          <Field id="ex-what" label="What was it"><Input id="ex-what" size="sm" value={form.what} placeholder="Adobe subscription" onChange={(e) => setForm(Object.assign({}, form, { what: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <Field id="ex-amt" label="Amount"><MoneyInput id="ex-amt" size="sm" currency={ctx.currency} value={form.amount} onChange={(e) => setForm(Object.assign({}, form, { amount: e.target.value }))} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <Field id="ex-cat" label="Category">
            <select
              id="ex-cat"
              value={form.cat}
              onChange={(e) => setForm(Object.assign({}, form, { cat: e.target.value }))}
              style={{ width: '100%', height: 34, padding: '0 10px', borderRadius: 'var(--radius-input)', border: '1px solid var(--border-subtle)', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}
            >
              {EXPENSE_CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </Field>
          <Button size="sm" iconLeft="plus" onClick={add}>Add</Button>
        </div>
      </Card>

      {byCat.length ? (
        <Card padding="md" style={{ marginBottom: 16 }}>
          <div style={Object.assign({}, label, { marginBottom: 12 })}>By category</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {byCat.map(({ c, sum }) => (
              <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '108px 1fr 88px', alignItems: 'center', gap: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-secondary)' }}>
                  <Icon name={c.icon} size={14} color={'var(--mount-' + c.tint + ')'} />{c.label}
                </span>
                <span style={{ height: 8, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: (total ? (sum / total) * 100 : 0) + '%', background: 'var(--mount-' + c.tint + ')' }} />
                </span>
                <span style={Object.assign({}, money, { textAlign: 'right' })}>{ctx.currency}{sum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState icon="receipt-text" tint="butter" title="No expenses yet" description="Add the first one above: software, hardware, a train fare." />
      ) : (
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {rows.map((r, i) => {
            const c = EXPENSE_CATS.filter((x) => x.id === r.cat)[0] || EXPENSE_CATS[5];
            return (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + c.tint + ')', color: 'var(--ink-' + c.tint + ')' }}><Icon name={c.icon} size={15} /></span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{r.what}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{c.label} · {r.date}</span>
                </span>
                <span style={money}>{ctx.currency}{r.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <IconButton icon="trash-2" label={'Delete ' + r.what} variant="ghost" size="sm" onClick={() => save({ rows: rows.filter((x) => x.id !== r.id) })} />
              </div>
            );
          })}
          <div style={{ display: 'flex', alignItems: 'center', padding: '12px 14px', borderTop: '1px solid var(--border-strong)' }}>
            <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{rows.length} expenses on file</span>
            <Money amount={total} size="md" />
          </div>
        </Card>
      )}
    </Body>
  );
}

function RateCalculator({ data, save, ctx }) {
  const v = Object.assign({ income: 6000, weeks: 46, hours: 32, billable: 65, expenses: 900 }, data);
  const set = (k) => (e) => save(Object.assign({}, v, { [k]: parseFloat(String(e.target.value).replace(/[^0-9.]/g, '')) || 0 }));
  const billableHours = (v.hours * (v.billable / 100)) * (v.weeks / 12);
  const target = billableHours > 0 ? (v.income + v.expenses) / billableHours : 0;
  const rounded = Math.ceil(target / 5) * 5;
  const yearly = (v.income + v.expenses) * 12;
  const current = ctx.projects.filter((p) => p.model === 'hourly');
  const avgRate = current.length ? current.reduce((s, p) => s + p.rate, 0) / current.length : 0;

  return (
    <Body>
      <Head sub="Rate calculator" title="What you should charge" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(268px,1fr))', gap: 16, alignItems: 'start' }}>
        <Card padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field id="rc-income" label="Income you want each month" hint="After business costs, before tax"><MoneyInput id="rc-income" currency={ctx.currency} value={v.income} onChange={set('income')} /></Field>
            <Field id="rc-exp" label="Business costs each month"><MoneyInput id="rc-exp" currency={ctx.currency} value={v.expenses} onChange={set('expenses')} /></Field>
            <Field id="rc-weeks" label="Weeks you work each year" hint="52 minus holiday and slow weeks"><Input id="rc-weeks" type="number" value={v.weeks} onChange={set('weeks')} /></Field>
            <Field id="rc-hours" label="Hours in a working week"><Input id="rc-hours" type="number" value={v.hours} onChange={set('hours')} /></Field>
            <Field id="rc-bill" label="Share of those hours you can bill" hint="Admin, pitching and email are not billable">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <input type="range" min="20" max="100" step="5" value={v.billable} onChange={set('billable')} style={{ flex: 1, accentColor: 'var(--accent)' }} />
                <span style={Object.assign({}, money, { width: 46, textAlign: 'right' })}>{v.billable}%</span>
              </div>
            </Field>
          </div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding="lg" tint="lavender">
            <div style={Object.assign({}, label, { color: 'currentColor', opacity: .8 })}>Charge at least</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-xl)', lineHeight: 1, color: 'currentColor', fontVariantNumeric: 'tabular-nums' }}>{ctx.currency}{rounded}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>per hour</span>
            </div>
            <p style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              Exactly {ctx.currency}{target.toFixed(2)}, rounded up to the nearest five.
            </p>
          </Card>

          <Card padding="md">
            <div style={Object.assign({}, label, { marginBottom: 10 })}>How that adds up</div>
            {[
              ['Billable hours a month', billableHours.toFixed(1) + 'h'],
              ['You need to cover', ctx.currency + (v.income + v.expenses).toLocaleString('en-US')],
              ['Over a year', ctx.currency + yearly.toLocaleString('en-US')],
              ['Your current average rate', avgRate ? ctx.currency + avgRate.toFixed(0) : 'Not yet'],
            ].map(([k, val]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '7px 0', borderTop: '1px solid var(--border-hairline)' }}>
                <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{k}</span>
                <span style={money}>{val}</span>
              </div>
            ))}
          </Card>

          {avgRate && rounded > avgRate ? (
            <Alert tone="warning" title="You are charging below this">Your hourly projects average {ctx.currency}{avgRate.toFixed(0)}. The next quote is a good place to close the gap.</Alert>
          ) : null}
        </div>
      </div>
    </Body>
  );
}

function RevenueRanking({ ctx }) {
  const rows = ctx.clients.map((c) => {
    const invs = ctx.invoices.filter((i) => i.clientId === c.id);
    const paid = invs.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
    const open = invs.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.total, 0);
    return { c: c, total: paid + open, paid: paid, open: open, count: invs.length };
  }).sort((a, b) => b.total - a.total);
  const top = rows[0] ? rows[0].total : 1;
  const all = rows.reduce((s, r) => s + r.total, 0);

  return (
    <Body>
      <Head sub="Revenue" title="Who pays you most" right={<div style={{ textAlign: 'right' }}><div style={label}>All clients</div><Money amount={all} size="lg" /></div>} />
      {rows.length === 0 ? <EmptyState icon="building-2" tint="peach" title="No clients yet" description="Add a client in the main app and they will appear here." /> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((r, i) => (
            <Card key={r.c.id} padding="md" interactive onClick={() => ctx.openClient(r.c)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, flex: '0 0 auto', borderRadius: '50%', background: i === 0 ? 'var(--paper-butter)' : 'var(--surface-sunken)', color: i === 0 ? 'var(--ink-butter)' : 'var(--text-muted)', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-semibold)' }}>{i + 1}</span>
                <Avatar name={r.c.name} size="sm" />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{r.c.name}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{r.count} {r.count === 1 ? 'invoice' : 'invoices'}{r.open ? ' · ' + ctx.currency + Math.round(r.open).toLocaleString('en-US') + ' outstanding' : ''}</span>
                </span>
                <Money amount={r.total} size="md" />
              </div>
              <span style={{ display: 'block', height: 8, marginTop: 12, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: (top ? (r.paid / top) * 100 : 0) + '%', background: 'var(--bar-billed)', float: 'left' }} />
                <span style={{ display: 'block', height: '100%', width: (top ? (r.open / top) * 100 : 0) + '%', background: 'var(--bar-unbilled)', float: 'left' }} />
              </span>
            </Card>
          ))}
        </div>
      )}
    </Body>
  );
}

/* ================= PROJECTS ================= */

function ProjectEstimator({ data, save, ctx }) {
  const v = Object.assign({ name: '', client: ctx.clients[0] ? ctx.clients[0].id : '', rate: 75, expenses: 0, buffer: 15, tasks: [{ id: 't1', what: 'Discovery and wireframes', hours: 12 }, { id: 't2', what: 'Design', hours: 28 }, { id: 't3', what: 'Build and handover', hours: 20 }] }, data);
  const setV = (patch) => save(Object.assign({}, v, patch));
  const hours = v.tasks.reduce((s, t) => s + (Number(t.hours) || 0), 0);
  const buffered = hours * (1 + v.buffer / 100);
  const labour = buffered * v.rate;
  const total = labour + Number(v.expenses || 0);
  const client = ctx.clients.filter((c) => c.id === v.client)[0];

  return (
    <Body>
      <Head sub="Estimator" title="What this project is worth" right={<Button size="sm" iconLeft="file-text" onClick={() => ctx.newInvoice()}>Turn into an invoice</Button>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding="md">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field id="pe-name" label="Project"><Input id="pe-name" size="sm" value={v.name} placeholder="Manuscript edit" onChange={(e) => setV({ name: e.target.value })} /></Field>
              <Field id="pe-client" label="Client">
                <select id="pe-client" value={v.client} onChange={(e) => setV({ client: e.target.value })} style={{ width: '100%', height: 34, padding: '0 10px', borderRadius: 'var(--radius-input)', border: '1px solid var(--border-subtle)', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
                  {ctx.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field id="pe-rate" label="Hourly rate"><MoneyInput id="pe-rate" size="sm" currency={ctx.currency} value={v.rate} onChange={(e) => setV({ rate: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} /></Field>
              <Field id="pe-exp" label="Expenses to pass on"><MoneyInput id="pe-exp" size="sm" currency={ctx.currency} value={v.expenses} onChange={(e) => setV({ expenses: parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0 })} /></Field>
            </div>
          </Card>

          <Card padding="md">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={Object.assign({}, label, { flex: 1 })}>Phases</span>
              <Button size="sm" variant="ghost" iconLeft="plus" onClick={() => setV({ tasks: v.tasks.concat([{ id: 't' + Date.now(), what: 'New phase', hours: 8 }]) })}>Add phase</Button>
            </div>
            {v.tasks.map((t) => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
                <Input size="sm" value={t.what} onChange={(e) => setV({ tasks: v.tasks.map((x) => x.id === t.id ? Object.assign({}, x, { what: e.target.value }) : x) })} style={{ flex: 1 }} />
                <Input size="sm" type="number" value={t.hours} onChange={(e) => setV({ tasks: v.tasks.map((x) => x.id === t.id ? Object.assign({}, x, { hours: parseFloat(e.target.value) || 0 }) : x) })} style={{ width: 74 }} />
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>h</span>
                <IconButton icon="trash-2" label="Remove phase" variant="ghost" size="sm" onClick={() => setV({ tasks: v.tasks.filter((x) => x.id !== t.id) })} />
              </div>
            ))}
            <Field id="pe-buf" label={'Contingency: ' + v.buffer + '%'} hint="Things always take longer than the list says" style={{ marginTop: 10 }}>
              <input type="range" min="0" max="40" step="5" value={v.buffer} onChange={(e) => setV({ buffer: parseFloat(e.target.value) })} style={{ width: '100%', accentColor: 'var(--accent)' }} />
            </Field>
          </Card>
        </div>

        <Card padding="lg">
          <div style={label}>Estimate{client ? ' for ' + client.name : ''}</div>
          <div style={{ marginTop: 8, marginBottom: 16 }}><Money amount={total} size="xl" /></div>
          {[
            ['Hours listed', hours.toFixed(1) + 'h'],
            ['With ' + v.buffer + '% contingency', buffered.toFixed(1) + 'h'],
            ['Labour at ' + ctx.currency + v.rate + '/h', ctx.currency + labour.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
            ['Expenses', ctx.currency + Number(v.expenses || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
          ].map(([k, val]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '8px 0', borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{k}</span>
              <span style={money}>{val}</span>
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '12px 0 0', marginTop: 6, borderTop: '1px solid var(--border-strong)' }}>
            <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>Quote</span>
            <Money amount={total} size="md" />
          </div>
          <p style={{ marginTop: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
            Rates come from your hourly projects. Turning this into an invoice opens the builder with these figures as line items.
          </p>
        </Card>
      </div>
    </Body>
  );
}

/* ================= PRODUCTIVITY ================= */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function CalendarApp({ data, save, ctx }) {
  const events = (data && data.events) || [];
  const base = new Date(ctx.now);
  const [view, setView] = React.useState({ y: base.getFullYear(), m: base.getMonth() });
  const [sel, setSel] = React.useState(ctx.today);
  const [what, setWhat] = React.useState('');

  const first = new Date(view.y, view.m, 1);
  const startCol = (first.getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const iso = (d) => view.y + '-' + String(view.m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const step = (n) => setView((v) => { const d = new Date(v.y, v.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const dayEvents = events.filter((e) => e.date === sel).sort((a, b) => a.at.localeCompare(b.at));

  const add = () => {
    if (!what.trim()) return;
    save({ events: events.concat([{ id: 'ev' + Date.now(), date: sel, at: '09:00', what: what.trim() }]) });
    setWhat('');
  };

  return (
    <Body>
      <Head
        sub={MONTHS[view.m] + ' ' + view.y}
        title="Calendar"
        right={<div style={{ display: 'flex', gap: 6 }}>
          <IconButton icon="chevron-left" label="Previous month" variant="secondary" size="sm" onClick={() => step(-1)} />
          <Button size="sm" variant="secondary" onClick={() => { setView({ y: base.getFullYear(), m: base.getMonth() }); setSel(ctx.today); }}>Today</Button>
          <IconButton icon="chevron-right" label="Next month" variant="secondary" size="sm" onClick={() => step(1)} />
        </div>}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px,1.4fr) minmax(200px,1fr)', gap: 16, alignItems: 'start' }}>
        <Card padding="md">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4, marginBottom: 6 }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i} style={Object.assign({}, label, { textAlign: 'center' })}>{d}</div>)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
            {Array.from({ length: startCol }).map((_, i) => <span key={'p' + i} />)}
            {Array.from({ length: days }).map((_, i) => {
              const d = i + 1;
              const key = iso(d);
              const on = key === sel;
              const isToday = key === ctx.today;
              const has = events.filter((e) => e.date === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSel(key)}
                  style={{
                    position: 'relative', aspectRatio: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    border: '1px solid ' + (isToday ? 'var(--border-strong)' : 'transparent'),
                    borderRadius: 'var(--radius-sm)',
                    background: on ? 'var(--paper-lavender)' : 'transparent',
                    color: on ? 'var(--ink-lavender)' : 'var(--text-body)',
                    fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums',
                    fontWeight: isToday ? 'var(--fw-semibold)' : 'var(--fw-regular)',
                    cursor: 'pointer',
                  }}
                >
                  {d}
                  <span style={{ position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: '50%', background: has ? 'var(--mount-sky)' : 'transparent' }} />
                </button>
              );
            })}
          </div>
        </Card>

        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 10 })}>{sel}</div>
          <div style={{ display: 'flex', gap: 7, marginBottom: 12 }}>
            <Input size="sm" value={what} placeholder="Call with Ivy" onChange={(e) => setWhat(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} style={{ flex: 1 }} />
            <IconButton icon="plus" label="Add event" size="sm" onClick={add} />
          </div>
          {dayEvents.length === 0 ? (
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>Nothing on this day. A clear desk is allowed.</p>
          ) : dayEvents.map((e) => (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)', width: 42 }}>{e.at}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-title)' }}>{e.what}</span>
              <IconButton icon="trash-2" label="Delete event" variant="ghost" size="sm" onClick={() => save({ events: events.filter((x) => x.id !== e.id) })} />
            </div>
          ))}
        </Card>
      </div>
    </Body>
  );
}

const NOTE_TINTS = ['butter', 'sky', 'sage', 'peach', 'lavender'];

function StickyNotes({ data, save, ctx }) {
  /* A stickie is one page you write on, and the colour IS the page — so five
     fixed pages with a dot each, rather than an unbounded grid of cards. */
  const pages = NOTE_TINTS.map(function (tint, i) {
    const kept = ((data && data.pages) || [])[i];
    return { tint: tint, text: kept ? kept.text : '' };
  });
  const [page, setPage] = React.useState(0);
  const cur = pages[page];
  const write = (text) => save({ pages: pages.map((p, i) => (i === page ? Object.assign({}, p, { text: text }) : p)) });

  /* Export is a plain text file, because that is what a note is. */
  const exportTxt = () => {
    const body = pages
      .map((p, i) => (p.text.trim() ? 'Page ' + (i + 1) + ' (' + p.tint + ')' + String.fromCharCode(10) + p.text.trim() : null))
      .filter(Boolean)
      .join(String.fromCharCode(10) + String.fromCharCode(10));
    const blob = new Blob([body || 'No notes yet.'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'stickies.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ctx.toast({ tone: 'success', message: 'Saved stickies.txt' });
  };

  const onTop = ctx.alwaysOnTop ? ctx.alwaysOnTop() : false;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--paper-' + cur.tint + ')', color: 'var(--ink-' + cur.tint + ')' }}>
      {/* No header. It held a label saying "Page 1 of 5" over five dots that
          say the same thing in colour, and three buttons that had no reason
          to be at the opposite end of the window from them. One bar now, at
          the bottom: what you can DO on the left, where you ARE on the right,
          and the page itself starts at the top of the window. */}
      <textarea
        value={cur.text}
        placeholder="Write something…"
        onChange={(e) => write(e.target.value)}
        style={{ flex: 1, minHeight: 0, resize: 'none', border: 'none', outline: 'none', background: 'transparent', padding: '16px 18px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.65, color: 'currentColor' }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px 8px', borderTop: '1px solid rgb(var(--shadow-ink) / .08)' }}>
        {ctx.setAlwaysOnTop ? (
          <IconButton
            icon={onTop ? 'pin-off' : 'pin'}
            label={onTop ? 'Stop keeping on top' : 'Always on top'}
            variant="ghost"
            size="sm"
            onClick={() => ctx.setAlwaysOnTop(!onTop)}
          />
        ) : null}
        <IconButton icon="download" label="Export as a text file" variant="ghost" size="sm" onClick={exportTxt} />
        <IconButton icon="eraser" label="Clear this page" variant="ghost" size="sm" onClick={() => write('')} />
        <span style={{ flex: 1, minWidth: 0 }} />
        {/* the dots are the pages: colour says which, a ring says where you are */}
        {pages.map((p, i) => (
          <button
            key={p.tint}
            type="button"
            aria-label={'Page ' + (i + 1) + (p.text.trim() ? '' : ' (empty)')}
            aria-current={i === page ? 'true' : undefined}
            onClick={() => setPage(i)}
            style={{
              width: i === page ? 13 : 10, height: i === page ? 13 : 10, padding: 0,
              flex: '0 0 auto',
              borderRadius: '50%',
              background: 'var(--mount-' + p.tint + ')',
              border: i === page ? '2px solid currentColor' : '1px solid rgb(var(--shadow-ink) / .22)',
              opacity: p.text.trim() || i === page ? 1 : .5,
              cursor: 'pointer',
              transition: 'width var(--dur-fast) var(--ease-standard), height var(--dur-fast) var(--ease-standard)',
            }}
          />
        ))}
      </div>
    </div>
  );
}

function NotesApp({ data, save }) {
  const notes = (data && data.notes) || [];
  const [q, setQ] = React.useState('');
  const [openId, setOpenId] = React.useState(notes[0] ? notes[0].id : null);
  const [wrapRef, , w] = window.useFold();
  const split = w === 0 || w >= 560;

  const shown = notes.filter((n) => !q.trim() || (n.title + ' ' + n.body).toLowerCase().indexOf(q.trim().toLowerCase()) !== -1);
  const cur = notes.filter((n) => n.id === openId)[0];

  const add = () => {
    const n = { id: 'nt' + Date.now(), title: 'Untitled', body: '', at: new Date().toISOString().slice(0, 10) };
    save({ notes: [n].concat(notes) });
    setOpenId(n.id);
  };
  const patch = (p) => save({ notes: notes.map((n) => (n.id === openId ? Object.assign({}, n, p, { at: new Date().toISOString().slice(0, 10) }) : n)) });
  const remove = (id) => {
    save({ notes: notes.filter((n) => n.id !== id) });
    if (openId === id) setOpenId(null);
  };

  const listPane = (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', borderRight: split ? '1px solid var(--border-hairline)' : 'none' }}>
      <div style={{ display: 'flex', gap: 7, padding: 12, borderBottom: '1px solid var(--border-hairline)' }}>
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search notes" style={{ flex: 1, minWidth: 0 }} />
        <IconButton icon="plus" label="New note" size="sm" onClick={add} />
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {shown.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9, padding: '44px 20px', textAlign: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 'var(--radius-md)', background: 'var(--paper-butter)', color: 'var(--ink-butter)', transform: 'rotate(-5deg)' }}>
              <Icon name="notebook-pen" size={19} />
            </span>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>
              {q ? 'Nothing matches' : 'No notes yet'}
            </span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty', maxWidth: 210 }}>
              {q ? 'Try another word.' : 'A place for the things that do not belong on an invoice.'}
            </span>
            {q ? null : <Button size="sm" iconLeft="plus" onClick={add}>Write one</Button>}
          </div>
        ) : shown.map((n) => {
          const on = n.id === openId;
          return (
            <div key={n.id} style={{ position: 'relative', borderBottom: '1px solid var(--border-hairline)', background: on ? 'var(--accent-surface)' : 'transparent' }}>
              <button
                type="button"
                onClick={() => setOpenId(n.id)}
                style={{ display: 'block', width: '100%', padding: '11px 36px 11px 14px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
              >
                <span title={n.title} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {n.title || 'Untitled'}
                </span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {n.body || 'Empty'}
                </span>
                <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>{n.at}</span>
              </button>
              <span style={{ position: 'absolute', top: 9, right: 7 }}>
                <IconButton icon="trash-2" label={'Delete ' + (n.title || 'note')} variant="ghost" size="sm" onClick={() => remove(n.id)} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );

  const notePane = cur ? (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: '1px solid var(--border-hairline)' }}>
        {split ? null : <IconButton icon="chevron-left" label="Back to notes" variant="ghost" size="sm" onClick={() => setOpenId(null)} />}
        <input
          value={cur.title}
          onChange={(e) => patch({ title: e.target.value })}
          placeholder="Untitled"
          style={{ flex: 1, minWidth: 0, height: 30, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}
        />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)', whiteSpace: 'nowrap' }}>{cur.at}</span>
      </div>
      {/* the writing surface: ruled paper, because that is what this app is */}
      <textarea
        value={cur.body}
        onChange={(e) => patch({ body: e.target.value })}
        placeholder="Start writing…"
        style={{
          flex: 1, minHeight: 0, width: '100%', padding: '14px 18px', resize: 'none',
          border: 'none', outline: 'none', background: 'transparent',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: '26px',
          color: 'var(--text-body)',
          backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0, transparent 25px, var(--border-hairline) 25px, var(--border-hairline) 26px)',
          backgroundPosition: '0 15px',
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 14px', borderTop: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)' }}>
        <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
          {(cur.body || '').trim() ? (cur.body.trim().split(/\s+/).length + ' words') : 'Empty'} · saved as you type
        </span>
        <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => remove(cur.id)}>Delete</Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 9, height: '100%', padding: 24, textAlign: 'center' }}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--paper-cream)', color: 'var(--ink-cream)', transform: 'rotate(-4deg)' }}>
        <Icon name="notebook-pen" size={20} />
      </span>
      <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Nothing open</span>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty', maxWidth: 220 }}>Pick a note on the left, or start a new one.</span>
      <Button size="sm" variant="secondary" iconLeft="plus" onClick={add}>New note</Button>
    </div>
  );

  return (
    <div ref={wrapRef} style={{ display: 'flex', height: '100%', minHeight: 0 }}>
      {split ? (
        <React.Fragment>
          <div style={{ width: 232, flex: '0 0 auto', minWidth: 0 }}>{listPane}</div>
          <div style={{ flex: 1, minWidth: 0 }}>{notePane}</div>
        </React.Fragment>
      ) : (
        <div style={{ flex: 1, minWidth: 0 }}>{openId && cur ? notePane : listPane}</div>
      )}
    </div>
  );
}
function ClientDirectory({ data, save, ctx }) {
  const extra = (data && data.rows) || [];
  const [q, setQ] = React.useState('');
  const [sort, setSort] = React.useState('Name');
  const [status, setStatus] = React.useState('Active');
  const [sel, setSel] = React.useState(null);
  const [sheet, setSheet] = React.useState(null);      /* new | edit */
  const [draft, setDraft] = React.useState(null);
  const [csv, setCsv] = React.useState(0);             /* 0 off, 1 paste, 2 preview */
  const [text, setText] = React.useState('name, contact, email, phone\nRiverbend Studio, Ana Ruiz, ana@riverbend.co, +1 555 0198\nPale Blue Type, Jo Fenn, jo@paleblue.type, +44 20 7946 0812');
  const [menu, setMenu] = React.useState(null);
  const [note, setNote] = React.useState('');
  const [wrapRef, , wrapW] = window.useFold();
  const split = wrapW === 0 || wrapW >= 640;

  const archived = (data && data.archived) || [];
  const SEED = {
    northgate: { phone: '+44 20 7946 0102', site: 'northgate.co', country: 'United Kingdom', tags: ['Design', 'Retainer'], people: [{ n: 'Ivy Chen', r: 'Creative Director', e: 'ivy@northgate.co' }, { n: 'Mark Lee', r: 'Finance', e: 'mark@northgate.co' }] },
    foldwell: { phone: '+49 30 1234 5678', site: 'foldwell.de', country: 'Germany', tags: ['Agency', 'International'] },
    meridian: { phone: '+1 415 555 0143', site: 'meridian.co', country: 'United States', tags: ['Design'] },
    palewood: { phone: '', site: 'palewood.studio', country: 'Ireland', tags: ['Agency'] },
  };

  const all = ctx.clients
    .map((c) => Object.assign({ id: c.id, name: c.name, contact: c.contact, email: c.email, address: c.address, core: true }, SEED[c.id] || {}))
    .concat(extra.map((c) => Object.assign({ core: false }, c)));

  const hay = (c) => [c.name, c.contact, c.email, c.phone, c.site, c.country, (c.tags || []).join(' ')].join(' ').toLowerCase();
  const shown = all
    .filter((c) => (status === 'Archived' ? archived.indexOf(c.id) !== -1 : archived.indexOf(c.id) === -1))
    .filter((c) => !q.trim() || hay(c).indexOf(q.trim().toLowerCase()) !== -1)
    .sort((x, y) => (sort === 'Name' ? x.name.localeCompare(y.name) : 0));

  const current = shown.filter((c) => c.id === sel)[0] || (split ? shown[0] : null);
  const initials = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  const copy = (v, what) => {
    if (navigator.clipboard && v) navigator.clipboard.writeText(v);
    setNote(what + ' copied');
    setTimeout(() => setNote(''), 1600);
  };
  const openSheet = (mode, c) => {
    setSheet(mode);
    setDraft(mode === 'edit'
      ? Object.assign({ tags: [] }, c)
      : { name: '', contact: '', email: '', phone: '', site: '', address: '', country: '', notes: '', tags: [] });
  };
  const commit = () => {
    if (!draft.name.trim()) return;
    const row = Object.assign({}, draft, { id: draft.id || 'cd' + Date.now() });
    const rest = extra.filter((r) => r.id !== row.id);
    save(Object.assign({}, data, { rows: rest.concat([row]) }));
    setSheet(null); setSel(row.id);
    setNote(draft.id ? 'Client saved' : 'Client added');
    setTimeout(() => setNote(''), 1600);
  };
  const archive = (c) => {
    const next = archived.indexOf(c.id) === -1 ? archived.concat([c.id]) : archived.filter((x) => x !== c.id);
    save(Object.assign({}, data, { archived: next }));
    setNote(archived.indexOf(c.id) === -1 ? c.name + ' archived' : c.name + ' restored');
    setTimeout(() => setNote(''), 1600);
  };
  const remove = (c) => {
    save(Object.assign({}, data, { rows: extra.filter((r) => r.id !== c.id) }));
    if (sel === c.id) setSel(null);
    setNote(c.name + ' deleted');
    setTimeout(() => setNote(''), 1600);
  };

  /* the row menu: reach them, or act on them */
  const menuFor = (c) => [
    { k: 'open', label: 'Open', icon: 'contact', run: () => setSel(c.id) },
    { k: 'edit', label: 'Edit client', icon: 'pencil', run: () => openSheet('edit', c) },
    { div: 1 },
    { k: 'mail', label: 'Email ' + (c.contact || c.name), icon: 'mail', run: () => { window.location.href = 'mailto:' + c.email; } },
    { k: 'ce', label: 'Copy email', icon: 'copy', run: () => copy(c.email, 'Email') },
    { k: 'cp', label: 'Copy phone', icon: 'phone', run: () => copy(c.phone, 'Phone'), off: !c.phone },
    { div: 1 },
    { k: 'ar', label: archived.indexOf(c.id) !== -1 ? 'Restore' : 'Archive', icon: 'archive', run: () => archive(c) },
    { k: 'rm', label: 'Delete', icon: 'trash-2', danger: 1, run: () => remove(c), off: c.core },
  ];

  const exportCsv = () => {
    const cols = ['name', 'contact', 'email', 'phone', 'website', 'address', 'country', 'tags', 'notes'];
    const cell = (v) => {
      const s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const body = shown.map((c) => [c.name, c.contact, c.email, c.phone, c.site, c.address, (c.tags || []).join('; '), c.notes].map(cell));
    const text = [cols.join(',')].concat(body.map((r) => r.join(','))).join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const el = document.createElement('a');
    el.href = url;
    el.download = 'involet-clients.csv';
    el.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote(shown.length + ' ' + (shown.length === 1 ? 'client' : 'clients') + ' exported');
    setTimeout(() => setNote(''), 1800);
  };

  const parsed = (() => {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];
    const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
    return lines.slice(1).map((l) => {
      const parts = l.split(',').map((p) => p.trim());
      const o = {};
      head.forEach((h, n) => { o[h] = parts[n] || ''; });
      const dup = all.some((c) => (c.email && o.email && c.email.toLowerCase() === o.email.toLowerCase()) || c.name.toLowerCase() === (o.name || '').toLowerCase());
      return { name: o.name || '', contact: o.contact || '', email: o.email || '', phone: o.phone || '', dup: dup };
    }).filter((r) => r.name);
  })();

  const field = (id, label, value, set, ph, wide) => (
    <label htmlFor={id} style={{ display: 'block', gridColumn: wide ? '1 / -1' : 'auto' }}>
      <span style={{ display: 'block', marginBottom: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{label}</span>
      <input
        id={id}
        value={value || ''}
        onChange={(e) => set(e.target.value)}
        placeholder={ph}
        style={{ width: '100%', height: 36, padding: '0 10px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-input)', background: 'var(--surface-paper)', boxShadow: 'var(--shadow-press)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)', outline: 'none' }}
      />
    </label>
  );

  const line = (icon, label, value, action, actionLabel) => {
    if (!value) return null;
    return (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '9px 0', borderTop: '1px solid var(--border-hairline)' }}>
        <Icon name={icon} size={15} color="var(--text-faint)" />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{label}</span>
          <span title={value} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)', overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{value}</span>
        </span>
        {action ? <IconButton icon="copy" label={actionLabel} variant="ghost" size="sm" onClick={action} /> : null}
      </div>
    );
  };

  return (
    <div ref={wrapRef} style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ padding: PAD + 'px ' + PAD + 'px 0' }}>
      <Head
        sub={shown.length + (status === 'Archived' ? ' archived' : ' ' + (shown.length === 1 ? 'client' : 'clients'))}
        title="Client directory"
        right={
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span style={{ width: 176 }}>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, email, tag"
                style={{ width: '100%', height: 32, padding: '0 10px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-input)', background: 'var(--surface-paper)', boxShadow: 'var(--shadow-press)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-title)', outline: 'none' }}
              />
            </span>
            <Button size="sm" variant="secondary" iconLeft="upload" onClick={() => setCsv(csv ? 0 : 1)}>Import</Button>
            <Button size="sm" variant="secondary" iconLeft="download" disabled={!shown.length} onClick={exportCsv}>Export</Button>
            <Button size="sm" iconLeft="plus" onClick={() => openSheet('new')}>New client</Button>
          </div>
        }
      />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '0 ' + PAD + 'px 12px', flexWrap: 'wrap' }}>
        <SegmentedControl size="sm" value={status} onChange={(v) => { setStatus(v); setSel(null); }} options={['Active', 'Archived']} />
        <span style={{ flex: 1 }} />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Sorted by</span>
        <SegmentedControl size="sm" value={sort} onChange={setSort} options={['Name', 'Recent']} />
      </div>

      {csv ? (
        <div style={{ margin: '0 ' + PAD + 'px 12px' }}>
          <Card padding="md">
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 9, marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Import from CSV</span>
              <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                {csv === 1 ? 'First row is the header: name, contact, email, phone' : parsed.length + ' found · ' + parsed.filter((r) => r.dup).length + ' already here'}
              </span>
              <IconButton icon="x" label="Cancel import" variant="ghost" size="sm" onClick={() => setCsv(0)} />
            </div>
            {csv === 1 ? (
              <React.Fragment>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  style={{ width: '100%', padding: 10, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-input)', background: 'var(--surface-paper)', boxShadow: 'var(--shadow-press)', fontFamily: 'ui-monospace, monospace', fontSize: 12, color: 'var(--text-title)', outline: 'none', resize: 'vertical' }}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <Button size="sm" disabled={!parsed.length} onClick={() => setCsv(2)}>Preview {parsed.length || ''}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setCsv(0)}>Cancel</Button>
                </div>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sm)' }}>
                  {parsed.map((r, n) => (
                    <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 11px', borderTop: n ? '1px solid var(--border-hairline)' : 'none', opacity: r.dup ? 0.55 : 1 }}>
                      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.email}</span>
                      {r.dup ? <Badge tone="neutral">Already here</Badge> : <Badge tone="success">New</Badge>}
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <Button size="sm" iconLeft="download" disabled={!parsed.filter((r) => !r.dup).length} onClick={() => {
                    const fresh = parsed.filter((r) => !r.dup).map((r, n) => Object.assign({ id: 'cd' + Date.now() + n, tags: [] }, r));
                    save(Object.assign({}, data, { rows: extra.concat(fresh) }));
                    setCsv(0);
                    setNote(fresh.length + ' ' + (fresh.length === 1 ? 'client' : 'clients') + ' imported');
                    setTimeout(() => setNote(''), 1800);
                  }}>Import {parsed.filter((r) => !r.dup).length} new</Button>
                  <Button size="sm" variant="ghost" onClick={() => setCsv(1)}>Back</Button>
                </div>
              </React.Fragment>
            )}
          </Card>
        </div>
      ) : null}

      {/* the directory */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 0, borderTop: '1px solid var(--border-hairline)' }}>
        <div style={{ width: split ? 300 : '100%', flex: split ? '0 0 auto' : 1, minWidth: 0, overflowY: 'auto', borderRight: split ? '1px solid var(--border-hairline)' : 'none' }}>
          {shown.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '48px 24px', textAlign: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 42, height: 42, borderRadius: 'var(--radius-md)', background: 'var(--paper-peach)', color: 'var(--ink-peach)', transform: 'rotate(-4deg)' }}>
                <Icon name="contact" size={21} />
              </span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>
                {q ? 'No one matches that' : status === 'Archived' ? 'Nothing archived' : 'Your client directory is empty'}
              </span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty', maxWidth: 230 }}>
                {q ? 'Try a name, an email or a tag.' : status === 'Archived' ? 'Clients you archive will wait here.' : 'Add your first client to keep their details close at hand.'}
              </span>
              {!q && status !== 'Archived' ? <Button size="sm" iconLeft="plus" onClick={() => openSheet('new')}>Add client</Button> : null}
            </div>
          ) : shown.map((c) => {
            const on = current && c.id === current.id;
            return (
              <div
                key={c.id}
                onContextMenu={(e) => { e.preventDefault(); setMenu({ c: c, x: e.clientX, y: e.clientY }); }}
                style={{ position: 'relative', borderBottom: '1px solid var(--border-hairline)', background: on ? 'var(--accent-surface)' : 'transparent' }}
              >
                <button
                  type="button"
                  onClick={() => setSel(c.id)}
                  style={{ display: 'flex', alignItems: 'flex-start', gap: 11, width: '100%', padding: '11px 40px 11px 14px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flex: '0 0 auto', borderRadius: '50%', background: 'var(--paper-peach)', color: 'var(--ink-peach)', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-semibold)' }}>
                    {initials(c.name)}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span title={c.name} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
                    <span title={c.email} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {[c.contact, c.email].filter(Boolean).join(' · ')}
                    </span>
                    {c.phone ? <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-faint)' }}>{c.phone}</span> : null}
                    {(c.tags || []).length ? (
                      <span style={{ display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' }}>
                        {(c.tags || []).slice(0, 3).map((t) => (
                          <span key={t} style={{ display: 'inline-flex', height: 18, alignItems: 'center', padding: '0 7px', borderRadius: 'var(--radius-xs)', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 10, color: 'var(--text-secondary)' }}>{t}</span>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </button>
                <span style={{ position: 'absolute', top: 10, right: 8 }}>
                  <IconButton icon="ellipsis" label={c.name + ' options'} variant="ghost" size="sm" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ c: c, x: r.left - 150, y: r.bottom + 4 }); }} />
                </span>
              </div>
            );
          })}
        </div>

        {/* the card */}
        {split && current ? (
          <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 16 }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, flex: '0 0 auto', borderRadius: '50%', background: 'var(--paper-peach)', color: 'var(--ink-peach)', fontFamily: 'var(--font-sans)', fontSize: 17, fontWeight: 'var(--fw-semibold)' }}>
                {initials(current.name)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', textWrap: 'pretty' }}>{current.name}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{current.contact}</span>
                {(current.tags || []).length ? (
                  <span style={{ display: 'flex', gap: 5, marginTop: 8, flexWrap: 'wrap' }}>
                    {(current.tags || []).map((t) => (
                      <span key={t} style={{ display: 'inline-flex', height: 20, alignItems: 'center', padding: '0 8px', borderRadius: 'var(--radius-xs)', background: 'var(--paper-cream)', color: 'var(--ink-cream)', fontFamily: 'var(--font-sans)', fontSize: 11 }}>{t}</span>
                    ))}
                  </span>
                ) : null}
              </span>
              <IconButton icon="pencil" label="Edit client" variant="ghost" size="sm" onClick={() => openSheet('edit', current)} />
            </div>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 16 }}>
              <Button size="sm" variant="secondary" iconLeft="mail" onClick={() => { window.location.href = 'mailto:' + current.email; }}>Email</Button>
              {current.phone ? <Button size="sm" variant="secondary" iconLeft="phone" onClick={() => { window.location.href = 'tel:' + current.phone.replace(/\s/g, ''); }}>Call</Button> : null}
              {current.site ? <Button size="sm" variant="secondary" iconLeft="arrow-up-right" onClick={() => window.open('https://' + current.site, '_blank', 'noopener')}>Website</Button> : null}
            </div>

            <Card padding="md">
              {line('mail', 'Email', current.email, () => copy(current.email, 'Email'), 'Copy email')}
              {line('phone', 'Phone', current.phone, () => copy(current.phone, 'Phone'), 'Copy phone')}
              {line('globe', 'Website', current.site, () => copy(current.site, 'Website'), 'Copy website')}
              {line('map-pin', 'Address', current.address)}
              {line('flag', 'Country', current.country)}
              {line('notebook-pen', 'Notes', current.notes)}
            </Card>

            {(current.people || []).length ? (
              <React.Fragment>
                <div style={{ margin: '18px 0 9px', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Also here</div>
                <Card padding="none" style={{ overflow: 'hidden' }}>
                  {current.people.map((p, n) => (
                    <div key={p.e} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 13px', borderTop: n ? '1px solid var(--border-hairline)' : 'none' }}>
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, flex: '0 0 auto', borderRadius: '50%', background: 'var(--surface-sunken)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)' }}>{initials(p.n)}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)' }}>{p.n}</span>
                        <span title={p.e} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.r} · {p.e}</span>
                      </span>
                      <IconButton icon="copy" label={'Copy ' + p.n + '\u2019s email'} variant="ghost" size="sm" onClick={() => copy(p.e, 'Email')} />
                    </div>
                  ))}
                </Card>
              </React.Fragment>
            ) : null}

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}>
              <Button size="sm" variant="ghost" iconLeft="play" onClick={() => ctx.startTimer && ctx.startTimer()}>Start timer</Button>
              <Button size="sm" variant="ghost" iconLeft="file-text" onClick={() => ctx.open && ctx.open('createInvoice')}>Create invoice</Button>
              <span style={{ flex: 1 }} />
              <Button size="sm" variant="ghost" iconLeft="archive" onClick={() => archive(current)}>{archived.indexOf(current.id) !== -1 ? 'Restore' : 'Archive'}</Button>
            </div>
          </div>
        ) : null}
      </div>

      {/* the sheet */}
      {sheet ? (
        <React.Fragment>
          <div onPointerDown={() => setSheet(null)} style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'var(--scrim, rgb(var(--shadow-ink) / .26))', backdropFilter: 'blur(4px)' }} />
          <div style={{ position: 'absolute', inset: 0, zIndex: 41, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, pointerEvents: 'none' }}>
            <div style={{ width: 'min(96%, 440px)', maxHeight: '100%', overflowY: 'auto', pointerEvents: 'auto', padding: 20, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 16 }}>
                <span style={{ flex: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{sheet === 'edit' ? 'Edit client' : 'New client'}</span>
                <IconButton icon="x" label="Close" variant="ghost" size="sm" onClick={() => setSheet(null)} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
                {field('cd-name', 'Client or company', draft.name, (v) => setDraft(Object.assign({}, draft, { name: v })), 'Northgate Clinic', 1)}
                {field('cd-contact', 'Contact', draft.contact, (v) => setDraft(Object.assign({}, draft, { contact: v })), 'Ivy Chen')}
                {field('cd-email', 'Email', draft.email, (v) => setDraft(Object.assign({}, draft, { email: v })), 'ivy@northgate.co')}
                {field('cd-phone', 'Phone', draft.phone, (v) => setDraft(Object.assign({}, draft, { phone: v })), '+44 20 7946 0102')}
                {field('cd-site', 'Website', draft.site, (v) => setDraft(Object.assign({}, draft, { site: v })), 'northgate.co')}
                {field('cd-address', 'Address', draft.address, (v) => setDraft(Object.assign({}, draft, { address: v })), '44 Wharf Road, London', 1)}
                {field('cd-country', 'Country', draft.country, (v) => setDraft(Object.assign({}, draft, { country: v })), 'United Kingdom')}
                {field('cd-tags', 'Tags', (draft.tags || []).join(', '), (v) => setDraft(Object.assign({}, draft, { tags: v.split(',').map((t) => t.trim()).filter(Boolean) })), 'Design, Retainer')}
                {field('cd-notes', 'Notes', draft.notes, (v) => setDraft(Object.assign({}, draft, { notes: v })), 'Prefers invoices on the 1st', 1)}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
                <span style={{ flex: 1 }} />
                <Button size="sm" variant="secondary" onClick={() => setSheet(null)}>Cancel</Button>
                <Button size="sm" disabled={!draft.name.trim()} onClick={commit}>{sheet === 'edit' ? 'Save' : 'Add client'}</Button>
              </div>
            </div>
          </div>
        </React.Fragment>
      ) : null}

      {/* the row menu, clamped to the window */}
      {menu ? (
        <React.Fragment>
          <div onPointerDown={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} style={{ position: 'fixed', inset: 0, zIndex: 4700 }} />
          <div style={{ position: 'fixed', left: Math.min(menu.x, window.innerWidth - 210), top: Math.min(menu.y, window.innerHeight - 300), zIndex: 4701, width: 196, padding: 5, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
            {menuFor(menu.c).filter((m) => !m.off).map((m, n) => (m.div ? (
              <div key={'d' + n} style={{ height: 1, margin: '4px 6px', background: 'var(--border-hairline)' }} />
            ) : (
              <button
                key={m.k}
                type="button"
                onClick={() => { setMenu(null); m.run(); }}
                style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', minHeight: 30, padding: '0 8px', border: 'none', borderRadius: 'var(--radius-sm)', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: m.danger ? 'var(--ink-coral)' : 'var(--text-title)' }}
              >
                <Icon name={m.icon} size={14} color={m.danger ? 'var(--ink-coral)' : 'var(--text-faint)'} />
                <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.label}</span>
              </button>
            )))}
          </div>
        </React.Fragment>
      ) : null}

      {note ? (
        <div style={{ position: 'absolute', left: '50%', bottom: 16, transform: 'translateX(-50%)', zIndex: 60, padding: '8px 14px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-inverse)', color: 'var(--text-inverse)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', boxShadow: 'var(--shadow-float)' }}>{note}</div>
      ) : null}
    </div>
  );
}
function CalculatorApp({ data, save }) {
  const [acc, setAcc] = React.useState(null);
  const [op, setOp] = React.useState(null);
  const [cur, setCur] = React.useState('0');
  const [fresh, setFresh] = React.useState(true);
  const tape = (data && data.tape) || [];

  const apply = (a, o, b) => o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : o === '÷' ? (b ? a / b : 0) : b;
  const digit = (d) => { setCur(fresh || cur === '0' ? (d === '.' ? '0.' : d) : (d === '.' && cur.indexOf('.') !== -1 ? cur : cur + d)); setFresh(false); };
  const operator = (o) => {
    const v = parseFloat(cur);
    if (op !== null && !fresh) { const r = apply(acc, op, v); setAcc(r); setCur(String(+r.toFixed(10))); } else setAcc(v);
    setOp(o); setFresh(true);
  };
  const equals = () => {
    if (op === null) return;
    const v = parseFloat(cur);
    const r = apply(acc, op, v);
    save({ tape: [{ id: 't' + Date.now(), line: acc + ' ' + op + ' ' + v + ' = ' + (+r.toFixed(10)) }].concat(tape).slice(0, 12) });
    setCur(String(+r.toFixed(10))); setAcc(null); setOp(null); setFresh(true);
  };
  const clear = () => { setAcc(null); setOp(null); setCur('0'); setFresh(true); };

  const KEYS = [['C', 'clear'], ['±', 'neg'], ['%', 'pct'], ['÷', 'op'], ['7'], ['8'], ['9'], ['×', 'op'], ['4'], ['5'], ['6'], ['−', 'op'], ['1'], ['2'], ['3'], ['+', 'op'], ['0', 'wide'], ['.'], ['=', 'eq']];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(230px,290px) 1fr', height: '100%', minHeight: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', padding: 18, borderRight: '1px solid var(--border-hairline)' }}>
        <div style={{ padding: '18px 16px', marginBottom: 14, borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', boxShadow: 'var(--shadow-press)', textAlign: 'right' }}>
          <div style={{ minHeight: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{acc !== null ? acc + ' ' + (op || '') : ' '}</div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1.2, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cur}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
          {KEYS.map(([k, kind]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                if (kind === 'clear') clear();
                else if (kind === 'neg') setCur(String(parseFloat(cur) * -1));
                else if (kind === 'pct') setCur(String(parseFloat(cur) / 100));
                else if (kind === 'op') operator(k);
                else if (kind === 'eq') equals();
                else digit(k);
              }}
              style={{
                gridColumn: kind === 'wide' ? 'span 2' : 'auto',
                height: 46, border: '1px solid rgb(var(--shadow-ink) / .10)', borderRadius: 'var(--radius-md)',
                background: kind === 'eq' ? 'var(--accent)' : kind === 'op' ? 'var(--paper-lavender)' : 'var(--surface-paper)',
                color: kind === 'eq' ? 'var(--btn-primary-text, #FFFDF9)' : kind === 'op' ? 'var(--ink-lavender)' : 'var(--text-title)',
                backgroundImage: 'var(--btn-sheen-paper)',
                boxShadow: 'var(--btn-depth-paper-sm)',
                fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', fontVariantNumeric: 'tabular-nums',
                cursor: 'pointer',
              }}
            >{k}</button>
          ))}
        </div>
      </div>
      <div style={{ padding: 18, overflowY: 'auto' }}>
        <div style={Object.assign({}, label, { marginBottom: 10 })}>Tape</div>
        {tape.length === 0 ? (
          <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>Every sum you finish is kept here, so you can check your working.</p>
        ) : (
          <React.Fragment>
            {tape.map((t) => (
              <div key={t.id} style={{ padding: '7px 0', borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{t.line}</div>
            ))}
            <Button size="sm" variant="ghost" iconLeft="trash-2" style={{ marginTop: 12 }} onClick={() => save({ tape: [] })}>Clear tape</Button>
          </React.Fragment>
        )}
      </div>
    </div>
  );
}

const CLOCK_STYLES = ['Digital', 'Analogue', 'Words'];

function DesktopClock({ data, save, ctx }) {
  const style = (data && data.style) || 'Digital';
  const [now, setNow] = React.useState(new Date(ctx.now));
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date(Date.now())), 1000);
    return () => clearInterval(t);
  }, []);
  const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
  const pad = (n) => String(n).padStart(2, '0');
  const WORDS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
  const dateLine = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <Body>
      <Head sub="Clock" title="The time" right={<SegmentedControl size="sm" value={style} onChange={(v) => save({ style: v })} options={CLOCK_STYLES} />} />
      <Card padding="lg">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 240, gap: 14 }}>
          {style === 'Digital' ? (
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 76, lineHeight: 1, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums', letterSpacing: '-.02em' }}>{pad(h)}:{pad(m)}<span style={{ fontSize: 34, color: 'var(--text-muted)' }}>:{pad(s)}</span></span>
          ) : style === 'Words' ? (
            <span style={{ maxWidth: 340, textAlign: 'center', fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1.3, color: 'var(--text-title)' }}>
              {m === 0 ? WORDS[h % 12] + ' o\u2019clock' : m === 30 ? 'half past ' + WORDS[h % 12] : m < 30 ? m + ' past ' + WORDS[h % 12] : (60 - m) + ' to ' + WORDS[(h + 1) % 12]}
            </span>
          ) : (
            <svg width="200" height="200" viewBox="0 0 200 200" role="img" aria-label={'Analogue clock, ' + pad(h) + ':' + pad(m)}>
              <circle cx="100" cy="100" r="94" fill="var(--surface-sunken)" stroke="var(--border-subtle)" strokeWidth="1" />
              {Array.from({ length: 12 }).map((_, i) => {
                const a = (i / 12) * Math.PI * 2;
                return <line key={i} x1={100 + Math.sin(a) * 80} y1={100 - Math.cos(a) * 80} x2={100 + Math.sin(a) * 87} y2={100 - Math.cos(a) * 87} stroke="var(--text-faint)" strokeWidth={i % 3 === 0 ? 3 : 1.5} strokeLinecap="round" />;
              })}
              <line x1="100" y1="100" x2={100 + Math.sin(((h % 12) + m / 60) / 12 * Math.PI * 2) * 48} y2={100 - Math.cos(((h % 12) + m / 60) / 12 * Math.PI * 2) * 48} stroke="var(--text-title)" strokeWidth="5" strokeLinecap="round" />
              <line x1="100" y1="100" x2={100 + Math.sin((m / 60) * Math.PI * 2) * 70} y2={100 - Math.cos((m / 60) * Math.PI * 2) * 70} stroke="var(--text-title)" strokeWidth="3" strokeLinecap="round" />
              <line x1="100" y1="100" x2={100 + Math.sin((s / 60) * Math.PI * 2) * 76} y2={100 - Math.cos((s / 60) * Math.PI * 2) * 76} stroke="var(--mount-coral)" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx="100" cy="100" r="4" fill="var(--text-title)" />
            </svg>
          )}
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{dateLine}</span>
        </div>
      </Card>
    </Body>
  );
}

const PLACES = [
  { id: 'berlin', name: 'Berlin', temp: 14, cond: 'Overcast', icon: 'cloud', hi: 16, lo: 9 },
  { id: 'dhaka', name: 'Dhaka', temp: 31, cond: 'Humid and clear', icon: 'sun', hi: 33, lo: 26 },
  { id: 'lisbon', name: 'Lisbon', temp: 24, cond: 'Light breeze', icon: 'cloud-sun', hi: 26, lo: 18 },
  { id: 'seattle', name: 'Seattle', temp: 11, cond: 'Steady rain', icon: 'cloud-rain', hi: 13, lo: 8 },
];

function derived(name) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  const conds = [{ cond: 'Clear', icon: 'sun' }, { cond: 'Light cloud', icon: 'cloud-sun' }, { cond: 'Overcast', icon: 'cloud' }, { cond: 'Showers', icon: 'cloud-rain' }, { cond: 'Breezy', icon: 'wind' }];
  const c = conds[h % conds.length];
  const temp = 6 + (h % 26);
  return { temp: temp, cond: c.cond, icon: c.icon, hi: temp + 2, lo: temp - 5 };
}

function WeatherApp({ data, save, ctx }) {
  const home = (data && data.home) || 'berlin';
  const mine = (data && data.mine) || [];
  const hidden = (data && data.hidden) || [];
  const all = PLACES.filter((p) => hidden.indexOf(p.id) === -1)
    .concat(mine.map((m) => Object.assign({ id: m.id, name: m.name, custom: true }, derived(m.name))));
  const gone = PLACES.filter((p) => hidden.indexOf(p.id) !== -1);
  const place = all.filter((p) => p.id === ((data && data.place) || home))[0] || all[0];
  const unit = (data && data.unit) || 'C';
  const t = (c) => (unit === 'C' ? Math.round(c) + '\u00b0C' : Math.round(c * 9 / 5 + 32) + '\u00b0F');
  const DAYS = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const [adding, setAdding] = React.useState('');
  const set = (patch) => save(Object.assign({}, data, patch));

  const add = () => {
    const name = adding.trim();
    if (!name) return;
    const id = 'wx' + Date.now();
    set({ mine: mine.concat([{ id: id, name: name }]), place: id });
    setAdding('');
  };

  return (
    <Body>
      <Head
        sub={place.id === home ? 'Current location' : 'Weather'}
        title={place.name}
        right={<SegmentedControl size="sm" value={unit} onChange={(v) => set({ unit: v })} options={['C', 'F']} />}
      />

      <Card padding="lg" tint="sky" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <Icon name={place.icon} size={56} />
          <div style={{ flex: '1 1 140px' }}>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 56, lineHeight: 1, color: 'currentColor', fontVariantNumeric: 'tabular-nums' }}>{t(place.temp)}</div>
            <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{place.cond} · {t(place.hi)} / {t(place.lo)}</div>
          </div>
          {place.id === home ? (
            <Badge tone="outline">Current location</Badge>
          ) : (
            <Button size="sm" variant="secondary" iconLeft="map-pin" onClick={() => set({ home: place.id })}>Set as current</Button>
          )}
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(96px,1fr))', gap: 10, marginBottom: 20 }}>
        {DAYS.map((d, i) => (
          <Card key={d} padding="md">
            <div style={Object.assign({}, label, { marginBottom: 8 })}>{d}</div>
            <Icon name={i % 2 ? 'cloud' : place.icon} size={20} color="var(--text-secondary)" />
            <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{t(place.hi - i)} <span style={{ color: 'var(--text-muted)' }}>{t(place.lo - i)}</span></div>
          </Card>
        ))}
      </div>

      <div style={Object.assign({}, label, { marginBottom: 10 })}>Places</div>
      <Card padding="none" style={{ overflow: 'hidden', marginBottom: 16 }}>
        {all.map((p, i) => (
          <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none', background: p.id === place.id ? 'var(--surface-sunken)' : 'transparent' }}>
            <button type="button" onClick={() => set({ place: p.id })} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
              <Icon name={p.icon} size={17} color="var(--text-secondary)" />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{p.name}</span>
              {p.id === home ? <Icon name="map-pin" size={14} color="var(--accent)" /> : null}
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{t(p.temp)}</span>
            </button>
            {all.length > 1 ? (
              <IconButton
                icon="trash-2"
                label={'Remove ' + p.name}
                variant="ghost"
                size="sm"
                onClick={() => {
                  const next = p.custom
                    ? { mine: mine.filter((m) => m.id !== p.id) }
                    : { hidden: hidden.concat([p.id]) };
                  /* whatever was showing or set as home has to move somewhere
                     that still exists */
                  const survivor = all.filter((x) => x.id !== p.id)[0];
                  if (place.id === p.id) next.place = survivor.id;
                  if (home === p.id) next.home = survivor.id;
                  set(next);
                }}
              />
            ) : <span style={{ width: 30 }} />}
          </div>
        ))}
      </Card>

      {gone.length ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Removed:</span>
          {gone.map((p) => (
            <Button key={p.id} size="sm" variant="ghost" iconLeft="rotate-ccw" onClick={() => set({ hidden: hidden.filter((h) => h !== p.id) })}>{p.name}</Button>
          ))}
        </div>
      ) : null}

      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <Field id="wx-add" label="Add a place" style={{ flex: 1 }}>
          <Input id="wx-add" size="sm" value={adding} placeholder="Lisbon" onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        </Field>
        <Button size="sm" iconLeft="plus" onClick={add}>Add</Button>
      </div>
      <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>Sample conditions. Connect a weather service to show live readings for these places.</p>
    </Body>
  );
}

/* ================= FUN ================= */

const QUOTES = [
  { q: 'The secret of getting ahead is getting started.', a: 'Mark Twain' },
  { q: 'Amateurs sit and wait for inspiration. The rest of us just get up and go to work.', a: 'Stephen King' },
  { q: 'Simplicity is the ultimate sophistication.', a: 'Leonardo da Vinci' },
  { q: 'It is not enough to be busy. The question is: what are we busy about?', a: 'Henry David Thoreau' },
  { q: 'Done is better than perfect.', a: 'Sheryl Sandberg' },
  { q: 'You cannot buy back an hour, so charge for it properly.', a: 'A freelancer, probably' },
  { q: 'Work expands so as to fill the time available for its completion.', a: 'Cyril Northcote Parkinson' },
];

function QuotesApp({ data, save }) {
  const i = (data && data.i) || 0;
  const q = QUOTES[i % QUOTES.length];
  return (
    <Body>
      <Head sub="Quote of the day" title="A small push" right={<Button size="sm" variant="secondary" iconLeft="shuffle" onClick={() => save({ i: Math.floor(Math.random() * QUOTES.length) })}>Another</Button>} />
      <Card padding="lg" tint="cream">
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: 220, padding: '0 8px' }}>
          <p style={{ fontFamily: 'var(--font-serif)', fontSize: 30, lineHeight: 1.35, color: 'var(--text-title)', textWrap: 'pretty', margin: 0 }}>&ldquo;{q.q}&rdquo;</p>
          <p style={{ marginTop: 18, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{q.a}</p>
        </div>
      </Card>
      <p style={{ marginTop: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{QUOTES.length} quotes in the collection.</p>
    </Body>
  );
}

/* ================= SECOND BATCH =================
   Four apps that lean harder on the host contract than the first batch did:
   each one reads the freelancer's real invoices, projects or clients and would
   be pointless without them. That is the line this batch is drawing — an
   installed app is not a widget with storage, it is a view of your own work. */

/* ---------- Mileage Log ---------- */
const MILE_SEED = [
  { id: 'm1', date: '2 Sep', from: 'Studio', to: 'Northgate Clinic', km: 34, why: 'Kick-off meeting', project: 'wr' },
  { id: 'm2', date: '28 Aug', from: 'Studio', to: 'Foldwell Logistics', km: 12, why: 'Glossary handover', project: 'bi' },
  { id: 'm3', date: '19 Aug', from: 'Home', to: 'Printer', why: 'Proof collection', km: 8, project: 'bi' },
];

function MileageApp({ data, save, ctx }) {
  const d = data || {};
  const trips = d.trips || MILE_SEED;
  const rate = d.rate == null ? 0.45 : d.rate;
  const [form, setForm] = React.useState({ to: '', km: '', why: '', project: '' });
  const total = trips.reduce((s, t) => s + Number(t.km || 0), 0);
  const value = total * rate;
  const cur = ctx.currency;

  const add = () => {
    if (!form.to.trim() || !Number(form.km)) return;
    const t = { id: 'm' + Date.now(), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), from: 'Studio', to: form.to.trim(), km: Number(form.km), why: form.why.trim(), project: form.project };
    save(Object.assign({}, d, { trips: [t].concat(trips), rate: rate }));
    setForm({ to: '', km: '', why: '', project: '' });
  };
  const drop = (id) => save(Object.assign({}, d, { trips: trips.filter((t) => t.id !== id), rate: rate }));

  return (
    <Body>
      <Head sub={trips.length + ' trips logged'} title="Mileage" right={
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Rate per km</span>
          <span style={{ width: 96 }}><MoneyInput id="mi-rate" currency={cur} value={String(rate)} onChange={(e) => save(Object.assign({}, d, { trips: trips, rate: Number(e.target.value) || 0 }))} /></span>
        </span>
      } />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 16 }}>
        <Card padding="md" tint="sky">
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'currentColor', opacity: .75 }}>Distance</div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'currentColor', fontVariantNumeric: 'tabular-nums', marginTop: 4 }}>{total} km</div>
        </Card>
        <Card padding="md" tint="sage">
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'currentColor', opacity: .75 }}>Claimable</div>
          <div style={{ marginTop: 4 }}><Money amount={value} currency={cur} size="lg" /></div>
        </Card>
        <Card padding="md">
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Longest trip</div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums', marginTop: 4 }}>{trips.reduce((m, t) => Math.max(m, Number(t.km || 0)), 0)} km</div>
        </Card>
      </div>

      <Card padding="md" style={{ marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(128px,1fr))', gap: 10, alignItems: 'end' }}>
          <Field id="mi-to" label="Where to"><Input id="mi-to" value={form.to} placeholder="Client or place" onChange={(e) => setForm(Object.assign({}, form, { to: e.target.value }))} /></Field>
          <Field id="mi-km" label="Distance (km)"><Input id="mi-km" value={form.km} placeholder="0" onChange={(e) => setForm(Object.assign({}, form, { km: e.target.value }))} /></Field>
          <Field id="mi-why" label="Purpose"><Input id="mi-why" value={form.why} placeholder="Meeting, delivery…" onChange={(e) => setForm(Object.assign({}, form, { why: e.target.value }))} /></Field>
          <Button size="md" iconLeft="plus" onClick={add}>Log the trip</Button>
        </div>
      </Card>

      {trips.length ? (
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {trips.map((t, i) => {
            const pr = ctx.projects.filter((p) => p.id === t.project)[0];
            return (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                <span style={{ flex: '0 0 auto', width: 52, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{t.date}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{t.from} → {t.to}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{t.why}{pr ? ' · ' + pr.name : ''}</span>
                </span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{t.km} km</span>
                <span style={{ width: 78, textAlign: 'right' }}><Money amount={Number(t.km || 0) * rate} currency={cur} size="sm" /></span>
                <IconButton icon="trash-2" label={'Remove the trip to ' + t.to} variant="ghost" size="sm" onClick={() => drop(t.id)} />
              </div>
            );
          })}
        </Card>
      ) : <EmptyState icon="map-pin" tint="sky" title="No trips logged" description="Log a journey and its claimable value is worked out for you." />}
    </Body>
  );
}

function MileageWidget({ data, ctx }) {
  const d = data || {};
  const trips = d.trips || MILE_SEED;
  const rate = d.rate == null ? 0.45 : d.rate;
  const km = trips.reduce((s, t) => s + Number(t.km || 0), 0);
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{km} km</div>
      <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        <Money amount={km * rate} currency={ctx.currency} size="sm" /> claimable
      </div>
    </div>
  );
}

/* ---------- Payment Reminders ---------- */
const STEPS = [
  { at: 3, tone: 'sky', label: 'A nudge', body: (inv) => 'Hi, just checking ' + inv.id + ' reached you. No rush.' },
  { at: 14, tone: 'butter', label: 'A reminder', body: (inv) => inv.id + ' is now two weeks out. Could you let me know when it is scheduled?' },
  { at: 30, tone: 'coral', label: 'Firm', body: (inv) => inv.id + ' is a month past due. I will hold new work until it clears.' },
];

function RemindersApp({ data, save, ctx }) {
  const d = data || {};
  const sent = d.sent || {};
  const [copied, setCopied] = React.useState(null);
  const open = ctx.invoices.filter((i) => i.status === 'sent' || i.status === 'overdue');

  const stepFor = (inv) => {
    const late = inv.daysOverdue || 0;
    let s = STEPS[0];
    STEPS.forEach((x) => { if (late >= x.at) s = x; });
    return s;
  };
  const mark = (inv, at) => save(Object.assign({}, d, { sent: Object.assign({}, sent, { [inv.id + ':' + at]: true }) }));

  return (
    <Body>
      <Head sub={open.length + ' invoices awaiting payment'} title="Reminders" />
      {!open.length ? (
        <EmptyState icon="circle-check" tint="sage" title="Nothing to chase" description="Every invoice you have sent has been paid." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {open.map((inv) => {
            const step = stepFor(inv);
            const key = inv.id + ':' + step.at;
            const done = !!sent[key];
            const late = inv.daysOverdue || 0;
            return (
              <Card key={inv.id} padding="md">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ flex: '1 1 190px', minWidth: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{inv.id}</span>
                      <Badge tone={step.tone === 'coral' ? 'coral' : step.tone === 'butter' ? 'butter' : 'sky'}>{step.label}</Badge>
                      {done ? <Badge tone="sage">Sent</Badge> : null}
                    </span>
                    <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      {inv.client} · {late ? late + ' days late' : 'due in ' + (inv.dueInDays || 0) + ' days'}
                    </span>
                  </span>
                  <Money amount={inv.total} currency={ctx.currency} size="md" tone={late ? 'owed' : 'default'} />
                </div>
                <div style={{ marginTop: 12, padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                  {step.body(inv)}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="secondary" iconLeft={copied === inv.id ? 'check' : 'copy'} onClick={() => { try { navigator.clipboard.writeText(step.body(inv)); } catch (e) { /* clipboard refused; the text is on screen anyway */ } setCopied(inv.id); }}>{copied === inv.id ? 'Copied' : 'Copy the wording'}</Button>
                  <Button size="sm" variant="ghost" iconLeft="check" disabled={done} onClick={() => mark(inv, step.at)}>Mark as sent</Button>
                  <Button size="sm" variant="ghost" iconLeft="receipt-text" onClick={() => ctx.openInvoice(inv)}>Open the invoice</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <p style={{ marginTop: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
        Involets never emails your clients. The wording is yours to send however you normally would.
      </p>
    </Body>
  );
}

function RemindersWidget({ ctx }) {
  const open = ctx.invoices.filter((i) => i.status === 'sent' || i.status === 'overdue');
  const late = open.filter((i) => (i.daysOverdue || 0) > 0);
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: late.length ? 'var(--status-overdue)' : 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{open.length}</div>
      <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        {late.length ? late.length + ' need chasing today' : 'nothing overdue'}
      </div>
    </div>
  );
}

/* ---------- Tax Set-aside ---------- */
function TaxApp({ data, save, ctx }) {
  const d = data || {};
  const pct = d.pct == null ? 30 : d.pct;
  const held = d.held || 0;
  const cur = ctx.currency;
  const paid = ctx.invoices.filter((i) => i.status === 'paid');
  const earned = paid.reduce((s, i) => s + i.total, 0);
  const owed = earned * (pct / 100);
  const gap = owed - held;
  const short = gap > 0.005 ? gap : 0;

  return (
    <Body>
      <Head sub={paid.length + ' invoices settled this year'} title="Set aside" right={
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Rate</span>
          <span style={{ width: 88 }}><Input id="tx-pct" value={String(pct)} onChange={(e) => save(Object.assign({}, d, { pct: Math.min(80, Math.max(0, Number(e.target.value) || 0)) }))} /></span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>%</span>
        </span>
      } />

      <Card padding="lg" tint={short > 0 ? 'butter' : 'sage'} style={{ marginBottom: 16 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'currentColor', opacity: .78 }}>
          {short > 0 ? 'Still to set aside' : 'You are covered'}
        </div>
        <div style={{ marginTop: 6 }}><Money amount={short > 0 ? short : held - owed} currency={cur} size="xl" /></div>
        <div style={{ marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          {pct}% of <Money amount={earned} currency={cur} size="sm" /> settled is <Money amount={owed} currency={cur} size="sm" />. You have put by <Money amount={held} currency={cur} size="sm" />.
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <Button size="sm" onClick={() => save(Object.assign({}, d, { held: Math.round(owed * 100) / 100 }))}>Mark it all put by</Button>
          <Button size="sm" variant="secondary" onClick={() => save(Object.assign({}, d, { held: 0 }))}>Start the year again</Button>
        </div>
      </Card>

      <Card padding="none" style={{ overflow: 'hidden' }}>
        {paid.map((i, n) => (
          <div key={i.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderTop: n ? '1px solid var(--border-hairline)' : 'none' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{i.id}</span>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{i.client}</span>
            </span>
            <Money amount={i.total} currency={cur} size="sm" />
            <span style={{ width: 92, textAlign: 'right', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums', color: 'var(--ink-butter)' }}>
              {cur}{(i.total * (pct / 100)).toFixed(2)}
            </span>
          </div>
        ))}
      </Card>
      <p style={{ marginTop: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
        A working estimate, not tax advice. Set the rate your accountant gave you.
      </p>
    </Body>
  );
}

function TaxWidget({ data, ctx }) {
  const d = data || {};
  const pct = d.pct == null ? 30 : d.pct;
  const held = d.held || 0;
  const earned = ctx.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const gap = earned * (pct / 100) - held;
  const short = gap > 0.005 ? gap : 0;
  return (
    <div>
      <div style={{ marginBottom: 3 }}><Money amount={short} currency={ctx.currency} size="lg" /></div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{short > 0 ? 'still to set aside' : 'fully set aside'}</div>
    </div>
  );
}

/* ---------- Focus Timer ---------- */
function FocusApp({ data, save, ctx }) {
  const d = data || {};
  const len = d.len || 25;
  const done = d.done || 0;
  const [left, setLeft] = React.useState(len * 60);
  const [on, setOn] = React.useState(false);
  const [project, setProject] = React.useState((ctx.projects[0] || {}).id || '');

  React.useEffect(() => { if (!on) setLeft(len * 60); }, [len, on]);
  React.useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setLeft((v) => {
      if (v > 1) return v - 1;
      clearInterval(t);
      setOn(false);
      save(Object.assign({}, d, { len: len, done: done + 1 }));
      return 0;
    }), 1000);
    return () => clearInterval(t);
  }, [on]);

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const pct = 1 - left / (len * 60);
  const pr = ctx.projects.filter((p) => p.id === project)[0];

  return (
    <Body>
      <Head sub={done + ' sessions finished'} title="Focus" right={
        <SegmentedControl size="sm" value={String(len)} onChange={(v) => save(Object.assign({}, d, { len: Number(v), done: done }))} options={['15', '25', '50']} />
      } />
      <Card padding="lg" tint="lavender" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <span style={{ position: 'relative', width: 128, height: 128, flex: '0 0 auto' }}>
            <svg width="128" height="128" viewBox="0 0 128 128" style={{ display: 'block', transform: 'rotate(-90deg)' }}>
              <circle cx="64" cy="64" r="56" fill="none" stroke="currentColor" strokeWidth="8" opacity=".2" />
              <circle cx="64" cy="64" r="56" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeDasharray={2 * Math.PI * 56} strokeDashoffset={2 * Math.PI * 56 * (1 - pct)} />
            </svg>
            <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-serif)', fontSize: 30, color: 'currentColor', fontVariantNumeric: 'tabular-nums' }}>{mm}:{ss}</span>
          </span>
          <span style={{ flex: '1 1 180px', minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 10 }}>
              {on ? 'Working on ' + (pr ? pr.name : 'nothing in particular') : 'Pick something and start a ' + len + '-minute stretch.'}
            </span>
            <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="md" iconLeft={on ? 'square' : 'play'} onClick={() => setOn(!on)}>{on ? 'Stop' : 'Start'}</Button>
              {!on && pr ? <Button size="md" variant="secondary" iconLeft="folder" onClick={() => ctx.openProject(pr)}>Open {pr.name}</Button> : null}
            </span>
          </span>
        </div>
      </Card>
      <Card padding="md">
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>What are you on?</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {ctx.projects.map((p) => (
            <button key={p.id} type="button" onClick={() => setProject(p.id)} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 34, padding: '0 13px', border: '1px solid ' + (project === p.id ? 'var(--border-strong)' : 'var(--border-hairline)'), borderRadius: 'var(--radius-pill)', background: project === p.id ? 'var(--paper-' + (p.tint || 'sky') + ')' : 'var(--surface-paper)', color: project === p.id ? 'var(--ink-' + (p.tint || 'sky') + ')' : 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', cursor: 'pointer' }}>
              <Icon name="folder" size={14} />{p.name}
            </button>
          ))}
        </div>
      </Card>
      <p style={{ marginTop: 14, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Focus sessions are for your own rhythm. Billable time still belongs to the Time app.
      </p>
    </Body>
  );
}

function FocusWidget({ data }) {
  const done = (data || {}).done || 0;
  const len = (data || {}).len || 25;
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{done}</div>
      <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{len}-minute sessions done</div>
    </div>
  );
}

/* ================= WIDGETS =================
   Small faces for the desk. Each is optional and removable — the widget menu
   on the desktop is what adds and removes them. */

function ClockWidget({ ctx }) {
  const [now, setNow] = React.useState(new Date(ctx.now));
  React.useEffect(() => { const t = setInterval(() => setNow(new Date(Date.now())), 1000); return () => clearInterval(t); }, []);
  return (
    <div>
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 34, lineHeight: 1.1, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>
        {String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}
      </div>
      <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    </div>
  );
}

function WeatherWidget({ data }) {
  const home = (data && data.home) || 'berlin';
  const mine = (data && data.mine) || [];
  const all = PLACES.concat(mine.map((m) => Object.assign({ id: m.id, name: m.name }, derived(m.name))));
  const place = all.filter((p) => p.id === ((data && data.place) || home))[0] || all[0];
  const unit = (data && data.unit) || 'C';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <Icon name={place.icon} size={30} color="var(--ink-sky)" />
      <div>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, lineHeight: 1.1, color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{unit === 'C' ? place.temp + '°C' : Math.round(place.temp * 9 / 5 + 32) + '°F'}</div>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{place.name} · {place.cond}</div>
      </div>
    </div>
  );
}

function ExpensesWidget({ data, ctx }) {
  const rows = (data && data.rows) || [];
  const month = rows.filter((r) => String(r.date).slice(0, 7) === String(ctx.today).slice(0, 7));
  const sum = month.reduce((s, r) => s + r.amount, 0);
  return (
    <div>
      <div style={label}>This month</div>
      <div style={{ marginTop: 4 }}><Money amount={sum} size="lg" /></div>
      <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{month.length} {month.length === 1 ? 'expense' : 'expenses'} logged</div>
    </div>
  );
}

function QuotesWidget({ data }) {
  const q = QUOTES[((data && data.i) || 0) % QUOTES.length];
  return <p style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-body-md)', lineHeight: 1.45, color: 'var(--text-title)', textWrap: 'pretty', margin: 0 }}>&ldquo;{q.q}&rdquo;</p>;
}

function StickyWidget({ data }) {
  const first = ((data && data.pages) || []).filter((p) => p && p.text && p.text.trim())[0];
  return first ? (
    <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', lineHeight: 1.5, color: 'var(--text-body)', textWrap: 'pretty', margin: 0 }}>{first.text}</p>
  ) : (
    <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', margin: 0 }}>Nothing written yet.</p>
  );
}

/* ================= THE CATALOG =================
   One entry per app: what the store shows, what the desktop mounts, what
   the notification centre may say, and whether it offers a widget. */
const CATALOG = [
  {
    demo: { rows: [
      { id: 'd1', what: 'Adobe Creative Cloud', amount: 59.99, cat: 'software', date: '2026-09-04' },
      { id: 'd2', what: 'Train to Hamburg', amount: 84.5, cat: 'travel', date: '2026-09-02' },
      { id: 'd3', what: 'Desk lamp', amount: 129, cat: 'office', date: '2026-08-28' },
      { id: 'd4', what: 'Accountant', amount: 220, cat: 'fees', date: '2026-08-21' },
    ] },
    id: 'expenses', name: 'Expense Tracker', tagline: 'Every cost, in one column', category: 'Finance',
    icon: 'receipt-text', tint: 'butter', w: 820, h: 640, view: ExpenseTracker, widget: ExpensesWidget, widgetTitle: 'Expenses', widgetIcon: 'receipt-text', widgetH: 150,
    featured: true, popular: true, version: '1.4.0', updated: '2 September 2026', size: '180 KB', publisher: 'Involets Labs',
    blurb: 'Log what you spend, sort it by category, and see the month total without opening a spreadsheet.',
    overview: 'A freelancer\u2019s costs arrive in ones and twos (a subscription here, a train fare there) and they are invisible until tax time. Expense Tracker keeps them in one place, groups them by category, and shows what the month has actually cost you.',
    features: [
      { icon: 'plus', title: 'Add in one line', body: 'What it was, how much, which category. Enter saves it.' },
      { icon: 'chart-no-axes-column', title: 'Category breakdown', body: 'A bar per category, so the biggest drain is obvious.' },
      { icon: 'calendar-days', title: 'Month to date', body: 'The running total for the current month, always at the top.' },
    ],
    uses: [{ title: 'Catch a subscription you forgot', body: 'Software costs creep. Seeing them stacked together is usually enough to cancel one.' }, { title: 'Know your real hourly rate', body: 'Feed the month total into Rate Calculator to price with your costs included.' }],
    integration: ['Shares the currency set in your invoicing settings', 'Its monthly total feeds Rate Calculator', 'Puts a spend summary in the Notification Centre'],
    notify: (data) => {
      const rows = (data && data.rows) || [];
      if (!rows.length) return null;
      const sum = rows.slice(0, 7).reduce((s, r) => s + r.amount, 0);
      return { icon: 'receipt-text', tint: 'butter', title: 'You spent $' + Math.round(sum).toLocaleString('en-US') + ' recently', body: rows.length + ' expenses on file', when: 'today 08:30' };
    },
  },
  {
    id: 'rate', name: 'Rate Calculator', tagline: 'What you should be charging', category: 'Finance',
    icon: 'calculator', tint: 'sage', w: 860, h: 660, view: RateCalculator,
    featured: true, popular: true, version: '2.0.1', updated: '28 August 2026', size: '96 KB', publisher: 'Involets Labs',
    blurb: 'Work backwards from the income you want to the hourly rate that gets you there.',
    overview: 'Most freelancers set a rate by guessing, then discover it does not cover the year. This works the other way round: state the income you want, the weeks you actually work, and the share of your hours you can really bill, and it tells you the floor.',
    features: [
      { icon: 'target', title: 'Start from the income', body: 'Your monthly figure, not a number from a forum thread.' },
      { icon: 'percent', title: 'Honest billable share', body: 'Admin and pitching are not billable. The slider says so.' },
      { icon: 'triangle-alert', title: 'Compares your real rates', body: 'Warns you when your live projects are priced below the floor.' },
    ],
    uses: [{ title: 'Calculate your freelance rate', body: 'Enter your income goal and available billable hours to quickly determine your target hourly rate.' }, { title: 'Sanity-check a quote', body: 'Before sending an estimate, see whether the rate behind it clears your floor.' }],
    integration: ['Reads the hourly rates on your live projects', 'Uses the currency from your invoicing settings', 'Pairs with Expense Tracker for real business costs'],
  },
  {
    id: 'revenue', name: 'Client Revenue Ranking', tagline: 'Who actually pays the bills', category: 'Finance',
    icon: 'chart-no-axes-column', tint: 'sky', w: 780, h: 620, view: RevenueRanking, widget: window.IVADD2W.RevenueWidget, widgetTitle: 'Top client', widgetIcon: 'chart-no-axes-column', widgetH: 132,
    popular: true, version: '1.1.2', updated: '19 August 2026', size: '72 KB', publisher: 'Involets Labs',
    blurb: 'Your clients ranked by what they have actually paid, with outstanding amounts alongside.',
    overview: 'Revenue is rarely spread the way you think. This ranks every client by total invoiced, splits paid from outstanding on one bar, and lets you open any of them in the main app.',
    features: [
      { icon: 'trophy', title: 'Ranked at a glance', body: 'Highest first, with the leader marked.' },
      { icon: 'circle-dashed', title: 'Paid against outstanding', body: 'One bar, the billing colours you already know.' },
      { icon: 'arrow-up-right', title: 'Opens the real client', body: 'Click a row to jump to that client in Involets.' },
    ],
    uses: [{ title: 'Decide who to chase', body: 'A large outstanding band next to a small paid band is the client to call.' }, { title: 'Spot concentration risk', body: 'If one client is most of your year, that is worth knowing early.' }],
    integration: ['Built entirely from your real clients and invoices', 'Uses the billing colours from the main app', 'Rows open the client record in Involets'],
  },
  {
    id: 'estimator', name: 'Project Estimator', tagline: 'Price a project before you quote it', category: 'Projects',
    icon: 'ruler', tint: 'peach', w: 900, h: 660, view: ProjectEstimator,
    featured: true, version: '1.6.0', updated: '5 September 2026', size: '124 KB', publisher: 'Involets Labs',
    blurb: 'Break a project into phases, add a contingency, and get a defensible number.',
    overview: 'A quote is a list of phases with hours against them, plus the honesty to admit things overrun. Estimator gives you both: a phase list you can edit in place and a contingency slider that shows its effect on the total immediately.',
    features: [
      { icon: 'list', title: 'Phase by phase', body: 'Add, rename and re-hour each phase; the total follows.' },
      { icon: 'shield', title: 'Contingency slider', body: 'Nought to forty per cent, applied to hours before money.' },
      { icon: 'file-text', title: 'Becomes an invoice', body: 'Hand the estimate straight to the invoice builder.' },
    ],
    uses: [{ title: 'Quote a multi-phase job', body: 'Three phases, a 15% contingency, and your standard rate: a number you can defend line by line.' }, { title: 'Compare fixed against hourly', body: 'See what the same scope earns you either way before choosing.' }],
    integration: ['Uses your existing clients', 'Uses your saved hourly rates', 'Can turn an estimate into an invoice'],
    notify: () => ({ icon: 'ruler', tint: 'peach', title: 'Your project estimate is ready', body: 'Open Estimator to send it as an invoice', when: 'today 11:15' }),
  },
  {
    demo: { events: [
      { id: 'd1', date: '2026-09-09', at: '09:30', what: 'Call with Ivy: homepage review' },
      { id: 'd2', date: '2026-09-11', at: '14:00', what: 'Send Foldwell the estimate' },
      { id: 'd3', date: '2026-09-15', at: '10:00', what: 'Meridian handover' },
    ] },
    id: 'calendar', name: 'Calendar', tagline: 'A month, and what is on it', category: 'Productivity',
    icon: 'calendar-days', tint: 'lavender', w: 820, h: 620, view: CalendarApp, widget: window.IVADD2W.CalendarWidget, widgetTitle: 'Next up', widgetIcon: 'calendar-days', widgetH: 118,
    featured: true, popular: true, version: '3.2.0', updated: '7 September 2026', size: '148 KB', publisher: 'Involets Labs',
    update: { version: '3.3.0', updated: '9 September 2026', size: '151 KB', notes: ['Events can be dragged between days.', 'Week numbers in the month grid.', 'Fixes a wrong day total on the first of a month.'] },
    blurb: 'A quiet monthly calendar with simple events. No invitations, no attendees, no sync.',
    overview: 'Not a scheduling product. A month grid you can move through, a dot on the days that have something, and a short list beside it. Enough to see next week without leaving Involets.',
    features: [
      { icon: 'calendar', title: 'Any month', body: 'Step backwards and forwards; Today brings you home.' },
      { icon: 'plus', title: 'Events in one line', body: 'Type it, press Enter, it is on the day.' },
      { icon: 'bell', title: 'Reminders', body: 'Upcoming items surface in the Notification Centre.' },
    ],
    uses: [{ title: 'Block out a delivery week', body: 'Mark the days a project lands so you do not promise them twice.' }, { title: 'Remember the call', body: 'A one-line event beats a note you will not reopen.' }],
    integration: ['Sits inside the desktop like any Involets window', 'Feeds upcoming events to the Notification Centre', 'Shares the app\u2019s date formats'],
    notify: (data) => {
      const ev = ((data && data.events) || []).slice().sort((a, b) => (a.date + a.at).localeCompare(b.date + b.at))[0];
      return ev ? { icon: 'calendar-days', tint: 'lavender', title: ev.what, body: ev.date + ' at ' + ev.at, when: 'today 07:45' } : null;
    },
  },
  {
    demo: { pages: [
      { tint: 'butter', text: 'Ivy prefers invoices on the 1st, not the 28th.' },
      { tint: 'sky', text: '' }, { tint: 'sage', text: '' }, { tint: 'peach', text: '' }, { tint: 'lavender', text: '' },
    ] },
    id: 'sticky', name: 'Sticky Notes', tagline: 'Paper squares for the desk', category: 'Productivity',
    icon: 'sticky-note', tint: 'butter', w: 760, h: 580, view: StickyNotes, widget: StickyWidget, widgetTitle: 'Note', widgetIcon: 'sticky-note', widgetH: 130,
    /* A window may be dragged narrower than the 460 every other window stops
       at. A stickie is a square of paper you put in a corner and glance at —
       it is the one app here you would WANT at a quarter of the screen, and
       its whole layout is one textarea over one bar, which survives it. */
    minW: 276,
    popular: true, version: '1.0.4', updated: '21 August 2026', size: '64 KB', publisher: 'Involets Labs',
    blurb: 'Five coloured pages you write on. Flip with the dots, keep it on top, export as text.',
    overview: 'The digital version of the square of paper stuck to a monitor. Write on it, pick a colour, close the app, and it is still there tomorrow, and the first note can sit on your desktop as a widget.',
    features: [
      { icon: 'palette', title: 'Five pages', body: 'One per stationery colour, a dot each along the bottom.' },
      { icon: 'save', title: 'Kept between visits', body: 'Notes survive closing the app and closing the tab.' },
      { icon: 'pin', title: 'Always on top', body: 'Keep it above every window while you copy something across.' },
    ],
    uses: [{ title: 'Hold a phone number', body: 'The thing you need for ten minutes and never again.' }, { title: 'Park an idea mid-project', body: 'Get it out of your head without opening a document.' }],
    integration: ['Offers a desktop widget alongside the timer', 'Uses the app\u2019s stationery tints', 'Notes persist with your session'],
  },
  {
    demo: { notes: [
      { id: 'd1', title: 'Northgate kickoff', body: 'Ivy wants the homepage first, then the case studies. Scope is three templates, not five. Confirmed on the call.', at: '2026-09-04' },
      { id: 'd2', title: 'Rate conversation', body: 'Going to €85 in the new year. Mention it when the retainer renews, not mid-project.', at: '2026-08-30' },
      { id: 'd3', title: 'Invoice wording', body: 'Payment terms: 14 days. Late fee stated but never charged.', at: '2026-08-22' },
    ] },
    id: 'notes', name: 'Notes', tagline: 'Somewhere to write properly', category: 'Productivity',
    icon: 'notebook-pen', tint: 'sky', w: 880, h: 620, view: NotesApp, widget: window.IVADD2W.NotesWidget, widgetTitle: 'Latest note', widgetIcon: 'notebook-pen', widgetH: 132,
    version: '2.1.0', updated: '30 August 2026', size: '110 KB', publisher: 'Involets Labs',
    blurb: 'A plain two-pane editor: a list on the left, the note on the right, search across both.',
    overview: 'For the writing that is longer than a sticky note: a project brief, a call summary, the wording of a difficult email. No formatting to fiddle with, which is the point.',
    features: [
      { icon: 'search', title: 'Search everything', body: 'Titles and bodies, as you type.' },
      { icon: 'notebook-pen', title: 'Distraction-free', body: 'One column of text and nothing else.' },
      { icon: 'save', title: 'Saves as you type', body: 'No save button, because there should not be one.' },
    ],
    uses: [{ title: 'Write the awkward email first', body: 'Draft it here, sleep on it, send it tomorrow.' }, { title: 'Keep call notes per client', body: 'One note per conversation, searchable months later.' }],
    integration: ['Lives in the desktop as a normal window', 'Notes persist with your session', 'Searchable from the app\u2019s own search'],
  },
  {
    demo: { rows: [
      { id: 'd1', name: 'Riverbend Studio', contact: 'Ana Ruiz', email: 'ana@riverbend.co' },
      { id: 'd2', name: 'Pale Blue Type', contact: 'Jo Fenn', email: 'jo@paleblue.type' },
    ] },
    id: 'directory', name: 'Client Directory', tagline: 'Everyone you work with', category: 'Clients',
    icon: 'contact', tint: 'peach', w: 940, h: 660, view: ClientDirectory,
    featured: true, version: '1.3.1', updated: '1 September 2026', size: '132 KB', publisher: 'Involets Labs',
    blurb: 'Your Involets clients and your wider address book in one searchable list, with CSV import.',
    overview: 'Involets holds the clients you invoice. This holds everyone else too (the prospect, the old contact, the agency you subcontract for) and marks which ones are live in the app.',
    features: [
      { icon: 'search', title: 'One search box', body: 'Name, contact or email, across both sources.' },
      { icon: 'upload', title: 'CSV import', body: 'Paste name, contact, email and they are in.' },
      { icon: 'badge-check', title: 'Marks who is billable', body: 'Involets clients carry a badge and open in the app.' },
    ],
    uses: [{ title: 'Move an address book in', body: 'Paste a CSV export and stop hunting through email.' }, { title: 'Turn a contact into a client', body: 'Find them here, then create them properly in Involets.' }],
    integration: ['Uses clients already created in the main app', 'Imported clients become available throughout the invoicing app', 'Rows open the real client record'],
  },
  {
    demo: { tape: [
      { id: 'd1', line: '3000 ÷ 3 = 1000' },
      { id: 'd2', line: '2320.5 × 0.19 = 440.895' },
      { id: 'd3', line: '75 × 32.25 = 2418.75' },
    ] },
    id: 'calculator', name: 'Calculator', tagline: 'Sums, with a tape', category: 'Utilities',
    icon: 'calculator', tint: 'cream', w: 720, h: 520, view: CalculatorApp,
    popular: true, version: '1.0.0', updated: '12 August 2026', size: '48 KB', publisher: 'Involets Labs',
    blurb: 'A basic calculator that keeps a printed tape of everything you worked out.',
    overview: 'The one thing every desktop needs. Four functions, percentages and sign flip, plus a tape down the side, because the number you need is usually the one you calculated two minutes ago.',
    features: [
      { icon: 'grid-2x2', title: 'Four functions', body: 'Add, subtract, multiply, divide, percent, sign.' },
      { icon: 'receipt-text', title: 'A running tape', body: 'The last twelve sums, kept for checking.' },
      { icon: 'feather', title: 'Tiny and instant', body: 'Opens in a small window and stays out of the way.' },
    ],
    uses: [{ title: 'Split a fixed fee', body: 'Work out a deposit and a balance without a spreadsheet.' }, { title: 'Check an invoice total', body: 'The tape shows your working when the number looks wrong.' }],
    integration: ['Opens as a normal desktop window', 'The tape persists with your session'],
  },
  {
    id: 'clock', name: 'Desktop Clock', tagline: 'Three ways to tell the time', category: 'Time',
    icon: 'clock', tint: 'lavender', w: 700, h: 560, view: DesktopClock, widget: ClockWidget, widgetTitle: 'Clock', widgetIcon: 'clock', widgetH: 120,
    version: '1.2.0', updated: '25 August 2026', size: '58 KB', publisher: 'Involets Labs',
    blurb: 'A digital, analogue or written clock, with today\u2019s date underneath.',
    overview: 'A clock you can actually read from across the room, in the app\u2019s own typography. The analogue face is drawn to match the Involets paper, and the written style spells the time out for when a glance is enough.',
    features: [
      { icon: 'clock', title: 'Three faces', body: 'Digital, analogue, or the time in words.' },
      { icon: 'calendar-days', title: 'Date underneath', body: 'The full weekday and month, spelled out.' },
      { icon: 'layout-dashboard', title: 'Desk widget', body: 'A compact face for the widget column.' },
    ],
    uses: [{ title: 'Keep an eye on a deadline day', body: 'The date line is as useful as the time.' }, { title: 'A calmer clock', body: 'The written face removes the ticking seconds entirely.' }],
    integration: ['Offers a desktop widget', 'Uses the app\u2019s display serif and tabular figures'],
  },
  {
    /* Listed, not yet shipping. It has no view, and the store never offers an
       install button for it — unavailable is a real state, not an error. */
    id: 'mailbox', name: 'Mailbox', tagline: 'Client mail, beside the work', category: 'Clients',
    icon: 'mail', tint: 'sky', w: 900, h: 660, view: null,
    version: '0.9.0', updated: '9 September 2026', size: 'Not released', publisher: 'Involets Labs',
    unavailable: 'In final testing. It will appear here when it is ready.',
    blurb: 'Read and answer client mail without leaving the desk.',
    overview: 'Mailbox puts the thread that produced a project alongside the project itself, so a quote, a change of scope and an invoice all sit in one place.',
    features: [
      { icon: 'mail', title: 'One thread per client', body: 'Mail grouped by the client it came from, not by date.' },
      { icon: 'paperclip', title: 'Attach an invoice', body: 'Send a PDF straight from an invoice you have already made.' },
      { icon: 'folder', title: 'Beside the project', body: 'Open a project and its thread is already there.' },
    ],
    uses: [
      { title: 'Find what was agreed', body: 'Open a project and read the mail that set its scope.' },
      { title: 'Answer without switching', body: 'Reply from the desk you are already working at.' },
    ],
    integration: ['Uses your existing clients', 'Attaches invoices you have already made'],
  },
  {
    id: 'weather', name: 'Weather', tagline: 'Whether to leave the desk', category: 'Utilities',
    icon: 'cloud-sun', tint: 'sky', w: 780, h: 600, view: WeatherApp, widget: WeatherWidget, widgetTitle: 'Weather', widgetIcon: 'cloud-sun', widgetH: 120,
    version: '1.1.0', updated: '3 September 2026', size: '86 KB', publisher: 'Involets Labs', needsNetwork: true,
    blurb: 'Current conditions and a five-day outlook, for your location and any place you add.',
    overview: 'A small weather panel in the app\u2019s own language: no radar, no ten-day hourly breakdown. Four places to switch between, Celsius or Fahrenheit, and a widget for the desk.',
    features: [
      { icon: 'map-pin', title: 'Your locations', body: 'A current location, plus any place you add or remove.' },
      { icon: 'thermometer', title: 'C or F', body: 'Switch units; the widget follows.' },
      { icon: 'calendar-days', title: 'Five days ahead', body: 'Highs and lows, enough to plan a week.' },
    ],
    uses: [{ title: 'Plan a client visit', body: 'See the week before you agree to the day.' }, { title: 'Know when to work outside', body: 'The best reason to check the weather.' }],
    integration: ['Offers a desktop widget', 'Sample conditions until you connect a weather service for live data'],
  },
  {
    demo: { i: 4 },
    id: 'quotes', name: 'Quotes', tagline: 'One line, once a day', category: 'Fun',
    icon: 'quote', tint: 'cream', w: 720, h: 540, view: QuotesApp, widget: QuotesWidget, widgetTitle: 'Quote', widgetIcon: 'quote', widgetH: 130,
    version: '1.0.2', updated: '15 August 2026', size: '40 KB', publisher: 'Involets Labs',
    blurb: 'A quote of the day, set in the app\u2019s display serif. Shuffle it whenever you like.',
    overview: 'Deliberately small. One quote, well set, with the attribution in the script accent, the only place in Involets where that face appears twice. Shuffle for another when the current one stops working.',
    features: [
      { icon: 'quote', title: 'Set properly', body: 'Display serif at reading size, not a caption.' },
      { icon: 'shuffle', title: 'Shuffle', body: 'A new one whenever the mood needs it.' },
      { icon: 'layout-dashboard', title: 'Desk widget', body: 'Keeps the current quote on the desktop.' },
    ],
    uses: [{ title: 'Start the day', body: 'Something other than the invoice list to look at first.' }, { title: 'Break a stall', body: 'Shuffle until one of them makes you open the file again.' }],
    integration: ['Offers a desktop widget', 'Uses the app\u2019s script accent for attributions'],
    notify: (data) => {
      const q = QUOTES[((data && data.i) || 0) % QUOTES.length];
      return { icon: 'quote', tint: 'cream', title: '\u201c' + q.q + '\u201d', body: q.a, when: 'today 06:00' };
    },
  },
  {
    id: 'mileage', name: 'Mileage Log', tagline: 'Every journey, priced', category: 'Finance',
    icon: 'map-pin', tint: 'sage', w: 900, h: 640, view: MileageApp, widget: MileageWidget, widgetTitle: 'Mileage', widgetIcon: 'map-pin', widgetH: 122,
    version: '1.2.0', updated: '2 September 2026', size: '68 KB', publisher: 'Involets Labs',
    blurb: 'Log a trip, set your rate per kilometre, and the claimable value is worked out as you go.',
    overview: 'Travel is the expense freelancers forget. Log where you went and how far, and Mileage keeps the running distance and what it is worth at your rate, ready for the accountant without a shoebox of receipts.',
    features: [
      { icon: 'map-pin', title: 'Trip by trip', body: 'Where to, how far, and what it was for.' },
      { icon: 'folder', title: 'Tied to projects', body: 'A journey can belong to the project that caused it.' },
      { icon: 'receipt-text', title: 'Claimable total', body: 'Distance times your rate, always current.' },
    ],
    uses: [{ title: 'Client visits', body: 'The drive to a kick-off is billable travel, not a favour.' }, { title: 'Year end', body: 'Hand over one figure instead of reconstructing a year of trips.' }],
    integration: ['Reads your projects', 'Uses your invoicing currency', 'Offers a desktop widget'],
    notify: (data) => {
      const trips = (data && data.trips) || MILE_SEED;
      const km = trips.reduce((s, t) => s + Number(t.km || 0), 0);
      return { icon: 'map-pin', tint: 'sage', title: km + ' km logged this month', body: trips.length + ' trips', when: 'today 08:10' };
    },
  },
  {
    id: 'reminders', name: 'Payment Reminders', tagline: 'Chasing, worded for you', category: 'Clients',
    icon: 'bell-ring', tint: 'butter', w: 860, h: 660, view: RemindersApp, widget: RemindersWidget, widgetTitle: 'To chase', widgetIcon: 'bell-ring', widgetH: 118,
    version: '1.1.0', updated: '30 August 2026', size: '54 KB', publisher: 'Involets Labs',
    update: { version: '1.2.0', updated: '8 September 2026', size: '57 KB', notes: ['A fourth message for invoices over 60 days.', 'Reminders respect the invoice currency.'] },
    blurb: 'Three escalating messages for every unpaid invoice: a nudge, a reminder, then firm.',
    overview: 'The hard part of being owed money is finding the words. Reminders reads your unpaid invoices, works out how late each one is, and offers wording pitched at that stage: gentle at three days, plainer at two weeks, firm at a month. You send it yourself, however you normally would.',
    features: [
      { icon: 'bell-ring', title: 'Three stages', body: 'The tone follows how late the invoice actually is.' },
      { icon: 'copy', title: 'Copy the wording', body: 'Take it to your own mail or messages.' },
      { icon: 'check', title: 'Mark as sent', body: 'So you know which chase has already gone out.' },
    ],
    uses: [{ title: 'A late invoice', body: 'Open it, copy the firm wording, send it, mark it sent.' }, { title: 'Weekly admin', body: 'One pass over everything outstanding, in one place.' }],
    integration: ['Reads your invoices and their due dates', 'Opens any invoice in the core app', 'Never emails your clients'],
    notify: (data) => {
      const sentCount = Object.keys((data && data.sent) || {}).length;
      return { icon: 'bell-ring', tint: 'butter', title: sentCount ? sentCount + (sentCount === 1 ? ' reminder sent' : ' reminders sent') : 'Reminders are ready', body: sentCount ? 'Keep an eye on the replies' : 'Wording for every unpaid invoice', when: 'today 09:15' };
    },
  },
  {
    id: 'tax', name: 'Tax Set-aside', tagline: 'Put it by as it lands', category: 'Finance',
    icon: 'piggy-bank', tint: 'butter', w: 860, h: 660, view: TaxApp, widget: TaxWidget, widgetTitle: 'Set aside', widgetIcon: 'piggy-bank', widgetH: 118,
    version: '1.0.4', updated: '26 August 2026', size: '46 KB', publisher: 'Involets Labs',
    blurb: 'Set your rate, and see what to put by from every invoice that has been paid.',
    overview: 'A freelancer\u2019s tax bill is not a surprise, it is arithmetic done too late. Set the rate your accountant gave you and this shows what to hold back from what you have actually been paid, per invoice and in total, plus what is still missing from the pot.',
    features: [
      { icon: 'percent', title: 'Your rate', body: 'One figure, applied to everything settled.' },
      { icon: 'receipt-text', title: 'Per invoice', body: 'What to hold back from each payment.' },
      { icon: 'piggy-bank', title: 'What is short', body: 'The gap between what you owe and what you have put by.' },
    ],
    uses: [{ title: 'An invoice clears', body: 'Move the shown amount across and mark it put by.' }, { title: 'Quarterly', body: 'Check the pot covers the bill before it arrives.' }],
    integration: ['Reads your paid invoices', 'Uses your invoicing currency', 'Offers a desktop widget'],
    notify: (data) => {
      const pct = (data && data.pct) == null ? 30 : data.pct;
      const held = (data && data.held) || 0;
      return { icon: 'piggy-bank', tint: 'butter', title: held ? 'Set aside is up to date' : 'Nothing set aside yet', body: pct + '% of everything settled', when: 'today 07:30' };
    },
  },
  {
    id: 'focus', name: 'Focus Timer', tagline: 'One stretch at a time', category: 'Time',
    icon: 'circle-dot', tint: 'lavender', w: 820, h: 620, view: FocusApp, widget: FocusWidget, widgetTitle: 'Focus', widgetIcon: 'circle-dot', widgetH: 118,
    version: '1.3.1', updated: '4 September 2026', size: '38 KB', publisher: 'Involets Labs',
    blurb: 'A fifteen, twenty-five or fifty minute stretch on one project, and a count of the ones you finished.',
    overview: 'Deliberately separate from the Time app: this is about attention, not billing. Pick a project, pick a length, and work until the ring closes. Finished sessions are counted so a scattered day is visible as one.',
    features: [
      { icon: 'circle-dot', title: 'Three lengths', body: 'Fifteen, twenty-five or fifty minutes.' },
      { icon: 'folder', title: 'On one project', body: 'Chosen from your real project list.' },
      { icon: 'chart-no-axes-column', title: 'Sessions counted', body: 'How many stretches you actually finished.' },
    ],
    uses: [{ title: 'A hard start', body: 'Commit to fifteen minutes instead of the whole task.' }, { title: 'A scattered day', body: 'The count tells you what really happened.' }],
    integration: ['Reads your projects', 'Opens a project in the core app', 'Offers a desktop widget'],
    notify: (data) => {
      const done = (data && data.done) || 0;
      if (!done) return null;
      return { icon: 'circle-dot', tint: 'lavender', title: done + (done === 1 ? ' focus session' : ' focus sessions') + ' today', body: 'Nicely done', when: 'today 15:40' };
    },
  },
];

const CATEGORIES = ['Productivity', 'Finance', 'Projects', 'Clients', 'Time', 'Utilities', 'Personal', 'Fun', 'Games', 'Retro'];
const CATEGORY_META = {
  Productivity: { icon: 'notebook-pen', tint: 'sky' },
  Finance: { icon: 'receipt-text', tint: 'sage' },
  Games: { icon: 'gamepad-2', tint: 'lavender' },
  Projects: { icon: 'folder', tint: 'butter' },
  Clients: { icon: 'building-2', tint: 'peach' },
  Time: { icon: 'clock', tint: 'lavender' },
  Utilities: { icon: 'wrench', tint: 'cream' },
  Personal: { icon: 'heart', tint: 'coral' },
  Fun: { icon: 'sparkles', tint: 'butter' },
  Retro: { icon: 'terminal', tint: 'sage' },
};

/* Three waves join here: the first batch, the second, and the games — which
   live in their own file because they are the one place the interface may be
   playful with its own materials.

   A FUNCTION, and that is the whole point of it. The seventeen files load in
   parallel, so this one can finish evaluating before the other two have
   assigned theirs. Held in a `const` at module scope — which is what this
   was — the join would keep whatever had arrived by then for the life of the
   page: an App Store showing nineteen apps instead of thirty-one, with
   Currency Converter simply absent and `byId` returning undefined for it.
   It is the rule this project states about IVADD2 — every read at call time —
   broken in the one place that reads it. */
const waves = () => CATALOG
  .concat(window.IVADD2 || [])
  .concat((window.IVGAMES && window.IVGAMES.CATALOG) || []);

/* The compiled catalog is what Involets published; the editable layer in
   IVMETA is what has been changed about it since — a version, a badge, a copy
   somebody made, an app somebody wrote a brief for. The store and the console
   both read the JOINED list, so neither can show a stale listing.

   The layer is reached through window on every call rather than captured at
   load: this module is imported before the page has finished assembling, and
   a captured reference would freeze whichever instance existed first. */
const META = () => window.IVMETA;

function withMeta(a) {
  const version = META().versionOf(a.id);
  const spec = META().specOf(a.id);
  const out = Object.assign({}, a, { baseVersion: a.version, version: version, beta: META().betaOf(a.id) });
  /* What the bundle itself says, kept beside the edited values: the workbench
     stores only the difference, so a field edited back to its published value
     stops being an override at all. */
  out.base = { name: a.name, tagline: a.tagline, category: a.category, icon: a.icon, tint: a.tint };
  /* The spec is the workbench's edit of the listing's own copy. It wins over
     the bundle, so a change is visible in the store the moment it is made \u2014
     and the handoff block is what makes it permanent in the source. */
  ['name', 'tagline', 'category', 'icon', 'tint'].forEach((k) => { if (spec[k]) out[k] = spec[k]; });
  if (spec.updated) out.updated = spec.updated;
  if (spec.notes && spec.notes.length) out.releaseNotes = spec.notes;
  out.spec = spec;
  /* an update waiting is always one minor step past the listing's own number */
  if (a.update) out.update = Object.assign({}, a.update, { version: META().bump(version) });
  return out;
}

/* A stored listing is data; turning it back into an app needs the components,
   which is why this runs at read time rather than at load. */
function materialize(e, all) {
  if (e.kind === 'copy') {
    const src = all.filter((a) => a.id === e.from)[0];
    if (!src) return null;
    return Object.assign({}, src, {
      id: e.id, name: e.name,
      tagline: e.tagline || src.tagline,
      category: e.category || src.category,
      publisher: e.publisher || src.publisher,
      art: src.art || src.id,
      copyOf: src.id, listing: e,
      featured: false, popular: false, update: undefined,
    });
  }
  return window.IVDRAFT ? window.IVDRAFT.entry(e) : null;
}

/* Keyed on IVMETA.rev AND on how many listings the waves have between them.
   rev alone was not enough: a join taken a moment too early would be cached
   against a rev that, on an ordinary desk, never changes again — so the
   missing apps could not come back without a reload. The count is what
   notices them arriving. */
let joined = null;
let joinedKey = '';
function catalog() {
  const all = waves();
  const key = META().rev + ':' + all.length;
  if (joined && joinedKey === key) return joined;
  joinedKey = key;
  joined = all.concat(META().extras().map((e) => materialize(e, all)).filter(Boolean)).map(withMeta);
  return joined;
}

/* Filled in place like every other namespace, but CATALOG is a getter — it
   joins the two waves and the games and memoises on IVMETA.rev — so it is
   defined rather than assigned. Object.assign would read it once here and
   copy a frozen array. */
Object.defineProperty(window.IVADD, 'CATALOG', {
  configurable: true,
  enumerable: true,
  get: function () { return catalog(); },
});
Object.assign(window.IVADD, {
  CATEGORIES: CATEGORIES, CATEGORY_META: CATEGORY_META,
  byId: (id) => catalog().filter((a) => a.id === id)[0],
  installable: (a) => !!a && !a.unavailable && !!a.view,
  /* How tall a listing's widget will be, which the desk has to know BEFORE it
     draws one: widgets are packed into columns by reserving space in order,
     so a card that turns out taller than its reservation lands on top of the
     next one. Most are a fixed number. A widget whose content is a list —
     Currency shows a row per currency — gives a function of its own saved
     data instead, and this is the one place that knows the difference. */
  widgetHeight: (app, data) => {
    const h = app && app.widgetH;
    const n = typeof h === 'function' ? h(data) : h;
    return Number(n) || 140;
  },
});
})();
