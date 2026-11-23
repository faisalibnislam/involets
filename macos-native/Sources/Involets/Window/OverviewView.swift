import SwiftUI
import Charts

/* Overview: the wallpaper under a greeting and the timer, what needs doing,
 * the four figures, and what happened lately. The whole space's,
 * deliberately, as on the desk and the phone. */
struct OverviewView: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let desk = model.desk
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        hero
        alerts
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 4), spacing: 12) {
          FigureCard(label: "This week", value: duration(Double(model.timer.weekMinutes(at: Date()))))
          FigureCard(label: "Paid this month", value: desk.money(paidThisMonth))
          FigureCard(label: "Ready to invoice", value: desk.money(desk.unbilledTotal), note: projectsCaption)
          FigureCard(label: "Outstanding", value: desk.money(desk.outstanding), alert: !desk.overdue.isEmpty)
        }
        Text("Recent activity").font(Face.figure(17, .medium))
        let items = activity
        if items.isEmpty {
          Text("Nothing yet. Track some time or send an invoice and it shows up here.").foregroundStyle(.secondary)
        } else {
          VStack(spacing: 0) {
            ForEach(Array(items.prefix(12).enumerated()), id: \.offset) { i, a in
              if i > 0 { Divider() }
              Button(action: a.open) {
                HStack(alignment: .top, spacing: 12) {
                  Circle().fill(a.dot).overlay(Circle().strokeBorder(.primary.opacity(0.15))).frame(width: 9, height: 9).padding(.top, 5)
                  VStack(alignment: .leading, spacing: 2) {
                    Text(a.title)
                    Text(a.sub).font(.callout).foregroundStyle(.secondary)
                  }
                  Spacer(minLength: 0)
                  Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
                }
                .padding(.vertical, 9).padding(.horizontal, 14)
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }
          .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.background.secondary))
        }
      }
      .padding(20)
      .frame(maxWidth: 1100)
      .frame(maxWidth: .infinity)
    }
  }

  /* The wallpaper, the greeting, and the timer on a card of glass. */
  private var hero: some View {
    HStack(alignment: .bottom) {
      VStack(alignment: .leading, spacing: 4) {
        Text(greeting).font(Face.title(28)).foregroundStyle(.white)
          .shadow(color: .black.opacity(0.35), radius: 6, y: 1)
        Text(Clock.text(Clock.localDay, "EEEE d MMMM")).foregroundStyle(.white.opacity(0.92))
          .shadow(color: .black.opacity(0.35), radius: 4, y: 1)
      }
      Spacer()
      HeroTimer()
        .padding(14)
        .frame(width: 330)
        .glassEffect(.regular, in: .rect(cornerRadius: 18))
    }
    .padding(20)
    .frame(maxWidth: .infinity, minHeight: 200, maxHeight: 200, alignment: .bottomLeading)
    /* behind, not beside: a picture set to fill is larger than its frame,
       and in a stack it would push the greeting out of view */
    .background { WallpaperBackdrop(alignment: .bottom) }
    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
  }

  private var greeting: String {
    let h = Calendar.current.component(.hour, from: Date())
    let part = h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
    if let first = model.desk.me?.first ?? model.who?.name?.split(separator: " ").first.map(String.init) { return part + ", " + first }
    return part
  }

  @ViewBuilder private var alerts: some View {
    let desk = model.desk
    let late = desk.overdue
    if let first = late.sorted(by: { desk.daysOverdue($0) > desk.daysOverdue($1) }).first {
      let d = desk.daysOverdue(first)
      notice("exclamationmark.triangle.fill", Ink.overdueFill,
             late.count == 1 ? who(first) + " is \(d) \(d == 1 ? "day" : "days") late with " + desk.money(first.total, first.currency)
                             : "\(late.count) invoices are overdue") { model.openInvoice(first.id) }
    }
    ForEach(desk.waitingDrafts.prefix(3)) { i in
      notice("repeat", Ink.butterFill, "A recurring draft for " + who(i) + " is waiting") { model.openInvoice(i.id) }
    }
  }

  private func notice(_ icon: String, _ fill: Color, _ text: String, open: @escaping () -> Void) -> some View {
    Button(action: open) {
      HStack(spacing: 10) {
        Image(systemName: icon).foregroundStyle(icon.hasPrefix("exclamation") ? Ink.red : .primary)
        Text(text)
        Spacer()
        Text("Open").foregroundStyle(.secondary)
        Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
      }
      .padding(12)
      .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(fill))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  private func who(_ i: InvoiceRow) -> String {
    let c = model.desk.clientName(i.clientId)
    return c.isEmpty ? (i.project.isEmpty ? i.id : i.project) : c
  }

  private var projectsCaption: String? {
    let n = model.desk.unbilledProjects
    return n == 0 ? nil : "\(n) \(n == 1 ? "project" : "projects")"
  }

  private var paidThisMonth: Double {
    let month = String(Clock.localDay.prefix(7))
    return model.desk.openInvoices.filter { $0.status == "paid" && $0.paidAt.map { Clock.localDay($0).hasPrefix(month) } == true }.reduce(0) { $0 + $1.total }
  }

  struct Item { var at: Double; var dot: Color; var title: String; var sub: String; var open: () -> Void }

  private var activity: [Item] {
    let desk = model.desk
    var out: [Item] = []
    for i in desk.liveInvoices {
      if let p = i.paidAt {
        out.append(Item(at: p, dot: Ink.green, title: i.id + " paid", sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(p)),
                        open: { model.openInvoice(i.id) }))
      }
      if let s = i.sentAt {
        let c = desk.clientName(i.clientId)
        out.append(Item(at: s, dot: Ink.blue, title: i.id + " sent to " + (c.isEmpty ? "the client" : c),
                        sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(s)), open: { model.openInvoice(i.id) }))
      }
    }
    for e in desk.liveEntries.filter({ !$0.running }).sorted(by: { $0.date > $1.date }).prefix(8) {
      let at = (Clock.date(e.date)?.timeIntervalSince1970 ?? 0) * 1000 + 43_200_000
      let p = desk.project(e.projectId)
      out.append(Item(at: at, dot: Tint.of(p?.tint).edge, title: duration(e.minutes) + " on " + (p?.name ?? "a project"),
                      sub: (e.description.isEmpty ? "" : e.description + " · ") + Clock.short(e.date),
                      open: { if let id = p?.id { model.openProject(id) } }))
    }
    return out.sorted { $0.at > $1.at }
  }
}

/* The timer on Overview's wallpaper. */
struct HeroTimer: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    TimelineView(.periodic(from: .now, by: 1)) { ctx in
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          if let clock = timer.clock {
            Text(clock.project).font(.headline).lineLimit(1)
            Text(ToolbarTimer.clock(clock, ctx.date)).font(Face.figure(28, .medium)).monospacedDigit()
          } else {
            Text("Today").font(.headline)
            Text(hhmm(timer.todayMinutes(at: ctx.date))).font(Face.figure(28, .medium)).monospacedDigit()
          }
        }
        Spacer()
        Button { model.toggle() } label: {
          Image(systemName: timer.isRunning ? "stop.fill" : "play.fill").font(.system(size: 15, weight: .semibold)).frame(width: 40, height: 40)
        }
        .buttonStyle(RoundFill(fill: Ink.blue))
        .accessibilityLabel(timer.isRunning ? "Stop the timer" : "Start a timer")
        .disabled(!timer.isRunning && timer.snapshot.trackable.isEmpty)
        Button { timer.sheet = timer.newDraft() } label: { Image(systemName: "plus").frame(width: 28, height: 28) }
          .buttonStyle(.borderless)
          .help("Add time")
          .accessibilityLabel("Add time")
          .disabled(timer.snapshot.trackable.isEmpty)
      }
    }
  }
}

/* Reports: a week, month, quarter or year; tracked and invoiced; the time
   in bars; and where it went, by project or by client. A member's figures
   (in a company) come from their own time. */
struct ReportsView: View {
  @Environment(AppModel.self) private var model
  @State private var period = "month"
  @State private var by = "project"

  var body: some View {
    let desk = model.desk
    let r = range
    let time = desk.scopedEntries().filter { $0.date >= r.from && $0.date <= r.to }
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        HStack {
          Picker("Period", selection: $period) {
            Text("Week").tag("week"); Text("Month").tag("month"); Text("Quarter").tag("quarter"); Text("Year").tag("year")
          }
          .pickerStyle(.segmented).labelsHidden().frame(width: 320)
          Spacer()
          Text(r.title + " · " + Clock.short(r.from) + "–" + Clock.short(min(r.to, Clock.localDay))).foregroundStyle(.secondary)
        }
        summary(time, r)
        HStack {
          Text("Where the time went").font(Face.figure(17, .medium))
          Spacer()
          Picker("Group by", selection: $by) { Text("By project").tag("project"); Text("By client").tag("client") }
            .pickerStyle(.segmented).labelsHidden().frame(width: 220)
        }
        breakdown(time)
      }
      .padding(20)
      .frame(maxWidth: 1100)
      .frame(maxWidth: .infinity)
    }
  }

  private func summary(_ time: [EntryRow], _ r: Range) -> some View {
    let desk = model.desk
    let tracked = time.reduce(0) { $0 + $1.minutes }
    let billable = time.filter(\.billable).reduce(0) { $0 + $1.minutes }
    let bills = desk.liveInvoices.filter { ($0.issued ?? "") >= r.from && ($0.issued ?? "") <= r.to }
    let paid = desk.liveInvoices.filter { i in i.paidAt.map { let d = Clock.localDay($0); return d >= r.from && d <= r.to } ?? false }
    let sums = r.steps.map { s in time.filter { $0.date >= s.0 && $0.date <= s.1 }.reduce(0) { $0 + $1.minutes } }
    let today = Clock.localDay
    return VStack(alignment: .leading, spacing: 16) {
      HStack(spacing: 12) {
        FigureCard(label: "Tracked", value: duration(tracked), note: duration(billable) + " billable")
        if desk.scoped {
          FigureCard(label: "Billable value", value: desk.money(value(time.filter(\.billable))), note: "From hourly rates")
        } else {
          FigureCard(label: "Invoiced", value: desk.money(bills.reduce(0) { $0 + $1.total }), note: desk.money(paid.reduce(0) { $0 + $1.total }) + " paid")
        }
      }
      Chart {
        ForEach(Array(sums.enumerated()), id: \.offset) { i, v in
          BarMark(x: .value("When", r.steps[i].2 + "\u{200B}" + String(i)), y: .value("Hours", v / 60))
            .foregroundStyle(r.steps[i].0 <= today && today <= r.steps[i].1 ? Color.primary : Ink.blue)
            .cornerRadius(5)
        }
      }
      .chartXAxis {
        AxisMarks { v in
          AxisValueLabel { Text((v.as(String.self) ?? "").components(separatedBy: "\u{200B}").first ?? "") }
        }
      }
      .chartYAxisLabel("Hours")
      .frame(height: 180)
      .accessibilityLabel("Hours tracked in " + r.title)
      if desk.scoped {
        Text("Invoices and fixed prices belong to the company, so they are left out of a member's figures.")
          .font(.callout).foregroundStyle(.secondary)
      }
    }
    .padding(16)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.background.secondary))
  }

  private func value(_ time: [EntryRow]) -> Double {
    time.reduce(0) { sum, e in
      guard let p = model.desk.project(e.projectId), p.model == "hourly" else { return sum }
      return sum + e.minutes / 60 * p.rate
    }
  }

  @ViewBuilder private func breakdown(_ time: [EntryRow]) -> some View {
    let groups = split(time)
    if groups.isEmpty {
      Text("Nothing tracked in this period.").foregroundStyle(.secondary)
    } else {
      let top = groups.map(\.minutes).max() ?? 1
      Table(groups) {
        TableColumn("Name") { g in
          HStack { TintDot(tint: g.tint); Text(g.name) }
        }
        TableColumn("Share") { g in
          ProgressView(value: g.minutes / max(1, top)).tint(Ink.blue)
        }
        .width(min: 120, ideal: 200)
        TableColumn("Time") { g in Text(duration(g.minutes)).monospacedDigit() }.width(90)
        TableColumn("Billable value") { g in Text(g.value > 0 ? model.desk.money(g.value) : "—").monospacedDigit() }.width(120)
      }
      .frame(minHeight: CGFloat(min(groups.count, 12)) * 26 + 32)
      .scrollDisabled(groups.count <= 12)
    }
  }

  struct Range { var from: String; var to: String; var title: String; var steps: [(String, String, String)] }

  private var range: Range {
    let today = Clock.localDay
    let y = String(today.prefix(4)), m = Int(today.dropFirst(5).prefix(2)) ?? 1
    switch period {
    case "week":
      let mon = Clock.monday(today)
      return Range(from: mon, to: Clock.addDays(mon, 6), title: "This week",
                   steps: (0..<7).map { i in let d = Clock.addDays(mon, i); return (d, d, Clock.text(d, "EEE")) })
    case "quarter":
      let q = (m - 1) / 3
      let first = q * 3 + 1
      return Range(from: monthStart(y, first), to: monthEnd(y, first + 2), title: "Q\(q + 1) \(y)",
                   steps: (0..<3).map { first + $0 }.map { (monthStart(y, $0), monthEnd(y, $0), Clock.text(monthStart(y, $0), "MMMM")) })
    case "year":
      return Range(from: y + "-01-01", to: y + "-12-31", title: y,
                   steps: (1...12).map { (monthStart(y, $0), monthEnd(y, $0), Clock.text(monthStart(y, $0), "MMM")) })
    default:
      let from = monthStart(y, m), to = monthEnd(y, m)
      var steps: [(String, String, String)] = []
      var d = Clock.monday(from)
      while d <= to {
        let end = Clock.addDays(d, 6)
        steps.append((max(d, from), min(end, to), Clock.text(max(d, from), "d MMM")))
        d = Clock.addDays(d, 7)
      }
      return Range(from: from, to: to, title: Clock.text(from, "MMMM yyyy"), steps: steps)
    }
  }

  private func monthStart(_ y: String, _ m: Int) -> String { y + "-" + String(format: "%02d", m) + "-01" }
  private func monthEnd(_ y: String, _ m: Int) -> String {
    let next = m == 12 ? String((Int(y) ?? 2026) + 1) + "-01-01" : y + "-" + String(format: "%02d", m + 1) + "-01"
    return Clock.addDays(next, -1)
  }

  struct Group: Identifiable { var id: String; var name: String; var tint: String?; var minutes: Double; var value: Double }

  private func split(_ time: [EntryRow]) -> [Group] {
    let desk = model.desk
    var acc: [String: Group] = [:]
    for e in time {
      let p = desk.project(e.projectId)
      let key = by == "project" ? (p?.id ?? "none") : (p?.clientId ?? "none")
      let name = by == "project" ? (p?.name ?? "No project") : (desk.clientName(p?.clientId).isEmpty ? "No client" : desk.clientName(p?.clientId))
      var g = acc[key] ?? Group(id: key, name: name, tint: by == "project" ? p?.tint : nil, minutes: 0, value: 0)
      g.minutes += e.minutes
      if let p, p.model == "hourly", e.billable { g.value += e.minutes / 60 * p.rate }
      acc[key] = g
    }
    return acc.values.sorted { $0.minutes > $1.minutes }
  }
}
