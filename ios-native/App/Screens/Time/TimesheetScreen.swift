import SwiftUI

/* The Timesheet (involets-screens.jsx, TimeScreen): the controls (the member
 * picker in a company's space, Add time, the week or month stepper, Return to
 * today, Day / Week / Month), the week strip or the month's calendar, the
 * project filter and the count; then the chosen day's entries in a card per
 * project, the week as a grid, or the month's days. In a company's space the
 * entries are the chosen member's (Members.swift, the desk's memberScope).
 * Every add and edit opens the one timer sheet (EntrySheet). */
struct TimesheetScreen: View {
  enum Span: String, CaseIterable { case day = "Day", week = "Week", month = "Month" }

  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  @State private var span: Span = .day
  @State private var weekOff = 0
  @State private var monthOff = 0
  @State private var picked = Clock.localDay
  @State private var filter: String?

  private var today: String { Clock.localDay }
  private var ents: [EntryRow] { desk.scopedEntries() }

  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      let now = ctx.date
      ScreenScroll {
        header(now)
        content(now)
      }
      #if DEBUG
      .defaultScrollAnchor(ProcessInfo.processInfo.environment["IV_SCROLL"] == "bottom" ? .bottom : .top)
      #endif
    }
    #if DEBUG
    .task {
      /* IV_SHEET=add|edit opens the timer sheet (screenshots) */
      let env = ProcessInfo.processInfo.environment
      if let s = env["IV_SPAN"], let v = Span(rawValue: s) { span = v }
      switch env["IV_SHEET"] {
      case "add": openNew()
      case "edit": if let e = ents.first { openEdit(e) }
      default: break
      }
    }
    #endif
  }

  // MARK: - figures

  private var clock: RunningClock? { timer.clock }
  private func mins(_ list: [EntryRow], _ now: Date) -> Int { desk.minutes(list, clock: clock, at: now) }
  private func on(_ day: String) -> [EntryRow] { ents.filter { $0.date == day } }

  private var weekDays: [String] { DeskStore.weekDays(offset: weekOff, today: today) }
  private var month: (first: String, cells: [String]) { DeskStore.monthCells(offset: monthOff, today: today) }

  /* the days the list shows, newest first */
  private var days: [String] {
    switch span {
    case .day: return [picked]
    case .week: return weekDays.reversed()
    case .month: return month.cells.filter { DeskStore.sameMonth($0, month.first) }.reversed()
    }
  }

  private var shown: [EntryRow] {
    let set = Set(days)
    return ents.filter { (filter == nil || $0.projectId == filter) && set.contains($0.date) }
  }

  private var awayFromToday: Bool { weekOff != 0 || monthOff != 0 || picked != today }

  private var stepperLabel: String {
    if span == .month {
      return monthOff == 0 ? "This month" : Clock.text(month.first, "MMMM yyyy")
    }
    return weekOff == 0 ? "This week" : Clock.short(weekDays[0]) + " – " + Clock.short(weekDays[6])
  }

  private var rangeLabel: String {
    switch span {
    case .day: return (picked == today ? "Today, " : "") + Clock.short(picked)
    case .week: return "Week of " + Clock.short(weekDays[0]) + " – " + Clock.short(weekDays[6])
    case .month: return Clock.text(month.first, "MMMM yyyy")
    }
  }

  // MARK: - the header

  @ViewBuilder private func header(_ now: Date) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      ScreenHeader(title: "Timesheet") {
        if desk.inCompany && !desk.people.isEmpty { TimeMemberPicker() }
        PaperButton("Add time", icon: "plus", size: .sm) { openNew() }
          .disabled(desk.readOnly)
        stepper
        if awayFromToday {
          PaperButton("Return to today", kind: .ghost, size: .sm) {
            withAnimation(.snappy) { weekOff = 0; monthOff = 0; picked = today }
          }
        }
        Segmented(options: Span.allCases.map { ($0, $0.rawValue) }, selection: $span, small: true)
      }

      Group {
        if span == .month { MonthCalendar(cells: month.cells, first: month.first, picked: picked, today: today,
                                          minutes: { mins(on($0), now) }, onPick: pick) }
        else { weekStrip(now) }
      }
      .padding(.top, 16)

      if phone && span != .month {
        HStack(alignment: .firstTextBaseline) {
          Text("This week").font(Typo.supporting).foregroundStyle(P.muted)
          Spacer()
          Text(hhmm(weekDays.reduce(0) { $0 + mins(on($1), now) })).font(Typo.sans(17, medium: true)).monospacedDigit().foregroundStyle(P.ink)
        }
        .padding(.top, 8)
      }

      filterRow.padding(.top, 14)
    }
  }

  private var stepper: some View {
    HStack(spacing: 2) {
      IconButton("chevron-left", label: span == .month ? "Previous month" : "Previous week", size: 30, kind: .ghost) {
        withAnimation(.snappy) { if span == .month { monthOff -= 1 } else { weekOff -= 1 } }
      }
      .frame(width: 32, height: 32)
      Text(stepperLabel).font(Typo.supportingMedium).foregroundStyle(P.ink).lineLimit(1)
        .frame(minWidth: 128)
        .contentTransition(.numericText())
      IconButton("chevron-right", label: span == .month ? "Next month" : "Next week", size: 30, kind: .ghost) {
        withAnimation(.snappy) { if span == .month { monthOff += 1 } else { weekOff += 1 } }
      }
      .frame(width: 32, height: 32)
      .disabled(span == .month ? monthOff >= 0 : weekOff >= 0)
      .opacity((span == .month ? monthOff >= 0 : weekOff >= 0) ? 0.4 : 1)
    }
    .padding(2)
    .background(Color.white, in: Capsule())
    .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
    .elevation(.buttonSm)
    .sensoryFeedback(.selection, trigger: weekOff + monthOff * 100)
  }

  private func weekStrip(_ now: Date) -> some View {
    HStack(alignment: .center, spacing: 2) {
      ForEach(Array(weekDays.enumerated()), id: \.element) { n, day in
        let chosen = day == picked
        let m = mins(on(day), now)
        Button { pick(day) } label: {
          VStack(spacing: 2) {
            Text(["M", "T", "W", "T", "F", "S", "S"][n])
              .font(Typo.sans(13, medium: chosen))
              .foregroundStyle(chosen || day == today ? P.ink : P.muted)
            if !phone {
              Text(Clock.short(day)).font(Typo.sans(11)).monospacedDigit().foregroundStyle(chosen ? P.ink : P.muted).lineLimit(1)
            }
            Text(hhmm(m)).font(Typo.sans(phone ? 12 : 15, medium: true)).monospacedDigit()
              .foregroundStyle(chosen || m > 0 ? P.ink : P.muted)
          }
          .frame(maxWidth: .infinity)
          .padding(.top, 7).padding(.bottom, 8)
          .overlay(alignment: .bottom) { Rectangle().fill(chosen ? P.blue : .clear).frame(height: 2) }
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(Clock.text(day, "EEEE d MMMM")), \(DeskStore.durationText(m))")
        .accessibilityAddTraits(chosen ? .isSelected : [])
      }
      if !phone {
        Rectangle().fill(P.hairline).frame(width: 1).padding(.horizontal, 8)
        VStack(alignment: .trailing, spacing: 2) {
          Text("Week").eyebrow()
          Text(hhmm(weekDays.reduce(0) { $0 + mins(on($1), now) })).font(Typo.sans(17, medium: true)).monospacedDigit().foregroundStyle(P.ink)
        }
        .frame(minWidth: 84, alignment: .trailing)
      }
    }
    .fixedSize(horizontal: false, vertical: true)
    .padding(.bottom, 12)
    .overlay(alignment: .bottom) { Rectangle().fill(P.hairline).frame(height: 1) }
    .sensoryFeedback(.selection, trigger: picked)
  }

  @ViewBuilder private var filterRow: some View {
    let options: [(String?, String)] = [(nil, "All projects (\(desk.activeProjects.count))")]
      + desk.activeProjects.map { (Optional($0.id), $0.name) }
    let picker = PickerField(options: options, selection: $filter, icon: "folder", height: 36, title: "Project")
    let clear = PaperButton("Clear", icon: "x", kind: .ghost, size: .sm) { filter = nil }
    let count = Text("\(shown.count) \(shown.count == 1 ? "entry" : "entries")").font(Typo.supporting).foregroundStyle(P.muted)
    if phone {
      VStack(alignment: .leading, spacing: 8) {
        picker
        HStack { if filter != nil { clear }; Spacer(); count }
      }
    } else {
      HStack(spacing: 8) {
        picker.frame(width: 260)
        if filter != nil { clear }
        Spacer()
        count
      }
    }
  }

  // MARK: - the body

  @ViewBuilder private func content(_ now: Date) -> some View {
    if span == .month {
      monthSummary(now).padding(.top, 4)
    }
    if span == .week {
      WeekGrid(days: weekDays, today: today, entries: ents.filter { filter == nil || $0.projectId == filter },
               minutes: { mins($0, now) }, isThisWeek: weekOff == 0,
               onAdd: { project, day in openNew(project: project, day: day) },
               onEdit: openEdit)
        .padding(.top, 4)
    } else if shown.isEmpty {
      empty
    } else {
      let list = days.filter { d in shown.contains { $0.date == d } }
      ForEach(Array(list.enumerated()), id: \.element) { i, day in
        DaySection(day: day, today: today, entries: shown.filter { $0.date == day }, first: i == 0, now: now,
                   onAdd: { openNew(project: $0, day: day) }, onEdit: openEdit, onMenu: menu)
      }
    }
  }

  @ViewBuilder private var empty: some View {
    if ents.isEmpty && !desk.liveEntries.isEmpty && desk.scoped {
      EmptyState(icon: "timer", title: "Nothing from \(desk.memberName) yet",
                 text: "Pick another member, or show everybody's time.", action: "Show all members") {
        Members.shared.set("*", for: desk.space)
      }
    } else if ents.isEmpty {
      if desk.liveProjects.isEmpty {
        EmptyState(icon: "folder-plus", title: "No projects yet", text: "Time is tracked against a project, so that is where to start.",
                   action: "New project") { nav.open(.projects) }
      } else {
        EmptyState(icon: "clock", title: "The time machine is empty", text: "Start the timer when you are ready.",
                   action: "Start timer") { openNew() }
      }
    } else if filter != nil {
      VStack(spacing: 10) {
        EmptyState(icon: "timer", title: "Nothing tracked for that project", text: "Clear the filter, or add the time you already worked.")
        PaperButton("Clear filter", kind: .secondary) { filter = nil }.offset(y: -40)
      }
    } else {
      EmptyState(icon: "timer", title: "Nothing tracked that day",
                 text: "A quiet day. Add the time you already worked, or pick another day above.", action: "Add time") { openNew() }
    }
  }

  private func monthSummary(_ now: Date) -> some View {
    let tracked = mins(shown, now)
    let billable = mins(shown.filter(\.billable), now)
    let value = shown.reduce(0.0) { $0 + desk.value($1, clock: clock, at: now) }
    return Card(padding: 16) {
      FlowRow(spacing: 22) {
        figure("Tracked") { Text(DeskStore.durationText(tracked)).font(Typo.sans(20, medium: true)) }
        figure("Billable") { Text(DeskStore.durationText(billable)).font(Typo.sans(20, medium: true)) }
        figure("Value") { MoneyText(desk.money(value), size: 20) }
        Text("\(shown.count) \(shown.count == 1 ? "entry" : "entries") · \(rangeLabel)")
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
    }
  }

  private func figure<V: View>(_ label: String, @ViewBuilder _ value: () -> V) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(label).eyebrow()
      value().foregroundStyle(P.ink).monospacedDigit()
    }
    .frame(minWidth: 118, alignment: .leading)
  }

  // MARK: - acts

  private func pick(_ day: String) {
    withAnimation(.snappy) { picked = day; span = .day }
  }

  private func openNew(project: String? = nil, day: String? = nil) {
    var d = timer.newDraft()
    if let project, desk.project(project)?.tracksTime == true { d.project = project }
    else if d.project == nil || desk.project(d.project)?.tracksTime != true { d.project = desk.trackableProjects.first?.id }
    d.day = day ?? (span == .day ? picked : today)
    timer.sheet = d
  }

  private func openEdit(_ e: EntryRow) {
    timer.sheet = TimerModel.Draft(entryID: e.id, project: e.projectId, description: e.description,
                                   minutes: e.mins, billable: e.billable, day: e.date.isEmpty ? today : e.date)
  }

  private func menu(_ e: EntryRow) {
    let name = desk.project(e.projectId)?.name ?? "this project"
    overlay.showMenu([
      .init(title: "Edit entry", icon: "pencil") { openEdit(e) },
      .init(title: e.billable ? "Mark non-billable" : "Mark billable", icon: e.billable ? "circle-slash" : "circle-dollar-sign") {
        desk.setBillable(e.id, !e.billable)
        overlay.say(e.billable ? "Marked non-billable" : "Marked billable")
      },
      .divider(),
      .init(title: "Delete", icon: "trash-2", danger: true) {
        overlay.confirm("Delete this time entry?",
                        message: "\(e.mins / 60)h \(e.mins % 60)m on \(name). This can\u{2019}t be undone.",
                        confirm: "Delete") { delete(e) }
      },
    ], title: e.description.isEmpty ? "Untitled entry" : e.description)
  }

  private func delete(_ e: EntryRow) {
    if let snap = timer.shown.entries.first(where: { $0.id == e.id }) {
      timer.delete(snap)
    } else {
      Task {
        if let error = await Client.shared.deleteEntry(e.id) { timer.trouble = error }
        _ = await timer.refresh()
      }
    }
    desk.reloadAfterTimer()
    overlay.say("Time entry deleted")
  }
}

/* Whose time, in a company's space: one pill, the choices as the action
   sheet (IVTEAM.MemberPicker on a phone). */
struct TimeMemberPicker: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    let me = desk.me?.id
    let label = { (p: Person) in p.id == me ? p.name + " (you)" : p.name }
    let current = desk.person(desk.member)
    Button {
      overlay.showMenu([
        Overlay.MenuItem(title: "All members (\(desk.people.count))", checked: desk.member == "*") {
          Members.shared.set("*", for: desk.space)
        },
      ] + desk.people.map { p in
        Overlay.MenuItem(title: label(p), checked: desk.member == p.id) { Members.shared.set(p.id, for: desk.space) }
      }, title: "Whose work to show")
    } label: {
      HStack(spacing: 8) {
        if let current {
          AvatarView(who: Self.who(current), size: 20)
        } else {
          Circle().fill(P.accentSurface).frame(width: 20, height: 20).overlay { Icon("users", size: 12).foregroundStyle(P.ink) }
        }
        Text(current.map(label) ?? "All members").font(Typo.body).foregroundStyle(P.ink).lineLimit(1)
        Icon("chevron-down", size: 16).foregroundStyle(P.muted)
      }
      .padding(.leading, 14).padding(.trailing, 12)
      .frame(height: 36)
      .background(Color.white, in: Capsule())
      .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
      .contentShape(Capsule())
    }
    .buttonStyle(.plain)
    .accessibilityLabel("Whose work to show")
    .accessibilityValue(current.map(label) ?? "All members")
  }

  /* a member as the avatar reads a person */
  static func who(_ p: Person) -> Snapshot.Who? {
    var o: [String: Any] = ["name": p.name]
    if let a = p.avatar { o["avatar"] = a }
    if let ph = p.avatarPhoto { o["photo"] = ph }
    guard let data = try? JSONSerialization.data(withJSONObject: o) else { return nil }
    return try? JSONDecoder().decode(Snapshot.Who.self, from: data)
  }
}
