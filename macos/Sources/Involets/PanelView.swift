import SwiftUI

/* The panel, in the Mac's own materials.
 *
 * Three versions of this have existed, and each was right about something.
 *
 * The first was the Chrome popup in a web view: correct, and unable to be a
 * Mac app — no origin, no network, no keyboard, four megabytes.
 *
 * The second drew the product's paper natively: the right structure, and
 * still a web page's idea of a surface. A flat cream rectangle dropping out
 * of the menu bar is a picture of an app rather than an app. It does not
 * pick up what is behind it, it does not dim when the window loses focus,
 * and in dark mode it is a torch.
 *
 * This one is built from what the system provides: a material for the
 * surface, Liquid Glass for the controls, and the system's own label styles
 * so text has the vibrancy everything else on screen has. What stays
 * Involets is the part that should — the accent that means "running", the
 * two faces, the way a duration is written, and the words.
 *
 * Liquid Glass is asked for by availability rather than assumed, and
 * everything glassy has a bordered fill behind it for a Mac that has none.
 */
struct PanelView: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void
  var onOpen: (String?) -> Void
  var onConnect: () -> Void
  var onSettings: () -> Void

  var body: some View {
    Group {
      switch model.phase {
      case .loading:
        Text("One moment…")
          .font(Face.sans(13))
          .foregroundStyle(.secondary)
          .frame(width: 380, height: 168)
      case .signedOut:
        Welcome(onConnect: onConnect, onOpen: { onOpen(nil) })
      case .ready:
        working
      }
    }
    .background(.regularMaterial)
  }

  private var working: some View {
    VStack(spacing: 0) {
      DayBar(model: model)
      WeekStrip(model: model)

      if let trouble = model.trouble { Trouble(text: trouble) { model.trouble = nil } }
      if model.snapshot.awaySince != nil { Away(model: model) }
      if let saved = model.saved { Receipt(saved: saved) { model.undo() } }
      if model.snapshot.offline {
        OfflineStrip(running: model.isRunning, pending: model.snapshot.pending ?? 0)
      }

      Divider()

      if let draft = model.sheet {
        AddTime(model: model, draft: draft)
      } else {
        Rows(model: model, onOpen: onOpen)
      }

      Divider()
      Toolbar(model: model, pinned: pinned, onPin: onPin, onOpen: onOpen, onSettings: onSettings)
    }
    .frame(width: 380)
    .fixedSize(horizontal: false, vertical: true)
  }
}

/* --------------------------------------------------------------- the day */

/* The title bar: which day is on screen, or what is running.
 *
 * A panel wants a title the way a window does — something that says what you
 * are looking at before you read anything else. It is the selected day
 * rather than the app's name, because you know which app you opened and you
 * do not necessarily know which day the strip is sitting on. A running timer
 * outranks the date, because it is the reason you opened this. */
private struct DayBar: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    let live = model.snapshot.liveEntry
    let project = model.snapshot.project(live?.project)

    HStack(spacing: 8) {
      if let live = live {
        Circle().fill(Paper.accent).frame(width: 7, height: 7)
        Text(project?.name ?? "Running")
          .font(Face.sans(13, .semibold)).lineLimit(1)
        Spacer(minLength: 4)
        Text(hm(live.minutes))
          .font(Face.figure(15)).monospacedDigit()
          .foregroundStyle(Paper.accent)
        GlassButton(title: "Stop", symbol: "stop.fill", tint: Paper.accent) { model.stop() }
          .accessibilityLabel("Stop the timer")
      } else {
        /* The date in the middle, with the day's total off to one side --
           laid over rather than beside it, so the title is centred on the
           panel and not on whatever room the total happens to leave. */
        ZStack {
          Text(title).font(Face.sans(13, .semibold))
          HStack {
            Spacer(minLength: 0)
            Text(hhmm(model.dayMinutes))
              .font(Face.sans(12)).monospacedDigit()
              .foregroundStyle(.secondary)
          }
        }
      }
    }
    .padding(.horizontal, 12)
    .padding(.vertical, 8)
    .frame(height: 42)
  }

  /* The selected day as the desk's panel names it: "14 Sep", and
     "Today • 21 Sep" on today, so the date is there even when it is the
     obvious one. One spelling across the menu bar, the widget, the
     extension and this. */
  private var title: String {
    let date = Clock.text(model.day, "d MMM")
    if date.isEmpty { return model.day == model.today ? "Today" : "Involets" }
    return model.day == model.today ? "Today \u{2022} " + date : date
  }
}

/* -------------------------------------------------------------- the week */

/* Numbers rather than letters, because a date is what you are looking for
   when you look back, and "W" does not say whether it was the 16th. The
   weekday initials stay as column headings, the way a calendar does it.

   The arrows are the point: /api/extension has always drawn the week around
   whatever date it is handed, and nothing ever handed it one but today, so
   no surface in this product could look back a week. */
private struct WeekStrip: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    HStack(spacing: 0) {
      /* A day at a time, selecting it; the strip turns over to the next
         week only when the day walks off its edge. */
      Step(symbol: "chevron.left", help: "The day before") { model.stepDay(-1) }
      ForEach(model.cells) { cell in
        Day(model: model, cell: cell)
      }
      Step(symbol: "chevron.right", help: "The day after") { model.stepDay(1) }
        .disabled(!model.canStepForward)
        .opacity(model.canStepForward ? 1 : 0.35)
    }
    .padding(.horizontal, 6)
    .padding(.bottom, 10)
  }

  private struct Step: View {
    var symbol: String
    var help: String
    var action: () -> Void
    @State private var hovering = false

    var body: some View {
      Button(action: action) {
        Image(systemName: symbol)
          .font(.system(size: 11, weight: .semibold))
          .foregroundStyle(hovering ? AnyShapeStyle(.primary) : AnyShapeStyle(.tertiary))
          .frame(width: 20, height: 48)
          .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .onHover { hovering = $0 }
      .help(help)
      .accessibilityLabel(help)
    }
  }

  private struct Day: View {
    @ObservedObject var model: PanelModel
    var cell: PanelModel.Cell
    @State private var hovering = false

    var body: some View {
      let chosen = cell.day == model.day
      Button(action: { model.select(cell.day) }) {
        VStack(spacing: 3) {
          Text(cell.heading)
            .font(Face.sans(9, .medium)).tracking(0.6)
            .foregroundStyle(cell.isToday ? AnyShapeStyle(Paper.accent) : AnyShapeStyle(.tertiary))
          Text(cell.number)
            .font(Face.sans(13, chosen ? .semibold : .regular))
            .monospacedDigit()
            .foregroundStyle(chosen ? AnyShapeStyle(Paper.onAccent) : (cell.isToday ? AnyShapeStyle(Paper.accent) : AnyShapeStyle(.primary)))
            .frame(width: 27, height: 27)
            .glassy(.circle, tint: chosen ? Paper.accent : nil, showing: chosen || hovering)
          /* Blank rather than 0:00 while the week is on its way: a total of
             none and a total not yet known are different things, and saying
             zero for a second is saying something untrue. */
          Text(cell.pending ? "·" : hhmm(cell.minutes))
            .font(Face.sans(9)).monospacedDigit()
            .foregroundStyle(cell.minutes > 0 && !cell.pending ? AnyShapeStyle(.secondary) : AnyShapeStyle(.quaternary))
        }
        .frame(maxWidth: .infinity)
        .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .onHover { hovering = $0 }
      .help(cell.long)
      .accessibilityLabel("\(cell.long), \(hhmm(cell.minutes))")
    }
  }
}

/* ---------------------------------------------------------------- strips */

/* The question nobody was ever asked: background.js has recorded the moment
   you went idle since the day it was written, /api/timer/trim has been able
   to stop the clock at that moment for just as long, and nothing ever put
   the question. It waits here rather than arriving as a notification — the
   extension's own page promises no prompts about idle time, and a Mac having
   a Notification Centre is not a reason to break it. */
private struct Away: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    let since = Date(timeIntervalSince1970: (model.snapshot.awaySince ?? 0) / 1000)
    let minutes = max(1, Int(Date().timeIntervalSince(since) / 60))
    let locked = model.snapshot.awayKind == "locked"

    VStack(alignment: .leading, spacing: 9) {
      HStack(alignment: .top, spacing: 9) {
        Image(systemName: locked ? "lock" : "clock.badge.exclamationmark")
          .font(.system(size: 13))
          .foregroundStyle(.secondary)
          .padding(.top, 1)
        Text("The clock kept going while \(locked ? "your Mac was locked" : "you were away") — about \(hm(minutes)).")
          .font(Face.sans(12))
          .fixedSize(horizontal: false, vertical: true)
      }
      HStack(spacing: 8) {
        GlassButton(title: "Keep it", tint: Paper.accent) { model.keepAway() }
        GlassButton(title: "Stop it at " + since.formatted(date: .omitted, time: .shortened)) { model.trimAway() }
      }
      .padding(.leading, 22)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 14)
    .padding(.vertical, 11)
    .background(Paper.butter.opacity(0.5))
  }
}

/* The account refused something. Said plainly, and only while it is true:
   the panel guesses and then reconciles, so a refusal that went unsaid would
   leave a person believing they had tracked a minute they had not. */
private struct Trouble: View {
  var text: String
  var dismiss: () -> Void

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: "exclamationmark.triangle").font(.system(size: 13)).foregroundStyle(.secondary)
      Text(text).font(Face.sans(12)).lineLimit(2).fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 4)
      GlassButton(title: "OK", action: dismiss)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 8)
    .background(Paper.butter.opacity(0.5))
  }
}

private struct Receipt: View {
  var saved: PanelModel.Saved
  var undo: () -> Void

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: "checkmark.circle").font(.system(size: 13)).foregroundStyle(.secondary)
      Text("\(hm(saved.minutes)) saved to \(saved.name)").font(Face.sans(12)).lineLimit(1)
      Spacer(minLength: 4)
      GlassButton(title: "Undo", action: undo)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 7)
    .background(Paper.sage.opacity(0.5))
  }
}

private struct OfflineStrip: View {
  var running: Bool
  var pending: Int

  var body: some View {
    HStack(spacing: 8) {
      Image(systemName: "icloud.slash").font(.system(size: 11)).foregroundStyle(.secondary)
      Text(running
           ? "The clock keeps running. The entry syncs when you are back."
           : (pending > 0 ? "\(pending) waiting, and sent the moment you are back." : "Kept here, and sent the moment you are back."))
        .font(Face.sans(11)).foregroundStyle(.secondary)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 7)
    .background(Paper.butter.opacity(0.5))
  }
}

/* ------------------------------------------------------------------ rows */

/* The day, up to a point. Not a scrolling list: a menu bar panel is a glance
   at today, and a day with thirty sittings in it is a day to read in the
   timesheet, which is one press away. */
private struct Rows: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  private let cap = 8

  var body: some View {
    let rows = model.rows
    Group {
      if rows.isEmpty {
        VStack(spacing: 3) {
          Text(model.day == model.today ? "Nothing tracked today" : "Nothing tracked that day")
            .font(Face.sans(13)).foregroundStyle(.secondary)
          Text("The plus below starts a timer, or files time already spent.")
            .font(Face.sans(11)).foregroundStyle(.tertiary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 26)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(rows.prefix(cap))) { entry in
            Row(model: model, entry: entry)
            if entry.id != rows.prefix(cap).last?.id { Divider().padding(.leading, 14) }
          }
          if rows.count > cap {
            Button(action: { onOpen("time") }) {
              Text("\(rows.count - cap) more — open the timesheet")
                .font(Face.sans(11)).foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14).padding(.vertical, 8)
                .contentShape(Rectangle())
            }
            .buttonStyle(Press())
          }
        }
      }
    }
  }
}

private struct Row: View {
  @ObservedObject var model: PanelModel
  var entry: Snapshot.Entry
  @State private var hovering = false

  var body: some View {
    let project = model.snapshot.project(entry.project)
    HStack(alignment: .center, spacing: 10) {
      VStack(alignment: .leading, spacing: 2) {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          Text(project?.name ?? "Untitled project")
            .font(Face.sans(13, .semibold)).lineLimit(1)
          if let client = project?.client, !client.isEmpty {
            Text("(\(client))").font(Face.sans(12)).foregroundStyle(.secondary).lineLimit(1)
          }
        }
        Text(entry.description.isEmpty ? "No description" : entry.description)
          .font(Face.sans(11))
          .foregroundStyle(entry.description.isEmpty ? AnyShapeStyle(.tertiary) : AnyShapeStyle(.secondary))
          .lineLimit(1)
      }
      Spacer(minLength: 4)

      Text(hhmm(entry.minutes))
        .font(Face.figure(15)).monospacedDigit()
        .foregroundStyle(entry.running ? AnyShapeStyle(Paper.accent) : AnyShapeStyle(.primary))

      /* A button that says what it does. A 28-point circle with a triangle
         in it is legible once you have learnt it; "Start" needs no learning,
         and the room is there. */
      GlassButton(
        title: entry.running ? "Stop" : "Start",
        symbol: entry.running ? "stop.fill" : "play.fill",
        tint: entry.running ? Paper.accent : nil
      ) {
        if entry.running { model.stop() } else { model.start(entry.project, description: entry.description, entry: entry.id) }
      }
      .help(entry.running ? "Stop the timer" : "Pick this up again")
      .accessibilityLabel(entry.running
        ? "Stop the timer"
        : "Pick up " + (project?.name ?? "this entry") + " again")

      PopMenu(items: [
        .init(title: "Edit…") {
          model.sheet = PanelModel.Draft(entryID: entry.id, project: entry.project, description: entry.description, minutes: entry.minutes, billable: entry.billable, day: entry.day)
        },
        .separator,
        .init(title: "Delete entry") { model.delete(entry) },
      ]) {
        Image(systemName: "ellipsis")
          .font(.system(size: 12))
          .foregroundStyle(.secondary)
          .frame(width: 18, height: 26)
          .contentShape(Rectangle())
      }
      .help("Edit or delete this entry")
      .accessibilityLabel("More for " + (project?.name ?? "this entry"))
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 9)
    .background(background)
    .onHover { hovering = $0 }
  }

  private var background: some View {
    Group {
      if entry.running {
        Paper.accent.opacity(0.14)
      } else if hovering {
        Color.primary.opacity(0.05)
      } else {
        Color.clear
      }
    }
  }
}

/* --------------------------------------------------------------- toolbar */

/* Everything that is not about the day on screen: adding time by hand,
   keeping the panel open, the timesheet, the week you are in, and settings.
   One prominent button and the rest quiet, which is the shape a Mac uses for
   a row of tools — and it gets these five out of the body of the panel,
   where they were competing with the work. */
private struct Toolbar: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void
  var onOpen: (String?) -> Void
  var onSettings: () -> Void

  var body: some View {
    HStack(spacing: 7) {
      Tool(symbol: "plus", help: "Start a timer, or add time by hand", tint: Paper.accent) {
        /* Every fallback has to be a project the picker will show, or the
             sheet opens naming one that is not on its own list. */
        let recent = model.snapshot.latest?.project
        let seed = model.snapshot.project(recent)?.tracksTime == true ? recent : model.snapshot.trackable.first?.id
        model.sheet = PanelModel.Draft(entryID: nil, project: seed, day: model.day)
      }
      Tool(symbol: pinned ? "pin.slash" : "pin",
           help: pinned ? "Put the panel back in the menu bar" : "Keep the panel open",
           action: onPin)
      Tool(symbol: "calendar", help: "Open the timesheet") { onOpen("time") }
      /* Shown whenever you are looking at any day but today -- another day
         of this week counts, which is the commonest way to end up away from
         it and had no way back but finding the right circle in the strip. */
      if !model.isOnToday {
        Button(action: { model.goToday() }) {
          Text("Today")
            .font(Face.sans(12, .medium))
            .foregroundStyle(.primary)
            .padding(.horizontal, 11)
            .frame(height: 26)
            .glassy(.capsule, tint: nil, showing: true)
            .contentShape(Capsule())
        }
        .buttonStyle(Press())
        .help("Back to today")
        .accessibilityLabel("Back to today")
      }
      Spacer(minLength: 0)
      Tool(symbol: "gearshape", help: "Settings", action: onSettings)
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 8)
  }

  private struct Tool: View {
    var symbol: String
    var help: String
    var tint: Color?
    var action: () -> Void

    var body: some View {
      Button(action: action) {
        Image(systemName: symbol)
          .font(.system(size: 13, weight: tint == nil ? .regular : .semibold))
          .foregroundStyle(tint == nil ? AnyShapeStyle(.primary) : AnyShapeStyle(Paper.onAccent))
          .frame(width: 32, height: 26)
          .glassy(.rect(cornerRadius: 8), tint: tint, showing: true)
          .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .help(help)
      .accessibilityLabel(help)
    }
  }
}

/* -------------------------------------------------------- adding by hand */

/* In place rather than in a sheet: a popover that grows a sheet is a window
   inside a thing that is not a window. */
private struct AddTime: View {
  @ObservedObject var model: PanelModel
  @State var draft: PanelModel.Draft
  @State private var duration: String = ""
  @FocusState private var focus: Bool

  init(model: PanelModel, draft: PanelModel.Draft) {
    self.model = model
    var seeded = draft
    if seeded.day == nil { seeded.day = model.day }
    _draft = State(initialValue: seeded)
    _duration = State(initialValue: draft.minutes > 0 ? hm(draft.minutes) : "")
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Text(title).font(Face.sans(13, .semibold))

      if shut {
        /* The same sentence the desk and the extension say, because it is
           the same fact about the account. */
        VStack(alignment: .leading, spacing: 4) {
          Text("No hourly project to track against")
            .font(Face.sans(12, .medium))
            .foregroundStyle(Paper.body)
          Text(model.snapshot.projects.isEmpty
               ? "Time is tracked by the hour. Add an hourly project and the clock has somewhere to go."
               : "Time is tracked by the hour, and every project you have is priced at a fixed value. Add an hourly project and the clock has somewhere to go.")
            .font(Face.sans(11))
            .foregroundStyle(Paper.secondary)
            .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.bottom, 2)
      } else {
      PopMenu(items: model.snapshot.trackable.map { project in
        .init(title: project.client.isEmpty ? project.name : "\(project.name) — \(project.client)") {
          draft.project = project.id
        }
      }) {
        HStack {
          Text(model.snapshot.project(draft.project)?.name ?? "Choose a project")
            .font(Face.sans(13))
            .foregroundStyle(draft.project == nil ? AnyShapeStyle(.secondary) : AnyShapeStyle(.primary))
          Spacer()
          Image(systemName: "chevron.up.chevron.down").font(.system(size: 9)).foregroundStyle(.secondary)
        }
        .padding(.horizontal, 10).padding(.vertical, 7)
        .glassy(.rect(cornerRadius: 8), tint: nil, showing: true)
        .contentShape(Rectangle())
      }

      /* The system's own field, rather than a drawn one. It was drawn, with
         a fill and a border chosen by hand, and every unstyled thing in it
         -- the text, the placeholder, the caret -- went on picking its own
         colour, which in dark mode was white on cream. */
      HStack(spacing: 8) {
        TextField("1h 30", text: $duration)
          .textFieldStyle(.roundedBorder)
          .font(Face.sans(13))
          .frame(width: 92)
          .focused($focus)
        TextField("What were you doing?", text: $draft.description)
          .textFieldStyle(.roundedBorder)
          .font(Face.sans(13))
      }

      /* THE DAY, which this sheet could not say before: an entry went to
         whatever day the strip was showing. The system's own picker, in the
         field style the row above already uses -- a drawn one here would be
         a second calendar to keep in step with the desk's. */
      HStack(spacing: 8) {
        /* fixedSize, because a field DatePicker in an HStack takes every
           point offered it and a Spacer does not stop it: it came out 344
           wide beside a 92-wide duration, which is a date field pretending
           to be a paragraph. Its intrinsic width rather than a number
           guessed here, so a locale that writes dates longer still fits. */
        DatePicker("", selection: dayBinding, displayedComponents: .date)
          .datePickerStyle(.field)
          .labelsHidden()
          .font(Face.sans(13))
          .fixedSize()
        if !isToday {
          Button("Today") { draft.day = PanelModel.localDay }
            .buttonStyle(.link)
            .font(Face.sans(11))
        }
        Spacer(minLength: 0)
      }

      Toggle(isOn: $draft.billable) {
        Text("Billable").font(Face.sans(12)).foregroundStyle(.secondary)
      }
      .toggleStyle(.checkbox)
      }

      /* WHAT THIS SHEET CAN DO, AND WHEN.
       *
       * Save used to be a guard that returned: an entry with no minutes on
       * it -- the one a running timer is writing to, for instance -- could
       * have its description changed and the button would do nothing at
       * all, silently, for ever. A control that cannot act says so by
       * looking like it cannot.
       *
       * And this is the only door now. The panel had a Start in the day bar
       * and another in the empty day, which is two buttons for an act that
       * also has one on every row, in the menu bar item and in the Timer
       * menu. One way in: the plus, and then either start the clock or file
       * the time that has already gone.
       *
       * ONE BUTTON, not two. Start and Add it stood side by side with one of
       * them always greyed, which is the sheet showing its working: the
       * duration field has already answered the question, so the button can
       * simply be the answer. Empty, and it starts the clock; a length, and
       * it files it. The web says it in the same words off the same reading
       * -- sheetIntent in involets-chrome.jsx. */
      HStack(spacing: 8) {
        if !shut {
          GlassButton(title: primaryTitle, symbol: intent == .start ? "play.fill" : nil, tint: ready ? Paper.accent : nil) {
            guard ready else { return }
            if intent == .start {
              guard let project = draft.project else { return }
              model.sheet = nil
              model.start(project, description: draft.description)
            } else {
              commit()
            }
          }
          .disabled(!ready)
          .opacity(ready ? 1 : 0.45)
          .keyboardShortcut(.defaultAction)
        }
        GlassButton(title: shut ? "Close" : "Cancel") { model.sheet = nil }
          .keyboardShortcut(.cancelAction)
      }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    /* Asked for its own height rather than given one: a stack squeezed into
       a popover that has not resized yet compresses whatever will compress,
       which is how the sheet's title ended up under the strip above it. */
    .fixedSize(horizontal: false, vertical: true)
    .tint(Paper.accent)
    .onAppear { focus = true }
  }

  private var typed: Int? { parseDuration(duration) }

  /* An account with no hourly project cannot be asked any of this. */
  private var shut: Bool { draft.entryID == nil && model.snapshot.trackable.isEmpty }

  /* The one reading, made in Model.swift where something can check it. */
  private var intent: PanelModel.Intent {
    PanelModel.Intent.of(
      entryID: draft.entryID,
      typedMinutes: typed ?? 0,
      day: draft.day ?? model.day,
      today: PanelModel.localDay
    )
  }

  private var title: String { shut ? "Track time" : intent.sheetTitle }
  private var primaryTitle: String { intent.primaryTitle }

  /* An edit only needs a project. Leaving the length alone is a perfectly
     ordinary thing to want, and zero is a perfectly ordinary length for the
     entry a running timer is filling. */
  private var ready: Bool {
    guard draft.project != nil else { return false }
    return intent != .add || draft.entryID != nil || (typed ?? 0) > 0
  }

  private var isToday: Bool { (draft.day ?? model.day) == PanelModel.localDay }

  /* The stored day is an ISO string; the picker speaks Date. Both ends go
     through the LOCAL formatter, and that symmetry is the whole of it:
     Clock.iso reads and writes UTC, so a date parsed there arrives at
     midnight UTC and a picker west of Greenwich draws it as the day before.
     A day it cannot read leaves the picker on today. */
  private var dayBinding: Binding<Date> {
    Binding(
      get: { Clock.localFormatter.date(from: draft.day ?? model.day) ?? Date() },
      set: { draft.day = Clock.localFormatter.string(from: $0) }
    )
  }

  private func commit() {
    var out = draft
    out.minutes = typed ?? draft.minutes
    guard out.project != nil else { return }
    model.sheet = nil
    model.save(out)
  }
}

/* "90", "1:30", "1h30", "1h 30m", "1.5h" — what a person types when asked
   for a length of time, rather than one blessed spelling of it. */
func parseDuration(_ text: String) -> Int? {
  let s = text.trimmingCharacters(in: .whitespaces).lowercased()
  guard !s.isEmpty else { return nil }
  if s.contains(":") {
    let parts = s.split(separator: ":")
    let h = Int(parts.first ?? "0") ?? 0
    let m = parts.count > 1 ? (Int(parts[1]) ?? 0) : 0
    return h * 60 + m
  }
  if let h = s.range(of: "h") {
    let hours = Double(s[s.startIndex..<h.lowerBound].trimmingCharacters(in: .whitespaces)) ?? 0
    let rest = s[h.upperBound...].replacingOccurrences(of: "m", with: "").trimmingCharacters(in: .whitespaces)
    return Int(hours * 60) + (Int(rest) ?? 0)
  }
  if s.hasSuffix("m") { return Int(s.dropLast().trimmingCharacters(in: .whitespaces)) }
  return Int(s)
}

/* -------------------------------------------------------------- the glass */

/* LIQUID GLASS, ASKED FOR RATHER THAN ASSUMED.
 *
 * `glassEffect` arrived in macOS 26. This app still says it runs on 13, and
 * a control that vanishes on an older Mac is worse than one that is merely
 * flat there — so the fallback is a bordered fill, which is what those
 * systems draw for the same control anyway. */
extension View {
  @ViewBuilder
  func glassy(_ shape: some Shape & InsettableShape, tint: Color?, showing: Bool) -> some View {
    if showing {
      if #available(macOS 26.0, *) {
        if let tint {
          self.glassEffect(.regular.tint(tint).interactive(), in: shape)
        } else {
          self.glassEffect(.regular.interactive(), in: shape)
        }
      } else {
        self
          .background(shape.fill(tint ?? Color(nsColor: .controlBackgroundColor)))
          .overlay(shape.strokeBorder(tint == nil ? Color(nsColor: .separatorColor) : Color.clear))
      }
    } else {
      self
    }
  }
}

/* THE PRESS HAS TO ANSWER.
 *
 * Every button in here was .plain, which draws the label and nothing else:
 * no pressed state, no acknowledgement, nothing between the click and
 * whatever happens next. On a press that is followed by a network round trip
 * -- which most of these are -- that reads as the app having missed it, and
 * the honest response is to click again.
 *
 * It is the cheapest thing in the panel and the largest part of whether it
 * feels quick. Measured, the drawing was never slow: eleven milliseconds a
 * frame before any of the caching this file also gained. What was slow was
 * that nothing moved when you touched it.
 */
struct Press: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.94 : 1)
      .opacity(configuration.isPressed ? 0.7 : 1)
      .animation(.spring(response: 0.18, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/* One button, everywhere: a label, sometimes a symbol, and glass under it.
   Tinted when it is the act being offered, plain when it is the alternative
   to it. */
struct GlassButton: View {
  var title: String
  var symbol: String?
  var tint: Color?
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 5) {
        if let symbol { Image(systemName: symbol).font(.system(size: 9)) }
        Text(title).font(Face.sans(12, .medium))
      }
      .foregroundStyle(tint == nil ? AnyShapeStyle(.primary) : AnyShapeStyle(Paper.onAccent))
      .padding(.horizontal, 11)
      .padding(.vertical, 5)
      .glassy(.capsule, tint: tint, showing: true)
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
  }
}

/* A REAL MENU.
 *
 * SwiftUI's Menu would do, and does not: it has to be stripped of its
 * indicator and its border to sit in a row this size, and it draws as a
 * placeholder in anything that renders the view rather than hosts it —
 * which is how the panel's own picture came back with a yellow "not
 * supported" square where the ⋯ belongs.
 *
 * An NSMenu is what a Mac opens anyway. It walks with the arrow keys, reads
 * itself to VoiceOver, and knows where the screen edge is. */
struct PopMenu<Label: View>: View {
  var items: [Item]
  @ViewBuilder var label: () -> Label

  struct Item {
    var title: String
    var divider = false
    var action: () -> Void = {}
    static var separator: Item { Item(title: "", divider: true) }
  }

  var body: some View {
    Button(action: show) { label() }
      .buttonStyle(Press())
  }

  private func show() {
    let menu = NSMenu()
    for item in items {
      if item.divider { menu.addItem(.separator()); continue }
      let target = MenuAction(item.action)
      let entry = NSMenuItem(title: item.title, action: #selector(MenuAction.fire), keyEquivalent: "")
      entry.target = target
      /* Held by the item, or the target is gone before the menu is read. */
      entry.representedObject = target
      menu.addItem(entry)
    }
    /* in: nil means the point is in screen coordinates, which is where the
       pointer already is. */
    menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
  }
}

final class MenuAction: NSObject {
  private let run: () -> Void
  init(_ run: @escaping () -> Void) { self.run = run }
  @objc func fire() { run() }
}

/* --------------------------------------------------------- not connected */

/* The Involets wordmark, the same drawing the desk and the extension carry
   (public/app/logo/involets-full.svg, copied in by build.sh). Loaded as a
   template, so it is ink and not a picture: black on the light panel and
   white on the dark one, the way the brand is set on either paper. */
struct Wordmark: View {
  var height: CGFloat = 30
  @Environment(\.colorScheme) private var scheme

  private static let image: NSImage? = {
    guard
      let url = Bundle.main.url(forResource: "involets-full", withExtension: "svg", subdirectory: "Resources"),
      let image = NSImage(contentsOf: url)
    else { return nil }
    image.isTemplate = true
    return image
  }()

  var body: some View {
    if let image = Self.image {
      Image(nsImage: image)
        .renderingMode(.template)
        .resizable()
        .aspectRatio(contentMode: .fit)
        .frame(height: height)
        .foregroundStyle(scheme == .dark ? Color.white : Color.black)
        .accessibilityLabel("Involets")
    } else {
      Text("Involets").font(Face.figure(24))
    }
  }
}

private struct Welcome: View {
  var onConnect: () -> Void
  var onOpen: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      Wordmark()
        .padding(.bottom, 16)
      Text("Connect this Mac").font(Face.figure(19))
      Text("It tracks against the projects on your desk, so it needs to know whose desk it is. There is no password to type — connecting picks up the session you already have.")
        .font(Face.sans(12))
        .foregroundStyle(.secondary)
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .padding(.top, 7)
      HStack(spacing: 8) {
        GlassButton(title: "Connect", tint: Paper.accent, action: onConnect)
        GlassButton(title: "Open Involets", action: onOpen)
      }
      .padding(.top, 18)
    }
    .padding(.horizontal, 24)
    .padding(.vertical, 26)
    .frame(width: 380)
  }
}
