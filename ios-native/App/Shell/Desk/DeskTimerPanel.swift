import SwiftUI

/* The desk's timer panel (TimerPanel in involets-chrome.jsx), in the menu
 * bar's timer menu and, compact, in the Timer widget: the selected day with
 * arrows, the week (where the hours went), the day's rows with play or stop
 * on each, and Add time and Timesheet under a rule. */
struct DeskTimerPanel: View {
  var compact: Bool
  var dismiss: () -> Void = {}

  @Environment(TimerModel.self) private var timer
  @Environment(DeskNav.self) private var nav
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      heading
      week
      rowsList
      footer
    }
  }

  // MARK: the day and the week

  private var heading: some View {
    HStack(spacing: 6) {
      IconButton("chevron-left", label: "Previous day", size: 30, kind: .ghost) { timer.stepDay(-1) }
        .frame(width: 30, height: 30)
      Text(timer.isOnToday ? "Today \u{2022} \(Clock.text(timer.day, "d MMM"))" : Clock.text(timer.day, "d MMM"))
        .eyebrow()
        .lineLimit(1)
        .frame(maxWidth: .infinity)
      IconButton("chevron-right", label: "Next day", size: 30, kind: .ghost) { timer.stepDay(1) }
        .frame(width: 30, height: 30)
        .disabled(!timer.canStepForward)
        .opacity(timer.canStepForward ? 1 : 0.4)
      if !timer.isOnToday {
        PaperButton("Today", kind: .ghost, size: .sm) { timer.goToday() }
      }
    }
    .padding(.horizontal, 2).padding(.bottom, 6)
  }

  private var days: [String] {
    let monday = DeskDays.monday(of: timer.day)
    return (0..<7).map { Clock.shift(monday, days: $0) }
  }

  private var week: some View {
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      let cells = days.enumerated().map { n, iso in dayCell(iso, letter: ["M", "T", "W", "T", "F", "S", "S"][n], now: ctx.date) }
      Group {
        if compact {
          /* four to a row, the last three centred (flex-wrap, justify centre) */
          GeometryReader { geo in
            let w = (geo.size.width - 6) / 4
            VStack(spacing: 2) {
              HStack(spacing: 2) { ForEach(0..<4, id: \.self) { cells[$0].frame(width: w) } }
              HStack(spacing: 2) { ForEach(4..<7, id: \.self) { cells[$0].frame(width: w) } }
            }
            .frame(width: geo.size.width)
          }
          .frame(height: 96)
        } else {
          HStack(spacing: 2) {
            ForEach(Array(cells.enumerated()), id: \.offset) { $0.element }
          }
        }
      }
    }
    .padding(.horizontal, compact ? 2 : 4)
    .padding(.bottom, compact ? 10 : 12)
    .overlay(alignment: .bottom) { Rule() }
  }

  private func dayCell(_ iso: String, letter: String, now: Date) -> some View {
    let on = iso == timer.day
    let isToday = iso == timer.today
    let total = minutes(on: iso, now: now)
    return Button { timer.select(iso) } label: {
      VStack(spacing: 3) {
        Text(letter)
          .font(Typo.sans(11, medium: true))
          .foregroundStyle(on || isToday ? P.ink : P.muted)
          .frame(width: 22, height: 22)
          .background(on ? P.blue : .clear, in: Circle())
          .overlay { if !on && isToday { Circle().strokeBorder(P.blue, lineWidth: 1) } }
        Text(hhmm(total))
          .font(Typo.sans(10))
          .foregroundStyle(on ? P.ink : (total > 0 ? P.secondary : P.faint))
      }
      .frame(maxWidth: .infinity)
      .padding(.top, 5).padding(.bottom, 4)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .disabled(iso > timer.today)
    .hoverEffect(.highlight)
    .accessibilityLabel("\(Clock.text(iso, "EEEE d MMMM")), \(hhmm(total))")
    .accessibilityAddTraits(on ? .isSelected : [])
  }

  private func minutes(on iso: String, now: Date) -> Int {
    if let d = timer.shown.week.first(where: { $0.day == iso }) { return timer.total(d, at: now) }
    return timer.shown.entries.filter { $0.day == iso }.reduce(0) { $0 + timer.minutes(of: $1, at: now) }
  }

  // MARK: the day's rows

  private struct DayRow: Identifiable {
    var id: String
    var project: String?
    var entry: Snapshot.Entry?
    var live: Bool
  }

  private var dayRows: [DayRow] {
    var rows = timer.rows.map { DayRow(id: $0.id, project: $0.project, entry: $0, live: $0.running) }
    if let run = timer.snapshot.running, timer.isOnToday, !rows.contains(where: { $0.live }) {
      rows.insert(DayRow(id: "live", project: run.project, entry: nil, live: true), at: 0)
    }
    return rows
  }

  private var noProjects: Bool { timer.snapshot.projects.isEmpty }

  @ViewBuilder private var rowsList: some View {
    let rows = dayRows
    if rows.isEmpty {
      VStack(spacing: 9) {
        Icon(noProjects ? "folder-plus" : (timer.isOnToday ? "timer" : "calendar"), size: 17)
          .foregroundStyle(P.ink)
          .frame(width: 34, height: 34)
          .background(noProjects ? P.accentWash : P.butter, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
          .rotationEffect(.degrees(-4))
        Text(noProjects ? "No projects yet" : (timer.isOnToday ? "Nothing tracked today" : "Nothing tracked on \(Clock.text(timer.day, "d MMM"))"))
          .font(Typo.bodyMedium).foregroundStyle(P.ink)
        if noProjects || !timer.isOnToday {
          Text(noProjects ? "You track time against a project, so start with one." : "Nothing tracked yet today. You can still add time you worked.")
            .font(Typo.supporting).foregroundStyle(P.muted)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 210)
        }
        if !noProjects, timer.isOnToday {
          PaperButton("Start a timer", icon: "play", kind: .secondary, size: .sm) {
            dismiss()
            timer.startLatest()
          }
          .disabled(desk.readOnly)
        }
      }
      .frame(maxWidth: .infinity)
      .padding(.horizontal, 14).padding(.top, 22).padding(.bottom, 18)
    } else {
      ScrollView {
        VStack(spacing: 0) {
          ForEach(rows) { row in rowView(row) }
        }
        .padding(.top, 6)
      }
      .scrollBounceBehavior(.basedOnSize)
      .frame(maxHeight: compact ? 168 : 236)
      .fixedSize(horizontal: false, vertical: true)
      .padding(.horizontal, -6)
    }
  }

  private func rowView(_ row: DayRow) -> some View {
    let p = timer.shown.project(row.project) ?? timer.snapshot.project(row.project)
    let dense = compact
    return HStack(alignment: .top, spacing: dense ? 7 : 10) {
      VStack(alignment: .leading, spacing: 1) {
        Text(p?.client ?? "").font(Typo.sans(dense ? 10 : 11, medium: true)).textCase(.uppercase).tracking(0.6)
          .foregroundStyle(P.muted).lineLimit(1)
        Text(p?.name ?? "Untitled project").font(Typo.sans(dense ? 12 : 14, medium: true)).foregroundStyle(P.ink)
        TimelineView(.periodic(from: .now, by: 30)) { ctx in
          Text(hhmm(rowMinutes(row, now: ctx.date)))
            .font(Typo.display(dense ? 13 : 15)).foregroundStyle(P.ink)
        }
        .padding(.top, 1)
        if let what = row.entry?.description ?? (row.live ? timer.snapshot.running?.description : nil), !what.isEmpty {
          Text(what).font(Typo.sans(dense ? 11 : 13)).foregroundStyle(P.secondary).lineLimit(1)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      HStack(spacing: 2) {
        Button {
          if row.live { timer.stop() } else if let e = row.entry {
            timer.start(e.project, description: e.description, entry: e.day == timer.today ? e.id : nil)
          } else { timer.start(row.project) }
        } label: {
          Icon(row.live ? "square" : "play", size: 12)
            .foregroundStyle(row.live ? P.ink : P.secondary)
            .frame(width: 28, height: 28)
            .background(Color.white, in: Circle())
            .overlay(Circle().strokeBorder(row.live ? P.green : P.subtle, lineWidth: 1))
            .contentShape(Circle())
        }
        .buttonStyle(PressScale())
        .disabled(desk.readOnly)
        .hoverEffect(.lift)
        .accessibilityLabel(row.live ? "Stop timer" : "Resume \(row.entry?.description.isEmpty == false ? row.entry!.description : (p?.name ?? "entry"))")
        if let e = row.entry {
          IconButton("ellipsis", label: "Actions for \(p?.name ?? "entry")", size: 30, kind: .ghost) {
            overlay.showMenu([
              .init(title: "Edit timer", icon: "pencil") { dismiss(); timer.sheet = timer.draft(for: e) },
              .divider(),
              .init(title: "Delete entry", icon: "trash-2", danger: true) {
                overlay.confirm("Delete this time entry?",
                                message: "\(e.minutes / 60)h \(e.minutes % 60)m on \(p?.name ?? "this project"). This can\u{2019}t be undone.",
                                confirm: "Delete") { timer.delete(e) }
              },
            ], title: e.description.isEmpty ? "Untitled entry" : e.description)
          }
          .frame(width: 30, height: 30)
        }
      }
    }
    .padding(.horizontal, dense ? 8 : 10).padding(.vertical, dense ? 5 : 8)
    .background(row.live ? P.accentSurface : .clear, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
    .contentShape(.rect)
    .onTapGesture { if let e = row.entry { dismiss(); timer.sheet = timer.draft(for: e) } }
    .hoverEffect(.highlight)
  }

  private func rowMinutes(_ row: DayRow, now: Date) -> Int {
    if let e = row.entry { return timer.minutes(of: e, at: now) }
    if let clock = timer.clock { return max(0, Int(now.timeIntervalSince(clock.anchor) / 60)) }
    return 0
  }

  // MARK: Add time and Timesheet

  private var footer: some View {
    HStack(spacing: compact ? 4 : 6) {
      if !noProjects {
        PaperButton("Add time", icon: "plus", kind: .ghost, size: .sm, fill: compact) {
          dismiss()
          timer.sheet = timer.newDraft()
        }
        .disabled(desk.readOnly)
      }
      if !compact { Spacer(minLength: 0) }
      PaperButton(compact ? "Timesheet" : "Open Timesheet", icon: "clock", kind: .ghost, size: .sm, fill: compact) {
        dismiss()
        nav.open(.timesheet)
      }
    }
    .padding(.top, 8)
    .overlay(alignment: .top) { Rule() }
  }
}

/* Days as the desk files them (ISO, the phone's own zone). */
enum DeskDays {
  private static let cal: Calendar = {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = TimeZone(identifier: "UTC")!
    return c
  }()

  private static let parser: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone(identifier: "UTC")
    f.dateFormat = "yyyy-MM-dd"
    return f
  }()

  /* the Monday of the week an ISO day is in */
  static func monday(of iso: String) -> String {
    guard let d = parser.date(from: iso) else { return iso }
    let weekday = cal.component(.weekday, from: d)   // 1 Sunday ... 7 Saturday
    return Clock.shift(iso, days: -((weekday + 5) % 7))
  }
}
