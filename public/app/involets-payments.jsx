/* Involets — How a client is told to pay — window.IVPAY.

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


/* ===== payments.jsx =====
   "Tell your client how to pay" — and nothing beyond that.

   Involets never touches money. It has no gateway, no keys, no accounts to
   connect, no transaction to look up. What it does is print the freelancer's
   own details or their own externally-made link onto an invoice. Every piece
   of language in this file was chosen to keep that boundary legible: a saved
   entry is a "payment method" the way a saved address is an address, and the
   one place the product could be misread — a big Pay button — says out loud
   that the link leaves Involets.

   The one rule that shapes the data model: an invoice keeps a COPY of the
   instructions it was made with. Editing a saved method must never rewrite an
   invoice that has already gone to a client, because that document is a record
   of what was agreed. Saved methods are stationery; an invoice is history. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const C = window.IVC;
const {
  Card, Button, IconButton, Icon, Badge, Input, Textarea, Field, Checkbox, Divider,
  Modal, EmptyState, Alert, DropdownMenu, Toggle,
} = DS;

const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };

/* ---------------------------------------------------------------- types ---
   Six kinds. Five of them are "here is a link or an account"; the sixth is
   deliberately shapeless, because the world has more ways to pay than a
   product should pretend to enumerate. */
const TYPES = {
  bank: {
    label: 'Bank transfer', blurb: 'Bank account details', icon: 'landmark', tint: 'sky',
    fields: [
      ['bank', 'Bank name', 'HSBC'],
      ['holder', 'Account holder', 'Mira Alvarez'],
      ['number', 'Account number', '12345678'],
      ['iban', 'IBAN', 'GB29 NWBK 6016 1331 9268 19'],
      ['swift', 'SWIFT / BIC', 'HBUKGB4B'],
      ['routing', 'Routing number', '026009593'],
      ['sort', 'Sort code', '40-47-84'],
      ['branch', 'Branch', 'London, Canary Wharf'],
    ],
    /* Banking varies by country, so nothing is required — a German freelancer
       has an IBAN and no sort code, an American the reverse. Demanding both
       would make the form wrong nearly everywhere. */
    summary: (v) => [v.bank, v.number ? '•••• ' + String(v.number).slice(-4) : v.iban].filter(Boolean).join(' · '),
  },
  payoneer: { label: 'Payoneer', blurb: 'Payment link', icon: 'link', tint: 'peach', link: true },
  stripe: { label: 'Stripe', blurb: 'Payment link', icon: 'credit-card', tint: 'lavender', link: true },
  paypal: { label: 'PayPal', blurb: 'Payment link or email', icon: 'mail', tint: 'sky', link: true, email: true },
  wise: { label: 'Wise', blurb: 'Payment link or bank details', icon: 'send', tint: 'sage', link: true, bankToo: true },
  other: { label: 'Other', blurb: 'Custom instructions', icon: 'circle-ellipsis', tint: 'cream', custom: true },
};
const ORDER = ['bank', 'payoneer', 'stripe', 'paypal', 'wise', 'other'];

const looksLikeUrl = (s) => {
  if (!s) return true;                       /* empty is not invalid — it is empty */
  const t = String(s).trim();
  return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#][^\s]*)?$/i.test(t);
};
const href = (s) => (/^https?:\/\//i.test(s) ? s : 'https://' + s);
/* A long URL must never set the width of an invoice, so the document shows a
   label and keeps the URL as the destination. */
const shortUrl = (s) => String(s || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');

function summarise(m) {
  const t = TYPES[m.type] || TYPES.other;
  if (t.summary) return t.summary(m) || 'Bank details';
  if (m.type === 'other') return m.name || 'Custom';
  return shortUrl(m.link) || m.email || t.blurb;
}
function titleOf(m) {
  return m.type === 'other' ? (m.name || 'Other') : (TYPES[m.type] || {}).label;
}

/* --------------------------------------------------------------- picker ---
   Choosing the kind and filling it in are two steps, because the fields only
   make sense once the kind is known — a single form with everything on it
   would be six forms wearing one coat. */
function MethodPicker({ open, onClose, onPick, saved, onUseSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Add payment method" description="Choose how your client can pay. Involets doesn't process payments." width={560}>
      {saved && saved.length ? (
        <div style={{ marginBottom: 20 }}>
          <div style={Object.assign({}, label, { marginBottom: 9 })}>Use a saved method</div>
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {saved.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUseSaved(m)}
                style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '11px 14px', border: 'none', borderTop: i ? '1px solid var(--border-hairline)' : 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + (TYPES[m.type] || TYPES.other).tint + ')', color: 'var(--ink-' + (TYPES[m.type] || TYPES.other).tint + ')' }}>
                  <Icon name={(TYPES[m.type] || TYPES.other).icon} size={15} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{titleOf(m)}</span>
                    {m.default ? <Badge tone="outline">Default</Badge> : null}
                  </span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summarise(m)}</span>
                </span>
                <Icon name="plus" size={15} color="var(--text-faint)" />
              </button>
            ))}
          </Card>
          <div style={{ margin: '20px 0 9px' }}><Divider /></div>
          <div style={Object.assign({}, label, { marginBottom: 9 })}>Or add a new one</div>
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(164px,1fr))', gap: 12 }}>
        {ORDER.map((k) => {
          const t = TYPES[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => onPick(k)}
              style={{ display: 'flex', flexDirection: 'column', gap: 9, padding: 14, textAlign: 'left', background: 'var(--surface-card)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)', cursor: 'pointer', transition: 'var(--t-tactile)' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + t.tint + ')', color: 'var(--ink-' + t.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
                <Icon name={t.icon} size={17} />
              </span>
              <span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{t.label}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{t.blurb}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/* ----------------------------------------------------------------- form --- */
function MethodForm({ open, draft, onChange, onClose, onSave, offerSave }) {
  if (!draft) return null;
  const t = TYPES[draft.type] || TYPES.other;
  const set = (k, v) => onChange(Object.assign({}, draft, { [k]: v }));
  const badLink = draft.link && !looksLikeUrl(draft.link);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={draft.type === 'other' ? (draft.name || 'Custom payment') : t.label}
      description={t.link ? 'Your own payment link. Involets does not connect to or manage this service.' : 'These details are printed on your invoice.'}
      width={520}
      footer={
        <React.Fragment>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={badLink} onClick={onSave}>{draft.id ? 'Save changes' : 'Add to invoice'}</Button>
        </React.Fragment>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {t.custom ? (
          <React.Fragment>
            <Field id="pm-name" label="Method name" hint="A name your client will recognize">
              <Input id="pm-name" value={draft.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="Cryptocurrency" />
            </Field>
            <Field id="pm-note" label="Instructions">
              <Textarea id="pm-note" rows={3} value={draft.note || ''} onChange={(e) => set('note', e.target.value)} placeholder="Please contact me before making payment." />
            </Field>
          </React.Fragment>
        ) : null}

        {t.link ? (
          <Field
            id="pm-link"
            label="Payment link"
            hint={badLink ? undefined : 'Your own link, made in ' + t.label + '. Paste it as it is.'}
            error={badLink ? 'Please enter a valid payment link.' : undefined}
          >
            <Input id="pm-link" value={draft.link || ''} onChange={(e) => set('link', e.target.value)} placeholder={draft.type === 'paypal' ? 'paypal.me/mira' : 'https://…'} />
            {badLink ? (
              <span style={{ display: 'block', marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--ink-coral)' }}>Please enter a valid payment link.</span>
            ) : null}
          </Field>
        ) : null}

        {t.email ? (
          <Field id="pm-email" label="PayPal email" hint="Optional. Some clients prefer an address to a link.">
            <Input id="pm-email" value={draft.email || ''} onChange={(e) => set('email', e.target.value)} placeholder="hello@example.com" />
          </Field>
        ) : null}

        {(t.fields || (t.bankToo ? TYPES.bank.fields.slice(0, 5) : [])).map(([k, lab, ph]) => (
          <Field key={k} id={'pm-' + k} label={lab}>
            <Input id={'pm-' + k} value={draft[k] || ''} onChange={(e) => set(k, e.target.value)} placeholder={ph} />
          </Field>
        ))}

        {t.custom ? null : (
          <Field id="pm-extra" label="Additional instructions" hint="Optional">
            <Textarea id="pm-extra" rows={2} value={draft.extra || ''} onChange={(e) => set('extra', e.target.value)} placeholder="Please use the invoice number as the payment reference." />
          </Field>
        )}

        {offerSave ? (
          <React.Fragment>
            <Divider />
            <Checkbox
              id="pm-save"
              checked={!!draft.save}
              onChange={(v) => set('save', v)}
              label="Save this for future invoices"
              description="We add it to your saved methods in Settings. This invoice keeps its own copy either way."
            />
          </React.Fragment>
        ) : null}
      </div>
    </Modal>
  );
}

/* -------------------------------------------------- settings: the shelf --- */
/* `readOnly`: a sentence saying why (a company's member reads its methods);
   with it there is nothing to add, edit or delete. */
function PaymentMethodsScreen({ methods, onAdd, onEdit, onDelete, onDefault, readOnly }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}>
      <Card padding="lg">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap', marginBottom: 18 }}>
          <span style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>Payment methods</h2>
            <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {readOnly || "The payment details you put on your invoices, saved here so you don't type them twice."}
            </p>
          </span>
          {readOnly ? null : <Button size="sm" iconLeft="plus" onClick={onAdd}>Add payment method</Button>}
        </div>

        {methods.length === 0 ? (
          <EmptyState
            icon="landmark"
            tint="sky"
            title="Nothing saved yet"
            description={readOnly ? 'The company\u2019s owner or an admin adds them here.' : 'Add your bank details or a payment link once. After that, it is one click on any invoice.'}
            action={readOnly ? null : <Button variant="secondary" iconLeft="plus" onClick={onAdd}>Add payment method</Button>}
          />
        ) : (
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {methods.map((m, i) => {
              const t = TYPES[m.type] || TYPES.other;
              return (
                /* Wraps, because this list is on a phone now as well as on a
                   desk: at 375px the name took two lines, the Default badge
                   stayed beside it and landed on top of Edit. The row gives
                   the name a basis and lets the two controls drop under it
                   when there is no room. Nothing changes at desk width --
                   wrapping only engages once the space has run out. */
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', padding: '13px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + t.tint + ')', color: 'var(--ink-' + t.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
                    <Icon name={t.icon} size={16} />
                  </span>
                  <span style={{ flex: '1 1 150px', minWidth: 0 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', whiteSpace: 'nowrap' }}>{titleOf(m)}</span>
                      {m.default ? <Badge tone="outline">Default</Badge> : null}
                    </span>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summarise(m)}</span>
                  </span>
                  {readOnly ? null : <Button size="sm" variant="ghost" iconLeft="pencil" onClick={() => onEdit(m)}>Edit</Button>}
                  {readOnly ? null : <DropdownMenu
                    trigger={<IconButton icon="ellipsis" label={titleOf(m) + ' options'} variant="ghost" size="sm" />}
                    items={[
                      { label: m.default ? 'Remove as default' : 'Make default', icon: 'star', onSelect: () => onDefault(m.default ? null : m.id) },
                      { divider: true },
                      { label: 'Delete', icon: 'trash-2', danger: true, onSelect: () => onDelete(m) },
                    ]}
                  />}
                </div>
              );
            })}
          </Card>
        )}
      </Card>

      <Alert tone="info" title="Involets doesn't process payments">
        We print these details on your invoice, and your client pays you directly, the way they always have. Involets doesn't connect to a payment service or link to any account.
      </Alert>
    </div>
  );
}

/* ------------------------------------------ invoice builder: the section ---
   Sits after the lines and before the terms, where a person building an
   invoice would look for it. */
function PaymentInstructions({ methods, onAdd, onEdit, onRemove, onMove }) {
  const empty = methods.length === 0;
  return (
    <Card padding="lg">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: empty ? 4 : 14 }}>
        <span style={{ flex: '1 1 200px', minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Payment instructions</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
            Tell your client how you'd like to be paid. Involets doesn't process payments.
          </span>
        </span>
        {empty ? null : <Button size="sm" variant="secondary" iconLeft="plus" onClick={onAdd}>Add another</Button>}
      </div>

      {empty ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', padding: '18px 0 4px' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--paper-sky)', color: 'var(--ink-sky)', transform: 'rotate(-4deg)' }}>
            <Icon name="landmark" size={20} />
          </span>
          <span style={{ flex: '1 1 220px', minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Make it easy for your client to pay</span>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Optional. You can add this later too.</span>
          </span>
          <Button size="sm" iconLeft="plus" onClick={onAdd}>Add payment method</Button>
        </div>
      ) : (
        <React.Fragment>
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {methods.map((m, i) => {
              const t = TYPES[m.type] || TYPES.other;
              return (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', flex: '0 0 auto' }}>
                    <IconButton icon="chevron-up" label="Move up" variant="ghost" size="sm" disabled={i === 0} onClick={() => onMove(i, -1)} />
                    <IconButton icon="chevron-down" label="Move down" variant="ghost" size="sm" disabled={i === methods.length - 1} onClick={() => onMove(i, 1)} />
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + t.tint + ')', color: 'var(--ink-' + t.tint + ')' }}>
                    <Icon name={t.icon} size={15} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{titleOf(m)}</span>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{summarise(m)}</span>
                  </span>
                  <IconButton icon="pencil" label={'Edit ' + titleOf(m)} variant="ghost" size="sm" onClick={() => onEdit(m)} />
                  <IconButton icon="x" label={'Remove ' + titleOf(m)} variant="ghost" size="sm" onClick={() => onRemove(m)} />
                </div>
              );
            })}
          </Card>
          <p style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
            They appear on the invoice in this order. Your client pays you directly, and Involets doesn't process payments.
          </p>
        </React.Fragment>
      )}
    </Card>
  );
}

/* What is printed of a method, on the sheet and in the PDF: label and value.
   The account number is whole. It used to be cut to its last four digits,
   which nobody can pay to. */
const ACCOUNT = [['bank', 'Bank'], ['holder', 'Account holder'], ['number', 'Account'], ['iban', 'IBAN'], ['swift', 'SWIFT'], ['routing', 'Routing'], ['sort', 'Sort code'], ['branch', 'Branch']];
function rowsOf(m) {
  const rows = m.type === 'bank' || m.type === 'wise' ? ACCOUNT.filter(([k]) => m[k]).map(([k, lab]) => [lab, m[k]]) : [];
  if (m.email) rows.push(['PayPal', m.email]);
  if (m.link) rows.push(['Link', shortUrl(m.link)]);
  return rows;
}
/* The methods an invoice prints: its own copy. One a recurring project or
   another app drafted before December 2026 has none, and nobody chose that,
   so it prints the space's defaults. One made on the desk without any has
   none on purpose. */
function payOf(inv, saved) {
  if (inv.pay && inv.pay.length) return inv.pay;
  return inv.schedule || (inv.posted && inv.posted.api) ? (saved || []).filter((m) => m.default) : [];
}

/* --------------------------------------------- the document's own block ---
   This renders inside the invoice sheet, so it is paper: no cards, no tints,
   no buttons that look like an app. It has to survive print and long values,
   which is why every figure wraps and every URL shows a label. */
function PaymentBlock({ methods, invoiceNo, nested }) {
  if (!methods || !methods.length) return null;
  const links = methods.filter((m) => m.link);
  return (
    <section style={nested ? { marginTop: 0 } : { marginTop: 18, paddingTop: 14, borderTop: '1px solid rgb(33 30 25 / .12)' }}>
      {nested ? null : (
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 9, letterSpacing: '.09em', textTransform: 'uppercase', fontWeight: 600, color: '#756E63', marginBottom: 8 }}>
          Payment instructions
        </div>
      )}
      {methods.length > 1 ? (
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 9.5, color: '#544E45', marginBottom: 9 }}>
          Please pay using any one of the following.
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: methods.length > 1 ? 'repeat(auto-fit,minmax(150px,1fr))' : '1fr', gap: '12px 22px' }}>
        {methods.map((m) => {
          const rows = rowsOf(m);
          return (
            <div key={m.id} style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 600, color: '#211E19', marginBottom: 3 }}>{titleOf(m)}</div>
              {m.type === 'other' && m.note ? (
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 9.5, lineHeight: 1.5, color: '#544E45', textWrap: 'pretty' }}>{m.note}</div>
              ) : null}
              {rows.map(([lab, val]) => (
                <div key={lab} style={{ display: 'flex', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 9.5, lineHeight: 1.55, color: '#544E45' }}>
                  <span style={{ flex: '0 0 auto', color: '#9C9384' }}>{lab}</span>
                  <span style={{ flex: 1, minWidth: 0, color: '#211E19', overflowWrap: 'anywhere' }}>{val}</span>
                </div>
              ))}
              {m.extra ? (
                <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 9, lineHeight: 1.5, color: '#756E63', textWrap: 'pretty' }}>{m.extra}</div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* The one place a reader could mistake Involets for the payer, so it says
          where the link goes. Kept as a link, not a button. */}
      {links.length ? (
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap', marginTop: 11 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 9, letterSpacing: '.09em', textTransform: 'uppercase', fontWeight: 600, color: '#756E63' }}>Pay online</span>
          {links.map((m) => (
            <a
              key={m.id}
              href={href(m.link)}
              target="_blank"
              rel="noreferrer noopener"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 600, color: '#3C4795', textDecoration: 'none', borderBottom: '1px solid rgb(60 71 149 / .35)' }}
            >
              Pay with {titleOf(m)}
              <span aria-hidden="true">→</span>
            </a>
          ))}
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 8.5, color: '#9C9384' }}>Opens {links.length > 1 ? 'their' : 'the'} payment page, an external service.</span>
        </div>
      ) : null}
    </section>
  );
}

Object.assign(window.IVPAY, {
  TYPES: TYPES,
  ORDER: ORDER,
  looksLikeUrl: looksLikeUrl,
  summarise: summarise,
  titleOf: titleOf,
  rowsOf: rowsOf,
  payOf: payOf,
  MethodPicker: MethodPicker,
  MethodForm: MethodForm,
  PaymentMethodsScreen: PaymentMethodsScreen,
  PaymentInstructions: PaymentInstructions,
  PaymentBlock: PaymentBlock,
  /* A fresh draft of a kind, and the snapshot an invoice keeps. */
  blank: (type) => ({ type: type, id: null }),
  snapshot: (list) => (list || []).map((m) => Object.assign({}, m, { id: m.id || 'p' + Math.random().toString(36).slice(2, 8), save: undefined })),
});
})();
