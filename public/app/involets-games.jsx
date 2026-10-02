/* Involets — Three games for the store — window.IVGAMES.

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


/* ===== games.jsx =====
   Three games for the store, in a category of their own.

   They are the one place in Involets where the interface may be playful with
   its own materials — plastic, cards, pixels — but they still obey the app's
   type, spacing and depth. A game here is a small program on a desk, not a
   different product.

   Each is deliberately complete rather than a demo: Klondike deals, moves and
   wins; Minesweeper floods, flags and loses honestly; Receipt Rush keeps the
   thirty-second rule the break-time version established. Best scores persist
   with the app's own data, so a game remembers you between visits. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Button, IconButton, Card, Icon, Badge, SegmentedControl } = DS;

const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };

function Head({ title, sub, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
      <span style={{ flex: '1 1 200px', minWidth: 0 }}>
        <span style={Object.assign({ display: 'block', marginBottom: 3 }, label)}>{sub}</span>
        <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{title}</span>
      </span>
      {right}
    </div>
  );
}

/* A scoreboard cell: the same shape in all three games, so a score reads the
   same way whichever one you are in. */
function Stat({ k, v, tint }) {
  return (
    <span style={{ minWidth: 78, padding: '8px 12px', borderRadius: 'var(--radius-md)', background: 'var(--paper-' + (tint || 'cream') + ')', border: '1px solid rgb(var(--shadow-ink) / .08)' }}>
      <span style={Object.assign({ display: 'block' }, label)}>{k}</span>
      <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{v}</span>
    </span>
  );
}

/* ==================== Solitaire ====================
   Klondike, one card turned, unlimited passes. Selection is two clicks rather
   than a drag: a drag inside a scrolling window fights the window manager,
   and clicking is what a small screen wants anyway. */

const SUITS = [
  { id: 'S', glyph: '\u2660', red: false },
  { id: 'H', glyph: '\u2665', red: true },
  { id: 'D', glyph: '\u2666', red: true },
  { id: 'C', glyph: '\u2663', red: false },
];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function freshDeck() {
  const cards = [];
  SUITS.forEach((s) => RANKS.forEach((r, i) => cards.push({ id: s.id + r, suit: s.id, red: s.red, glyph: s.glyph, rank: r, v: i + 1, up: false })));
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = cards[i]; cards[i] = cards[j]; cards[j] = t;
  }
  return cards;
}

function deal() {
  const d = freshDeck();
  const tableau = [];
  for (let col = 0; col < 7; col++) {
    const pile = [];
    for (let n = 0; n <= col; n++) {
      const c = d.pop();
      c.up = n === col;
      pile.push(c);
    }
    tableau.push(pile);
  }
  return { tableau: tableau, stock: d, waste: [], foundations: { S: [], H: [], D: [], C: [] }, moves: 0 };
}

function Playing({ card, small }) {
  const w = small ? 44 : 52, h = small ? 62 : 72;
  if (!card) return <span style={{ display: 'block', width: w, height: h }} />;
  if (!card.up) {
    return (
      <span style={{ display: 'block', width: w, height: h, borderRadius: 6, background: 'linear-gradient(150deg, #6E77C8 0%, #4F5CB2 60%, #3D4796 100%)', border: '1px solid rgb(var(--shadow-ink) / .22)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .28), var(--shadow-xs)' }}>
        <span style={{ display: 'block', margin: 5, height: 'calc(100% - 10px)', borderRadius: 3, border: '1px dashed rgb(255 255 255 / .34)' }} />
      </span>
    );
  }
  const ink = card.red ? '#A6342C' : '#211E19';
  return (
    <span style={{ display: 'block', position: 'relative', width: w, height: h, borderRadius: 6, background: '#FFFDF9', border: '1px solid rgb(var(--shadow-ink) / .18)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .9), var(--shadow-xs)' }}>
      <span style={{ position: 'absolute', left: 5, top: 3, fontFamily: 'var(--font-sans)', fontSize: small ? 12 : 13, fontWeight: 'var(--fw-semibold)', lineHeight: 1.1, color: ink }}>{card.rank}</span>
      <span style={{ position: 'absolute', left: 5, top: small ? 17 : 19, fontSize: small ? 11 : 12, lineHeight: 1, color: ink }}>{card.glyph}</span>
      <span style={{ position: 'absolute', right: 5, bottom: 4, fontSize: small ? 17 : 20, lineHeight: 1, color: ink, opacity: 0.9 }}>{card.glyph}</span>
    </span>
  );
}

function Slot({ children, onClick, on, label: aria }) {
  return (
    <button
      type="button"
      aria-label={aria}
      onClick={onClick}
      style={{
        display: 'block', padding: 2, border: '1px solid ' + (on ? 'var(--accent)' : 'transparent'),
        borderRadius: 8, background: 'transparent', cursor: 'pointer',
        boxShadow: on ? 'var(--ring)' : 'none',
      }}
    >
      {children}
    </button>
  );
}

function EmptySlot({ glyph }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 72, borderRadius: 6, border: '1px dashed rgb(var(--shadow-ink) / .20)', background: 'rgb(var(--shadow-ink) / .03)', color: 'var(--text-faint)', fontSize: 18 }}>
      {glyph || ''}
    </span>
  );
}

function Solitaire({ data, onSave }) {
  const [g, setG] = React.useState(deal);
  const [sel, setSel] = React.useState(null);   /* {from:'waste'|'t',col,index} */
  const [won, setWon] = React.useState(false);
  const best = (data && data.bestMoves) || null;

  const commit = (next) => {
    next.moves = g.moves + 1;
    setG(next);
    setSel(null);
    const done = ['S', 'H', 'D', 'C'].every((s) => next.foundations[s].length === 13);
    if (done && !won) {
      setWon(true);
      if (!best || next.moves < best) onSave(Object.assign({}, data, { bestMoves: next.moves, wins: ((data && data.wins) || 0) + 1 }));
      else onSave(Object.assign({}, data, { wins: ((data && data.wins) || 0) + 1 }));
    }
  };
  const clone = () => ({
    tableau: g.tableau.map((p) => p.slice()),
    stock: g.stock.slice(),
    waste: g.waste.slice(),
    foundations: { S: g.foundations.S.slice(), H: g.foundations.H.slice(), D: g.foundations.D.slice(), C: g.foundations.C.slice() },
    moves: g.moves,
  });

  const draw = () => {
    const n = clone();
    if (!n.stock.length) {
      n.stock = n.waste.reverse().map((c) => Object.assign({}, c, { up: false }));
      n.waste = [];
    } else {
      const c = n.stock.pop();
      c.up = true;
      n.waste.push(c);
    }
    commit(n);
  };

  const canStack = (card, onto) => {
    if (!onto) return card.rank === 'K';
    return onto.up && onto.red !== card.red && onto.v === card.v + 1;
  };
  const canFound = (card) => {
    const f = g.foundations[card.suit];
    return f.length ? f[f.length - 1].v === card.v - 1 : card.v === 1;
  };

  const take = () => {
    if (!sel) return null;
    if (sel.from === 'waste') return g.waste.length ? [g.waste[g.waste.length - 1]] : null;
    const pile = g.tableau[sel.col];
    return pile.slice(sel.index);
  };

  const toFoundation = () => {
    const run = take();
    if (!run || run.length !== 1 || !canFound(run[0])) return false;
    const n = clone();
    if (sel.from === 'waste') n.waste.pop(); else n.tableau[sel.col] = n.tableau[sel.col].slice(0, sel.index);
    n.foundations[run[0].suit] = n.foundations[run[0].suit].concat([run[0]]);
    const src = sel.from === 't' ? n.tableau[sel.col] : null;
    if (src && src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
    commit(n);
    return true;
  };

  const toColumn = (col) => {
    const run = take();
    if (!run || !run.length) { setSel(null); return; }
    const dest = g.tableau[col];
    if (!canStack(run[0], dest[dest.length - 1])) { setSel(null); return; }
    const n = clone();
    if (sel.from === 'waste') n.waste.pop(); else n.tableau[sel.col] = n.tableau[sel.col].slice(0, sel.index);
    n.tableau[col] = n.tableau[col].concat(run);
    const src = sel.from === 't' ? n.tableau[sel.col] : null;
    if (src && src.length && !src[src.length - 1].up) src[src.length - 1].up = true;
    commit(n);
  };

  const pickTableau = (col, index) => {
    const card = g.tableau[col][index];
    if (!card.up) return;
    if (sel && sel.from === 't' && sel.col === col && sel.index === index) { setSel(null); return; }
    if (sel) { toColumn(col); return; }
    setSel({ from: 't', col: col, index: index });
  };

  const restart = () => { setG(deal()); setSel(null); setWon(false); };

  return (
    <window.IVS.Scroll width={860}>
      <Head
        sub="Klondike · one card turned"
        title="Solitaire"
        right={
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <Stat k="Moves" v={g.moves} tint="cream" />
            <Stat k="Best" v={best || 'None'} tint="sage" />
            <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={restart}>New deal</Button>
          </span>
        }
      />

      {won ? (
        <Card padding="md" tint="sage" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Icon name="party-popper" size={20} />
            <span style={{ flex: '1 1 200px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'currentColor' }}>
              Out in {g.moves} moves.
            </span>
            <Button size="sm" onClick={restart}>Deal again</Button>
          </div>
        </Card>
      ) : null}

      {/* stock, waste, foundations */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
        <Slot label="Draw a card" onClick={draw}>
          {g.stock.length ? <Playing card={{ up: false }} /> : <EmptySlot glyph={'\u21bb'} />}
        </Slot>
        <Slot label="Waste" on={sel && sel.from === 'waste'} onClick={() => { if (!g.waste.length) return; if (sel && sel.from === 'waste') { if (!toFoundation()) setSel(null); } else setSel({ from: 'waste' }); }}>
          {g.waste.length ? <Playing card={g.waste[g.waste.length - 1]} /> : <EmptySlot />}
        </Slot>
        <span style={{ width: 18 }} />
        {SUITS.map((s) => {
          const f = g.foundations[s.id];
          return (
            <Slot key={s.id} label={'Foundation ' + s.id} onClick={() => { if (sel) toFoundation(); }}>
              {f.length ? <Playing card={f[f.length - 1]} /> : <EmptySlot glyph={s.glyph} />}
            </Slot>
          );
        })}
      </div>

      {/* the seven piles */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
        {g.tableau.map((pile, col) => (
          <div key={col} style={{ minWidth: 56 }}>
            {pile.length === 0 ? (
              <Slot label={'Pile ' + (col + 1)} onClick={() => { if (sel) toColumn(col); }}>
                <EmptySlot glyph="K" />
              </Slot>
            ) : (
              <div style={{ position: 'relative', paddingBottom: 8 }}>
                {pile.map((c, i) => (
                  <div key={c.id} style={{ marginTop: i ? (c.up ? -46 : -54) : 0, position: 'relative', zIndex: i }}>
                    <Slot
                      label={c.up ? c.rank + ' of ' + c.suit : 'Face-down card'}
                      on={sel && sel.from === 't' && sel.col === col && sel.index === i}
                      onClick={() => pickTableau(col, i)}
                    >
                      <Playing card={c} />
                    </Slot>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <p style={{ marginTop: 20, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
        Click a card, then click where it should go. Click a selected card again to send it to a foundation.
      </p>
    </window.IVS.Scroll>
  );
}

function SolitaireWidget({ data }) {
  const wins = (data && data.wins) || 0;
  const best = (data && data.bestMoves) || null;
  return (
    <div>
      <div style={label}>Solitaire</div>
      <div style={{ marginTop: 4, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{wins} {wins === 1 ? 'win' : 'wins'}</div>
      <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{best ? 'Best ' + best + ' moves' : 'No win yet'}</div>
    </div>
  );
}

/* ==================== Minesweeper ==================== */

const LEVELS = {
  Small: { w: 9, h: 9, mines: 10 },
  Medium: { w: 12, h: 12, mines: 22 },
  Large: { w: 16, h: 14, mines: 40 },
};

function buildBoard(level) {
  const L = LEVELS[level];
  const cells = [];
  for (let i = 0; i < L.w * L.h; i++) cells.push({ mine: false, near: 0, open: false, flag: false });
  let placed = 0;
  while (placed < L.mines) {
    const i = Math.floor(Math.random() * cells.length);
    if (cells[i].mine) continue;
    cells[i].mine = true;
    placed += 1;
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= L.w || y >= L.h ? null : cells[y * L.w + x]);
  for (let y = 0; y < L.h; y++) {
    for (let x = 0; x < L.w; x++) {
      const c = at(x, y);
      if (c.mine) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = at(x + dx, y + dy); if (o && o.mine) n += 1; }
      c.near = n;
    }
  }
  return { cells: cells, w: L.w, h: L.h, mines: L.mines };
}

const NEAR_INK = ['', '#3B6E96', '#4C7749', '#A45C37', '#4F5CB2', '#A64D47', '#3B6E96', '#35312B', '#756E63'];

function Minesweeper({ data, onSave }) {
  const [level, setLevel] = React.useState('Small');
  const [b, setB] = React.useState(() => buildBoard('Small'));
  const [phase, setPhase] = React.useState('ready');   /* ready | playing | lost | won */
  const [secs, setSecs] = React.useState(0);
  const bests = (data && data.bests) || {};

  React.useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const restart = (lv) => {
    const next = lv || level;
    setLevel(next);
    setB(buildBoard(next));
    setPhase('ready');
    setSecs(0);
  };

  const flags = b.cells.filter((c) => c.flag).length;

  const finish = (state) => {
    setPhase(state);
    if (state === 'won') {
      const prev = bests[level];
      if (!prev || secs < prev) onSave(Object.assign({}, data, { bests: Object.assign({}, bests, { [level]: secs }) }));
    }
  };

  const open = (idx) => {
    if (phase === 'lost' || phase === 'won') return;
    const cells = b.cells.map((c) => Object.assign({}, c));
    const c = cells[idx];
    if (c.flag || c.open) return;
    if (phase === 'ready') setPhase('playing');
    if (c.mine) {
      cells.forEach((x) => { if (x.mine) x.open = true; });
      setB(Object.assign({}, b, { cells: cells }));
      finish('lost');
      return;
    }
    /* flood out from a blank, which is the whole pleasure of the game */
    const stack = [idx];
    while (stack.length) {
      const i = stack.pop();
      const cell = cells[i];
      if (cell.open || cell.flag) continue;
      cell.open = true;
      if (cell.near) continue;
      const x = i % b.w, y = Math.floor(i / b.w);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) continue;
        stack.push(ny * b.w + nx);
      }
    }
    setB(Object.assign({}, b, { cells: cells }));
    const safe = cells.filter((x) => !x.mine);
    if (safe.every((x) => x.open)) finish('won');
  };

  const flag = (idx, e) => {
    e.preventDefault();
    if (phase === 'lost' || phase === 'won') return;
    const cells = b.cells.map((c) => Object.assign({}, c));
    if (cells[idx].open) return;
    cells[idx].flag = !cells[idx].flag;
    setB(Object.assign({}, b, { cells: cells }));
  };

  const cell = (c, i) => {
    const shown = c.open;
    return (
      <button
        key={i}
        type="button"
        onClick={() => open(i)}
        onContextMenu={(e) => flag(i, e)}
        aria-label={shown ? (c.mine ? 'Mine' : c.near + ' near') : c.flag ? 'Flagged' : 'Hidden square'}
        style={{
          width: 30, height: 30, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '1px solid rgb(var(--shadow-ink) / ' + (shown ? '.07' : '.12') + ')',
          borderRadius: 5,
          background: shown ? (c.mine ? 'var(--paper-coral)' : 'var(--surface-sunken)') : 'var(--surface-card)',
          boxShadow: shown ? 'none' : 'inset 0 1px 0 rgb(255 255 255 / .8), var(--shadow-xs)',
          fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 'var(--fw-semibold)',
          fontVariantNumeric: 'tabular-nums',
          color: c.mine && shown ? 'var(--ink-coral)' : NEAR_INK[c.near] || 'var(--text-title)',
          cursor: phase === 'lost' || phase === 'won' ? 'default' : 'pointer',
        }}
      >
        {shown ? (c.mine ? <Icon name="bomb" size={15} /> : (c.near || '')) : c.flag ? <Icon name="flag" size={13} color="var(--status-overdue)" /> : ''}
      </button>
    );
  };

  return (
    <window.IVS.Scroll width={700}>
      <Head
        sub={b.mines + ' mines · right-click to flag'}
        title="Minesweeper"
        right={
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <Stat k="Flags" v={flags + '/' + b.mines} tint="butter" />
            <Stat k="Time" v={secs + 's'} tint="cream" />
            <Stat k="Best" v={bests[level] ? bests[level] + 's' : 'None'} tint="sage" />
          </span>
        }
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
        <SegmentedControl size="sm" value={level} onChange={(v) => restart(v)} options={['Small', 'Medium', 'Large']} />
        <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => restart()}>New board</Button>
        {phase === 'lost' ? <Badge tone="danger">Boom</Badge> : phase === 'won' ? <Badge tone="success">Cleared in {secs}s</Badge> : null}
      </div>

      <div style={{ display: 'inline-block', padding: 10, borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--shadow-press)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + b.w + ', 30px)', gap: 3 }}>
          {b.cells.map(cell)}
        </div>
      </div>
    </window.IVS.Scroll>
  );
}

function MinesweeperWidget({ data }) {
  const bests = (data && data.bests) || {};
  const has = Object.keys(bests);
  return (
    <div>
      <div style={label}>Minesweeper</div>
      <div style={{ marginTop: 4, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>
        {has.length ? bests[has[0]] + 's' : 'None'}
      </div>
      <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{has.length ? 'Best on ' + has[0].toLowerCase() : 'No board cleared yet'}</div>
    </div>
  );
}

/* ==================== Receipt Rush ====================
   The break-time game, given a window of its own. Same thirty seconds and the
   same single rule; the difference is that here you choose to open it. */

const REAL = ['TAXI \u00a318.40', 'PRINT \u00a342.00', 'COFFEE \u00a33.80', 'DOMAIN \u00a312.99', 'TRAIN \u00a356.10', 'PAPER \u00a39.25', 'STAMPS \u00a37.50'];
const JUNK = ['VOID', 'TORN', 'BLANK', 'COFFEE STAIN', 'ILLEGIBLE'];

function RushApp({ data, onSave }) {
  const [phase, setPhase] = React.useState('ready');
  const [score, setScore] = React.useState(0);
  const [left, setLeft] = React.useState(30);
  const [items, setItems] = React.useState([]);
  const [flash, setFlash] = React.useState(null);
  const best = (data && data.best) || 0;
  const seq = React.useRef(0);

  React.useEffect(() => {
    if (phase !== 'playing') return;
    const clock = setInterval(() => setLeft((s) => {
      if (s <= 1) { setPhase('over'); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(clock);
  }, [phase]);

  React.useEffect(() => {
    if (phase === 'over' && score > best) onSave(Object.assign({}, data, { best: score }));
  }, [phase]);

  React.useEffect(() => {
    if (phase !== 'playing') return;
    const spawn = setInterval(() => {
      seq.current += 1;
      const junk = Math.random() < 0.32;
      const dup = !junk && Math.random() < 0.22;
      setItems((prev) => {
        const text = junk ? JUNK[Math.floor(Math.random() * JUNK.length)]
          : dup && prev.length ? prev[Math.floor(Math.random() * prev.length)].text
          : REAL[Math.floor(Math.random() * REAL.length)];
        const seen = prev.some((p) => p.text === text && !p.junk);
        return prev.concat([{
          key: 'r' + seq.current,
          text: text,
          junk: junk,
          dup: !junk && seen,
          x: 6 + Math.random() * 74,
          y: 100,
          spin: -8 + Math.random() * 16,
          speed: 0.55 + Math.random() * 0.5,
        }]).slice(-14);
      });
    }, 520);
    return () => clearInterval(spawn);
  }, [phase]);

  React.useEffect(() => {
    if (phase !== 'playing') return;
    let raf;
    const step = () => {
      setItems((prev) => prev.map((it) => Object.assign({}, it, { y: it.y - it.speed })).filter((it) => it.y > -18));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const grab = (it) => {
    setItems((prev) => prev.filter((x) => x.key !== it.key));
    const good = !it.junk && !it.dup;
    setScore((s) => Math.max(0, s + (good ? 10 : -5)));
    setFlash({ good: good, at: Date.now() });
    setTimeout(() => setFlash(null), 320);
  };

  const start = () => { setScore(0); setLeft(30); setItems([]); setPhase('playing'); };

  return (
    <window.IVS.Scroll width={760}>
      <Head
        sub="Thirty seconds · catch the real ones"
        title="Receipt Rush"
        right={
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <Stat k="Score" v={score} tint="lavender" />
            <Stat k="Left" v={left + 's'} tint="cream" />
            <Stat k="Best" v={best || 'None'} tint="sage" />
          </span>
        }
      />

      <div style={{
        position: 'relative', height: 340, borderRadius: 'var(--radius-lg)', overflow: 'hidden',
        background: 'var(--paper-lavender)', border: '1px solid rgb(var(--shadow-ink) / .10)',
        boxShadow: 'var(--shadow-press)',
      }}>
        <span className="iv-grain" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />

        {phase === 'playing' ? items.map((it) => (
          <button
            key={it.key}
            type="button"
            onClick={() => grab(it)}
            style={{
              position: 'absolute', left: it.x + '%', top: it.y + '%',
              transform: 'rotate(' + it.spin + 'deg)',
              padding: '7px 10px', border: '1px solid rgb(var(--shadow-ink) / .16)', borderRadius: 4,
              background: it.junk ? 'var(--paper-coral)' : '#FFFDF9',
              color: it.junk ? 'var(--ink-coral)' : 'var(--text-title)',
              fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)',
              letterSpacing: '.02em', whiteSpace: 'nowrap', cursor: 'pointer',
              boxShadow: 'var(--shadow-xs)',
            }}
          >
            {it.text}
          </button>
        )) : null}

        {phase !== 'playing' ? (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', padding: 24 }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--ink-lavender)' }}>
              {phase === 'ready' ? 'Catch the receipts' : 'Time. ' + score + ' points.'}
            </span>
            <span style={{ maxWidth: 320, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {phase === 'ready'
                ? 'Real receipts are worth ten. Duplicates and rubbish cost you five. That is the whole game.'
                : score > best ? 'A new best.' : best ? 'Your best is ' + best + '.' : ''}
            </span>
            <Button size="md" iconLeft={phase === 'ready' ? 'play' : 'rotate-ccw'} onClick={start}>
              {phase === 'ready' ? 'Start' : 'Again'}
            </Button>
          </div>
        ) : null}

        {flash ? (
          <span style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: flash.good ? 'rgb(110 181 133 / .16)' : 'rgb(228 121 111 / .18)' }} />
        ) : null}
      </div>
    </window.IVS.Scroll>
  );
}

function RushWidget({ data }) {
  const best = (data && data.best) || 0;
  return (
    <div>
      <div style={label}>Receipt Rush</div>
      <div style={{ marginTop: 4, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{best || 'None'}</div>
      <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{best ? 'Best score' : 'Not played yet'}</div>
    </div>
  );
}

/* ---------- catalog ---------- */

function BreakPrompt({ dur, onPlay, onDismiss }) {
  const [go, setGo] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setGo(true), 40);
    /* it withdraws on its own: an offer nobody answered is a no */
    const away = setTimeout(onDismiss, 12000);
    return () => { clearTimeout(t); clearTimeout(away); };
  }, []);
  return (
    <div style={{
      position: 'absolute', right: 22, bottom: 118, zIndex: 560, width: 268,
      padding: 16, borderRadius: 'var(--radius-card)',
      background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)',
      boxShadow: 'var(--highlight-soft), var(--shadow-float)',
      opacity: go ? 1 : 0, transform: 'translateY(' + (go ? 0 : 8) + 'px)',
      transition: 'opacity var(--dur-base) var(--ease-standard), transform var(--dur-base) var(--ease-out-soft)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 'var(--radius-sm)', background: 'var(--paper-butter)', color: 'var(--ink-butter)' }}>
          <Icon name="gamepad-2" size={15} />
        </span>
        <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Taking a break?</span>
      </div>
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
        {dur ? 'That was ' + dur + '. ' : ''}Thirty seconds of Receipt Rush, if you want it.
      </p>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <Button size="sm" onClick={onPlay}>Play</Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>Not now</Button>
      </div>
    </div>
  );
}

/* Thirty seconds. Receipts are worth catching, rubbish is not — the whole
   game is one judgement made repeatedly under mild time pressure, which is
   all a break needs to be. */
const RUSH_GOOD = [['receipt-text', 'coffee', 9], ['file-text', 'invoice', 12], ['banknote', 'cash', 20]];
const RUSH_BAD = [['trash-2', 'rubbish'], ['cloud-rain', 'wet'], ['bug', 'bug']];

function ReceiptRush({ onClose }) {
  const [left, setLeft] = React.useState(30);
  const [score, setScore] = React.useState(0);
  const [best, setBest] = React.useState(() => Number(window.localStorage.getItem('involet.rush.best') || 0));
  const [items, setItems] = React.useState([]);
  const [over, setOver] = React.useState(false);
  const seq = React.useRef(0);

  React.useEffect(() => {
    if (over) return undefined;
    const t = setInterval(() => setLeft((n) => (n <= 1 ? 0 : n - 1)), 1000);
    return () => clearInterval(t);
  }, [over]);

  React.useEffect(() => {
    if (left === 0 && !over) {
      setOver(true);
      if (score > best) { setBest(score); try { window.localStorage.setItem('involet.rush.best', String(score)); } catch (e) {} }
    }
  }, [left]);

  React.useEffect(() => {
    if (over) return undefined;
    const drop = setInterval(() => {
      const bad = Math.random() < 0.32;
      const pick = bad ? RUSH_BAD[Math.floor(Math.random() * RUSH_BAD.length)] : RUSH_GOOD[Math.floor(Math.random() * RUSH_GOOD.length)];
      const id = 'r' + (seq.current += 1);
      setItems((prev) => prev.concat([{ id: id, bad: bad, icon: pick[0], worth: bad ? 0 : pick[2], x: 6 + Math.random() * 82, dur: 2400 + Math.random() * 1400 }]));
      setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3900);
    }, 520);
    return () => clearInterval(drop);
  }, [over]);

  const take = (it) => {
    setItems((prev) => prev.filter((i) => i.id !== it.id));
    setScore((s) => Math.max(0, s + (it.bad ? -6 : it.worth)));
  };

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 580, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgb(var(--shadow-ink) / .34)' }}>
      <div style={{ position: 'relative', width: 'min(94%, 460px)', height: 'min(86%, 480px)', overflow: 'hidden', borderRadius: 'var(--radius-sheet)', background: 'linear-gradient(180deg, var(--paper-sky) 0%, var(--surface-paper) 100%)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: '1px solid var(--border-hairline)', background: 'var(--surface-glass)' }}>
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Receipt Rush</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{score}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: over ? 'var(--ink-coral)' : 'var(--text-muted)' }}>{left}s</span>
          <IconButton icon="x" label="Close the game" variant="ghost" size="sm" onClick={onClose} />
        </div>

        {over ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, height: 'calc(100% - 48px)', padding: 24, textAlign: 'center' }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-money-lg)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{score}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
              {score >= best && score > 0 ? 'A new best.' : 'Your best is ' + best + '.'}
            </span>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <Button size="sm" onClick={() => { setScore(0); setLeft(30); setItems([]); setOver(false); }}>Again</Button>
              <Button size="sm" variant="secondary" onClick={onClose}>Back to work</Button>
            </div>
          </div>
        ) : (
          <div style={{ position: 'relative', height: 'calc(100% - 48px)' }}>
            {items.map((it) => (
              <button
                key={it.id}
                type="button"
                aria-label={it.bad ? 'rubbish' : 'receipt worth ' + it.worth}
                onClick={() => take(it)}
                style={{
                  position: 'absolute', left: it.x + '%', top: -44, width: 38, height: 38,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  border: '1px solid ' + (it.bad ? 'var(--edge-coral)' : 'var(--edge-butter)'),
                  borderRadius: 'var(--radius-sm)',
                  background: it.bad ? 'var(--paper-coral)' : 'var(--surface-paper)',
                  color: it.bad ? 'var(--ink-coral)' : 'var(--ink-butter)',
                  boxShadow: 'var(--shadow-xs)', cursor: 'pointer', padding: 0,
                  animation: 'iv-rush-fall ' + it.dur + 'ms linear forwards',
                }}
              >
                <Icon name={it.icon} size={18} />
              </button>
            ))}
            <span style={{ position: 'absolute', left: 0, right: 0, bottom: 10, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              Catch the receipts. Leave the rubbish.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

Object.assign(window.IVGAMES, {
  BreakPrompt: BreakPrompt,
  ReceiptRush: ReceiptRush,
  CATALOG: [
    {
      id: 'solitaire', name: 'Solitaire', tagline: 'Klondike, one card turned', category: 'Games',
      icon: 'spade', tint: 'sage', w: 900, h: 700, view: Solitaire, widget: SolitaireWidget, widgetTitle: 'Solitaire', widgetIcon: 'spade', widgetH: 112,
      featured: true, version: '1.0.0', updated: '9 September 2026', size: '92 KB', publisher: 'Involets Labs',
      blurb: 'Klondike with one card turned and unlimited passes. Click a card, then click where it goes.',
      overview: 'The game every desk computer has had since they had colour screens. Deals honestly, moves honestly, and tells you how many moves it took, which is the only score solitaire needs.',
      features: [
        { icon: 'layers', title: 'Real Klondike', body: 'Seven piles, four foundations, one card turned at a time.' },
        { icon: 'mouse-pointer-click', title: 'Two clicks, no dragging', body: 'Pick a card, pick a destination. Kinder on a small window.' },
        { icon: 'trophy', title: 'Best move count', body: 'Your lowest winning move count, kept between visits.' },
      ],
      uses: [
        { title: 'Wait out a render', body: 'Something is exporting and you cannot do anything useful for four minutes.' },
        { title: 'Think about a quote', body: 'Some decisions are easier when your hands are busy.' },
      ],
      integration: ['Opens as a normal desktop window', 'Offers a desk widget with your record', 'Wins and best score persist with your session'],
    },
    {
      id: 'mines', name: 'Minesweeper', tagline: 'Ten mines, nine by nine', category: 'Games',
      icon: 'bomb', tint: 'coral', w: 780, h: 720, view: Minesweeper, widget: MinesweeperWidget, widgetTitle: 'Minesweeper', widgetIcon: 'bomb', widgetH: 112,
      popular: true, version: '1.0.0', updated: '9 September 2026', size: '64 KB', publisher: 'Involets Labs',
      blurb: 'Three board sizes, right-click to flag, and a clock that only runs while you are playing.',
      overview: 'Clear the board without opening a mine. Numbers count the mines touching a square; a blank square opens everything around it, which is where the game actually happens.',
      features: [
        { icon: 'grid-2x2', title: 'Three sizes', body: 'Nine by nine up to sixteen by fourteen.' },
        { icon: 'flag', title: 'Flags', body: 'Right-click to mark a square you are sure about.' },
        { icon: 'timer', title: 'Timed per size', body: 'A best time for each board, kept separately.' },
      ],
      uses: [
        { title: 'A two-minute break', body: 'A small board is over quickly, one way or the other.' },
        { title: 'Something other than a screen full of numbers', body: 'Ironically, still numbers.' },
      ],
      integration: ['Opens as a normal desktop window', 'Offers a desk widget with your best time', 'Best times persist with your session'],
    },
  ],
});
})();
