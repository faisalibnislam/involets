# UI kit — Involet app

A click-through **desktop environment** for Involet, composed entirely from the components in
`components/`. Nothing here re-implements a primitive.

Open `index.html`. **Drag windows by their title bars.** The dock opens apps (a dot marks what's
open), the three window controls close / minimise / maximise, double-clicking a title bar
maximises, the widgets on the left are draggable too, and double-clicking a pinned record on the
right opens it. Light only — Involet has no dark theme.

`desktop.jsx` is the window manager: it owns the focus stack, z-order, the cascade of opening
positions, and the live timer. `WindowFrame` owns dragging itself, so the manager only tracks
which window is on top.

**Window geometry is derived from the desktop furniture, not hand-picked.** Two constants own it:

- `WIDGETS` — the left column. `SPAWN_X` is its right edge plus a 24px gutter, so a window never
  opens on top of the timer. The widgets read their own x and width from the same constant, so
  the column and the cascade can't drift apart.
- `PINNED` — the right-hand record column. `widthFor()` caps each window at the space between
  its own x and that column, so `APPS` widths are a *preference*, not a promise. Without the cap
  the first window buried all three pinned records at 1280px, and later cascade positions did the
  same at 1440px.

- `CONTENT_FLOOR` / `MIN_DESKTOP` — the narrowest window whose content can still fit
  (`MIN.invoiceRowCompact` + Scroll's padding + window borders), and therefore the narrowest
  desktop that can hold furniture *and* a usable window. Below `MIN_DESKTOP` the desktop enters a
  **cramped mode**: widgets and pinned records hide, and windows render full-bleed one at a time,
  so content always gets the whole width. The dock stays, so nothing becomes unreachable.

**Width and height answer different questions.** `roomy` — windowing, dragging, the pinned
column — depends on **width alone**. Height only decides **how many widget slots fit**:
`slotFits(i)` drops a slot that would fall behind the dock, so a 510px-tall desktop shows the
timer and unbilled widgets and omits "Today". Gating the whole metaphor on all three slots
fitting made `roomy` false at every width in a short preview pane, which silently disabled
dragging, widgets and pinned records — cramped mode must mean "too narrow", nothing else.

`DOCK` holds the dock's own offset and height, so `DOCK_RESERVE` is derived (88) rather than
picked; `heightFor` and `bottomInset` both read it, and the dock positions itself from the same
constant. There is no resize handle yet.

**`useFold` is attached to the `Wallpaper`, via its `containerRef` — not to the outer column.**
Windows and widgets position against the wallpaper, so that is the box their sizes must be
derived from. Measuring the outer column instead included the 30px `MenuBar` and made every
roomy-mode window exactly that much too tall, putting its bottom edge behind the dock. The
maximised path never had the bug because `bottomInset` resolves `calc(100% − 88px)` against the
wallpaper directly.

In cramped mode the window is maximised by the *environment*, so `desktop.jsx` passes no
`onMaximize` — `WindowFrame` then omits that control entirely rather than rendering a "Restore"
button whose state flip would be overridden.

Maximised windows also receive `bottomInset={DOCK_RESERVE}`, so they stop above the dock instead
of running under it. A 100%-tall maximised window left roughly 31px of content permanently behind
the dock, which no amount of content padding fixes — the padding would have to track the dock's
height, and the dock's height is the environment's business.

All of these follow the same rule as `MIN`/`useFold`: measure the real container and derive,
because a hand-picked pixel figure only holds at the width it was chosen at. Two rounds of this
kit's bugs were floors invented rather than computed.

**The cascade stops rather than squeezing.** `spawnAt` clamps each opening x against
`deskW − PINNED_RESERVE − CONTENT_FLOOR`, so once a further step would leave the window narrower
than its content contract the cascade simply stops advancing — a window landing on top of the
previous one is a much smaller problem than one whose content is clipped.

**Window state has no side counters.** z-order and the cascade index are derived from the window
list inside the `setWins` updater (`nextZ(prev)`, `prev.length`). An earlier version kept
`topZ` and `spawned` as separate state read from the closure, so two opens in one tick — a screen
callback opening a record and then its preview — silently dropped one.

**Windows are keyed by instance, not by app.** The seven app views are singletons — opening Time
again raises the existing window — but a project, a client, an invoice and a new-invoice draft
each key on their record, so several can be open side by side. That is the interaction the
desktop metaphor exists for: comparing two projects, or drafting an invoice with its source
project still on screen. Keying every window by app id instead makes record navigation a silent
no-op, because the callback just re-raises the list it came from.

## Screens

| File | Screen | What it demonstrates |
| --- | --- | --- |
| `dashboard.jsx` | **Dashboard** | The five questions from the brief: time today, what's running, billed, unbilled, which invoices need attention. Four `KpiCard`s, an overdue `Alert`, needs-attention invoice rows, recent projects, `ActivityList`. |
| `time.jsx` | **Time tracking** | Day and week views via `SegmentedControl`, `DailyTimeSummary` + `TimeEntryRow` groups, project filter tags, `Drawer` + `TimeEntryEditor` for add and edit, delete `ConfirmDialog`. |
| `projects.jsx` | **Projects** | Grid of `ProjectCard`s and a `DataTable` alternative; new-project `Modal` where the hourly/fixed choice swaps the rate field for a project-value field. |
| `project-detail.jsx` | **Project detail** | `BillingProgress` in both shapes, Time / Invoices / Details tabs, and the "tracked time is separate from billing" note on fixed-price projects. |
| `clients.jsx` | **Clients + client detail** | `ClientCard` grid; detail with outstanding / unbilled / lifetime KPIs and the client's projects and invoices. |
| `invoices.jsx` | **Invoice list** | Status filter, three KPIs, overdue `Alert`, and a list of `InvoiceRow`s. No column header — the row chooses its own full/compact layout from its measured width, so a header would duplicate geometry that changes underneath it. |
| `create-invoice.jsx` | **Create invoice** | The core flow, one screen, two shapes: hourly projects select unbilled `TimeEntryRow`s; fixed-price projects type an amount with "Bill the rest" / "Half" shortcuts and an over-billing error. Live summary sticks to the right. |
| `invoice-preview.jsx` | **Invoice preview** | The `InvoicePreview` document on a deep-tone desk with zoom, delivery options and a reminder `Alert` when overdue. |
| `reports.jsx` | **Reports** | Four KPIs including effective rate, `RevenueSummary`, and a per-project `DataTable`. |
| `settings.jsx` | **Settings** | Business / Invoicing / Time tracking / Account tabs. The brand-colour picker updates a live invoice preview beside it. |
| `desktop.jsx` | **Window manager** | Menu bar, wallpaper, three widgets, three pinned records, the dock, and the focus/z-order stack. Dock items open the seven app views; project folders, client cards and invoice rows open detail windows keyed to their record. |
| `mobile.html` | **Mobile** | 390×820. A home screen of `AppTile`s with the timer widget pinned above them; tapping one opens a full-height app sheet with the dock still visible — the desktop's furniture without a window manager. |
| `shell.jsx` | Shell | `Sidebar` + `GlobalTimer` slot + `ScreenHeader` + `Scroll` + toast slot. |
| `data.js` | Sample data | Business, clients, projects (both models), time entries, week grid, invoices, revenue, activity on `window.IV`. |

## Responsive behaviour

`shell.jsx` exports `MIN` (the components' documented minimum widths), plus two hooks — and the
split between them is the point:

- **`useViewport()`** drives the sidebar only. Below 1024 it collapses to the 68px icon rail and
  the global timer moves to a `GlobalTimer variant="bar"` across the top of the content column.
  Viewport is the right basis here: the sidebar is chrome, and its width doesn't depend on content.
- **`useFold()`** drives everything inside the content column. It measures the actual container
  synchronously in `useLayoutEffect` (then keeps up via `ResizeObserver`) and answers whether a
  given column share clears a component's minimum:

  ```jsx
  const [gridRef, fits] = window.useFold();
  const twoCol = fits(MIN.invoiceRowCompact, 0.6, 26);
  ```

**The unmeasured default must be the safe one.** `useFold` reports `measured: false` until it has
read the box, and every consumer maps that to the *narrower* branch — `fits()` returns false, the
desktop reports cramped, no widget slots fit. The opposite default paints an oversized first
frame that then snaps: the desktop's window overflowed the wallpaper by 330px, and a widget
landed 75px behind the dock. Same rule as `InvoiceRow`, which starts compact for exactly this
reason — a folded layout fits wherever an unfolded one does.

**Why measured, not a breakpoint.** A column's width depends on the sidebar, the gutters, the
`max-width`, and the grid ratio — so a viewport number is always a proxy for the thing that
actually matters. A hand-picked `width < 1100` looked fine at 924 and 1440 but left the dashboard's
left column at 450px on a 1152×864 laptop, 34px under `InvoiceRow compact`'s floor, and the client
name truncated. Deriving the fold from `MIN` means the layout can't drift out of contract when a
gutter or a ratio changes.

## Layout rules this kit demonstrates

- Sidebar 252px on `--bg-page-deep`; content column on `--bg-page`; detail screens use a
  300px right rail for the figures that drive the next action.
- Screen headers are glass and sticky; content is capped at 1000–1080px and centred.
- **One primary button per screen** — it is always the obvious next action.
- Money and time columns are right-aligned and tabular everywhere.
- The global timer is never behind a menu: sidebar panel on desktop, top bar on mobile.

## Sample data note

All figures are invented sample data. The invoice document uses `InvoicePreview` at
A4 width (794px) so the on-screen preview matches a PDF export.
