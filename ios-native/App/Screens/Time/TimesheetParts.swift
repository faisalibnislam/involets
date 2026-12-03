import SwiftUI

/* One day of the Timesheet: its name, date and total, then a card per
 * project with a band in the project's colour and a compact row per entry
 * (play, what it was and its value, the time, the menu), as the web's phone
 * day list draws it. In an iPad window the band carries the larger name, the
 * entry count and a "+" for another sitting, as the desk's does. */
struct DaySection: View {
  var day: String
  var today: String
  var entries: [EntryRow]
  var first: Bool
  var now: Date
  var onAdd: (String?) -> Void
  var onEdit: (EntryRow) -> Void
  var onMenu: (EntryRow) -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(\.phone) private var phone

  private var label: String { day == today ? "Today" : Clock.text(day, "EEEE") }

  /* the projects in the order the day met them */
  private var groups: [(id: String?, items: [EntryRow])] {
    var out: [(id: String?, items: [EntryRow])] = []
    for e in entries {
      if let i = out.firstIndex(where: { $0.id == e.projectId }) { out[i].items.append(e) }
      else { out.append((e.projectId, [e])) }
    }
    return out
  }

  var body: some View {
    let total = desk.minutes(entries, clock: timer.clock, at: now)
    let billable = desk.minutes(entries.filter(\.billable), clock: timer.clock, at: now)
    let value = entries.reduce(0.0) { $0 + desk.value($1, clock: timer.clock, at: now) }
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        Text(label).font(Typo.display(20)).foregroundStyle(P.ink)
        Text(Clock.short(day)).font(Typo.supporting).foregroundStyle(P.muted)
        if !phone {
          Text("\(entries.count) \(entries.count == 1 ? "entry" : "entries")").font(Typo.supporting).foregroundStyle(P.muted)
        }
        Spacer(minLength: 6)
        if !phone && total - billable > 0 {
          HStack(spacing: 5) {
            Icon("circle-slash", size: 12)
            Text("\(DeskStore.durationText(total - billable)) non-billable")
          }
          .font(Typo.supporting).foregroundStyle(P.muted)
          .padding(.trailing, 12)
        }
        if !phone && value > 0 { Text(desk.money(value)).font(Typo.sans(14, medium: true)).monospacedDigit().foregroundStyle(P.ink) }
        Text(DeskStore.durationText(total)).font(Typo.sans(20, medium: true)).monospacedDigit().foregroundStyle(P.ink)
      }
      .padding(.horizontal, 2)
      .padding(.top, first ? 4 : 26)
      .padding(.bottom, 10)
      .accessibilityElement(children: .combine)
      .accessibilityAddTraits(.isHeader)

      VStack(spacing: 12) {
        ForEach(groups, id: \.id) { g in
          ProjectDayCard(projectID: g.id, items: g.items, now: now,
                         onAdd: { onAdd(g.id) }, onEdit: onEdit, onMenu: onMenu)
        }
      }
    }
  }
}

/* A project's sittings on one day: the band, then the rows. */
private struct ProjectDayCard: View {
  var projectID: String?
  var items: [EntryRow]
  var now: Date
  var onAdd: () -> Void
  var onEdit: (EntryRow) -> Void
  var onMenu: (EntryRow) -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  var body: some View {
    let p = desk.project(projectID)
    let tint = Tint.of(p?.tint)
    let client = desk.clientName(p?.clientId)
    let total = desk.minutes(items, clock: timer.clock, at: now)
    VStack(spacing: 0) {
      HStack(spacing: 10) {
        Button { if let id = p?.id { nav.show(.project(id)) } } label: {
          HStack(spacing: 8) {
            Icon("folder", size: 16).foregroundStyle(P.ink.opacity(0.7))
            if phone {
              (Text(p?.name ?? "No project").font(Typo.sans(15, medium: true)).foregroundStyle(P.ink)
               + Text(client.isEmpty ? "" : " · " + client).font(Typo.sans(15)).foregroundStyle(P.secondary))
                .lineLimit(1)
            } else {
              Text(p?.name ?? "No project").font(Typo.display(15)).foregroundStyle(P.ink).lineLimit(1)
              if !client.isEmpty { Text(client).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1) }
              if items.count > 1 { Text("\(items.count) entries").eyebrow().foregroundStyle(P.secondary) }
            }
          }
          .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Open \(p?.name ?? "project")")
        if !phone {
          IconButton("plus", label: "Add another entry on \(p?.name ?? "this project")", size: 30, kind: .ghost, action: onAdd)
            .frame(width: 32, height: 32)
        }
        Spacer(minLength: 6)
        Text(DeskStore.durationText(total)).font(Typo.sans(phone ? 14 : 20, medium: true)).monospacedDigit().foregroundStyle(P.ink)
      }
      .padding(.horizontal, 12).padding(.vertical, phone ? 10 : 9)
      .background(tint.paper)
      .overlay(alignment: .bottom) { if !phone { Rectangle().fill(tint.edge).frame(height: 1) } }

      ForEach(items) { e in
        EntryLine(entry: e, project: p, now: now, onEdit: { onEdit(e) }, onMenu: { onMenu(e) })
      }
    }
    .clipShape(.rect(cornerRadius: Radius.lg, style: .continuous))
    .paper(Radius.lg, elevation: .sm)
  }
}

/* An entry as the phone's compact row: play (or stop, while it runs), what
   it was in two lines at most with its value under it, the time, and ⋯. */
private struct EntryLine: View {
  var entry: EntryRow
  var project: ProjectRow?
  var now: Date
  var onEdit: () -> Void
  var onMenu: () -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer

  var body: some View {
    let m = desk.minutes(entry, clock: timer.clock, at: now)
    let value = desk.value(entry, clock: timer.clock, at: now)
    let live = entry.running && timer.isRunning
    HStack(spacing: 6) {
      IconButton(live ? "square" : "play", label: live ? "Stop the timer" : "Resume this entry", size: 30, kind: .ghost) {
        if live { timer.stop() } else {
          timer.start(entry.projectId, description: entry.description, entry: entry.date == timer.today ? entry.id : nil)
        }
        desk.reloadAfterTimer()
      }
      .frame(width: 34, height: 34)
      .disabled(desk.readOnly || (!live && project?.tracksTime != true))

      Button(action: onEdit) {
        VStack(alignment: .leading, spacing: 2) {
          Text(entry.description.isEmpty ? "No description" : entry.description)
            .font(Typo.sans(14)).foregroundStyle(entry.description.isEmpty ? P.muted : P.ink)
            .lineLimit(2).multilineTextAlignment(.leading)
          HStack(spacing: 0) {
            if !entry.billable { Text("Non-billable") }
            else if value > 0 { Text(desk.money(value)).monospacedDigit() }
            else { Text("Billable") }
            if entry.billed { Text(" · billed") }
          }
          .font(Typo.sans(12)).foregroundStyle(P.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 4)
        .contentShape(.rect)
      }
      .buttonStyle(.plain)

      HStack(spacing: 6) {
        if live { Circle().fill(P.green).frame(width: 7, height: 7) }
        Text(DeskStore.durationText(m)).font(Typo.sans(14, medium: true)).monospacedDigit().foregroundStyle(P.ink)
      }
      .fixedSize()

      IconButton("ellipsis", label: "Actions for \(entry.description.isEmpty ? "this entry" : entry.description)", size: 30, kind: .ghost, action: onMenu)
        .frame(width: 34, height: 34)
    }
    .padding(.vertical, 6).padding(.leading, 4).padding(.trailing, 6)
    .background(live ? P.accentWash : Color.clear)
  }
}

/* The week as a grid (Week): one row per project touched, one cell per day;
   a cell edits its one sitting, adds to an empty day, or asks which of
   several. Scrolls sideways on a phone, as the web's table does. */
struct WeekGrid: View {
  var days: [String]
  var today: String
  var entries: [EntryRow]
  var minutes: ([EntryRow]) -> Int
  var isThisWeek: Bool
  var onAdd: (String?, String) -> Void
  var onEdit: (EntryRow) -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  private let letters = ["M", "T", "W", "T", "F", "S", "S"]
  private let projectW: CGFloat = 190, dayW: CGFloat = 64, totalW: CGFloat = 84

  private var rows: [String?] {
    var seen: [String?] = []
    for d in days { for e in entries where e.date == d && !seen.contains(e.projectId) { seen.append(e.projectId) } }
    return seen
  }

  var body: some View {
    if rows.isEmpty {
      EmptyState(icon: "calendar", title: isThisWeek ? "Nothing tracked this week" : "Nothing tracked that week",
                 text: "Add the time you already worked, or move to another week with the arrows above.", action: "Add time") {
        onAdd(nil, today)
      }
    } else {
      VStack(spacing: 0) {
        ScrollView(.horizontal, showsIndicators: false) {
          VStack(spacing: 0) {
            head
            ForEach(rows, id: \.self) { pid in
              Rule()
              row(pid)
            }
            Rectangle().fill(P.subtle).frame(height: 1)
            foot
          }
          .frame(minWidth: projectW + dayW * 7 + totalW, alignment: .leading)
        }
        Rule()
        FlowRow(spacing: 9) {
          PaperButton("Add a row", icon: "plus", kind: .secondary, size: .sm) { onAdd(nil, today) }
          Text("Every figure is the time already tracked that day.").font(Typo.supporting).foregroundStyle(P.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 16).padding(.vertical, 12)
        .background(P.sunken)
      }
      .clipShape(.rect(cornerRadius: Radius.lg, style: .continuous))
      .paper(Radius.lg, elevation: .sm)
    }
  }

  private var head: some View {
    HStack(spacing: 0) {
      Text("Project").eyebrow().frame(width: projectW, alignment: .leading).padding(.leading, 16)
      ForEach(Array(days.enumerated()), id: \.element) { n, d in
        VStack(spacing: 0) {
          Text(letters[n]).font(Typo.micro).foregroundStyle(d == today ? P.ink : P.muted)
          Text(Clock.text(d, "d")).font(Typo.sans(11)).foregroundStyle(P.muted)
        }
        .frame(width: dayW)
      }
      Text("Total").eyebrow().frame(width: totalW, alignment: .trailing).padding(.trailing, 16)
    }
    .padding(.vertical, 12)
  }

  private func row(_ pid: String?) -> some View {
    let p = desk.project(pid)
    let mine = entries.filter { $0.projectId == pid && days.contains($0.date) }
    return HStack(spacing: 0) {
      HStack(spacing: 9) {
        RoundedRectangle(cornerRadius: 2).fill(Tint.of(p?.tint).edge).frame(width: 14, height: 11)
        VStack(alignment: .leading, spacing: 1) {
          Text(p?.name ?? "No project").font(Typo.sans(14, medium: true)).foregroundStyle(P.ink).lineLimit(1)
          Text(desk.clientName(p?.clientId)).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
        }
      }
      .frame(width: projectW - 16, alignment: .leading)
      .padding(.leading, 16)
      ForEach(days, id: \.self) { d in
        let hits = mine.filter { $0.date == d }
        cell(pid, d, hits)
          .frame(width: dayW)
          .padding(.vertical, 8)
          .background(d == today ? P.accentSurface : Color.clear)
      }
      Text(hhmm(minutes(mine))).font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink)
        .frame(width: totalW - 16, alignment: .trailing).padding(.trailing, 16)
    }
  }

  private func cell(_ pid: String?, _ day: String, _ hits: [EntryRow]) -> some View {
    let n = hits.count
    let name = desk.project(pid)?.name ?? "this project"
    return Button {
      if n == 1 { onEdit(hits[0]) }
      else if n == 0 { onAdd(pid, day) }
      else {
        overlay.showMenu(hits.map { e in
          Overlay.MenuItem(title: (e.description.isEmpty ? "Untitled entry" : e.description) + " · " + DeskStore.durationText(minutes([e])),
                           icon: "pencil") { onEdit(e) }
        } + [.divider(), Overlay.MenuItem(title: "Add another", icon: "plus") { onAdd(pid, day) }], title: name)
      }
    } label: {
      Text(n > 0 ? hhmm(minutes(hits)) : "0:00")
        .font(Typo.sans(14)).monospacedDigit()
        .foregroundStyle(n > 0 ? P.ink : P.muted)
        .frame(minWidth: 52, minHeight: 32)
        .padding(.horizontal, 2)
        .background(n > 0 ? Color.white : Color.clear, in: Capsule())
        .overlay(Capsule().strokeBorder(n > 0 ? P.subtle : P.hairline, lineWidth: 1))
        .contentShape(Capsule())
    }
    .buttonStyle(PressScale())
    .accessibilityLabel(n > 1 ? "\(n) sittings on \(name). Pick one to edit" : (n == 1 ? "Edit this time" : "Add time on \(name)"))
  }

  private var foot: some View {
    HStack(spacing: 0) {
      Text("\(rows.count) \(rows.count == 1 ? "project" : "projects")").font(Typo.supporting).foregroundStyle(P.muted)
        .frame(width: projectW - 16, alignment: .leading).padding(.leading, 16)
      ForEach(days, id: \.self) { d in
        let m = minutes(entries.filter { $0.date == d })
        Text(hhmm(m)).font(Typo.sans(13, medium: true)).monospacedDigit().foregroundStyle(m > 0 ? P.ink : P.muted)
          .frame(width: dayW)
      }
      Text(hhmm(minutes(entries.filter { days.contains($0.date) }))).font(Typo.sans(17, medium: true)).monospacedDigit().foregroundStyle(P.ink)
        .frame(width: totalW - 16, alignment: .trailing).padding(.trailing, 16)
    }
    .padding(.vertical, 11)
  }
}

/* The month as a calendar (Month): whole weeks, Monday first, the hours in
   each square, its tint as deep as the day was busy against the month's
   busiest; tapping a day shows it. */
struct MonthCalendar: View {
  var cells: [String]
  var first: String
  var picked: String
  var today: String
  var minutes: (String) -> Int
  var onPick: (String) -> Void

  var body: some View {
    let figures = cells.map(minutes)
    let peak = max(1, figures.max() ?? 1)
    let inMonth = zip(cells, figures).filter { DeskStore.sameMonth($0.0, first) }
    let total = inMonth.reduce(0) { $0 + $1.1 }
    let worked = inMonth.filter { $0.1 > 0 }.count
    let cols = Array(repeating: GridItem(.flexible(), spacing: 4), count: 7)
    VStack(alignment: .leading, spacing: 0) {
      LazyVGrid(columns: cols, spacing: 4) {
        ForEach(Array(["M", "T", "W", "T", "F", "S", "S"].enumerated()), id: \.offset) { _, l in
          Text(l).font(Typo.micro).textCase(.uppercase).foregroundStyle(P.muted).frame(maxWidth: .infinity)
        }
      }
      .padding(.bottom, 5)
      LazyVGrid(columns: cols, spacing: 4) {
        ForEach(Array(cells.enumerated()), id: \.element) { i, d in
          let m = figures[i]
          let on = d == picked
          let isToday = d == today
          Button { onPick(d) } label: {
            VStack(alignment: .leading, spacing: 2) {
              Text(Clock.text(d, "d")).font(Typo.sans(11, medium: isToday)).monospacedDigit()
                .foregroundStyle(isToday ? P.ink : P.muted)
              if m > 0 { Text(hhmm(m)).font(Typo.sans(13, medium: true)).monospacedDigit().foregroundStyle(P.ink) }
            }
            .frame(maxWidth: .infinity, minHeight: 48, alignment: .topLeading)
            .padding(.horizontal, 7).padding(.vertical, 5)
            .background(m > 0 ? P.blue.opacity(0.12 + 0.5 * Double(m) / Double(peak)) : Color.white,
                        in: .rect(cornerRadius: Radius.sm, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
              .strokeBorder(on ? Color.black : (isToday ? P.strong : P.hairline), lineWidth: 1))
            .opacity(DeskStore.sameMonth(d, first) ? 1 : 0.34)
            .contentShape(.rect)
          }
          .buttonStyle(PressScale())
          .accessibilityLabel("\(Clock.text(d, "d MMMM")): \(m > 0 ? DeskStore.durationText(m) : "nothing tracked")")
        }
      }
      HStack(alignment: .firstTextBaseline, spacing: 12) {
        Text("\(worked) \(worked == 1 ? "day" : "days") worked").font(Typo.supporting).foregroundStyle(P.muted)
        Spacer()
        Text("Month").eyebrow()
        Text(hhmm(total)).font(Typo.sans(17, medium: true)).monospacedDigit().foregroundStyle(P.ink)
      }
      .padding(.top, 10)
    }
    .padding(.bottom, 12)
    .overlay(alignment: .bottom) { Rectangle().fill(P.hairline).frame(height: 1) }
  }
}
