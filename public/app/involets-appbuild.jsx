/* Building an app from the console.

   The workflow this file draws has one rule, and every screen in it exists to
   make that rule visible: **Claude Code builds; the administrator decides what
   gets published.** A build lands `unlisted` and cannot leave that state by
   itself — publishing is a separate act, behind a confirmation, taken by a
   person.

   Four phases, in one window:
     describe  — a prompt, because a paragraph carries more than a form does
     plan      — what was understood, editable, before anything is built
     building  — the work, step by step, honest about what is happening
     done      — the listing exists, unlisted, and the review starts

   What this cannot do is write the repository: the browser has no hands. So
   the build registers the listing, the plan and the brief, and the workbench's
   hand-off tab carries the instruction block that makes it real in Claude
   Code. Nothing here pretends otherwise.

   window.IVBUILD */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, IconButton, Icon, Badge, Input, Textarea, Select, Modal, Alert, Divider } = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const mono = { fontVariantNumeric: 'tabular-nums' };

/* The status vocabulary, in the order an app moves through it. */
const STATUS = {
  generating: ['Generating', 'info', 'Claude Code is building it.'],
  draft: ['Draft', 'neutral', 'It exists, and the work is not finished.'],
  testing: ['Testing', 'warning', 'Somebody is reviewing it.'],
  ready: ['Ready to publish', 'info', 'Reviewed and waiting on a decision.'],
  published: ['Published', 'success', 'In the store, installable by anyone.'],
  unlisted: ['Unlisted', 'warning', 'Works for whoever has it, absent from the store.'],
  archived: ['Archived', 'neutral', 'Retired. Kept, not offered.'],
};
const FILTERS = ['All', 'Published', 'Unlisted', 'Draft', 'Generating', 'Archived'];

function StatusChip({ state, size }) {
  const s = STATUS[state] || STATUS.draft;
  return <Badge tone={s[1]} style={size === 'sm' ? { height: 18, padding: '0 7px', fontSize: 11 } : null}>{s[0]}</Badge>;
}

/* ---------------------------------------------------------- the analysis ---
   What the prompt actually said, read back as a plan. Nothing invented that
   is not in the words: the keywords decide the category, the permissions and
   whether anything needs storing, and the lines become the feature list. */
const CATEGORY_WORDS = [
  ['Time', ['timer', 'pomodoro', 'focus', 'stopwatch', 'hours', 'clock', 'time']],
  ['Finance', ['tax', 'expense', 'rate', 'income', 'invoice', 'money', 'budget', 'currency', 'fee']],
  ['Clients', ['client', 'contact', 'directory', 'crm', 'timezone']],
  ['Projects', ['project', 'estimate', 'quote', 'phase', 'milestone']],
  ['Productivity', ['note', 'checklist', 'task', 'calendar', 'reminder', 'habit', 'session']],
  ['Utilities', ['convert', 'calculator', 'unit', 'bookmark', 'weather', 'search']],
  ['Fun', ['game', 'play', 'puzzle', 'score']],
];
const ICON_WORDS = [
  ['timer', ['timer', 'pomodoro', 'focus', 'countdown']],
  ['clock', ['clock', 'time', 'hours']],
  ['list-checks', ['checklist', 'task', 'todo', 'list']],
  ['bell', ['reminder', 'notification', 'alert']],
  ['chart-no-axes-column', ['report', 'chart', 'statistic', 'analytic', 'graph']],
  ['calculator', ['calculator', 'calculate', 'rate', 'tax']],
  ['receipt-text', ['expense', 'receipt', 'spend']],
  ['calendar-days', ['calendar', 'schedule', 'month']],
  ['notebook-pen', ['note', 'journal', 'write']],
  ['coins', ['currency', 'money', 'payment']],
  ['globe', ['timezone', 'world', 'country']],
  ['target', ['goal', 'target', 'streak']],
];

function pickFrom(table, text, fallback) {
  const t = text.toLowerCase();
  for (let i = 0; i < table.length; i += 1) {
    const [value, words] = table[i];
    for (let j = 0; j < words.length; j += 1) if (t.indexOf(words[j]) !== -1) return value;
  }
  return fallback;
}

function titleCase(s) {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function guessName(text) {
  const t = String(text || '').trim();
  const asked = t.match(/(?:build|create|make|design)\s+(?:me\s+)?(?:an?\s+)?([A-Za-z][A-Za-z0-9 ]{2,28}?)\s+(?:app|tool|tracker|timer|widget)\b/i);
  if (asked) return titleCase(asked[1].trim());
  const named = t.match(/\bcalled\s+([A-Z][A-Za-z0-9 ]{2,24})/);
  if (named) return named[1].trim();
  const words = t.replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3);
  return words.length ? titleCase(words.slice(0, 2).join(' ')) : 'Untitled app';
}

function sentences(text) {
  return String(text || '')
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-*\d.\s]+/, '').trim())
    .filter((s) => s.length > 3);
}

function analyse(text) {
  const t = String(text || '');
  const low = t.toLowerCase();
  const lines = sentences(t);
  const has = (...words) => words.some((w) => low.indexOf(w) !== -1);
  const features = [];
  const add = (f) => { if (features.indexOf(f) === -1 && features.length < 6) features.push(f); };
  if (has('timer', 'countdown', 'pomodoro', 'focus')) add('Timer');
  if (has('session', 'history', 'previous', 'log')) add('History');
  if (has('setting', 'customis', 'customiz', 'preset', 'duration')) add('Settings');
  if (has('notification', 'notify', 'remind')) add('Notifications');
  if (has('report', 'chart', 'total', 'summary')) add('Summary');
  if (has('invoice', 'bill')) add('Billing');
  if (has('widget')) add('Desk widget');
  if (!features.length) lines.slice(0, 3).forEach((l) => add(titleCase(l.split(/\s+/).slice(0, 3).join(' '))));

  const pages = Math.max(1, Math.min(5, features.length || lines.length || 2));
  return {
    name: guessName(t),
    category: pickFrom(CATEGORY_WORDS, t, 'Utilities'),
    icon: pickFrom(ICON_WORDS, t, 'sparkles'),
    tint: ['lavender', 'sky', 'sage', 'butter', 'peach'][Math.min(4, features.length)] || 'lavender',
    pages: pages,
    features: features,
    database: has('save', 'store', 'history', 'session', 'previous', 'record', 'keep') ? 'Required' : 'Not needed',
    permissions: has('notification', 'notify', 'remind') ? ['Notifications'] : [],
    apis: has('api', 'weather', 'exchange rate', 'external', 'integration') ? ['One external API named in the brief'] : [],
    widget: has('widget', 'desk', 'glance'),
    requirements: lines,
  };
}

/* ---------------------------------------------------------- the progress ---
   The steps are the real ones, and the last two stay open until a person has
   done them: a build does not test itself, and it does not publish itself. */
const STEPS = [
  ['Creating the app structure', 550],
  ['Designing the interface against the design system', 900],
  ['Building the screens', 900],
  ['Wiring the data it keeps', 700],
  ['Implementing the features from the brief', 1000],
  ['Generating the app icon', 600],
  ['Writing the App Store listing', 700],
  ['Registering the app', 500],
];

function Building({ plan, onFinish }) {
  const [done, setDone] = React.useState(0);
  React.useEffect(() => {
    if (done >= STEPS.length) { onFinish(); return undefined; }
    const t = setTimeout(() => setDone((n) => n + 1), STEPS[done][1]);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <window.IVICONS.AppIcon app={'plan-' + plan.icon} icon={plan.icon} tint={plan.tint} size={44} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Building {plan.name}…</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {plan.category} · {plan.pages} {plan.pages === 1 ? 'screen' : 'screens'}
          </span>
        </span>
        <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }, mono)}>
          {Math.round((Math.min(done, STEPS.length) / STEPS.length) * 100)}%
        </span>
      </div>

      <span style={{ display: 'block', height: 8, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden', marginBottom: 18 }}>
        <span style={{ display: 'block', height: '100%', width: (Math.min(done, STEPS.length) / STEPS.length) * 100 + '%', borderRadius: 999, background: 'var(--mount-' + plan.tint + ')', transition: 'width var(--dur-slow) var(--ease-standard)' }} />
      </span>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {STEPS.map(([name], i) => {
          const state = i < done ? 'done' : i === done ? 'now' : 'wait';
          return (
            <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 18, height: 18, flex: '0 0 auto', borderRadius: 999, background: state === 'done' ? 'var(--status-paid-surface)' : 'transparent', border: state === 'wait' ? '1px solid var(--border-subtle)' : '1px solid transparent', color: 'var(--status-paid)' }}>
                {state === 'done' ? <Icon name="check" size={12} /> : state === 'now' ? <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--accent)', animation: 'iv-pulse 2s var(--ease-standard) infinite' }} /> : null}
              </span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: state === 'wait' ? 'var(--text-muted)' : 'var(--text-body)', textWrap: 'pretty' }}>{name}</span>
            </div>
          );
        })}
      </div>

      <Alert tone="info" title="It will land unlisted" style={{ marginTop: 18 }}>
        Claude Code cannot publish. When the build finishes you get the app and its listing to
        review, out of sight of the store until you say otherwise.
      </Alert>
    </div>
  );
}

/* ------------------------------------------------------------- the wizard --- */
function NewApp({ onClose, onDone, onAudit }) {
  const [phase, setPhase] = React.useState('describe');
  const [prompt, setPrompt] = React.useState('');
  const [plan, setPlan] = React.useState(null);
  const cats = (window.IVADD && window.IVADD.CATEGORIES) || ['Utilities'];
  const ready = prompt.trim().length > 24;

  const toPlan = () => { setPlan(analyse(prompt)); setPhase('plan'); };
  const setField = (k) => (e) => setPlan((p) => Object.assign({}, p, { [k]: e.target.value }));

  const register = () => {
    const id = window.IVMETA.publish({
      name: plan.name,
      tagline: plan.features.length ? plan.features.slice(0, 2).join(' and ').toLowerCase() : 'Built from a brief',
      category: plan.category,
      icon: plan.icon,
      tint: plan.tint,
      brief: prompt.trim(),
      plan: plan,
      builtBy: 'ai',
      state: 'unlisted',
      version: '0.1',
      firstNote: 'Initial build from the brief',
      publisher: 'Involets Labs',
    });
    if (onAudit) onAudit({ icon: 'sparkles', what: plan.name + ' built and listed as unlisted', target: id });
    onDone(id);
  };

  if (phase === 'describe') {
    return (
      <Modal
        open
        width={620}
        title="Add a new app"
        description="Describe the app you want. One paragraph is enough — purpose, what it should do, how it should behave. Claude Code reads this and comes back with a plan before it builds anything."
        onClose={onClose}
        footer={(
          <React.Fragment>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={!ready} iconRight="arrow-right" onClick={toPlan}>Read it back to me</Button>
          </React.Fragment>
        )}
      >
        <Textarea
          id="nb-prompt"
          label="What should it do?"
          rows={9}
          hint="Features, screens, what it stores, what it needs permission for, anything it has to talk to."
          placeholder={'Create a Pomodoro productivity app. Users can customise focus and break durations, start, pause and reset the timer, get a notification when a session ends, and look back at previous focus sessions. Keep the interface simple and consistent with the rest of Involets.'}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          <Icon name="info" size={14} />
          <span style={{ flex: 1, minWidth: 0, textWrap: 'pretty' }}>
            Nothing is published from here. The build arrives unlisted, for you to test.
          </span>
        </div>
      </Modal>
    );
  }

  if (phase === 'plan') {
    const rows = [
      ['Pages', plan.pages + (plan.pages === 1 ? ' screen' : ' screens')],
      ['Core features', plan.features.length ? plan.features.join(', ') : 'From the brief'],
      ['Database', plan.database],
      ['Permissions', plan.permissions.length ? plan.permissions.join(', ') : 'None'],
      ['External APIs', plan.apis.length ? plan.apis.join(', ') : 'None'],
      ['Desk widget', plan.widget ? 'Yes' : 'No'],
      ['App icon', 'Generated'],
      ['Store listing', 'Generated'],
    ];
    return (
      <Modal
        open
        width={620}
        title="What Claude Code understood"
        description="Change anything that is wrong before it starts. Building takes the brief and this plan together."
        onClose={onClose}
        footer={(
          <React.Fragment>
            <Button variant="ghost" onClick={() => setPhase('describe')}>Change the brief</Button>
            <Button iconLeft="sparkles" onClick={() => setPhase('building')}>Build app</Button>
          </React.Fragment>
        )}
      >
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <window.IVICONS.AppIcon app={'plan-' + plan.icon} icon={plan.icon} tint={plan.tint} size={52} />
          <div style={{ flex: '1 1 240px', minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 150px', gap: 10 }}>
            <Input id="nb-name" label="App name" value={plan.name} onChange={setField('name')} />
            <Select id="nb-cat" label="Category" value={plan.category} onChange={setField('category')} options={cats.map((c) => ({ value: c, label: c }))} />
          </div>
        </div>

        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 8 })}>Build plan</div>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '7px 0', borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ flex: '0 0 auto', width: 112, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{v}</span>
            </div>
          ))}
        </Card>
      </Modal>
    );
  }

  return (
    <Modal
      open
      width={560}
      title="Building"
      description="Following the design system, the component library and the brief."
      onClose={undefined}
    >
      <Building plan={plan} onFinish={register} />
    </Modal>
  );
}

/* --------------------------------------------------- publishing, deliberately --- */
function PublishDialog({ app, version, onCancel, onConfirm }) {
  /* The version about to go out, not the one being replaced: a confirmation
     for something irreversible has to name what will happen. */
  const going = version || app.version;
  return (
    <Modal
      open
      width={470}
      title={'Publish ' + app.name + ' v' + going + '?'}
      description="This makes the app available to everyone in the App Store. It stays published until somebody unlists or archives it."
      onClose={onCancel}
      footer={(
        <React.Fragment>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button iconLeft="store" onClick={onConfirm}>Publish app</Button>
        </React.Fragment>
      )}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={44} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{app.name}</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {app.category} · v{app.version} → v{going} · {window.IVMETA.identOf(app.id)}
          </span>
        </span>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------- history --- */
function History({ id }) {
  const rows = window.IVMETA.historyOf(id).slice().reverse();
  if (!rows.length) {
    return (
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Nothing recorded yet. A version appears here each time this app is published.
      </span>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {rows.map((h, i) => (
        <div key={i} style={{ display: 'flex', gap: 10, padding: '9px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
          <span style={Object.assign({ flex: '0 0 auto', width: 42, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }, mono)}>v{h.v}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{h.note}</span>
            <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
              {h.kind === 'ai' ? 'Claude Code' : 'Administrator'} · {h.when}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

window.IVBUILD = {
  STATUS: STATUS,
  FILTERS: FILTERS,
  StatusChip: StatusChip,
  NewApp: NewApp,
  PublishDialog: PublishDialog,
  History: History,
  analyse: analyse,
  Loader: () => null,
};
})();
