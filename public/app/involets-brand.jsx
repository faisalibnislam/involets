/* Involets — Brand and appearance.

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


/* ===== brand.jsx =====
   Brand and appearance. Two modes and nothing in between: the Involets palette
   stationery, or the freelancer's own logo, colours and type. Everything is
   live — the invoice preview beside the controls is the real component, so
   what you see here is what a client receives. */
(function () {
const C = window.IVC;
const S = window.IVS;
const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, IconButton, Input, Toggle, SegmentedControl, Icon, Logo, Badge, Divider, Money, Duration, InvoicePreview, Alert } = DS;

const HEADING_FONTS = [
  { value: 'Recoleta', label: 'Recoleta, the Involets serif', local: true },
  { value: 'Playfair Display', label: 'Playfair Display' },
  { value: 'Lora', label: 'Lora' },
  { value: 'Spectral', label: 'Spectral' },
  { value: 'Libre Baskerville', label: 'Libre Baskerville' },
  { value: 'DM Serif Display', label: 'DM Serif Display' },
  { value: 'Instrument Serif', label: 'Instrument Serif' },
  { value: 'Bricolage Grotesque', label: 'Bricolage Grotesque' },
];
const BODY_FONTS = [
  { value: 'Public Sans', label: 'Public Sans, the Involets sans' },
  { value: 'Work Sans', label: 'Work Sans' },
  { value: 'Manrope', label: 'Manrope' },
  { value: 'Karla', label: 'Karla' },
  { value: 'Source Sans 3', label: 'Source Sans 3' },
  { value: 'IBM Plex Sans', label: 'IBM Plex Sans' },
  { value: 'Figtree', label: 'Figtree' },
];

const INKS = ['#4F5CB2', '#3B6E96', '#4C7749', '#A45C37', '#A64D47', '#8E7020', '#35312B'];
/* The invoice's background: very light, and white first (IV.paperOf keeps
   anything typed light enough to read on). */
const GROUNDS = ['#FFFFFF', '#FAF7F1', '#F5F2EA', '#FBF3EC', '#F1F5F4', '#F4F2F8', '#EEF4FA'];

/* Google Fonts are fetched on demand and only once per family. */
function useGoogleFont(family) {
  React.useEffect(() => {
    if (!family || family === 'Recoleta') return;
    const id = 'gf-' + family.replace(/\s+/g, '-').toLowerCase();
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=' + family.replace(/\s+/g, '+') + ':wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }, [family]);
}

function Swatches({ label, hint, value, options, onChange }) {
  return (
    <div>
      {label ? <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{label}</span>
        {hint ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{hint}</span> : null}
      </div> : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {options.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={(label || 'Colour') + ' ' + c}
            onClick={() => onChange(c)}
            style={{
              width: 34, height: 34, padding: 0, borderRadius: 'var(--radius-sm)', background: c, cursor: 'pointer',
              border: '2px solid ' + (String(value).toLowerCase() === c.toLowerCase() ? 'var(--text-title)' : 'rgb(var(--shadow-ink) / .12)'),
              boxShadow: 'var(--shadow-xs)', transition: 'var(--t-tactile)',
            }}
          />
        ))}
        <span style={{ width: 116, marginLeft: 4 }}>
          <Input id={'hex-' + label} size="sm" value={value} onChange={(e) => onChange(e.target.value)} />
        </span>
      </div>
    </div>
  );
}

/* Standing alone it owns a scroll area; embedded it is just content, because
   the host already has one. */
function Shell({ embedded, children }) {
  if (embedded) return <div>{children}</div>;
  return <S.Scroll width={1040}>{children}</S.Scroll>;
}

function BrandScreen({ brand, onChange, onToast, embedded, biz }) {
  const IV = window.IV;
  const b = brand;
  /* Editing IS choosing: any change puts the brand into custom mode, so there
     is no switch to find first and no half-disabled panel to explain. */
  const isDefault = b.mode !== 'custom';
  const set = (k, v) => onChange(Object.assign({}, b, { mode: 'custom', [k]: v }));
  const eff = { primary: b.primary, accent: b.accent, background: b.background, heading: b.heading, body: b.body };
  /* The document is the point of this screen, so it reads the live identity
     rather than the stored one, and an uploaded mark replaces the wordmark
     only when there is a file behind it. */
  /* The sheet has no slot of its own for a contact person, so the two lines
     ride in on the address — the one field it renders pre-line. The invoice
     screen and the PDF both do this; THIS preview did not, which is why the
     Company tab promised that Contact person and Designation "print under the
     business name on every invoice" and then showed a sheet without them,
     directly under the fields you had just filled in. */
  const live = Object.assign({}, IV.business, biz || {});
  const who = [live.contactName, live.contactTitle].filter(Boolean).join(' · ');
  const business = Object.assign({}, live, {
    logo: b.logo === 'uploaded' && b.logoFile ? b.logoFile : undefined,
    address: [who, live.address].concat(IV.letterExtra ? IV.letterExtra(live) : []).filter(Boolean).join('\n'),
  });
  /* A brand-new desk has no invoices and no clients yet, and the preview is
     the whole point of this screen — so it falls back to a plainly made-up
     sheet rather than crashing on an empty account. */
  const sampleInvoice = IV.invoices[0] || {
    lines: [
      { description: 'Writing & editing', detail: '18 entries · 1–26 August', quantity: 24, rate: 75, amount: 1800 },
      { description: 'Research call', quantity: 2, rate: 75, amount: 150 },
    ],
    subtotal: 1950, tax: 0, total: 1950,
  };
  const sampleClient = IV.clients[0] || { name: 'Northgate Clinic', contact: 'Ivy Chen', email: 'ivy@northgateclinic.com', address: '14 Fernbank Road\nBristol BS6 6PT' };
  useGoogleFont(eff.heading);
  useGoogleFont(eff.body);

  const headFamily = '"' + eff.heading + '", ' + (eff.heading === 'Bricolage Grotesque' ? 'sans-serif' : 'Georgia, serif');
  const bodyFamily = '"' + eff.body + '", system-ui, sans-serif';

  return (
    <React.Fragment>
      {embedded ? null : <ScreenHeader
        flows
        eyebrow="Appearance"
        title="Brand"
        actions={
          <React.Fragment>
            <Badge tone={isDefault ? 'neutral' : 'outline'}>{isDefault ? 'Involets default' : 'Your brand'}</Badge>
            <Button size="sm" variant="secondary" iconLeft="rotate-ccw" disabled={isDefault} onClick={() => { onChange(Object.assign({}, b, { mode: 'default', logo: 'none', logoName: '', logoFile: '', primary: '#4F5CB2', accent: '#3B6E96', background: '#FAF7F1', heading: 'Recoleta', body: 'Public Sans' })); onToast({ tone: 'neutral', message: 'Your invoices use the Involets branding again' }); }}>Reset to Involets</Button>
          </React.Fragment>
        }
      />}

      <Shell embedded={embedded}>
        <div style={{ display: 'grid', gridTemplateColumns: embedded ? 'minmax(0,1fr)' : 'repeat(auto-fit,minmax(320px,1fr))', gap: embedded ? 20 : 24, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>Logo</h2>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 18 }}>Your logo sits at the top left of every invoice. Your business name appears there either way.</p>
              {true ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, borderRadius: 'var(--radius-md)', border: '1px dashed rgb(var(--shadow-ink) / .22)', background: 'var(--surface-sunken)' }}>
                  {b.logoFile
                    ? <img src={b.logoFile} alt="" style={{ maxHeight: 32, maxWidth: 110, flex: '0 0 auto', objectFit: 'contain' }} />
                    : <Icon name="upload" size={18} color="var(--text-muted)" />}
                  <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
                    {b.logoName ? b.logoName : 'No logo. Your business name appears on its own'}
                  </span>
                  <label style={{ flex: '0 0 auto' }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/svg+xml,image/webp"
                      style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files && e.target.files[0];
                        if (!f) return;
                        /* a mark on an invoice is small, so a size cap keeps the
                           document light rather than embedding a photograph */
                        if (f.size > 500 * 1024) { onToast({ tone: 'warning', message: 'Keep the logo under 500 KB' }); return; }
                        const r = new FileReader();
                        r.onload = () => {
                          onChange(Object.assign({}, b, { mode: 'custom', logo: 'uploaded', logoName: f.name, logoFile: String(r.result) }));
                          onToast({ tone: 'success', message: 'Logo added' });
                        };
                        r.readAsDataURL(f);
                      }}
                    />
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 12px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--btn-depth-paper-sm)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', cursor: 'pointer' }}>
                      Choose a file
                    </span>
                  </label>
                  {b.logoName ? <IconButton icon="trash-2" label="Remove logo" variant="ghost" size="sm" onClick={() => onChange(Object.assign({}, b, { logoName: '', logoFile: '' }))} /> : null}
                </div>
              ) : null}
            </Card>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 18 }}>Colours</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
                <Swatches label="Primary" hint="Headings, figures and the band at the top" value={eff.primary} options={INKS} onChange={(v) => set('primary', v)} />
                <Swatches label="Background" hint="Behind the whole invoice and its PDF, always very light" value={b.paper || '#FFFFFF'} options={GROUNDS} onChange={(v) => set('paper', v)} />
              </div>
            </Card>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 18 }}>Type</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(196px,1fr))', gap: 16 }}>
                <C.PickerField id="br-head" label="Headings and figures" value={eff.heading} options={HEADING_FONTS} onChange={(v) => set('heading', v)} />
                <C.PickerField id="br-body" label="Everything else" value={eff.body} options={BODY_FONTS} onChange={(v) => set('body', v)} />
              </div>
              <div style={{ marginTop: 20, padding: '18px 18px 20px', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontFamily: headFamily, fontSize: 30, lineHeight: 1.15, color: eff.primary, marginBottom: 8 }}>Website Rewrite</div>
                <div style={{ fontFamily: bodyFamily, fontSize: 15, color: 'var(--text-secondary)', marginBottom: 12 }}>Northgate Clinic · invoice INV-0142</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: headFamily, fontSize: 34, color: eff.primary, fontVariantNumeric: 'tabular-nums' }}>$2,320.50</span>
                  <span style={{ fontFamily: bodyFamily, fontSize: 15, fontWeight: 500, color: eff.primary, fontVariantNumeric: 'tabular-nums' }}>24h 15m tracked</span>
                </div>
              </div>
            </Card>

            {embedded && !isDefault ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button size="sm" variant="ghost" iconLeft="rotate-ccw" onClick={() => { onChange(Object.assign({}, b, { mode: 'default', logo: 'none', logoName: '', logoFile: '', primary: '#4F5CB2', accent: '#3B6E96', background: '#FAF7F1', heading: 'Recoleta', body: 'Public Sans' })); onToast({ tone: 'neutral', message: 'Your invoices use the Involets branding again' }); }}>Reset to Involets</Button>
              </div>
            ) : null}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, position: 'sticky', top: 0 }}>
            <Card padding="md">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Invoice preview</span>
                <Badge tone={isDefault ? 'neutral' : 'outline'}>{isDefault ? 'Involets' : 'Yours'}</Badge>
              </div>
              <div
                data-part="doc"
                data-mark={b.logo === 'uploaded' && b.logoFile ? 'file' : 'none'}
                style={{
                  height: 416, overflow: 'hidden', maxWidth: '100%', borderRadius: 'var(--radius-sm)',

                  '--font-serif': headFamily,
                  '--font-sans': bodyFamily,
                  '--iv-brand': eff.primary,
                  '--text-link': eff.primary,
                }}
              >
                <div style={{ width: Math.round(794 * 0.44), margin: '0 auto' }}>
                <InvoicePreview
                  scale={0.44}
                  style={IV.paperOf && IV.paperOf(b) ? { background: IV.paperOf(b) } : undefined}
                  accent={eff.primary}
                  business={business}
                  client={sampleClient}
                  number="INV-0142"
                  issued="12 Aug 2026"
                  due="26 Aug 2026"
                  currency={IV.business.currency}
                  lines={sampleInvoice.lines}
                  subtotal={sampleInvoice.subtotal}
                  taxLabel={IV.business.taxLabel}
                  taxRate={IV.business.taxRate}
                  tax={sampleInvoice.tax}
                  total={sampleInvoice.total}
                  paymentInstructions={IV.business.payment}
                  footerMessage={IV.business.footer}
                />
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Shell>
    </React.Fragment>
  );
}

Object.assign(window, { BrandScreen });
Object.assign(window.IVS, { BrandScreen: BrandScreen });
})();
