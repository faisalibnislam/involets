/* Involets — companies, on the desk (window.IVTEAM).
 *
 * A company (called a team in the code and the database, which is where
 * the name started) is a shared space for up to 30 people. The Company plan
 * (October 2026) is $6 a month or $60 a year for every company a person
 * runs. The data side is convex/teams.ts
 * and convex/desk.ts; the sync side is IVDB.setSpace and IVDB.teams in
 * involets-backend.js. This file draws it:
 *
 *   spaceItems()   the menu-bar switcher: your own space, each company,
 *                  any invitation waiting, and the way to start one
 *   PlanSettings   Settings → Plan (personal space only): the plan, billing
 *   CompanyHead    Settings → Company, in a company: its picture and name
 *   CompanyPeople  Settings → People, in a company: members, roles, invites
 *   CompanyExtras  under a company's details: "create another"
 *   CompanyList    Settings → Company in the personal space: every company
 *                  you are in, a switch away, invitations, "create a company"
 *   OwnerSelect    a project's owner, picked from the team's members
 *   OwnerBadge     who owns a project, on its card
 *   InactiveNote   the banner on a team whose plan has ended
 *   useMember      whose work the screens show in a team's space: one
 *   MemberPicker   member or all of them, one choice for every screen
 *   memberScope    (Timesheet, Projects, Clients, Invoices, Reports)
 *
 * Everything reads window.IVDB at call time: this file is evaluated while
 * the page is still assembling, and the session arrives after it.
 */
(function () {
window.IVTEAM = window.IVTEAM || {};
window.IVS = window.IVS || {};

const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, Input, Select, Badge, Alert, Icon, Divider } = DS;

const PRICE = { month: '$6 a month', year: '$60 a year' };
const MAX = 30;

const db = () => window.IVDB || {};
const teamsApi = () => db().teams || null;

/* The live answer to teams:mine — the plan, the teams, the invitations. */
function useTeams() {
  const [data, setData] = React.useState(lastTeams);
  React.useEffect(() => {
    const api = teamsApi();
    if (!api || !api.watch) return undefined;
    return api.watch((d) => { lastTeams = d; setData(d); });
  }, [db().online]);
  return data;
}

/* The last answer, for menus built outside a component (the desk's project
   menu asks where a project can move to). The space switcher keeps it
   current while the desk is open. */
let lastTeams = null;

/* Where a project in the space on screen can move: Personal, and every team
   you are in whose plan is active, less the space it is already in. */
function moveTargets(project) {
  const here = db().space ? db().space() : '';
  const out = [];
  /* Out of a team only for the project's owner or the team's owner or an
     admin, as the server rules (teams.moveProject); others are not offered
     a move they would be refused. */
  if (here) {
    const role = db().team && db().team.role;
    const me = db().auth && db().auth.userId ? db().auth.userId() : '';
    const mayTake = role === 'owner' || role === 'admin' || (project && project.owner && project.owner === me);
    if (!mayTake) return out;
    out.push({ id: '', name: 'Personal' });
  }
  ((lastTeams && lastTeams.teams) || []).forEach((t) => { if (t.id !== here && t.active) out.push({ id: t.id, name: t.name, mark: t.mark || null }); });
  return out;
}

/* The people of one team, live. */
function useMembers(teamId) {
  const [data, setData] = React.useState(null);
  React.useEffect(() => {
    const api = teamsApi();
    setData(null);
    if (!api || !teamId) return undefined;
    return api.watchMembers(teamId, (d) => setData(d));
  }, [teamId]);
  return data;
}

function Face({ person, size }) {
  const AV = window.IVAV && window.IVAV.UserAvatar;
  const s = size || 28;
  if (AV && (person.avatar || person.avatarPhoto)) return <AV id={person.avatar} photo={person.avatarPhoto} size={s} round />;
  const initial = String(person.name || person.email || '?').trim().charAt(0).toUpperCase();
  return (
    <span aria-hidden="true" style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, flex: '0 0 auto',
      borderRadius: '50%', background: 'var(--paper-sky)', color: 'var(--text-title)',
      fontFamily: 'var(--font-sans)', fontSize: Math.round(s * 0.42), fontWeight: 'var(--fw-medium)',
    }}>{initial}</span>
  );
}

/* "All members": a group, drawn as a round chip with the users glyph, the
   same size as a member's face beside it. */
function AllFace({ size }) {
  const s = size || 20;
  return (
    <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, flex: '0 0 auto', borderRadius: '50%', background: 'var(--surface-sunken)', color: 'var(--text-title)', boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .08)' }}>
      <Icon name="users" size={Math.round(s * 0.6)} />
    </span>
  );
}

function TeamMark({ name, size, src }) {
  const s = size || 18;
  if (src) return <img src={src} alt="" width={s} height={s} style={{ display: 'block', width: s, height: s, flex: '0 0 auto', borderRadius: Math.round(s * 0.3), objectFit: 'cover', outline: '1px solid rgb(var(--shadow-ink) / .1)', outlineOffset: -1 }} />;
  return (
    <span aria-hidden="true" style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, flex: '0 0 auto',
      borderRadius: Math.round(s * 0.3), background: 'var(--p-black)', color: 'var(--p-white)',
      fontFamily: 'var(--font-sans)', fontSize: Math.round(s * 0.56), fontWeight: 'var(--fw-medium)', lineHeight: 1,
    }}>{String(name || 'C').trim().charAt(0).toUpperCase()}</span>
  );
}

/* ------------------------------------------------------------ the menu */

/* What the menu bar shows for the space: its name, and a team's mark. */
function SpaceLabel({ waiting }) {
  const team = db().team;
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
      {waiting ? <span aria-label="An invitation is waiting" style={{ position: 'absolute', left: -3, top: -2, width: 7, height: 7, borderRadius: '50%', background: 'var(--p-red)', boxShadow: '0 0 0 2px var(--p-white)' }} /> : null}
      {team ? <TeamMark name={team.name} src={team.mark} size={17} /> : <Icon name="user" size={13} />}
      <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{team ? team.name : 'Personal'}</span>
      {team && db().teamInactive ? (
        <span title="This company's plan has ended. Its space is read-only until its owner renews it." style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
          <Icon name="lock" size={12} />read-only
        </span>
      ) : null}
      <Icon name="chevrons-up-down" size={12} color="var(--text-faint)" />
    </span>
  );
}

/* The switcher's items, in IVC.MenuItems' shape. `onManage` opens
   a Settings tab ('business' or 'plan'); `onToast` reports an answered
   invitation. */
function spaceItems(data, { onManage, onToast }) {
  const D = db();
  const here = D.space ? D.space() : '';
  const go = (id) => { if (D.setSpace) D.setSpace(id); };
  const items = [{ heading: 'Spaces' }];
  /* Each space by its picture: your own avatar for Personal, each company's
     mark (its picture, or its letter) for the companies. */
  const who = window.IV_SESSION || {};
  const AV = window.IVAV && window.IVAV.UserAvatar;
  items.push({
    id: 'sp:me', label: 'Personal', icon: 'user', checked: !here, onSelect: () => go(''),
    lead: AV && (who.avatar || who.avatarPhoto) ? <AV id={who.avatar} photo={who.avatarPhoto} size={18} round /> : <Face person={{ name: who.name, email: who.email }} size={18} />,
  });
  ((data && data.teams) || []).forEach((t) => {
    items.push({
      id: 'sp:' + t.id, label: t.name, icon: 'building-2', checked: here === t.id,
      lead: <TeamMark name={t.name} src={t.mark} size={18} />,
      hint: t.active ? t.members + (t.members === 1 ? ' person' : ' people') : 'plan ended',
      onSelect: () => go(t.id),
    });
  });
  const invites = (data && data.invites) || [];
  if (invites.length) {
    items.push({ divider: true }, { heading: 'Invitations' });
    invites.forEach((i) => {
      items.push({
        id: 'inv:' + i.id, label: 'Join ' + i.team, icon: 'mail', lead: <TeamMark name={i.team} size={18} />,
        items: [
          { heading: 'From ' + i.by },
          { id: 'acc', label: 'Accept and open', icon: 'check', onSelect: () => {
            teamsApi().respond(i.id, true).then((teamId) => {
              if (onToast) onToast({ tone: 'success', message: 'You joined ' + i.team });
              if (teamId) go(teamId);
            }, (e) => onToast && onToast({ tone: 'danger', message: e.message }));
          } },
          { id: 'dec', label: 'Decline', icon: 'x', onSelect: () => {
            teamsApi().respond(i.id, false).then(() => onToast && onToast({ tone: 'neutral', message: 'Invitation declined' }),
              (e) => onToast && onToast({ tone: 'danger', message: e.message }));
          } },
        ],
      });
    });
  }
  items.push({ divider: true });
  const plan = data && data.plan;
  const can = !!data && (data.canCreate !== undefined ? data.canCreate : (plan === 'team' && !data.owns));
  const inAny = ((data && data.teams) || []).length > 0;
  /* "New company…" opens Settings → Company, which has the form in either
     space; the plan lives under Settings → Plan, in the personal space. */
  if (can) items.push({ id: 'sp:new', label: 'New company…', icon: 'plus', onSelect: () => onManage('business') });
  if (here) items.push({ id: 'sp:manage', label: 'Company settings…', icon: 'settings', onSelect: () => onManage('business') });
  if (plan !== 'team' && !inAny) items.push({ id: 'sp:up', label: 'Start a company…', icon: 'building-2', hint: '$6/mo', onSelect: () => onManage('plan') });
  return items;
}

/* The switcher itself, for the menu bar: a component of its own so the desk
   needs no hook from this file, which may not have arrived when it first
   draws. Signed out, or before the account answers, it draws nothing. */
function SpaceMenu({ onManage, onToast }) {
  const data = useTeams();
  /* the space can change under it (a switch, an accepted invitation, a
     team that went away), and IVDB says so */
  const [, force] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => (db().subscribe ? db().subscribe(force) : undefined), []);
  const C = window.IVC;
  if (!C || !C.BarMenu || !db().online || !data) return null;
  return (
    <C.BarMenu
      label={<SpaceLabel waiting={((data && data.invites) || []).length > 0} />}
      panelWidth={264}
      render={(dismiss) => <C.MenuItems items={spaceItems(data, { onManage, onToast })} onClose={dismiss} panelWidth={264} />}
    />
  );
}

/* --------------------------------------------------------- the settings */

const row = { display: 'flex', alignItems: 'center', gap: 12 };
const small = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' };
const title = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' };
const h2 = { margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' };

function dateOf(ms) {
  if (!ms) return '';
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function PlanCard({ data, onToast }) {
  const [busy, setBusy] = React.useState(null);
  const paid = data.plan === 'team';
  const pay = (interval) => {
    setBusy(interval);
    db().billing.checkout(interval).then((url) => { window.location.href = url; }, (e) => {
      setBusy(null);
      onToast({ tone: e.code === 'billing-off' ? 'warning' : 'danger', message: e.code === 'billing-off'
        ? 'Card payments are not open yet. Write to support and we will set your company up.'
        : e.message });
    });
  };
  const manage = () => {
    setBusy('portal');
    db().billing.portal().then((url) => { window.location.href = url; }, (e) => { setBusy(null); onToast({ tone: 'danger', message: e.message }); });
  };
  return (
    <Card padding="lg">
      <div style={{ ...row, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <span style={{ ...small, display: 'block', marginBottom: 6 }}>Your plan</span>
          <div style={{ ...row, gap: 10 }}>
            <h2 style={h2}>{paid ? 'Company' : 'Personal'}</h2>
            {paid ? (data.source === 'stripe' && data.interval ? <Badge tone="success">{PRICE[data.interval]}</Badge> : null) : <Badge tone="neutral">Free</Badge>}
          </div>
          <p style={{ margin: '8px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', maxWidth: 520 }}>
            {paid
              ? 'Shared company spaces, each for up to ' + MAX + ' people, on top of everything in Personal. One price, however many companies you run.'
              : 'Everything Involets does, for you on your own, free. The Company plan adds shared company spaces, each with its own details, branding and people, for up to ' + MAX + ' people each.'}
          </p>
          {paid && data.status && data.status !== 'active' && data.source === 'stripe' ? (
            <p style={{ ...small, margin: '8px 0 0', color: 'var(--ink-coral)' }}>Stripe reports this subscription as {data.status.replace('_', ' ')}. Update your card in billing to keep your companies open.</p>
          ) : null}
          {paid && data.renewsAt && data.source === 'stripe' ? <p style={{ ...small, margin: '8px 0 0' }}>Renews on {dateOf(data.renewsAt)}</p> : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: '0 0 auto' }}>
          {paid ? (
            data.canManageBilling ? <Button variant="secondary" iconLeft="credit-card" disabled={!!busy} onClick={manage}>{busy === 'portal' ? 'Opening…' : 'Manage billing'}</Button> : null
          ) : (
            <React.Fragment>
              <Button iconLeft="building-2" disabled={!!busy} onClick={() => pay('month')}>{busy === 'month' ? 'Opening checkout…' : 'Upgrade: $6 a month'}</Button>
              <Button variant="secondary" disabled={!!busy} onClick={() => pay('year')}>{busy === 'year' ? 'Opening checkout…' : '$60 a year (2 months free)'}</Button>
            </React.Fragment>
          )}
        </div>
      </div>
      {!paid ? (
        <ul style={{ margin: '18px 0 0', padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px 18px' }}>
          {['Company spaces with their own letterhead', 'Up to ' + MAX + ' people each, one price', 'Branding and payment details per company', 'Projects with an owner', 'Roles: owner, admin, member', 'Your personal space stays your own'].map((t) => (
            <li key={t} style={{ ...row, gap: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)' }}>
              <Icon name="check" size={15} color="var(--status-paid)" />{t}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

/* `another`: from inside a company the card starts as a button, and the
   name field opens from it, so the page leads with the company on show. */
function CreateTeam({ onToast, another }) {
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [open, setOpen] = React.useState(!another);
  const make = () => {
    if (!name.trim()) return;
    setBusy(true);
    teamsApi().create(name.trim()).then((id) => {
      onToast({ tone: 'success', message: name.trim() + ' is ready. Add its details and invite your people.' });
      setBusy(false); setName(''); if (another) setOpen(false);
      if (db().setSpace) db().setSpace(id);
    }, (e) => { setBusy(false); onToast({ tone: 'danger', message: e.message }); });
  };
  if (!open) {
    return (
      <Card padding="lg">
        <div style={{ ...row, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h2 style={h2}>Another company</h2>
            <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>Each company has its own space, details, branding, people and invoice numbering, on the same plan.</p>
          </div>
          <Button variant="secondary" iconLeft="plus" onClick={() => setOpen(true)}>Create a company</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card padding="lg">
      <h2 style={h2}>{another ? 'Create another company' : 'Create a company'}</h2>
      <p style={{ margin: '6px 0 16px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
        A company gets its own space: its own clients, projects, time and invoices, its own details and branding on those invoices, and its own people. Your personal space stays as it is.
      </p>
      <div style={{ ...row, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}>
          <Input id="tm-name" label="Company name" placeholder="Northgate Studio" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') make(); }} />
        </div>
        <Button iconLeft="plus" disabled={busy || !name.trim()} onClick={make}>{busy ? 'Creating…' : 'Create company'}</Button>
      </div>
    </Card>
  );
}

const ROLE_LABEL = { owner: 'Owner', admin: 'Admin', member: 'Member' };

/* The company on show, as Settings → Company opens: its picture (owner and
   admin change it), its name and who you are in it. The name itself is
   edited with the rest of the details, beneath. */
function CompanyHead({ onToast }) {
  const team = db().team;
  const data = useMembers(team && team.id);
  if (!team) return null;
  const manage = team.role === 'owner' || team.role === 'admin';
  const fail = (e) => onToast({ tone: 'danger', message: e.message });
  const people = data ? data.members.length : (db().people || []).length;
  return (
    <div style={{ ...row, flexWrap: 'wrap' }}>
      {manage ? (
        <label title="Change the company's picture" style={{ position: 'relative', display: 'inline-flex', flex: '0 0 auto', cursor: 'pointer' }}>
          <TeamMark name={team.name} src={team.mark} size={52} />
          <span aria-hidden="true" style={{ position: 'absolute', right: -4, bottom: -4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: '50%', background: 'var(--p-white)', boxShadow: 'var(--shadow-sm)', color: 'var(--text-title)' }}><Icon name="camera" size={12} /></span>
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload a picture for the company" style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files && e.target.files[0];
              e.target.value = '';
              if (!file || !/^image\//.test(file.type)) return;
              squareImage(file, 128).then((url) => teamsApi().setMark(team.id, url))
                .then(() => onToast({ tone: 'success', message: 'Company picture changed' }), fail);
            }} />
        </label>
      ) : <TeamMark name={team.name} src={team.mark} size={52} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <h2 style={{ ...h2, fontSize: 'var(--fs-title-md)' }}>{team.name}</h2>
        <span style={small}>{people} of {MAX} people · you are {String(ROLE_LABEL[team.role] || 'member').toLowerCase()}</span>
      </div>
      {manage && team.mark ? <Button size="sm" variant="ghost" onClick={() => teamsApi().setMark(team.id, null).then(() => onToast({ tone: 'neutral', message: 'Company picture removed' }), fail)}>Remove picture</Button> : null}
    </div>
  );
}

/* LEAVING A COMPANY, one way everywhere: a button that asks first. The
   member types "leave" and presses Leave company; only then does it go to
   the server (teams.leave). If the desk is in that company's space it goes
   back to the personal space. The dialog is put into the window that holds
   the button, so it sits over that window rather than inside a card. */
function LeaveCompany({ team, onToast, size, variant }) {
  const { Modal } = DS;
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const here = React.useRef(null);
  const match = typed.trim().toLowerCase() === 'leave';
  const close = () => { if (busy) return; setOpen(false); setTyped(''); };
  const go = () => {
    if (!match || busy) return;
    setBusy(true);
    teamsApi().leave(team.id).then(() => {
      setBusy(false); setOpen(false); setTyped('');
      if (db().space && db().space() === team.id && db().setSpace) db().setSpace('');
      onToast({ tone: 'neutral', message: 'You left ' + team.name });
    }, (e) => { setBusy(false); onToast({ tone: 'danger', message: e.message }); });
  };
  const above = (node) => {
    const host = here.current && here.current.closest('[data-part="window"]');
    return host && window.ReactDOM && window.ReactDOM.createPortal ? window.ReactDOM.createPortal(node, host) : node;
  };
  return (
    <span ref={here} style={{ display: 'inline-flex' }}>
      <Button size={size || 'sm'} variant={variant || 'ghost'} iconLeft="log-out" onClick={() => setOpen(true)}>{variant === 'secondary' ? 'Leave' : 'Leave company'}</Button>
      {open ? above(
        <Modal
          open
          width={460}
          title={'Leave ' + team.name + '?'}
          description={'You will no longer see ' + team.name + "'s clients, projects, time or invoices. The time you tracked there stays with the company. To come back, someone in it has to invite you again."}
          onClose={close}
          footer={(
            <React.Fragment>
              <Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
              <Button tone="danger" iconLeft="log-out" disabled={!match || busy} onClick={go}>{busy ? 'Leaving…' : 'Leave company'}</Button>
            </React.Fragment>
          )}
        >
          <Input
            id={'leave-' + team.id}
            label="Type leave to confirm"
            placeholder="leave"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
          />
        </Modal>
      ) : null}
    </span>
  );
}

/* DELETING A COMPANY: the owner only (the server refuses anyone else, and
   only the owned list shows the button). The owner types "delete" and
   presses Delete company; teams.destroy removes the company for everybody
   and its space after it, keeping every row in the graveyard for 30 days. */
function DeleteCompany({ team, onToast }) {
  const { Modal } = DS;
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const here = React.useRef(null);
  const match = typed.trim().toLowerCase() === 'delete';
  const close = () => { if (busy) return; setOpen(false); setTyped(''); };
  const go = () => {
    if (!match || busy) return;
    setBusy(true);
    teamsApi().destroy(team.id).then(() => {
      setBusy(false); setOpen(false); setTyped('');
      if (db().space && db().space() === team.id && db().setSpace) db().setSpace('');
      onToast({ tone: 'neutral', message: team.name + ' deleted' });
    }, (e) => { setBusy(false); onToast({ tone: 'danger', message: e.message }); });
  };
  const above = (node) => {
    const host = here.current && here.current.closest('[data-part="window"]');
    return host && window.ReactDOM && window.ReactDOM.createPortal ? window.ReactDOM.createPortal(node, host) : node;
  };
  const others = Math.max(0, (team.members || 1) - 1);
  return (
    <span ref={here} style={{ display: 'inline-flex' }}>
      <Button size="sm" variant="secondary" iconLeft="trash-2" onClick={() => setOpen(true)}>Delete</Button>
      {open ? above(
        <Modal
          open
          width={460}
          title={'Delete ' + team.name + '?'}
          description={'This deletes ' + team.name + ' and everything in its space: its clients, projects, time, invoices, details and branding.'
            + (others ? ' ' + (others === 1 ? 'The other person in it loses' : 'The ' + others + ' other people in it lose') + ' access straight away and are told by email.' : '')
            + ' Your personal space and your other companies are not affected.'}
          onClose={close}
          footer={(
            <React.Fragment>
              <Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
              <Button tone="danger" iconLeft="trash-2" disabled={!match || busy} onClick={go}>{busy ? 'Deleting…' : 'Delete company'}</Button>
            </React.Fragment>
          )}
        >
          <Input
            id={'delete-' + team.id}
            label="Type delete to confirm"
            placeholder="delete"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
          />
        </Modal>
      ) : null}
    </span>
  );
}

/* The company's people: members, open invitations, inviting, leaving. */
function CompanyPeople({ onToast }) {
  const team = db().team;
  const teamId = team && team.id;
  const data = useMembers(teamId);
  const [email, setEmail] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  if (!teamId) return null;
  if (!data) return <Card padding="lg"><span style={small}>Loading the people…</span></Card>;
  const me = data.me.role;
  const manage = me === 'owner' || me === 'admin';
  const used = data.members.length + data.invites.length;
  const fail = (e) => onToast({ tone: 'danger', message: e.message });
  const invite = () => {
    const to = email.trim();
    if (!to) return;
    setBusy(true);
    teamsApi().invite(teamId, to).then(() => {
      setBusy(false); setEmail('');
      onToast({ tone: 'success', message: 'Invitation sent to ' + to });
    }, (e) => { setBusy(false); fail(e); });
  };
  const myId = db().auth && db().auth.userId ? db().auth.userId() : '';
  return (
    <Card padding="lg">
      <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', margin: '0 0 4px' }}>People</h2>
      <span style={small}>{data.members.length} of {MAX}{data.invites.length ? ' · ' + data.invites.length + ' invited' : ''}</span>

      {!data.team.active ? (
        <Alert tone="warning" title="This company's plan has ended" style={{ marginTop: 16 }}>
          Everything in the company's space is still here to read and export. It takes changes again once its owner renews the Company plan.
        </Alert>
      ) : null}

      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column' }}>
        {data.members.map((m, i) => (
          <div key={m.id} style={{ ...row, padding: '10px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
            <Face person={m} size={32} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ ...title, display: 'block' }}>{m.name}{m.id === myId ? ' (you)' : ''}</span>
              <span style={small}>{m.email}</span>
            </div>
            {me === 'owner' && m.role !== 'owner' ? (
              <Select id={'tm-role-' + m.id} size="sm" value={m.role} onChange={(e) => teamsApi().setRole(teamId, m.id, e.target.value).catch(fail)}
                options={[{ value: 'admin', label: 'Admin' }, { value: 'member', label: 'Member' }]} />
            ) : <Badge tone={m.role === 'owner' ? 'success' : 'neutral'}>{ROLE_LABEL[m.role]}</Badge>}
            {manage && m.role !== 'owner' && m.id !== myId && (me === 'owner' || m.role === 'member') ? (
              <Button size="sm" variant="ghost" iconLeft="user-minus" onClick={() => teamsApi().remove(teamId, m.id).then(() => onToast({ tone: 'neutral', message: m.name + ' removed from the company' }), fail)}>Remove</Button>
            ) : null}
          </div>
        ))}
        {data.invites.map((i) => (
          <div key={i.id} style={{ ...row, padding: '10px 0', borderTop: '1px solid var(--border-hairline)' }}>
            <Face person={{ email: i.email }} size={32} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{ ...title, display: 'block' }}>{i.email}</span>
              <span style={small}>Invited by {i.by} on {dateOf(i.at)}</span>
            </div>
            <Badge tone="warning">Invited</Badge>
            {manage ? <Button size="sm" variant="ghost" onClick={() => teamsApi().revoke(i.id).catch(fail)}>Cancel invite</Button> : null}
          </div>
        ))}
      </div>

      {manage && data.team.active ? (
        <div style={{ marginTop: 16 }}>
          <Divider />
          {/* The label above and the hint below the pair, so the field and the
              button share one line and one height. */}
          <label htmlFor="tm-invite" style={{ display: 'block', marginTop: 16, marginBottom: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Invite by email</label>
          <div style={{ ...row, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
              <Input id="tm-invite" type="email" placeholder="name@studio.com" value={email}
                onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') invite(); }} />
            </div>
            <Button iconLeft="send" disabled={busy || used >= MAX || !email.trim()} onClick={invite}>{busy ? 'Sending…' : 'Send invite'}</Button>
          </div>
          <p style={{ margin: '6px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {used >= MAX ? 'The company is full. Remove someone or cancel an invitation to invite another.' : (MAX - used) + ' places left. Joining is free for them.'}
          </p>
        </div>
      ) : null}

      {me !== 'owner' ? (
        <div style={{ marginTop: 16 }}>
          <LeaveCompany team={{ id: teamId, name: data.team.name }} onToast={onToast} />
        </div>
      ) : null}
    </Card>
  );
}

function Invitations({ data, onToast }) {
  if (!data.invites.length) return null;
  return (
    <Card padding="lg">
      <h2 style={h2}>Invitations</h2>
      {data.invites.map((i) => (
        <div key={i.id} style={{ ...row, marginTop: 14, flexWrap: 'wrap' }}>
          <TeamMark name={i.team} size={30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...title, display: 'block' }}>{i.team}</span>
            <span style={small}>{i.by} invited you on {dateOf(i.at)}. Joining is free.</span>
          </div>
          <Button size="sm" onClick={() => teamsApi().respond(i.id, true).then((id) => {
            onToast({ tone: 'success', message: 'You joined ' + i.team });
            if (id && db().setSpace) db().setSpace(id);
          }, (e) => onToast({ tone: 'danger', message: e.message }))}>Accept</Button>
          <Button size="sm" variant="ghost" onClick={() => teamsApi().respond(i.id, false).catch((e) => onToast({ tone: 'danger', message: e.message }))}>Decline</Button>
        </div>
      ))}
    </Card>
  );
}

/* Settings → Plan, in the personal space only: the plan and its billing.
   Companies have nothing of billing about them. */
function PlanSettings({ onToast }) {
  const data = useTeams();
  const toast = onToast || (() => {});
  if (!db().online) {
    return (
      <Card padding="lg">
        <h2 style={h2}>Plan</h2>
        <p style={{ ...small, fontSize: 'var(--fs-body-md)', margin: '8px 0 0' }}>Plans need an account. Sign in to see yours.</p>
      </Card>
    );
  }
  if (!data) return <Card padding="lg"><span style={small}>Loading your plan…</span></Card>;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}><PlanCard data={data} onToast={toast} /></div>;
}

/* What Settings → Company adds under a company's details: a way to create
   another. Its people have their own tab, Settings → People. */
function CompanyExtras({ onToast }) {
  const data = useTeams();
  const toast = onToast || (() => {});
  if (!db().online || !data || !db().team) return null;
  const canCreate = data.canCreate !== undefined ? data.canCreate : (data.plan === 'team' && !data.owns);
  return canCreate ? <CreateTeam onToast={toast} another /> : null;
}

/* Settings → Company in the personal space: every company you are in, each
   a switch away, the invitations waiting, and a way to create one (or,
   without the plan, a pointer to it). A company's own details are seen
   from its own space; this only lists them. */
function CompanyList({ onToast, onPlan }) {
  const data = useTeams();
  const toast = onToast || (() => {});
  if (!db().online) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}>
        <Card padding="lg">
          <h2 style={h2}>Companies</h2>
          <p style={{ ...small, fontSize: 'var(--fs-body-md)', margin: '8px 0 0' }}>Companies need an account. Sign in to create one or to join one you were invited to.</p>
        </Card>
      </div>
    );
  }
  if (!data) return <Card padding="lg"><span style={small}>Loading your companies…</span></Card>;
  const teams = data.teams || [];
  const owned = teams.filter((t) => t.role === 'owner');
  const joined = teams.filter((t) => t.role !== 'owner');
  const canCreate = data.canCreate !== undefined ? data.canCreate : (data.plan === 'team' && !data.owns);
  const go = (id) => { if (db().setSpace) db().setSpace(id); };
  /* The companies you own, then the ones you joined (as an admin or a
     member), which can also be left from here. */
  const section = (heading, sub, list, leavable) => (
    <Card padding="lg">
      <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', margin: '0 0 4px' }}>{heading}</h2>
      <span style={small}>{sub}</span>
      <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column' }}>
        {list.map((t, i) => (
          <div key={t.id} style={{ ...row, flexWrap: 'wrap', padding: '12px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
            <TeamMark name={t.name} src={t.mark} size={36} />
            <div style={{ flex: '1 1 180px', minWidth: 0 }}>
              <span style={{ ...title, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
              <span style={small}>
                {t.members} {t.members === 1 ? 'person' : 'people'} · you are {String(ROLE_LABEL[t.role] || 'member').toLowerCase()}{t.active ? '' : ' · plan ended'}
              </span>
            </div>
            <span style={{ ...row, gap: 8, flex: '0 0 auto' }}>
              <Button size="sm" variant="secondary" iconLeft="arrow-right-left" onClick={() => go(t.id)}>Switch</Button>
              {leavable ? <LeaveCompany team={t} onToast={toast} variant="secondary" /> : null}
              {!leavable && t.role === 'owner' ? <DeleteCompany team={t} onToast={toast} /> : null}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}>
      {owned.length ? section('Your companies', 'The companies you own. Switch to one to see and change its details, branding and people, or delete it.', owned, false) : null}
      {joined.length ? section('Companies you have joined', 'Companies someone else owns that you are in. Switch to one to work in it, or leave it.', joined, true) : null}
      <Invitations data={data} onToast={toast} />
      {canCreate ? <CreateTeam onToast={toast} another={teams.length > 0} /> : data.plan !== 'team' ? (
        <Card padding="lg">
          <div style={{ ...row, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px', minWidth: 0 }}>
              <h2 style={h2}>{teams.length ? 'Run your own company' : 'Run a company on Involets'}</h2>
              <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
                A company has its own space, details, branding and people. It comes with the Company plan, $6 a month for every company you run.
              </p>
            </div>
            {onPlan ? <Button variant="secondary" iconLeft="building-2" onClick={onPlan}>See the plan</Button> : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------- project owner */

function OwnerSelect({ id, value, onChange, label, existing }) {
  const C = window.IVC;
  const people = db().people || [];
  if (!people.length || !C || !C.PickerField) return null;
  const me = myId();
  /* The desk's own picker, a face beside each name, as the contact and
     member pickers are; it was the browser's select. On a project that
     exists, a member sees the owner but cannot change it: desk.save keeps
     the stored owner for them, so a choice here would not be saved. */
  const locked = !!existing && (db().team && db().team.role) === 'member';
  return (
    <C.PickerField id={id} label={label || 'Owner'} value={value || ''} onChange={onChange} disabled={locked}
      hint={locked
        ? 'Only the company\u2019s owner or an admin can change who owns a project.'
        : 'The member this project belongs to. Everyone in the company can still track time on it.'}
      options={people.map((p) => ({
        value: p.id,
        label: p.name + (p.id === me ? ' (you)' : ''),
        meta: ROLE_LABEL[p.role] || '',
        lead: <Face person={p} size={20} />,
      }))} />
  );
}

/* A project's owner, small, for cards and rows. Nothing outside a team. */
function OwnerBadge({ owner, size }) {
  const people = db().people || [];
  if (!db().team || !owner) return null;
  const p = people.filter((m) => m.id === owner)[0];
  if (!p) return null;
  return (
    <span title={'Owner: ' + p.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <Face person={p} size={size || 18} />
      <span style={{ ...small, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
    </span>
  );
}

/* A project's owner as a face alone, for the tab of the project's folder.
   Nothing outside a company, or for a project nobody owns. */
function OwnerFace({ owner, size }) {
  const people = db().people || [];
  if (!db().team || !owner) return null;
  const p = people.filter((m) => m.id === owner)[0];
  /* a thin white ring at half strength, so the face lifts off the folder's tint behind it */
  return p ? <span title={'Owner: ' + p.name} style={{ display: 'inline-flex', borderRadius: '50%', boxShadow: '0 0 0 1px color-mix(in srgb, var(--p-white) 50%, transparent)' }}><Face person={p} size={size || 22} /></span> : null;
}

/* Who tracked an entry, in a team's space. */
function AuthorFace({ by, size }) {
  const people = db().people || [];
  if (!db().team || !by) return null;
  const p = people.filter((m) => m.id === by)[0];
  return p ? <span title={'Tracked by ' + p.name} style={{ display: 'inline-flex' }}><Face person={p} size={size || 18} /></span> : null;
}

function InactiveNote() {
  if (!db().team || !db().teamInactive) return null;
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 14px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
      <Icon name="lock" size={14} />
      <span>{db().team.name}'s plan has ended, so its space is read-only. Its owner can renew the Company plan in Settings → Plan.</span>
    </div>
  );
}

/* A picture cut to a centred square of `size` pixels, as a data URL: small
   enough to keep on the team's row and draw anywhere. */
function squareImage(file, size) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That picture could not be read. Try a PNG or JPEG.')); };
    img.src = url;
  });
}

/* ------------------------------------------------- the contact person ---
   In a company every member, admin and owner can be the contact an invoice
   names (October 2026). The default is the project's owner, else whoever is
   making it; the details are each person's own, from their personal space
   (desk.load's people, convex/lib/contact.ts), and the invoice keeps a copy
   so a sent one never changes. Outside a company there is no picker: the
   personal letterhead's own contact fields print as before. */
function contactById(id) {
  const p = (db().people || []).filter((x) => x.id === id)[0];
  if (!p) return null;
  return { id: p.id, name: p.name || '', title: p.title || '', email: p.email || '', phone: p.phone || '' };
}
function contactFor(projectId) {
  const IV = window.IV || {};
  const proj = IV.projectById ? IV.projectById(projectId) : null;
  const people = db().people || [];
  const owner = proj && proj.owner && people.some((x) => x.id === proj.owner) ? proj.owner : '';
  return contactById(owner || myId()) || (people[0] ? contactById(people[0].id) : null);
}
/* WHO AN INVOICE IS FOR, INSIDE THE COMPANY: its contact person, the copy it
   keeps. An invoice made before invoices named one has none stored, and
   shows its project's owner instead (the default every new invoice takes),
   for display only: nothing is written to it, so a sent invoice and its PDF
   stay as they went. Null outside a company, or with nobody to show. */
function invoicePerson(inv) {
  if (!db().team || !inv) return null;
  const people = db().people || [];
  if (inv.contact && inv.contact.id) {
    const p = people.filter((x) => x.id === inv.contact.id)[0];
    return { person: p || { id: inv.contact.id, name: inv.contact.name, email: inv.contact.email }, stored: true };
  }
  const IV = window.IV || {};
  let pid = inv.projectId;
  if (!pid) {
    /* by name only when exactly one project has it, as the store does */
    const named = (IV.projectsAll || IV.projects || []).filter((x) => x.name === inv.project);
    pid = named.length === 1 ? named[0].id : '';
  }
  const proj = pid ? (IV.projectsAll || IV.projects || []).filter((x) => x.id === pid)[0] : null;
  const p = proj && proj.owner ? people.filter((x) => x.id === proj.owner)[0] : null;
  return p ? { person: p, stored: false } : null;
}

/* That person as a face, for the invoice row: ringed in white like the
   owner on a folder, the name on hover. */
function InvoicePersonFace({ invoice, size }) {
  const who = invoicePerson(invoice);
  if (!who) return null;
  const name = who.person.name || who.person.email || '';
  return (
    <span title={(who.stored ? 'Contact person: ' : 'Project owner: ') + name}
      style={{ display: 'inline-flex', borderRadius: '50%', boxShadow: '0 0 0 1px color-mix(in srgb, var(--p-white) 50%, transparent)' }}>
      <Face person={who.person} size={size || 22} />
    </span>
  );
}

/* A project changing hands takes its drafts with it: every draft still
   naming the old owner names the new one. A draft where somebody else was
   picked on purpose, and every invoice already sent, keep theirs. */
function draftsFollowOwner(projectId, from, to) {
  const IV = window.IV || {};
  if (!db().team || !projectId || !to || from === to || !IV.setInvoiceContact) return 0;
  const c = contactById(to);
  if (!c) return 0;
  let n = 0;
  (IV.invoices || []).forEach((inv) => {
    if (inv.status !== 'draft' || inv.projectId !== projectId) return;
    if (!inv.contact || inv.contact.id !== from) return;
    IV.setInvoiceContact(inv.id, c);
    n += 1;
  });
  return n;
}

/* The two lines a contact prints: "Name · Designation" and "email · phone". */
function contactLines(c) {
  if (!c) return [];
  return [[c.name, c.title].filter(Boolean).join(' · '), [c.email, c.phone].filter(Boolean).join(' · ')].filter(Boolean);
}

/* The picker: every person in the company, with their face and designation,
   and under it exactly what the invoice will print. `value` is a contact
   ({id, name, title, email, phone}); a person no longer in the company still
   shows as the invoice has them. `readOnly` shows the printed lines alone. */
function ContactPicker({ id, value, onChange, readOnly, hint }) {
  const C = window.IVC;
  const people = db().people || [];
  if (!db().team) return null;
  const me = myId();
  const current = value && value.id ? value : null;
  const person = current ? people.filter((x) => x.id === current.id)[0] : null;
  const printed = contactLines(current);
  const options = people.map((x) => ({
    value: x.id,
    label: x.name + (x.id === me ? ' (you)' : ''),
    meta: x.title || ROLE_LABEL[x.role] || '',
    lead: <Face person={x} size={20} />,
  }));
  if (current && !person) options.unshift({ value: current.id, label: current.name + ' (no longer here)', meta: current.title || '' });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!readOnly && C && C.PickerField ? (
        <C.PickerField id={id || 'contact-pick'} aria-label="Contact person" value={current ? current.id : ''}
          options={options} onChange={(v) => { const c = contactById(v); if (c && onChange) onChange(c); }} />
      ) : null}
      {current ? (
        <div style={{ ...row, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
          <Face person={person || { name: current.name, email: current.email }} size={32} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...small, display: 'block', marginBottom: 2 }}>{readOnly ? 'Contact person on this invoice' : 'Prints under the company name'}</span>
            {printed.map((l, i) => (
              <span key={i} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: i ? 'var(--fs-body-sm)' : 'var(--fs-body-md)', fontWeight: i ? 'var(--fw-regular)' : 'var(--fw-medium)', color: i ? 'var(--text-secondary)' : 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l}</span>
            ))}
            {!current.title || !current.phone ? (
              <span style={{ ...small, display: 'block', marginTop: 4 }}>
                {current.id === me
                  ? 'Your designation and phone come from your personal space: Settings → Branding there.'
                  : 'Their designation and phone come from their own personal space.'}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
      {hint ? <span style={small}>{hint}</span> : null}
    </div>
  );
}

/* ------------------------------------------------- moving a project ---
   Asked before it happens, because it changes who can see the work. What
   moves is said in full: the time and the invoices go with the project, and
   the client is matched or copied. After it, one tap opens the space it went
   to. */
function MoveProjectDialog({ project, to, onClose, onToast }) {
  const { Modal } = DS;
  const IV = window.IV || {};
  const [busy, setBusy] = React.useState(false);
  const entries = (IV.entries || []).filter((e) => e.project === project.id);
  const invoices = (IV.invoices || []).filter((i) => i.projectId === project.id);
  const running = entries.some((e) => e.running);
  const into = to.id ? to.name : 'your personal space';
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const move = () => {
    setBusy(true);
    teamsApi().moveProject(project.id, to.id).then((out) => {
      setBusy(false);
      onClose();
      onToast({
        tone: 'success',
        message: project.name + ' moved to ' + (to.id ? to.name : 'Personal'),
        actionLabel: 'Open ' + (to.id ? to.name : 'Personal'),
        onAction: () => { if (db().setSpace) db().setSpace(to.id); },
      });
    }, (e) => { setBusy(false); onToast({ tone: 'danger', message: e.message }); });
  };
  return (
    <Modal
      open
      width={480}
      title={'Move ' + project.name + ' to ' + (to.id ? to.name : 'Personal') + '?'}
      description={to.id
        ? 'Everyone in ' + to.name + ' will see it and can change it, and it will be yours as its owner.'
        : 'It will be in your personal space, where only you can see it. Nobody in the company will see it after this.'}
      onClose={() => (busy ? null : onClose())}
      footer={(
        <React.Fragment>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button iconLeft="folder-input" disabled={busy || running} onClick={move}>{busy ? 'Moving…' : 'Move project'}</Button>
        </React.Fragment>
      )}
    >
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          ['clock', count(entries.length, 'time entry', 'time entries') + ' go with it'],
          ['file-text', invoices.length ? count(invoices.length, 'invoice', 'invoices') + ' go with it, numbers unchanged' : 'No invoices to move'],
          ['users', project.client ? 'Its client, ' + project.client + ', is matched to a client of the same name in ' + into + ', or copied there' : 'It has no client'],
        ].map(([ic, t]) => (
          <li key={ic} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
            <span style={{ display: 'inline-flex', marginTop: 1, color: 'var(--text-muted)' }}><Icon name={ic} size={16} /></span>{t}
          </li>
        ))}
      </ul>
      {running ? <Alert tone="warning" title="The timer is running on this project" style={{ marginTop: 14 }}>Stop it first, then move the project.</Alert> : null}
    </Modal>
  );
}

/* ------------------------------------------------------------ whose work
   In a team's space, Timesheet, Projects, Clients, Invoices and Reports show
   one member's work or everybody's. It is ONE choice for all of them, kept
   per team on this device; until somebody picks, it is you. 'All members'
   is stored as '*', so it is remembered rather than falling back to you.

   What "a member's" means, per screen:
     entries   the ones they tracked (e.by; a row made here a moment ago and
               not yet back from the server has no `by`, and is yours)
     projects  the ones they own, and any they have tracked time on; a
               project with no owner and no time yet shows for everyone, so
               a new one is never lost
     clients   the clients of those projects
     invoices  the ones billing any of their time, or on a project they own */
const MEMBER_KEY = 'involet.member.v1';
const memberSubs = new Set();
function readPicks() {
  try { return JSON.parse(localStorage.getItem(MEMBER_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function myId() { return db().auth && db().auth.userId ? db().auth.userId() : ''; }
/* The member whose work is on screen, or '' for everybody (and outside a
   team, where there is nobody else). */
function currentMember() {
  const team = db().team;
  const people = db().people || [];
  if (!team || people.length < 2) return '';
  const pick = readPicks()[team.id];
  if (pick === '*') return '';
  if (pick && people.some((p) => p.id === pick)) return pick;
  const me = myId();
  return people.some((p) => p.id === me) ? me : '';
}
function setMember(id) {
  const team = db().team;
  if (!team) return;
  const picks = readPicks();
  picks[team.id] = id || '*';
  try { localStorage.setItem(MEMBER_KEY, JSON.stringify(picks)); } catch (e) { /* private mode: this sitting only */ }
  memberSubs.forEach((fn) => fn());
}
function useMember() {
  const [, force] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => {
    memberSubs.add(force);
    const off = db().subscribe ? db().subscribe(force) : null;
    return () => { memberSubs.delete(force); if (off) off(); };
  }, []);
  const people = (db().team && db().people) || [];
  const member = currentMember();
  const person = member ? people.filter((p) => p.id === member)[0] : null;
  return { member, setMember, people, team: db().team || null, name: person ? person.name : '', isMe: !!member && member === myId(), shown: !!db().team && people.length > 1 };
}
function memberScope(member) {
  const IV = window.IV;
  if (!member || !IV) {
    const all = () => true;
    return { entry: all, project: all, client: all, invoice: all };
  }
  const entry = (e) => (e.by || myId()) === member;
  const mine = {};
  const touched = {};
  (IV.entries || []).forEach((e) => { if (e.project) { touched[e.project] = true; if (entry(e)) mine[e.project] = true; } });
  const project = (p) => !!p && (p.owner === member || !!mine[p.id] || (!p.owner && !touched[p.id]));
  const projects = (IV.projectsAll || IV.projects || []).filter(project);
  const clientIds = {};
  projects.forEach((p) => { if (p.clientId) clientIds[p.clientId] = true; });
  const projIds = {};
  projects.forEach((p) => { if (p.owner === member) projIds[p.id] = true; });
  const entryIds = {};
  (IV.entries || []).forEach((e) => { if (entry(e)) entryIds[e.id] = true; });
  const invoice = (i) => !!i && ((i.entryIds || []).some((id) => entryIds[id]) || !!projIds[i.projectId]);
  return { entry, project, client: (c) => !!c && !!clientIds[c.id], invoice };
}
/* The picker itself, the one Reports has had: All members, then each
   person. Nothing outside a team, or in a team of one. */
function MemberPicker({ width, id }) {
  const m = useMember();
  const C = window.IVC;
  const phone = window.usePhone ? window.usePhone() : false;
  if (!m.shown || !C || !C.PickerField) return null;
  const me = myId();
  const label = (x) => (x.id === me ? x.name + ' (you)' : x.name);
  /* On a phone, the phone's own picker: a native select laid over a pill
     that looks like the desk's. iOS answers it with its own wheel, which a
     thumb can always reach, where a drawn list depends on Safari not
     scrolling or resizing between the tap that opens it and the tap that
     chooses. */
  if (phone) {
    const cur = m.member ? m.people.filter((x) => x.id === m.member)[0] : null;
    return (
      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8, flex: '0 0 auto', maxWidth: '100%', height: 36, padding: '0 12px 0 14px', borderRadius: 999, background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)' }}>
        {cur ? <Face person={cur} size={20} /> : <AllFace size={20} />}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cur ? label(cur) : 'All members'}</span>
        <Icon name="chevron-down" size={16} color="var(--text-muted)" />
        <select id={id || 'member-pick'} aria-label="Whose work to show" value={m.member || '__all'} onChange={(e) => m.setMember(e.target.value === '__all' ? '' : e.target.value)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, fontSize: 16, minHeight: 0, border: 'none' }}>
          <option value="__all">All members ({m.people.length})</option>
          {m.people.map((x) => <option key={x.id} value={x.id}>{label(x)}</option>)}
        </select>
      </span>
    );
  }
  return (
    /* wider than it was by the face beside each name, and the list wider still */
    <span style={{ width: (width || 200) + 34, flex: '0 0 auto' }}>
      <C.PickerField id={id || 'member-pick'} size="sm" panelWidth={260} value={m.member || '__all'} onChange={(v) => m.setMember(v === '__all' ? '' : v)}
        options={[{ value: '__all', label: 'All members', meta: String(m.people.length), lead: <AllFace size={20} /> }].concat(m.people.map((x) => ({ value: x.id, label: label(x), lead: <Face person={x} size={20} /> })))} />
    </span>
  );
}

/* A screen with nothing for the member on show, in a team that does have
   some: said as that, with the way back to everybody, rather than the
   first-run invitation to make your first one. */
function MemberEmpty({ what, icon }) {
  const m = useMember();
  const ES = DS.EmptyState;
  return (
    <ES icon={icon || 'users'} tint="sky"
      title={m.isMe ? 'You have no ' + what + ' here yet' : 'No ' + what + ' for ' + (m.name || 'this member')}
      description={'Everybody in ' + ((m.team && m.team.name) || 'the company') + ' is under All members.'}
      action={<Button variant="secondary" iconLeft="users" onClick={() => m.setMember('')}>Show all members</Button>} />
  );
}

Object.assign(window.IVTEAM, {
  useTeams, useMembers, spaceItems, SpaceLabel, SpaceMenu, PlanSettings, CompanyHead, CompanyPeople, CompanyExtras, CompanyList, LeaveCompany, DeleteCompany, ContactPicker, contactFor, contactById, contactLines, invoicePerson, InvoicePersonFace, draftsFollowOwner, OwnerSelect, OwnerBadge, OwnerFace, AuthorFace, InactiveNote, Face,
  TeamMark, moveTargets, MoveProjectDialog, squareImage,
  useMember, MemberPicker, MemberEmpty, memberScope, currentMember, setMember,
  PRICE, MAX,
  Loader: () => null,
});
})();
