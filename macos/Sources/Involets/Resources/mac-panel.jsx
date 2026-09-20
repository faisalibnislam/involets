/* The panel, as a Mac draws it.
 *
 * WHAT WAS WRONG WITH THE OTHER ONE. Nothing, in Chrome. A toolbar popup is
 * a page that exists for four seconds: it cannot be moved, kept, resized or
 * looked at while you work, and it opens next to a row of other extensions
 * in a browser you may be signed into twice over. Given that, spending the
 * first and most valuable row on a wordmark, your name, your address and a
 * close button is exactly right — it says which of your two accounts this
 * popup is counting for, and gives you the only way out of a window with no
 * chrome of its own.
 *
 * On a Mac not one of those conditions holds. The app is yours, one account
 * is connected to it and the address is written in Settings; the close
 * button is a button for something Escape and a click anywhere else already
 * do. So the head was four answers to questions nobody was asking, in the
 * place where the eye lands first.
 *
 * What you open a menu bar timer to find out is: is it running, on what, and
 * for how long. That is what is in the head now, in the largest type on the
 * panel, and the whole of it is the control that stops it. Idle, the same
 * row says what today adds up to and offers to start the last thing you were
 * on — which is the commonest act of the day and used to take a hunt down
 * the list.
 *
 * WHAT IS NOT REDRAWN. The week strip and the day's rows are IVC.TimerPanel,
 * the desk's own, exactly as the extension mounts it. Everything about what
 * running MEANS is still background.js and nowhere else. This file is a
 * frame, and it is the only thing about this app that is not the extension.
 *
 * It is handed to popup.js through window.IVPANEL_VIEW — one seam, in one
 * place, with no effect in Chrome, which is cheaper than a second copy of
 * the wiring that would drift by Thursday.
 */
(function () {
  const DS = window.DaylineDesignSystem_8d2489;
  const { Button, IconButton, Icon, Duration } = DS;

  /* Minutes as the rest of the product writes them: "45m" under the hour,
     "2:17" over it. Duration does this already; this is for the one place
     that needs the string rather than the component. */
  const clock = (m) => {
    const mins = Math.max(0, Math.round(m || 0));
    return mins < 60 ? mins + 'm' : Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
  };

  /* ---------------------------------------------------------------- head */

  /* Running: the time, then what it is for, then Stop.
     Idle: today's total, then the way back to the last thing you did.

     The time is the biggest thing on the panel on purpose. Detached and left
     on a second screen — which this panel can now be — it is the only thing
     that has to be readable from two feet away. */
  function Head({ running, entry, project, todayMinutes, onStop, onStart, pinned, onPin }) {
    /* The running colour is --accent and nothing else. TimerPanel already
       paints the row on the clock with --accent-surface and writes its
       duration in --accent; a head in the project's own tint would have made
       one panel say "running" in two colours at once, a hand's width apart. */
    const paper = running ? 'var(--accent-surface)' : 'var(--surface-paper)';
    const edge = running ? 'var(--border-hairline)' : 'var(--border-hairline)';

    return (
      <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 8, padding: '14px 12px 13px 16px', background: paper, borderBottom: '1px solid ' + edge }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span className="iv-timer" style={{ fontFamily: 'var(--font-serif)', fontSize: 30, lineHeight: 1.05, letterSpacing: '-.02em', color: running ? 'var(--accent)' : 'var(--text-title)' }}>
              {running ? clock(entry ? entry.minutes : 0) : clock(todayMinutes)}

            </span>
            {running ? null : (
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>today</span>
            )}
          </div>
          <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {running
              ? (project ? project.name : 'A project') + (project && project.client ? ' · ' + project.client : '')
              : (project ? 'Last on ' + project.name : 'Nothing running')}
          </div>
        </div>

        {/* Keep it open. A popover closes the moment you look elsewhere,
            which is the one thing a panel you are watching must not do.
            Quiet, and beside the act rather than over it: it is the rarer
            of the two by a long way. */}
        <IconButton
          icon={pinned ? 'pin-off' : 'pin'}
          size="sm"
          variant="ghost"
          label={pinned ? 'Put the panel back in the menu bar' : 'Keep the panel open'}
          onClick={onPin}
          style={{ flex: '0 0 auto', opacity: 0.55 }}
        />

        {/* One button, and it is the act you came for. Round and filled while
            running, because a thing that is going should look like it can be
            stopped; quiet and outlined when it is not. */}
        {running ? (
          <button
            type="button"
            aria-label="Stop the timer"
            data-panel-stop
            onClick={onStop}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, flex: '0 0 auto', padding: 0, borderRadius: '50%', border: '1px solid var(--accent)', background: 'var(--accent)', color: '#FFFDF9', boxShadow: 'var(--shadow-xs)' }}
          >
            <Icon name="square" size={14} />
          </button>
        ) : project ? (
          <button
            type="button"
            aria-label={'Start ' + project.name}
            data-panel-start
            onClick={onStart}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, flex: '0 0 auto', padding: 0, borderRadius: '50%', border: '1px solid var(--border-subtle)', background: 'var(--surface-raised)', color: 'var(--text-title)', boxShadow: 'var(--shadow-xs)' }}
          >
            <Icon name="play" size={15} style={{ marginLeft: 2 }} />
          </button>
        ) : null}
      </div>
    );
  }

  /* ---------------------------------------------------------- the strips */

  /* THE QUESTION NOBODY WAS EVER ASKED.
   *
   * background.js has recorded the moment you went idle since the day it was
   * written; /api/timer/trim has been able to stop the clock at that moment
   * for just as long; and popup.js passes both the moment and the two
   * answers into the panel. The panel's props never listed them, so they
   * arrived and were dropped, and the question has never once been put. You
   * went to lunch, the clock ran, and nothing ever offered to take it off.
   *
   * It is a strip and not a notification on purpose. The extension's own
   * page promises "no notifications, no nudges, no prompts about idle time —
   * the one thing it will do is keep counting", and a Mac's Notification
   * Centre is not a reason to break a promise the product makes in writing.
   * So it waits here, where you will find it the next time you look. */
  function Away({ away, onKeep, onTrim }) {
    if (!away || !away.since) return null;
    const minutes = Math.max(1, Math.round((Date.now() - away.since) / 60000));
    const locked = away.kind === 'locked';
    /* The moment, not the length: "stop at 23m ago" is not a sentence, and
       the clock time is what you actually remember about leaving. */
    const left = new Date(away.since).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    return (
      <div style={{ flex: '0 0 auto', padding: '11px 14px 12px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
          <Icon name={locked ? 'lock' : 'clock-alert'} size={15} color="var(--ink-butter)" style={{ marginTop: 1 }} />
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-body)', textWrap: 'pretty' }}>
            The clock kept going while {locked ? 'your Mac was locked' : 'you were away'} — about {clock(minutes)}.
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 9, paddingLeft: 24 }}>
          <Button size="sm" variant="secondary" onClick={onKeep}>Keep it</Button>
          <Button size="sm" variant="ghost" onClick={onTrim}>Stop it at {left}</Button>
        </div>
      </div>
    );
  }

  function Saved({ saved, onUndo }) {
    if (!saved) return null;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '9px 12px 9px 14px', background: 'var(--paper-sage)', borderBottom: '1px solid var(--edge-sage)' }}>
        <Icon name="circle-check" size={15} color="var(--ink-sage)" />
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}>
          <Duration minutes={saved.minutes} size="sm" /> saved to {saved.name}
        </span>
        <Button size="sm" variant="ghost" onClick={onUndo}>Undo</Button>
      </div>
    );
  }

  function Offline({ running }) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '8px 14px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-secondary)' }}>
        <Icon name="cloud-off" size={12} />
        {running ? 'The clock keeps running. The entry syncs when you are back.' : 'Kept here, and sent the moment you are back.'}
      </div>
    );
  }

  /* ------------------------------------------------------- not connected */

  function Welcome({ onConnect, onOpenApp }) {
    return (
      <div style={{ padding: '26px 22px 24px', textAlign: 'center', background: 'var(--surface-paper)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, marginBottom: 13, borderRadius: 'var(--radius-md)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', transform: 'rotate(-4deg)' }}>
          <Icon name="clock" size={21} />
        </span>
        <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Connect this Mac</span>
        <span style={{ display: 'block', marginTop: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
          It tracks against the projects on your desk, so it needs to know whose desk it is. There is no password to type — connecting picks up the session you already have.
        </span>
        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <Button size="sm" fullWidth onClick={onConnect}>Connect</Button>
          <Button size="sm" variant="secondary" fullWidth onClick={() => onOpenApp && onOpenApp()}>Open Involets</Button>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------------- body */

  function MacPanel(props) {
    const IV = window.IV;
    const C = window.IVC;
    const EXT = window.IVEXT;
    const [sheet, setSheet] = React.useState(null);
    const [saved, setSaved] = React.useState(null);
    const [pinned, setPinned] = React.useState(false);

    const off = !!props.offline;
    const running = props.state === 'running';
    const today = props.today;

    /* Read at render, off the store popup.js has just filled, rather than
       held in state here: one entry runs at a time and the worker is the one
       that knows which. Anything this panel remembered would be a second
       opinion. */
    const entries = (IV && IV.entries) || [];
    const onClock = entries.filter((e) => e.running)[0] || null;
    const recent = onClock || entries[0] || null;
    const project = recent && IV.projectById ? IV.projectById(recent.project) : null;
    const todayMinutes = entries
      .filter((e) => !today || e.day === today)
      .reduce((a, e) => a + (e.minutes || 0), 0);

    /* Whether the panel is a window at the moment. Swift owns the fact; this
       asks once on mount and is told again whenever it changes. */
    React.useEffect(() => {
      window.__ivPinnedChanged = (v) => setPinned(!!v);
      if (window.__ivPanel && window.__ivPanel.pinned) {
        window.__ivPanel.pinned().then((v) => setPinned(!!v));
      }
      return () => { window.__ivPinnedChanged = null; };
    }, []);

    const stop = () => {
      if (onClock) {
        const p = IV.projectById ? IV.projectById(onClock.project) : null;
        setSaved({ minutes: onClock.minutes, project: onClock.project, what: onClock.description, name: (p && p.name) || 'that project' });
      }
      props.onState && props.onState('idle');
    };
    /* `entry` is the sitting being picked up -- see /api/timer/start. */
    const start = (id, description, entry) => {
      /* Starting something else while a timer runs writes the old one down
         first -- popup.js sends the stop -- so the strip says what was just
         saved, exactly as it does for a plain Stop. */
      if (onClock) {
        const p = IV.projectById ? IV.projectById(onClock.project) : null;
        setSaved({ minutes: onClock.minutes, project: onClock.project, what: onClock.description, name: (p && p.name) || 'that project' });
      } else {
        setSaved(null);
      }
      props.onStart && props.onStart(id, description || '', entry || null);
    };

    const undo = () => {
      const s = saved;
      setSaved(null);
      if (s) props.onUndo ? props.onUndo() : start(s.project, s.what);
    };

    /* The keyboard, which a browser popup never had.
     *
     * ⏎ starts or stops, N adds time, T opens the timesheet, ⌘Z takes the
     * last save back. They are plain keys rather than ⌘-keys because the
     * panel is the only thing on screen that can be typed into, and a
     * ⌘-key would have to be a menu item to be discoverable anyway — which
     * it also is, in the Timer menu. */
    React.useEffect(() => {
      const onKey = (e) => {
        if (e.defaultPrevented) return;
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
        if (e.metaKey && (e.key === 'z' || e.key === 'Z')) { if (saved) { e.preventDefault(); undo(); } return; }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          if (running) stop();
          else if (recent) start(recent.project, recent.description, recent.id);
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setSheet({ id: null, project: (recent && recent.project) || null, description: '', minutes: 0, billable: true });
        } else if (e.key === 't' || e.key === 'T') {
          e.preventDefault();
          props.onOpenApp && props.onOpenApp('time');
        }
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    });

    /* Swift asks for these by name — the Timer menu is the same four acts,
       so somebody who never opens the panel can still do them, and so they
       turn up in Help's menu search. Rewritten after every render rather
       than captured once: each one closes over what was true when it was
       made, and a Stop from a menu must stop what is running NOW. */
    React.useEffect(() => {
      window.__ivCommands = {
        toggle: () => (running ? stop() : (recent ? start(recent.project, recent.description, recent.id) : null)),
        add: () => setSheet({ id: null, project: (recent && recent.project) || null, description: '', minutes: 0, billable: true }),
        timesheet: () => props.onOpenApp && props.onOpenApp('time'),
        undo: () => (saved ? undo() : null),
      };
    });

    if (props.state === 'signedout') {
      return <Welcome onConnect={props.onConnect} onOpenApp={props.onOpenApp} />;
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: props.width || 380, background: 'var(--surface-paper)', overflow: 'hidden' }}>
        <Head
          running={running}
          entry={onClock}
          project={project}
          todayMinutes={todayMinutes}
          onStop={stop}
          onStart={() => recent && start(recent.project, recent.description, recent.id)}
          pinned={pinned}
          onPin={() => {
            if (!window.__ivPanel) return;
            window.__ivPanel.pin(!pinned);
            setPinned(!pinned);
          }}
        />

        <Away
          away={props.away}
          onKeep={() => props.onClearAway && props.onClearAway()}
          onTrim={() => props.onTrim && props.onTrim()}
        />
        <Saved saved={saved} onUndo={undo} />
        {off ? <Offline running={running} /> : null}

        {sheet && EXT && EXT.AddSheet ? (
          <EXT.AddSheet
            draft={sheet}
            onCancel={() => setSheet(null)}
            onSubmit={(v) => {
              if (v.mode === 'start') { setSheet(null); start(v.project, v.description); return; }
              if (IV) {
                if (v.id && IV.updateEntry) IV.updateEntry(v.id, { project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false });
                else if (IV.addEntry) IV.addEntry({ project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false, day: 'today' });
                if (IV.bump) IV.bump();
              }
              if (props.onSaveEntry) {
                props.onSaveEntry({
                  id: v.id || null, project: v.project, description: v.description,
                  minutes: v.minutes, billable: v.billable !== false,
                  day: (IV && IV.isoForDay) ? IV.isoForDay(today || 'today') : null,
                });
              }
              setSheet(null);
            }}
          />
        ) : null}

        {/* The desk's own panel, unchanged: the week strip, the day's rows,
            Add time and Open Timesheet along the foot. Somebody who uses
            Involets has already learnt this part. */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 14px 12px' }}>
          {C && C.TimerPanel ? (
            <C.TimerPanel
              today={today}
              running={running}
              minutes={onClock ? onClock.minutes : 0}
              project={recent ? recent.project : null}
              what={recent ? recent.description : ''}
              onToggle={() => (running ? stop() : (recent ? start(recent.project, recent.description, recent.id) : null))}
              onPick={(id) => setSheet({ mode: 'start', id: null, project: id || (recent && recent.project), description: '', minutes: 0, billable: true })}
              onResume={(entry) => start(entry.project, entry.description, entry.id)}
              onEdit={(row) => setSheet({
                id: row && row.target ? row.target.id : null,
                project: (row && row.target ? row.target.project : null) || (recent && recent.project),
                description: (row && row.target ? row.target.description : '') || '',
                minutes: row && row.target ? row.target.minutes : 0,
                billable: !(row && row.target) || row.target.billable !== false,
              })}
              onAdd={(pid) => setSheet({ id: null, project: pid || (recent && recent.project), description: '', minutes: 0, billable: true })}
              onDeleteEntry={(target) => {
                if (!target) return;
                if (IV && IV.removeEntry) IV.removeEntry(target.id);
                else if (IV && IV.deleteEntry) IV.deleteEntry(target.id);
                if (IV && IV.bump) IV.bump();
                if (props.onDeleteEntry) props.onDeleteEntry(target.id);
              }}
              onOpenTime={() => props.onOpenApp && props.onOpenApp('time')}
              onNewProject={() => props.onOpenApp && props.onOpenApp('projects')}
            />
          ) : (
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</span>
          )}
        </div>
      </div>
    );
  }

  window.IVPANEL_VIEW = MacPanel;
}());
