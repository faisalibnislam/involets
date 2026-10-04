/* Involets — teams, on the desk (window.IVTEAM).
 *
 * The Team plan (October 2026): a shared space for up to 30 people, $6 a
 * month or $60 a year for the whole team. The data side is convex/teams.ts
 * and convex/desk.ts; the sync side is IVDB.setSpace and IVDB.teams in
 * involets-backend.js. This file draws it:
 *
 *   spaceItems()   the menu-bar switcher: your own space, each team, any
 *                  invitation waiting, and the way to start or manage a team
 *   TeamSettings   Settings → Team: the plan, billing, the team's people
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

function TeamMark({ name, size, src }) {
  const s = size || 18;
  if (src) return <img src={src} alt="" width={s} height={s} style={{ display: 'block', width: s, height: s, flex: '0 0 auto', borderRadius: Math.round(s * 0.3), objectFit: 'cover' }} />;
  return (
    <span aria-hidden="true" style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: s, height: s, flex: '0 0 auto',
      borderRadius: Math.round(s * 0.3), background: 'var(--p-black)', color: 'var(--p-white)',
      fontFamily: 'var(--font-sans)', fontSize: Math.round(s * 0.56), fontWeight: 'var(--fw-medium)', lineHeight: 1,
    }}>{String(name || 'T').trim().charAt(0).toUpperCase()}</span>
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
        <span title="This team's plan has ended. Its space is read-only until its owner renews it." style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
          <Icon name="lock" size={12} />read-only
        </span>
      ) : null}
      <Icon name="chevrons-up-down" size={12} color="var(--text-faint)" />
    </span>
  );
}

/* The switcher's items, in IVC.MenuItems' shape. `onManage` opens
   Settings → Team; `onToast` reports an answered invitation. */
function spaceItems(data, { onManage, onToast }) {
  const D = db();
  const here = D.space ? D.space() : '';
  const go = (id) => { if (D.setSpace) D.setSpace(id); };
  const items = [{ heading: 'Spaces' }];
  items.push({ id: 'sp:me', label: 'Personal', icon: 'user', checked: !here, onSelect: () => go('') });
  ((data && data.teams) || []).forEach((t) => {
    items.push({
      id: 'sp:' + t.id, label: t.name, icon: 'users', checked: here === t.id,
      hint: t.active ? t.members + (t.members === 1 ? ' person' : ' people') : 'plan ended',
      onSelect: () => go(t.id),
    });
  });
  const invites = (data && data.invites) || [];
  if (invites.length) {
    items.push({ divider: true }, { heading: 'Invitations' });
    invites.forEach((i) => {
      items.push({
        id: 'inv:' + i.id, label: 'Join ' + i.team, icon: 'mail',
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
  if (can) items.push({ id: 'sp:new', label: data.owns ? 'New team…' : 'Create your team…', icon: 'plus', onSelect: onManage });
  if (plan === 'team' || inAny) items.push({ id: 'sp:manage', label: 'Manage teams…', icon: 'settings', onSelect: onManage });
  else items.push({ id: 'sp:up', label: 'Start a team…', icon: 'users', hint: '$6/mo', onSelect: onManage });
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
  const team = data.plan === 'team';
  const pay = (interval) => {
    setBusy(interval);
    db().billing.checkout(interval).then((url) => { window.location.href = url; }, (e) => {
      setBusy(null);
      onToast({ tone: e.code === 'billing-off' ? 'warning' : 'danger', message: e.code === 'billing-off'
        ? 'Card payments are not open yet. Write to support and we will set your team up.'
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
            <h2 style={h2}>{team ? 'Team' : 'Personal'}</h2>
            {team ? (data.source === 'stripe' && data.interval ? <Badge tone="success">{PRICE[data.interval]}</Badge> : null) : <Badge tone="neutral">Free</Badge>}
          </div>
          <p style={{ margin: '8px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', maxWidth: 520 }}>
            {team
              ? 'Shared team spaces, each for up to ' + MAX + ' people, on top of everything in Personal. One price, however many teams you run.'
              : 'Everything Involets does, for you on your own, free. Team adds a shared space where up to ' + MAX + ' people track time, run projects and invoice together.'}
          </p>
          {team && data.status && data.status !== 'active' && data.source === 'stripe' ? (
            <p style={{ ...small, margin: '8px 0 0', color: 'var(--ink-coral)' }}>Stripe reports this subscription as {data.status.replace('_', ' ')}. Update your card in billing to keep the team open.</p>
          ) : null}
          {team && data.renewsAt && data.source === 'stripe' ? <p style={{ ...small, margin: '8px 0 0' }}>Renews on {dateOf(data.renewsAt)}</p> : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: '0 0 auto' }}>
          {team ? (
            data.canManageBilling ? <Button variant="secondary" iconLeft="credit-card" disabled={!!busy} onClick={manage}>{busy === 'portal' ? 'Opening…' : 'Manage billing'}</Button> : null
          ) : (
            <React.Fragment>
              <Button iconLeft="users" disabled={!!busy} onClick={() => pay('month')}>{busy === 'month' ? 'Opening checkout…' : 'Upgrade: $6 a month'}</Button>
              <Button variant="secondary" disabled={!!busy} onClick={() => pay('year')}>{busy === 'year' ? 'Opening checkout…' : '$60 a year (2 months free)'}</Button>
            </React.Fragment>
          )}
        </div>
      </div>
      {!team ? (
        <ul style={{ margin: '18px 0 0', padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px 18px' }}>
          {['A shared team space', 'Up to ' + MAX + ' people, one price', 'Projects with an owner', 'Invoices from the whole team’s time', 'Roles: owner, admin, member', 'Your personal space stays your own'].map((t) => (
            <li key={t} style={{ ...row, gap: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)' }}>
              <Icon name="check" size={15} color="var(--status-paid)" />{t}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

/* `another`: a person who already runs a team starts with a button, and the
   name field opens from it, so the page leads with the teams they have. */
function CreateTeam({ onToast, another }) {
  const [name, setName] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [open, setOpen] = React.useState(!another);
  const make = () => {
    if (!name.trim()) return;
    setBusy(true);
    teamsApi().create(name.trim()).then((id) => {
      onToast({ tone: 'success', message: name.trim() + ' is ready. Invite your people below.' });
      setBusy(false); setName(''); if (another) setOpen(false);
      if (db().setSpace) db().setSpace(id);
    }, (e) => { setBusy(false); onToast({ tone: 'danger', message: e.message }); });
  };
  if (!open) {
    return (
      <Card padding="lg">
        <div style={{ ...row, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <h2 style={h2}>Another team</h2>
            <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>Each team has its own space, people and invoice numbering, on the same plan.</p>
          </div>
          <Button variant="secondary" iconLeft="plus" onClick={() => setOpen(true)}>Create another team</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card padding="lg">
      <h2 style={h2}>{another ? 'Create another team' : 'Create your team'}</h2>
      <p style={{ margin: '6px 0 16px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
        A team gets its own space: its own clients, projects, time and invoices, and its own invoice numbering. Your personal space stays as it is.
      </p>
      <div style={{ ...row, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}>
          <Input id="tm-name" label="Team name" placeholder="Northgate Studio" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') make(); }} />
        </div>
        <Button iconLeft="plus" disabled={busy || !name.trim()} onClick={make}>{busy ? 'Creating…' : 'Create team'}</Button>
      </div>
    </Card>
  );
}

const ROLE_LABEL = { owner: 'Owner', admin: 'Admin', member: 'Member' };

function TeamCard({ teamId, onToast }) {
  const data = useMembers(teamId);
  const [email, setEmail] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [rename, setRename] = React.useState(null);
  if (!data) return <Card padding="lg"><span style={small}>Loading the team…</span></Card>;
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
      <div style={{ ...row, flexWrap: 'wrap' }}>
        {manage ? (
          <label title="Change the team's picture" style={{ position: 'relative', display: 'inline-flex', flex: '0 0 auto', cursor: 'pointer' }}>
            <TeamMark name={data.team.name} src={data.team.mark} size={44} />
            <span aria-hidden="true" style={{ position: 'absolute', right: -4, bottom: -4, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: '50%', background: 'var(--p-white)', boxShadow: 'var(--shadow-sm)', color: 'var(--text-title)' }}><Icon name="camera" size={11} /></span>
            <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload a picture for the team" style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                e.target.value = '';
                if (!file || !/^image\//.test(file.type)) return;
                squareImage(file, 128).then((url) => teamsApi().setMark(teamId, url))
                  .then(() => onToast({ tone: 'success', message: 'Team picture changed' }), fail);
              }} />
          </label>
        ) : <TeamMark name={data.team.name} src={data.team.mark} size={44} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          {rename !== null ? (
            <div style={{ ...row, gap: 8 }}>
              <div style={{ flex: 1 }}><Input id="tm-rename" value={rename} onChange={(e) => setRename(e.target.value)} /></div>
              <Button size="sm" onClick={() => teamsApi().rename(teamId, rename).then(() => setRename(null), fail)}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setRename(null)}>Cancel</Button>
            </div>
          ) : (
            <React.Fragment>
              <h2 style={h2}>{data.team.name}</h2>
              <span style={small}>{data.members.length} of {MAX} people{data.invites.length ? ' · ' + data.invites.length + ' invited' : ''} · you are {ROLE_LABEL[me].toLowerCase()}</span>
            </React.Fragment>
          )}
        </div>
        {manage && rename === null && data.team.mark ? <Button size="sm" variant="ghost" onClick={() => teamsApi().setMark(teamId, null).then(() => onToast({ tone: 'neutral', message: 'Team picture removed' }), fail)}>Remove picture</Button> : null}
        {manage && rename === null ? <Button size="sm" variant="secondary" iconLeft="pencil" onClick={() => setRename(data.team.name)}>Rename</Button> : null}
      </div>

      {!data.team.active ? (
        <Alert tone="warning" title="This team's plan has ended" style={{ marginTop: 16 }}>
          Everything in the team's space is still here to read and export. It takes changes again once its owner renews the Team plan.
        </Alert>
      ) : null}

      <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column' }}>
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
              <Button size="sm" variant="ghost" iconLeft="user-minus" onClick={() => teamsApi().remove(teamId, m.id).then(() => onToast({ tone: 'neutral', message: m.name + ' removed from the team' }), fail)}>Remove</Button>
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
            {used >= MAX ? 'The team is full. Remove someone or cancel an invitation to invite another.' : (MAX - used) + ' places left. Joining is free for them.'}
          </p>
        </div>
      ) : null}

      {me !== 'owner' ? (
        <div style={{ marginTop: 16 }}>
          <Button size="sm" variant="ghost" iconLeft="log-out" onClick={() => teamsApi().leave(teamId).then(() => {
            if (db().space && db().space() === teamId && db().setSpace) db().setSpace('');
            onToast({ tone: 'neutral', message: 'You left ' + data.team.name });
          }, fail)}>Leave team</Button>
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

function TeamSettings({ onToast }) {
  const data = useTeams();
  const toast = onToast || (() => {});
  if (!db().online) {
    return (
      <Card padding="lg">
        <h2 style={h2}>Team</h2>
        <p style={{ ...small, fontSize: 'var(--fs-body-md)', margin: '8px 0 0' }}>Teams need an account. Sign in to start one or to join one you were invited to.</p>
      </Card>
    );
  }
  if (!data) return <Card padding="lg"><span style={small}>Loading your plan…</span></Card>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}>
      <PlanCard data={data} onToast={toast} />
      <Invitations data={data} onToast={toast} />
      {(data.canCreate !== undefined ? data.canCreate : (data.plan === 'team' && !data.owns)) && !data.owns ? <CreateTeam onToast={toast} /> : null}
      {data.teams.map((t) => <TeamCard key={t.id} teamId={t.id} onToast={toast} />)}
      {data.canCreate && data.owns ? <CreateTeam onToast={toast} another /> : null}
    </div>
  );
}

/* -------------------------------------------------------- project owner */

function OwnerSelect({ id, value, onChange, label }) {
  const people = db().people || [];
  if (!people.length) return null;
  return (
    <Select id={id} label={label || 'Owner'} value={value || ''} onChange={(e) => onChange(e.target.value)}
      hint="The member this project belongs to. Everyone in the team can still track time on it."
      options={people.map((p) => ({ value: p.id, label: p.name }))} />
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
      <span>{db().team.name}'s plan has ended, so its space is read-only. Its owner can renew it in Settings → Team.</span>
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
        : 'It will be in your personal space, where only you can see it. Nobody in the team will see it after this.'}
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
        <Icon name="users" size={15} color="var(--text-muted)" />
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
    <span style={{ width: width || 200, flex: '0 0 auto' }}>
      <C.PickerField id={id || 'member-pick'} size="sm" value={m.member || '__all'} onChange={(v) => m.setMember(v === '__all' ? '' : v)}
        options={[{ value: '__all', label: 'All members', meta: String(m.people.length) }].concat(m.people.map((x) => ({ value: x.id, label: label(x) })))} />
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
      description={'Everybody in ' + ((m.team && m.team.name) || 'the team') + ' is under All members.'}
      action={<Button variant="secondary" iconLeft="users" onClick={() => m.setMember('')}>Show all members</Button>} />
  );
}

Object.assign(window.IVTEAM, {
  useTeams, useMembers, spaceItems, SpaceLabel, SpaceMenu, TeamSettings, OwnerSelect, OwnerBadge, AuthorFace, InactiveNote, Face,
  TeamMark, moveTargets, MoveProjectDialog, squareImage,
  useMember, MemberPicker, MemberEmpty, memberScope, currentMember, setMember,
  PRICE, MAX,
  Loader: () => null,
});
})();
