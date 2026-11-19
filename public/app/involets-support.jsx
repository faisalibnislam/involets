/* The support conversation, drawn twice.

   The freelancer sees it in the Support app on their desk; staff see it in the
   console. Both are the same thread on the same store (IVSUP) — what differs
   is what each side may do: staff hold status, priority, assignment, canned
   replies and internal notes; the freelancer holds the message and the reopen.

   One file, because a reply bubble drawn two different ways is how the two
   surfaces drift apart. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const {
  Card, Button, IconButton, Icon, Badge, Input, Textarea, Select, SearchField,
  SegmentedControl, EmptyState, Avatar, Alert, Divider, Tag,
} = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const ATTACH_MAX = 260 * 1024;

function useSupport() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => {
    const offA = window.IVSUP.subscribe(force);
    const offB = window.IVMAIL ? window.IVMAIL.subscribe(force) : null;
    return () => { offA(); if (offB) offB(); };
  }, []);
  return window.IVSUP;
}

function kb(n) {
  if (!n) return '';
  return n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
}

function StatusChip({ status, size }) {
  const meta = window.IVSUP.statusMeta(status);
  return <Badge tone={meta[2]} style={size === 'sm' ? { height: 18, padding: '0 7px', fontSize: 11 } : null}>{meta[1]}</Badge>;
}

/* ---------- attachments ---------- */
function Attachments({ items }) {
  if (!items || !items.length) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      {items.map((f, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 9px', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)' }}>
          {f.src ? (
            <img src={f.src} alt="" style={{ display: 'block', width: 34, height: 26, objectFit: 'cover', borderRadius: 'var(--radius-xs)', outline: '1px solid rgb(var(--shadow-ink) / .1)', outlineOffset: -1 }} />
          ) : (
            <Icon name={/^image/.test(f.type || '') ? 'image' : 'paperclip'} size={14} color="var(--text-muted)" />
          )}
          <span style={{ maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{f.name}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{kb(f.size)}</span>
        </span>
      ))}
    </div>
  );
}

/* ---------- the thread ---------- */
function Bubbles({ ticket, side }) {
  const end = React.useRef(null);
  React.useEffect(() => {
    /* The newest message is the one being read, so the thread rests at the
       bottom — set directly on the scroller rather than through
       scrollIntoView, which moves the whole desk. */
    const box = end.current && end.current.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [ticket.messages.length, ticket.id]);

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 2px 8px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {ticket.messages.map((m) => {
        const own = m.side === side;
        const tint = m.side === 'staff' ? 'lavender' : 'sky';
        return (
          <div key={m.id} style={{ display: 'flex', gap: 10, flexDirection: own ? 'row-reverse' : 'row' }}>
            <span style={{ flex: '0 0 auto', paddingTop: 2 }}>
              <Avatar name={m.author} size="sm" />
            </span>
            <span style={{ flex: '1 1 auto', minWidth: 0, maxWidth: '78%' }}>
              <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4, flexDirection: own ? 'row-reverse' : 'row' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{m.author}</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{m.when}</span>
              </span>
              <span
                style={{
                  display: 'block', padding: '11px 13px',
                  background: 'var(--paper-' + tint + ')',
                  border: '1px solid var(--edge-' + tint + ')',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--highlight-soft)',
                  fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6,
                  color: 'var(--text-body)', textWrap: 'pretty', whiteSpace: 'pre-wrap',
                }}
              >
                {m.body}
                <Attachments items={m.attachments} />
              </span>
            </span>
          </div>
        );
      })}
      <span ref={end} />
    </div>
  );
}

function Composer({ onSend, placeholder, canned, disabled, note, rows }) {
  const [text, setText] = React.useState('');
  const [files, setFiles] = React.useState([]);
  const input = React.useRef(null);

  const take = (list) => {
    const picked = [].slice.call(list || []).slice(0, 4);
    Promise.all(picked.map((f) => new Promise((done) => {
      /* A screenshot small enough to hold is shown; anything larger is
         recorded by name rather than pretending to be uploaded. */
      if (!/^image\//.test(f.type) || f.size > ATTACH_MAX) {
        done({ name: f.name, size: f.size, type: f.type });
        return;
      }
      const r = new FileReader();
      r.onload = () => done({ name: f.name, size: f.size, type: f.type, src: String(r.result) });
      r.onerror = () => done({ name: f.name, size: f.size, type: f.type });
      r.readAsDataURL(f);
    }))).then((out) => setFiles((p) => p.concat(out).slice(0, 4)));
  };

  const send = () => {
    if (!text.trim() && !files.length) return;
    onSend(text, files);
    setText('');
    setFiles([]);
    if (input.current) input.current.value = '';
  };

  return (
    <div style={{ flex: '0 0 auto', paddingTop: 12, borderTop: '1px solid var(--border-hairline)' }}>
      {canned && canned.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 10 }}>
          {canned.map(([name, body]) => (
            <Tag key={name} onClick={() => setText((p) => (p ? p + '\n\n' + body : body))}>{name}</Tag>
          ))}
        </div>
      ) : null}
      <Textarea
        id="sup-reply"
        rows={rows || 3}
        placeholder={placeholder || 'Write your reply'}
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
      />
      {files.length ? <Attachments items={files} /> : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 10, flexWrap: 'wrap' }}>
        <Button size="sm" iconLeft="send" disabled={disabled || (!text.trim() && !files.length)} onClick={send}>Send</Button>
        <Button size="sm" variant="secondary" iconLeft="paperclip" disabled={disabled} onClick={() => input.current && input.current.click()}>Attach</Button>
        <input
          ref={input}
          type="file"
          multiple
          accept="image/*,.pdf,.csv,.txt"
          aria-label="Attach a file"
          onChange={(e) => take(e.target.files)}
          style={{ display: 'none' }}
        />
        {files.length ? <Button size="sm" variant="ghost" onClick={() => { setFiles([]); if (input.current) input.current.value = ''; }}>Remove files</Button> : null}
        <span style={{ flex: 1 }} />
        {note ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{note}</span> : null}
      </div>
    </div>
  );
}

function ContextCard({ ticket }) {
  const c = ticket.context || {};
  const rows = [
    ['Opened', ticket.opened],
    ['From', ticket.who.name + ' · ' + ticket.who.email],
    ['Where', c.app || 'Not recorded'],
    ['Version', c.version || 'Not recorded'],
    ['Currency', c.currency || 'Not set'],
    ['Desk', c.desk || 'Not set'],
  ];
  return (
    <Card padding="md">
      <div style={Object.assign({}, label, { marginBottom: 10 })}>Written from</div>
      {rows.map(([k, v]) => (
        <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '6px 0', borderTop: '1px solid var(--border-hairline)' }}>
          <span style={{ flex: '0 0 auto', width: 68, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>{v}</span>
        </div>
      ))}
    </Card>
  );
}

/* ---------- a row in either queue ---------- */
function TicketRow({ ticket, side, onOpen, first }) {
  const [hover, setHover] = React.useState(false);
  const unread = window.IVSUP.isUnread(ticket, side);
  const last = ticket.messages[ticket.messages.length - 1];
  return (
    <button
      type="button"
      onClick={() => onOpen(ticket.id)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%', padding: '12px 14px',
        border: 'none', borderTop: first ? 'none' : '1px solid var(--border-hairline)',
        background: hover ? 'var(--surface-sunken)' : 'transparent',
        textAlign: 'left', cursor: 'pointer', color: 'inherit',
        transition: 'background var(--dur-fast) var(--ease-standard)',
      }}
    >
      <span style={{ flex: '0 0 auto', paddingTop: 2, position: 'relative' }}>
        <Avatar name={ticket.who.name} size="sm" />
        {unread ? <span aria-hidden="true" style={{ position: 'absolute', top: -2, right: -2, width: 9, height: 9, borderRadius: 999, background: 'var(--accent)', border: '2px solid var(--surface-card)' }} /> : null}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: unread ? 'var(--fw-semibold)' : 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty' }}>{ticket.subject}</span>
          <StatusChip status={ticket.status} size="sm" />
          {ticket.priority === 'high' ? <Badge tone="danger" style={{ height: 18, padding: '0 7px', fontSize: 11 }}>High</Badge> : null}
        </span>
        <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {ticket.id} · {side === 'staff' ? ticket.who.name + ' · ' : ''}{last.side === 'staff' ? 'Involets: ' : ''}{last.body || 'Attachment'}
        </span>
      </span>
      <span style={{ flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{ticket.updated.split(' · ')[0]}</span>
    </button>
  );
}

/* ============================================================ user side ===
   The Support app on the desk: the threads this person has open, the emails
   Involets sent them, and the help pages that were already here. */
function SupportScreen({ user, onOpen, embedded }) {
  const SUP = useSupport();
  const who = user || { name: 'Mira Alvarez', email: 'mira@studio.com' };
  const [tab, setTab] = React.useState('Tickets');
  const [openId, setOpenId] = React.useState(null);
  const [writing, setWriting] = React.useState(false);
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');

  const mine = SUP.mine(who.email);
  const ticket = openId ? SUP.byId(openId) : null;

  React.useEffect(() => { if (openId) SUP.markRead(openId, 'user'); }, [openId, ticket && ticket.messages.length]);

  const context = () => {
    const IV = window.IV || {};
    return {
      app: 'Support', version: 'Involets 2.4',
      currency: (IV.business && IV.business.currency) || '$',
      desk: 'Desktop · ' + window.innerWidth + '×' + window.innerHeight,
    };
  };

  const shell = (children) => (
    <div
      style={embedded
        /* the host is the scroller: flow, do not fill */
        ? { display: 'flex', flexDirection: 'column', background: 'transparent' }
        : { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--bg-page)' }}
    >
      {children}
    </div>
  );

  /* ---- one thread ---- */
  if (ticket) {
    const closed = ticket.status === 'closed';
    return shell(
      <React.Fragment>
        <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
          <IconButton icon="arrow-left" label="Back to your tickets" variant="ghost" size="sm" onClick={() => setOpenId(null)} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)', textWrap: 'pretty' }}>{ticket.subject}</span>
            <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{ticket.id} · opened {ticket.opened}</span>
          </span>
          <StatusChip status={ticket.status} />
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '10px 18px 16px' }}>
          <Bubbles ticket={ticket} side="user" />
          {closed ? (
            <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 12, paddingTop: 12, borderTop: '1px solid var(--border-hairline)', flexWrap: 'wrap' }}>
              <span style={{ flex: 1, minWidth: 200, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                This ticket is settled. If it comes back, reopen it and the thread lands back with us.
              </span>
              <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => SUP.reopen(ticket.id, 'user')}>Reopen</Button>
            </div>
          ) : (
            <Composer
              placeholder="Add to this ticket"
              rows={2}
              note={ticket.status === 'us' ? 'Waiting on us' : 'We are waiting on you'}
              onSend={(text, files) => SUP.reply(ticket.id, 'user', text, files, who.name)}
            />
          )}
        </div>
      </React.Fragment>
    );
  }

  /* ---- writing a new one ---- */
  if (writing) {
    return shell(
      <React.Fragment>
        <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
          <IconButton icon="arrow-left" label="Back to your tickets" variant="ghost" size="sm" onClick={() => setWriting(false)} />
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Write to support</span>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 18px 22px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560 }}>
            <Input id="sup-subject" label="What is it about?" placeholder="An invoice PDF exports with the wrong tax label" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <Textarea id="sup-body" label="Tell us what happened" rows={6} hint="What you did, what you expected, and what happened instead." value={body} onChange={(e) => setBody(e.target.value)} />
            <Composer
              placeholder="Anything else worth adding"
              onSend={(text, files) => {
                /* The synced store opens it on the server and answers later;
                   the local one answers at once. Either way, open the thread
                   when its number is known. */
                Promise.resolve(SUP.open({
                  subject: subject, body: (body + (text ? '\n\n' + text : '')).trim(),
                  attachments: files, who: who, context: context(),
                })).then((t) => { if (t && t.id) setOpenId(t.id); });
                setSubject(''); setBody(''); setWriting(false);
              }}
              note="Your desk details are attached, so we can see where it happened"
            />
            <Alert tone="info" title="What happens next">
              You get an email confirming the ticket, and another when we reply. The thread stays
              here in the Support app.
            </Alert>
          </div>
        </div>
      </React.Fragment>
    );
  }

  /* ---- the list, the emails, the help pages ---- */
  const mail = window.IVMAIL ? window.IVMAIL.to(who.email) : [];
  const P = window.IVPAGES;

  return shell(
    <React.Fragment>
      <div style={{ flex: '0 0 auto', padding: embedded ? '4px 0 12px' : '16px 18px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
        <div style={{ display: 'flex', alignItems: embedded ? 'center' : 'flex-end', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <span style={{ flex: 1, minWidth: embedded ? 0 : 180 }}>
            {embedded ? (
              /* The host already said the word "Support" in its own header. */
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                One person answers these. Usually the same day.
              </span>
            ) : (
              <React.Fragment>
                <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>Support</span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
                  One person answers these. Usually the same day.
                </span>
              </React.Fragment>
            )}
          </span>
          <Button size="sm" iconLeft="pencil" onClick={() => setWriting(true)}>Write to support</Button>
        </div>
        <SegmentedControl size="sm" value={tab} onChange={setTab} options={['Tickets', 'Emails', 'Help']} />
      </div>

      <div
        style={embedded
          ? { padding: tab === 'Help' ? 0 : '14px 0 8px' }
          : { flex: 1, minHeight: 0, overflowY: 'auto', padding: tab === 'Help' ? 0 : '14px 18px 22px' }}
      >
        {tab === 'Tickets' ? (
          mine.length === 0 ? (
            <EmptyState
              icon="life-buoy"
              title="Nothing open"
              body="Write in when something is wrong, or when Involets does not do what you expected."
              action={<Button size="sm" iconLeft="pencil" onClick={() => setWriting(true)}>Write to support</Button>}
            />
          ) : (
            <Card padding="none" style={{ overflow: 'hidden' }}>
              {mine.map((t, i) => <TicketRow key={t.id} ticket={t} side="user" first={i === 0} onOpen={setOpenId} />)}
            </Card>
          )
        ) : null}

        {tab === 'Emails' ? (
          mail.length === 0 ? (
            <EmptyState icon="mail" title="No emails yet" body="Anything Involets sends you turns up here as well as in your inbox." />
          ) : (
            <React.Fragment>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 200, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                  Every email Involets sent to {who.email}, kept here so you can find one again.
                </span>
                <Button size="sm" variant="ghost" onClick={() => window.IVMAIL.markAllRead(who.email)}>Mark all read</Button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {mail.map((m) => (
                  <Card key={m.id} padding="md" style={m.read ? null : { borderColor: 'var(--accent-edge)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8, flexWrap: 'wrap' }}>
                      <Icon name={m.kind === 'verify' ? 'shield-check' : m.kind === 'security' ? 'lock' : 'mail'} size={14} color="var(--text-muted)" />
                      <span style={{ flex: 1, minWidth: 140, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{m.subject}</span>
                      {m.read ? null : <Badge tone="info" style={{ height: 18, padding: '0 7px', fontSize: 11 }}>New</Badge>}
                      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{m.when}</span>
                    </div>
                    {m.lines.map((l, i) => (
                      <p key={i} style={{ margin: '0 0 7px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{l}</p>
                    ))}
                    <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                      {m.action && m.action.kind === 'ticket' && SUP.byId(m.action.ref) ? (
                        <Button size="sm" variant="secondary" onClick={() => { window.IVMAIL.markRead(m.id); setTab('Tickets'); setOpenId(m.action.ref); }}>{m.action.label}</Button>
                      ) : null}
                      {m.read ? null : <Button size="sm" variant="ghost" onClick={() => window.IVMAIL.markRead(m.id)}>Mark read</Button>}
                    </div>
                  </Card>
                ))}
              </div>
            </React.Fragment>
          )
        ) : null}

        {tab === 'Help' ? (P ? <P.Support embedded account={who} onOpen={onOpen} /> : null) : null}
      </div>
    </React.Fragment>
  );
}

/* =========================================================== staff side ===
   The queue, and one thread at a time. Everything a support person can change
   about a ticket sits in the rail beside the conversation, so answering and
   filing are the same screen. */
/* A ticket is written by whoever opened it — its messages, its attachments,
   its context — so the console draws those parts inside this: one ticket
   that cannot be drawn says so in its own place, and the queue and every
   other ticket stay usable. Keyed by the ticket, so the next one starts
   fresh. */
class TicketBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { try { console.warn('[support] a ticket part could not be drawn', this.props.what, e && e.message); } catch (x) {} }
  render() {
    if (this.state.failed) {
      return (
        <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          {this.props.what === 'row' ? this.props.label + ' could not be shown.' : 'This part of the ticket could not be shown.'}
        </div>
      );
    }
    return this.props.children;
  }
}

function ConsoleSupport({ role, onAudit, onToast }) {
  const SUP = useSupport();
  const [openId, setOpenId] = React.useState(null);
  const [filter, setFilter] = React.useState('Waiting on us');
  const [q, setQ] = React.useState('');
  const [note, setNote] = React.useState('');

  const ticket = openId ? SUP.byId(openId) : null;
  React.useEffect(() => { if (openId) SUP.markRead(openId, 'staff'); }, [openId, ticket && ticket.messages.length]);

  const list = SUP.all().filter((t) => {
    if (filter === 'Waiting on us' && t.status !== 'us') return false;
    if (filter === 'Waiting on them' && t.status !== 'you') return false;
    if (filter === 'Closed' && t.status !== 'closed') return false;
    if (filter === 'Mine' && t.assignee !== SUP.STAFF) return false;
    if (!q.trim()) return true;
    const hay = (t.subject + ' ' + t.id + ' ' + t.who.name + ' ' + t.who.email).toLowerCase();
    return hay.indexOf(q.trim().toLowerCase()) !== -1;
  });
  const counts = SUP.counts();

  if (ticket) {
    return (
      <div style={{ flex: 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column', padding: '20px 24px 0' }}>
        <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <IconButton icon="arrow-left" label="Back to the queue" variant="ghost" size="sm" onClick={() => setOpenId(null)} />
          <span style={{ flex: 1, minWidth: 220 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', textWrap: 'pretty' }}>{ticket.subject}</span>
              <StatusChip status={ticket.status} />
            </span>
            <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              {ticket.id} · {ticket.who.name} · {ticket.messages.length === 1 ? '1 message' : ticket.messages.length + ' messages'}
            </span>
          </span>
        </div>

        <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <TicketBoundary key={ticket.id} what="thread"><Bubbles ticket={ticket} side="staff" /></TicketBoundary>
            {ticket.status === 'closed' ? (
              <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 12, paddingTop: 12, borderTop: '1px solid var(--border-hairline)', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 200, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Closed. Reopening puts it back in the queue and tells them.</span>
                <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => { SUP.reopen(ticket.id, 'staff'); onAudit({ icon: 'life-buoy', what: ticket.id + ' reopened', target: ticket.id }); }}>Reopen</Button>
              </div>
            ) : (
              <Composer
                placeholder={'Reply to ' + ticket.who.name}
                canned={SUP.CANNED}
                note="They get an email with your reply"
                onSend={(text, files) => {
                  SUP.reply(ticket.id, 'staff', text, files, SUP.STAFF);
                  onAudit({ icon: 'life-buoy', what: 'Replied to ' + ticket.id, target: ticket.id });
                }}
              />
            )}
          </div>

          <div style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 20 }}>
            <Card padding="md">
              <div style={Object.assign({}, label, { marginBottom: 10 })}>Filing</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Select
                  id="sup-status" size="sm" label="Status" value={ticket.status}
                  onChange={(e) => { SUP.setStatus(ticket.id, e.target.value, true); onAudit({ icon: 'life-buoy', what: ticket.id + ' set to ' + SUP.statusMeta(e.target.value)[1].toLowerCase(), target: ticket.id }); }}
                  options={SUP.STATUS.map(([v, l]) => ({ value: v, label: l }))}
                />
                <Select
                  id="sup-pri" size="sm" label="Priority" value={ticket.priority}
                  onChange={(e) => SUP.setPriority(ticket.id, e.target.value)}
                  options={SUP.PRIORITY.map(([v, l]) => ({ value: v, label: l }))}
                />
                <Select
                  id="sup-assign" size="sm" label="Held by" value={ticket.assignee || ''}
                  onChange={(e) => { SUP.assign(ticket.id, e.target.value); onAudit({ icon: 'user', what: ticket.id + (e.target.value ? ' assigned to ' + e.target.value : ' unassigned'), target: ticket.id }); }}
                  options={[{ value: '', label: 'Nobody yet' }, { value: SUP.STAFF, label: SUP.STAFF }, { value: 'Rafael Nunes', label: 'Rafael Nunes' }]}
                />
              </div>
            </Card>

            <TicketBoundary key={ticket.id} what="context"><ContextCard ticket={ticket} /></TicketBoundary>

            <Card padding="md">
              <div style={Object.assign({}, label, { marginBottom: 10 })}>Internal notes</div>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', marginBottom: 10, textWrap: 'pretty' }}>
                Staff only. The freelancer never sees these.
              </div>
              {ticket.notes.length ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
                  {ticket.notes.map((n) => (
                    <div key={n.id} style={{ padding: '9px 11px', background: 'var(--paper-butter)', border: '1px solid var(--edge-butter)', borderRadius: 'var(--radius-sm)' }}>
                      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-body)', textWrap: 'pretty' }}>{n.body}</div>
                      <div style={{ marginTop: 5, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{n.author} · {n.when}</div>
                    </div>
                  ))}
                </div>
              ) : null}
              <Textarea id="sup-note" rows={3} placeholder="What you found, for whoever picks this up next" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="sm" variant="secondary" style={{ marginTop: 9 }} disabled={!note.trim()} onClick={() => { SUP.addNote(ticket.id, note, SUP.STAFF); setNote(''); }}>Add a note</Button>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, minWidth: 0, overflowY: 'auto', padding: '26px 28px 40px' }}>
      <div style={{ maxWidth: 1040 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 20 }}>
          <span style={{ flex: 1, minWidth: 220 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', color: 'var(--text-title)' }}>Support queue</span>
            <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              Every ticket is a conversation with one person. Answering it emails them.
            </span>
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
          {[['Waiting on us', counts.us, 'warning'], ['Waiting on them', counts.you, 'info'], ['Nobody holds it', counts.unassigned, 'danger'], ['Closed', counts.closed, 'success']].map(([name, n, tone]) => (
            <Card key={name} padding="md">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-md)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{n}</span>
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{name}</span>
              </div>
            </Card>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <span style={{ flex: '1 1 220px', minWidth: 0 }}>
            <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search tickets, names, addresses" />
          </span>
          <SegmentedControl size="sm" value={filter} onChange={setFilter} options={['Waiting on us', 'Waiting on them', 'Mine', 'Closed', 'All']} />
        </div>

        {list.length === 0 ? (
          <EmptyState icon="life-buoy" title="Nothing here" body="No ticket matches that filter." />
        ) : (
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {list.map((t, i) => <TicketBoundary key={t.id} what="row" label={String(t.id)}><TicketRow ticket={t} side="staff" first={i === 0} onOpen={setOpenId} /></TicketBoundary>)}
          </Card>
        )}
      </div>
    </div>
  );
}

/* ---------- the console's bell ----------
   The same object the app's Notification Centre is: a count, a panel, and one
   line per thing that needs somebody. */
function Bell({ onOpenSupport }) {
  const SUP = useSupport();
  const [open, setOpen] = React.useState(false);
  const wrap = React.useRef(null);

  React.useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('keydown', esc); };
  }, [open]);

  const waiting = SUP.all().filter((t) => SUP.isUnread(t, 'staff'));

  return (
    <span ref={wrap} style={{ position: 'relative', display: 'inline-flex' }}>
      <IconButton icon="bell" label={waiting.length ? waiting.length + ' tickets need an answer' : 'Notifications'} variant="ghost" size="sm" onClick={() => setOpen(!open)} />
      {waiting.length ? (
        <span aria-hidden="true" style={{ position: 'absolute', top: 1, right: 1, minWidth: 17, height: 17, padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--status-overdue)', color: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)' }}>
          {waiting.length}
        </span>
      ) : null}
      {open ? (
        <div
          data-part="panel"
          style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: 330, zIndex: 400, padding: 8, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', boxShadow: 'var(--shadow-float)' }}
        >
          <div style={Object.assign({}, label, { padding: '6px 8px 8px' })}>Support · {waiting.length} waiting</div>
          {waiting.length === 0 ? (
            <div style={{ padding: '10px 8px 14px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              Nothing is waiting on us.
            </div>
          ) : waiting.slice(0, 6).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setOpen(false); onOpenSupport(); }}
              style={{ display: 'flex', gap: 10, width: '100%', padding: '9px 8px', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer', borderRadius: 'var(--radius-sm)', color: 'inherit' }}
            >
              <Avatar name={t.who.name} size="sm" />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty' }}>{t.subject}</span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{t.who.name} · {t.id}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}

window.IVSUPUI = {
  SupportScreen: SupportScreen,
  ConsoleSupport: ConsoleSupport,
  Bell: Bell,
  Loader: () => null,
};
})();
