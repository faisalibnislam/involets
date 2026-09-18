# Involet — design system

**Involet** (involet.app) is invoicing and time tracking for **one person**. A freelancer tracks
work, manages a handful of projects, bills part or all of them, and sends a professional invoice.
That is the whole product.

It is deliberately not Harvest, FreshBooks or QuickBooks: no team seats, no approvals, no
chart of accounts. The design brief's words for it are *extremely simple, fast, calm* — and the
one measurable rule behind every screen is **make the next action obvious**.

This design system covers three surfaces:

| Surface | Where | What it is |
| --- | --- | --- |
| **Involet app** | `ui_kits/involet-app/` | A **desktop environment**: wallpaper, menu bar, a dock, glanceable widgets and draggable windows — each of the seven screens opens in one. Mobile keeps the same furniture as a home screen of tiles plus full-height app sheets, dock always visible. |
| **Chrome extension** | `ui_kits/chrome-extension/` | A 380px popup that does one job: pick a project, start, stop, see today's total. |
| **Marketing site** | `ui_kits/marketing-site/` | involet.app — floating pill nav, grained pastel feature panels, both billing models side by side, pricing. Expressive. |

The split matters: **the marketing site may be playful; the app must be quiet.** Grain, tilt and
torn-paper scraps live on involet.app and nowhere else.

## Visual lineage

The visual language — *modern skeuomorphism, editorial typography, digital paper, soft glass,
tactile UI, subtle depth* — was established for a previous brief and carried over here
unchanged. It's the reason a financial tool feels like stationery rather than a spreadsheet:
warm paper surfaces, real shadows, physical press states, an editorial serif for headings and
large money.

**Nothing about the look changed in the pivot.** What changed is the vocabulary the colours and
components carry: mood tints became **status colours**, journal entries became **time entries**,
and the reading measure became the **money and duration type scale**.

## Sources given

- The Involet product brief (`uploads/Claude Design - Personal Invoicing & Time Tracking Design
  System Prompt.md`) — the ground truth for product structure, component inventory, billing
  patterns and UX direction.
- An earlier brief establishing the visual direction, plus five reference screenshots of
  **Craft** (craft.do) supplied as mood reference only. Nothing from Craft's UI, layouts,
  branding, logo, illustrations or components was copied.
- **The logo**, supplied as `Full Logo.svg` and `Logomark.svg` — a circular mark of three
  tapering arcs plus an "Involet" wordmark in a high-contrast serif. Extracted to
  `assets/logo/` and exposed as the `Logo` component.
- **No codebase, no Figma file, no icon assets.** Every substitution made because of that is
  flagged in this file.

> **Namespace note.** The project is named "Dayline Design System" in the workspace, so the
> compiled runtime namespace is `window.DaylineDesignSystem_8d2489` — that string appears in
> every card and UI kit. Rename the project and I'll update the references.

---

## Design principles

1. **Make the next action obvious.** Every screen has exactly one primary button, and it is the
   thing a freelancer would most likely do there: start the timer, create the invoice, send it.
2. **Money and time are the content.** Figures get the largest type, the display serif, and the
   most contrast. Navigation, labels and chrome are deliberately quieter.
3. **Status is never colour alone.** Every state carries a colour, a glyph and a word, so it
   survives greyscale, colour-blindness and a glance from across the desk.
4. **Tracked hours and billing are separate ideas.** On fixed-price projects the system says so
   out loud rather than implying a relationship that doesn't exist.
5. **Interface elements are objects.** Buttons, cards and switches sit *above* the paper: inner
   top highlight, soft warm shadow, 2px hover lift, 1px press settle.
6. **Depth is structural, never decorative.** Elevation means "in front" — a drawer, a menu, a
   hovered row. It never means "important".
7. **Counting encourages, it never grades.** No goals the user didn't set, no productivity
   scores, no red for a slow week.

---

## Content fundamentals

**Person and tense.** Second person, present tense: "What are you working on?", "Start the
timer, or add time you already worked". First person plural only when the product itself acts,
and rarely: "We couldn't load this". Never "I".

**Casing.** Sentence case everywhere — headings, buttons, labels, menu items. `Start free`, not
`Start Free`. Uppercase is reserved for 11px editorial metadata (`--fs-label-sm`: table headers,
KPI labels, section eyebrows) and nothing else.

**Length.** Buttons are one to three words. Empty-state titles are five words or fewer. Body
copy stops after one or two sentences. Explanations belong on the marketing site.

**Tone.** Warm, plain, slightly literary; never chirpy, never clinical, never salesy inside the
app.

| We write | Not |
| --- | --- |
| No time tracked today | No results found |
| Start the timer, or add time you already worked | Begin tracking your productivity |
| 6 days late | Overdue |
| Your time and invoices are safe | Oops — something went wrong |
| Keep it *(cancel on a delete dialog)* | Cancel |
| Bill the rest | Apply maximum billable amount |
| Ready to invoice | Available for invoicing |

**Numbers.** Money and time render only through the `Money` and `Duration` components, so
figures are always tabular and formats never drift. Counts are stated plainly — "17 entries in
September", "12 of 24 hours billed". No percentages of a target, no completion rings.

**Errors** name the consequence and reassure about the data first: *"Your time and invoices are
safe. Try again in a moment."* No exclamation marks in product copy, ever. **No emoji** in any
surface — status uses Lucide glyphs and colour instead.

**Financial phrasing.** Say what is left, not what is done: "Remaining $1,000" beats "67%
billed". Fixed-price projects always spell out the three-part relationship — value, billed,
remaining.

---

## Visual foundations

### Colour

A **warm neutral foundation with cool pastel accents**. `--warm-50` (#FAF7F1) is the page,
`--surface-paper` (#FFFDF9) every raised sheet. **Pure #FFFFFF is never a background** — it
exists only as `--surface-raised` for menus and popovers. Text is warm near-black
`--warm-950` (#12100C), not pure black.

Seven stationery accents, each a four-step ramp (`100` surface, `200` edge — exposed as
`--edge-<tint>` for folder tabs and layered paper, `350` mount,
`600`/`800` ink): **sky, lavender** (periwinkle, the app accent), **butter, peach, sage, coral,
cream**.

The accents carry the product's **status vocabulary**, and a colour means the same thing on
every screen:

| Status | Colour | Where |
| --- | --- | --- |
| Draft | warm grey | invoice not yet sent |
| Sent | sky | invoiced, awaiting payment |
| Paid | sage | settled |
| Overdue | coral | past due — the only thing that turns a figure coral |
| Unbilled | butter | tracked or fixed value not yet invoiced |
| Running | lavender | the live timer |
| Archived | warm grey, low contrast | closed projects |

Billing bars use one fixed triple everywhere — **sage = billed, butter = unbilled, warm grey =
remaining** — shared by `BillingProgress`, `RevenueSummary` and the KPI cards, so no legend is
needed to read a project.

**Light only — Involet ships no dark theme.** There is one set of semantic roles on `:root` and
no theme scope to keep in sync. Every component and token assumes the warm paper ground, which
is why contrast values in this file are quoted against `--bg-page`.

### Typography

**Recoleta** (display serif, self-hosted, seven weights) for headings and large monetary
figures. **Public Sans** for
everything else: navigation, buttons, labels, table text, forms — **and every figure**. There is
no monospaced face in the system; figures stay aligned through Public Sans'
`font-variant-numeric: tabular-nums`, set on every role that carries a number.
**Caveat** is the script accent — self-hosted from `assets/fonts/` in four weights
(OFL 1.1), and deliberately rationed.

**Recoleta ships upright only — there is no italic.** Nothing in the system sets
`font-style: italic` on the serif; pulled quotes and the invoice sign-off use `.iv-quote`
(Recoleta Light, upright, −0.008em) instead. `base.css` sets `font-synthesis: none`, so a stray
italic can never be faked into existence. Display tracking is looser than a book serif would
want (−0.013em to −0.022em) because Recoleta's counters are rounder and its sidebearings
tighter.

The pivot added two dedicated scales:

- **Money** — `--fs-money-xl` 56 / `lg` 34 / `md` 21 in serif, `sm` 15 in Public Sans at
  weight 500. At the three large sizes the currency symbol and cents are optically reduced
  (0.62em and 0.42–0.72em, 55–70% opacity) so the significant digits read first. Table money is
  always `sm`.
- **Time** — `--fs-timer` 44 for the running clock, `--fs-duration-lg` 22 for row and day
  totals, 15 for the default. Public Sans at weight 500, always tabular, so a running timer never
  reflows. Formats: `hm` in the UI, `clock` for a live timer, `decimal` only where an hourly
  rate multiplies a quantity on an invoice line.

**The script accent is rationed.** `--font-script` gets at most **one instance per view**, and
never in the app's working chrome. Three sanctioned uses and no others: the closing line on an
invoice (`InvoicePreview footerScript`), a marketing annotation beside a headline, and a genuine
first-run or milestone moment (`EmptyState aside`). Never for labels, buttons, status, data, or
anything a user has to read quickly. Steps are `--fs-script-lg` 32 / `md` 24 / `sm` 20 at weight 500 — set
*above* the equivalent sans sizes, because Caveat has a small x-height and a light stroke.

Display sizes carry tight tracking (−0.012em to −0.030em). UI text sits at 15px, table text at
14px. Nothing goes below 11px, and 11px only as uppercase metadata at 0.09em — on
`--text-muted`, never `--text-faint`.

> **Font provenance.** Recoleta (seven weights) and Caveat are supplied files, self-hosted
> from `assets/fonts/`. Public Sans is the only face still loading from Google Fonts — hand over
> a licensed copy and I'll self-host it the same way. Public Sans was chosen over the brief's
> Inter suggestion deliberately: Inter is the default-looking choice and reads generic beside a
> display serif.

### Backgrounds, depth, borders, corners

No photography, no hero images, no gradient meshes. Backgrounds are **flat warm paper**, plus
one soft radial wash behind the marketing hero. Depth comes from stacked sheets.

Textures are generated in CSS, never shipped as bitmaps: grain is an SVG `feTurbulence` data URI
at 32% opacity in `multiply`; dots, grid, ruled lines, torn edges and tape are gradients and
masks (`tokens/materials.css`). In the app, only `iv-grain` appears — on the running timer panel.

**Controls carry more relief than surfaces.** Buttons are the one place the system pushes
skeuomorphism past a card: a top sheen gradient, a lit 1px top edge, a shaded 1px bottom edge,
a tight contact shadow and a wide ambient one — and the stack **deepens with size**
(`--btn-depth-sm` / `-md` / `-lg`, with paper equivalents for secondary and tinted). A 52px
`lg` CTA reads as sitting visibly higher off the page than a 32px `sm` control, rises 3px on
hover rather than 2, and sets its label semibold. Pressing collapses the stack to
`--btn-depth-press`, an inset shadow — the control sits back down into the page rather than
just moving 1px. `IconButton` and `TimerButton` share the same tokens so every control in a
toolbar reads as the same material.

`--drop-xs/-sm/-md` mirror the first three elevations as **single-layer** values, because
`filter: drop-shadow()` cannot consume a multi-layer `box-shadow` token. They exist for compound
silhouettes that box-shadow cannot reach — `ProjectCard`'s folder, where one shadow must wrap the
union of the tab and the body. Use them nowhere else.

Four elevations for surfaces: `xs` (hairline lift), `sm` (cards at rest), `md` (hover, menus, popovers),
`float` (drawers, modals) — plus `photo` and `press`. `press` is the **only** inset shadow, used
on switches, checkboxes, radio buttons, the segmented-control track and billing-bar tracks.
Every light-theme surface pairs its shadow with `--highlight-soft` or `--highlight-top`, a 1px
inner white line that reads as a physical lip.

Borders are 1px and low contrast: 7% ink for cards and row rules, 10% for inputs and buttons,
18% for selected states — and `--border-strong` appears in exactly one place, the rule above an
invoice total. Never a mid-grey outline.

Radii: `md` 12 / `card` 18 for app UI, `input` 11, `sheet` 26 for modals, `3xl` 40 for marketing
panels, `xs` 5 for status pills and table chips, `pill` for buttons, tags and switches only.
Cards are never pills. The invoice document uses `sm` 8 — paper, not app furniture.

**Cards** = `--surface-card`, 1px 7% border, 18px radius, `--highlight-soft` + `--shadow-sm`.
Interactive cards lift −2px on hover and drop to `--shadow-xs` on press.

### Tables

Hairline row rules only. **No vertical borders, no zebra stripes, no outer frame.** Headers are
11px uppercase at `--text-faint`. Money and time columns are right-aligned, tabular and weight 500.
Row actions are revealed on hover but always occupy their space, so a row never reflows.
Column order is fixed: **Project → Client → Status → Time → Billing → Amount.**

### Transparency and blur

Glass is used in four places only: the sticky screen header, the mobile tab bar, toasts, and the
mobile timer bar. `--surface-glass` is paper at 72% with an 18px blur. Never on a form, never
stacked two deep, never decorative.

### Motion

Short, physical, calm. `--dur-fast` 140ms colour, `--dur-base` 220ms lift and shadow,
`--dur-slow` 340ms drawers and sheets, `--dur-page` 420ms view transitions. Easing
`cubic-bezier(.22,.61,.36,1)`; `--ease-settle` (12% overshoot) only for the toggle knob.
**Nothing bounces.**

- **Hover:** −2px translate, one shadow step up; ghost buttons take a `--surface-sunken` fill.
- **Press:** +1px translate and `--shadow-press`. Colour does not change on press.
- **Focus:** 3px lavender ring at 26% with a 2px page-coloured offset. Always visible.
- **Running timer:** the one ambient animation in the product — `iv-pulse`, a 2s opacity fade on
  a 7px dot. The whole timer panel also changes colour, so peripheral vision catches it.
- **Entrance:** menus and toasts fade up 10px; drawers slide 24px; sheets fade up 16px at 0.985
  scale.
- `prefers-reduced-motion` collapses every transition to 1ms and stops the shimmer and pulse.

### Layout

**Desktop 1280–1600:** a desktop environment — a 30px `MenuBar`, the `Wallpaper` filling the
rest, widgets down the left, pinned records down the right, the `Dock` centred at the bottom, and
and windows cascading clear of both — the cascade origin is derived from the widget column's
right edge, and each window's width is capped against the pinned column, so neither piece of
furniture is ever covered. Windows
carry their own screen chrome: each screen keeps its `ScreenHeader` and its own scroll area, and
detail screens keep the 300px right rail inside the window.

**Below ~1014px the desktop stops pretending.** That figure is derived, not chosen: the widget
column's right edge (274) + the narrowest window that can satisfy its content's contract
(`MIN.invoiceRowCompact` + Scroll's 72px padding + 2px of window border = 614) + the pinned
column's reserve (126). Under it, the widgets and pinned records hide, and windows go full-bleed
one at a time — the dock stays, so navigation is unchanged. **Height is a separate question:** it
decides how many widget slots fit above the dock, never whether the desktop works. Emitting a smaller window instead is
what produced a 448px content column against a 486px row minimum.

**Phones (375–430px)** don't run a window manager at all: `mobile.html` is a home screen of
`AppTile`s with the timer widget pinned above, and an app opens as a full-height sheet with the
dock still visible.

**Minimum widths are comfort thresholds, and components degrade rather than truncate.**
`InvoiceRow` wants 836px full or 540px `compact` — and **measures itself** to pick between them,
so no caller can place it under its own requirement. `ProjectCard` 250px; `ActivityList` 260px.
Every figure includes gaps, padding and the content's own inner elements; counting fixed cells
alone is what made three earlier figures wrong.
Below those, the primary identifier **wraps** — `InvoiceRow`'s client name, `TimeEntryRow`'s
description and `ActivityList`'s text all clamp to two lines instead of ellipsing. A component whose correctness depends
on a caller honouring a pixel figure will eventually be placed 40px under it; one that gets
taller instead simply looks tighter.

**Fold from measured width, not from viewport.** A column's width depends on the sidebar, the
gutters, the `max-width` and the grid ratio, so a viewport breakpoint is only ever a proxy for the
constraint that matters. The app kit's `useFold()` hook measures the real container and folds when
a column would drop below the relevant `MIN` — see `ui_kits/involet-app/README.md`. A layout that
folds always beats a row that truncates its own primary identifier.

**Mobile 375–430:** designed separately, not compressed. `GlobalTimer variant="bar"` pinned at
the top (the timer is the reason to open the app on a phone), four-item bottom tab bar, single
column, 20px gutters, 44px minimum targets. Tables become stacked rows.

### What the Craft reference contributed

As *language*, not artwork: the warm off-white ground with saturated pastel panels at very large
radii; a floating rounded navigation bar over the page; centred editorial-serif headlines under
small grey uppercase eyebrows; soft tinted pill secondary buttons; visible paper grain on
coloured surfaces; and torn-paper collage scraps behind headlines.

Involet diverges deliberately: a different typeface pairing, a periwinkle-led palette, a fixed
nine-state status vocabulary, dedicated money and duration type scales, dense scannable tables,
and no illustration set or icon system borrowed from the reference.

---

## The logo

Three supplied forms in `assets/logo/`, all reached through the `Logo` component:

- **`full`** — the mark plus an "Involet" wordmark in a high-contrast serif. The default:
  menu bar, marketing nav, mobile home screen, extension header. Minimum **18px** high.
- **`mark`** — the circular mark alone: three tapering arcs implying a clock face that never
  quite closes. For square and narrow slots, and the collapsed sidebar. Minimum **14px**.
- **`icon`** — the app icon, paper mark on `#12100C` ink. Dock tiles, favicons, avatars.

`full` and `mark` carry no colour of their own and are masked to `currentColor`, so a single
file works on paper, on ink and on tinted stationery — the brand card shows all three grounds.
The icon's two colours are part of the artwork and must never be changed.

**The invoice document never shows the Involet logo.** It carries the *user's* business logo, or
their initials — the document belongs to them, not to us.

## Iconography

**Lucide, masked to inherit `currentColor`.** The `Icon` component sets
`mask-image: url(https://unpkg.com/lucide-static@0.544.0/icons/<name>.svg)` and paints the
element with `background: currentColor`, so a glyph always matches its text.

- **Sizes:** 11–13 in status pills and badges, 14–16 in dense controls and table cells, 17–18 in
  buttons and inputs, 20 default, 21 mobile nav, 26 empty states. Never below 11.
- **Stroke:** *substituted.* Lucide's weight is baked at 2 in the static SVGs and the masking
  technique cannot restyle it. The original brief asked for a lighter 1.5. Hand me an SVG set
  (or a self-hosted Lucide build) and I'll vendor it into `assets/icons/` and switch `Icon` to
  inline SVG.
- **Vocabulary:** plain and physical over technical — `timer` / `clock` (time), `play` /
  `square` (start, stop), `folder` (projects), `building-2` (clients), `file-text` (invoices),
  `receipt-text` (billed), `send`, `download`, `circle-dashed` (unbilled), `circle-slash`
  (non-billable), `clock-alert` (overdue), `file-pen` (draft), `archive`, `layout-dashboard`,
  `chart-no-axes-column` (reports), `settings`, `pencil`, `trash-2`, `ellipsis`, `cloud-off`.
- **Icons are decorative by default** (`aria-hidden`); the accessible name lives on the
  surrounding control. `IconButton` requires `label`.
- **No emoji, ever.** **No unicode glyphs as icons** — the only typographic marks used
  decoratively are the `·` metadata separator and the em dash for an empty table cell.
- **No hand-drawn SVG illustrations.** Empty states use a tilted tinted tile with one Lucide
  glyph.

---

## Accessibility

- Text meets 4.5:1 against its surface; ink on tinted paper uses the `800` ink step for exactly
  this reason. `--text-muted` (the uppercase eyebrow and caption role) sits at warm-600 / 4.6:1
  — **`--text-faint` is 2.8:1 and is for rules, dots and disabled marks, never for text.**
- **`--text-muted` is tuned against `--bg-page`, not against tinted surfaces.** On a
  `--paper-<tint>` ground it falls to 4.15–4.30:1, so text on a tinted surface steps up to
  `--text-secondary` (6.78:1 on every tint) or uses `currentColor`, which resolves to that
  tint's ink. `ProjectCard` and `KpiCard` are the two components this applies to. Headline-scale money is above 3:1 at minimum and normally far higher.
- **Status is never colour alone** — colour + glyph + word (`StatusIndicator`).
- Focus is always visible: a 3px lavender ring at 26% with a page-coloured offset. Never removed.
- Touch targets clear 44px on mobile (`--touch-min`); `IconButton size="lg"` and `MobileNav`
  items are built to it.
- Menus, comboboxes, drawers and dialogs close on Escape and outside click; menus use
  `role="menu"`, dialogs `aria-modal`, the timer `aria-pressed`, tables real `<th>` elements.
- `prefers-reduced-motion` is honoured system-wide in `tokens/motion.css`.
- Tabular figures mean a screen magnifier never sees a column jump.

---

## Index

### Root

| File | What |
| --- | --- |
| `styles.css` | The single entry point consumers link. `@import` lines only. |
| `readme.md` | This file. |
| `SKILL.md` | Agent-skill front matter, for using this system in Claude Code. |
| `thumbnail.html` | Homepage tile. |
| `assets/README.md` | Why `assets/` is empty and what to drop in. |

### `tokens/` — imported by `styles.css` in this order

`fonts.css` (self-hosted Recoleta ×7 and Caveat ×4 `@font-face`; Public Sans from Google) · `colors.css` (ramps, status vocabulary, billing-bar colours, semantic roles)
· `typography.css` (scale, money and duration scales, `.iv-*` text roles) · `spacing.css` ·
`radius.css` · `shadows.css` · `motion.css` · `materials.css` (six materials, textures, timer
pulse) · `base.css`.

### `components/` — 68 primitives in nine groups

| Group | Components |
| --- | --- |
| `core/` | `Logo` `Icon` `Button` `IconButton` `Link` `Card` `Badge` `StatusIndicator` `Tag` `Avatar` `Tooltip` `DropdownMenu` `Divider` |
| `forms/` | `Field` `Input` `MoneyInput` `DurationInput` `Textarea` `SearchField` `Select` `Combobox` `DatePicker` `Toggle` `Checkbox` `Radio` |
| `navigation/` | `Sidebar` `TopNav` `MobileNav` `Breadcrumbs` `Tabs` `SegmentedControl` `Pagination` |
| `data/` | `Money` `Duration` `DataTable` `KpiCard` `RevenueSummary` `ActivityList` |
| `timer/` | `GlobalTimer` `TimerButton` `TimeEntryRow` `TimeEntryEditor` `DailyTimeSummary` `WeeklyTimesheet` |
| `desktop/` | `Wallpaper` `MenuBar` `WindowFrame` `DesktopWidget` `DesktopIcon` `Dock` `AppTile` |
| `projects/` | `ProjectCard` (a folder — tab plus body) `ProjectStatus` `BillingProgress` `ClientCard` |
| `invoices/` | `InvoiceRow` `InvoiceStatus` `InvoiceLineItem` `InvoiceSummary` `InvoicePreview` |
| `feedback/` | `Toast` `Alert` `Modal` `Drawer` `ConfirmDialog` `EmptyState` `LoadingState` `Skeleton` `ErrorState` |

Each has `<Name>.jsx`, `<Name>.d.ts` (props contract) and `<Name>.prompt.md` (what & when, a
usage example, the rules). Each directory has one `@dsCard` HTML showing its states.

**The desktop group** is what makes Involet a desktop environment rather than a web app.
`Wallpaper` is the positioning ground; `WindowFrame` owns its own dragging through pointer
capture and is where every screen now lives; `DesktopWidget` is the chromeless, draggable
counterpart for things worth seeing without opening anything (the timer above all); `Dock` is the
one surface present on both desktop and mobile; `AppTile` is its phone equivalent. Windows,
widgets, dock tiles and app tiles all use tinted paper, so an app's colour is the same object
wherever it appears.

**Start here:** `BillingProgress` is the most important component in the system — it is how a
freelancer knows what they can invoice, and it is the only component that renders two different
shapes for the two billing models. `GlobalTimer` is the product's anchor. `Money` and `Duration`
are non-negotiable wrappers: never format a figure by hand.

**Intentional additions** beyond the brief's list:

- `Icon` — a wrapper is needed to give the Lucide set consistent sizing and `currentColor`.
- `Field` — the label / hint / error scaffold shared by every form control; without it the text
  controls duplicate markup and drift apart.
- `MoneyInput` — partial billing and line items need a currency affordance and aligned tabular
  figures a plain `Input` can't give.
- `DurationInput` — replaces the brief's "time picker": freelancers enter *how long*, not
  *when*, and it parses `1:30`, `1h 30m` and `1.5`.
- `Money` / `Duration` — the brief asks for a typographic treatment for monetary values and
  tracked time; making them components is what stops the treatment drifting.
- `Skeleton` — the primitive `LoadingState` composes, exposed for bespoke shapes.

**Deliberately omitted** from the brief's list: a **context menu** (`DropdownMenu` covers both
overflow and right-click) and a **date picker plus separate calendar** (`DatePicker` alone; the
product has no calendar view).

### `guidelines/` — 21 specimen cards

Type (8, including money, tracked time and table data) · Colors (5, including the status
vocabulary) · Spacing (4, including responsive behaviour) · Materials (5, including motion) ·
Brand (2) · Patterns (1 — `BillingProgress` in both shapes).

### `ui_kits/`

- `involet-app/` — `index.html` (clickable, all eight screens), `mobile.html`, `README.md`,
  `data.js`, and eleven screen files.
- `chrome-extension/` — `index.html`, `README.md`.

Note: the host has replaced starting points with templates. Say the word and I'll convert the
app shell into a `templates/` entry consuming projects can seed a design from.
- `marketing-site/` — `index.html`, `site-sections.jsx`, `signup-flow.jsx`, `README.md`.

---

## Known gaps

- **Icon stroke weight is 2, not the requested 1.5** — see Iconography.
- **Public Sans still loads from Google Fonts**, not vendored, because no file was supplied.
  Recoleta and Caveat are self-hosted in `assets/fonts/`.
- **There is no monospaced font.** Figures rely entirely on Public Sans' `tabular-nums`. If you
  ever add a face, it must have tabular figures or every table and the running timer will jitter.
- **Recoleta is licensed commercial software** and no licence file came with the TTFs — check
  your Recoleta licence covers webfont embedding before shipping, and note that `.ttf` is
  heavier over the wire than `.woff2` (seven weights is roughly 1 MB). I can subset and convert
  to `woff2` on request.
- **Unused weights are wired up but unreferenced.** Recoleta uses only Regular, Light and
  Medium; Caveat only Medium. The other eight faces are declared and would never download, but
  say the word and I'll drop them and convert the rest to `woff2`.
- **Currency handling is cosmetic.** Every component takes a `currency` symbol string; there is
  no locale-aware formatting or multi-currency arithmetic. `Money` formats with `en-US`
  grouping. Real implementations should pass a formatted string or swap in `Intl.NumberFormat`.
- **The `Combobox` is mouse-and-type, not fully keyboard-navigable** — no arrow-key roving
  focus yet. Flagging it because the brief asks for keyboard-friendliness.
- **All figures are invented sample data.**
