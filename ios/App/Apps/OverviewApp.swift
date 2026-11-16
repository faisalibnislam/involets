import SwiftUI

/* Overview: what needs doing, the four figures, and what happened lately.
 * The whole space's, deliberately, as on the desk. */
struct OverviewApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(Router.self) private var router
  @Environment(\.horizontalSizeClass) private var width

  var body: some View {
    AppScreen(title: "Overview", refresh: { await session.refresh() }) {
      let late = desk.overdue
      if let first = late.sorted(by: { desk.daysOverdue($0) > desk.daysOverdue($1) }).first {
        let d = desk.daysOverdue(first)
        alert(icon: "triangle-alert", fill: Paper.redSurface, ink: Paper.coral,
              text: late.count == 1
                ? who(first) + " is \(d) \(d == 1 ? "day" : "days") late with " + desk.money(first.total, first.currency)
                : "\(late.count) invoices are overdue") { router.open(.invoices, .invoice(first.id)) }
      }
      ForEach(desk.waitingDrafts.prefix(3)) { i in
        alert(icon: "repeat", fill: Paper.butter, ink: Paper.title,
              text: "A recurring draft for " + who(i) + " is waiting") { router.open(.invoices, .invoice(i.id)) }
      }
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: width == .regular ? 4 : 2), spacing: 10) {
        Figure(label: "This week", value: duration(Double(timer.weekMinutes(at: Date()))))
        Figure(label: "Paid this month", value: desk.money(paidThisMonth))
        Figure(label: "Ready to invoice", value: desk.money(desk.unbilledTotal), caption: projectsCaption, fill: Paper.butter)
        Figure(label: "Outstanding", value: desk.money(desk.outstanding))
      }
      SectionTitle(text: "Recent activity")
      let items = activity
      if items.isEmpty {
        CardBox { Text("Nothing yet. Track some time or send an invoice and it shows up here.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
      } else {
        ListCard {
          ForEach(Array(items.prefix(12).enumerated()), id: \.offset) { i, a in
            if i > 0 { Hairline() }
            Button { a.open() } label: {
              HStack(alignment: .top, spacing: 12) {
                Circle().fill(a.dot).overlay(Circle().strokeBorder(Color.black.opacity(0.12))).frame(width: 10, height: 10).padding(.top, 6)
                VStack(alignment: .leading, spacing: 2) {
                  Text(a.title).font(Face.sans(15)).foregroundStyle(Paper.title).multilineTextAlignment(.leading)
                  Text(a.sub).font(Face.sans(13)).foregroundStyle(Paper.muted)
                }
                Spacer(minLength: 0)
              }
              .padding(.vertical, 12).contentShape(Rectangle())
            }
            .buttonStyle(Press())
          }
        }
      }
    }
  }

  private func who(_ i: InvoiceRow) -> String {
    let c = desk.clientName(i.clientId)
    return c.isEmpty ? (i.project.isEmpty ? i.id : i.project) : c
  }

  private var projectsCaption: String? {
    let n = desk.unbilledProjects
    return n == 0 ? nil : "\(n) \(n == 1 ? "project" : "projects")"
  }

  private var paidThisMonth: Double {
    let month = String(Clock.localDay.prefix(7))
    return desk.openInvoices.filter { $0.status == "paid" && $0.paidAt.map { Clock.localDay($0).hasPrefix(month) } == true }.reduce(0) { $0 + $1.total }
  }

  struct Item { var at: Double; var dot: Color; var title: String; var sub: String; var open: () -> Void }

  private var activity: [Item] {
    var out: [Item] = []
    for i in desk.liveInvoices {
      if let p = i.paidAt {
        out.append(Item(at: p, dot: Paper.mint, title: i.id + " paid", sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(p)),
                        open: { router.open(.invoices, .invoice(i.id)) }))
      }
      if let s = i.sentAt {
        let c = desk.clientName(i.clientId)
        out.append(Item(at: s, dot: Paper.accent, title: i.id + " sent to " + (c.isEmpty ? "the client" : c),
                        sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(s)), open: { router.open(.invoices, .invoice(i.id)) }))
      }
    }
    for e in desk.liveEntries.filter({ !$0.running }).sorted(by: { $0.date > $1.date }).prefix(8) {
      let at = (Clock.date(e.date)?.timeIntervalSince1970 ?? 0) * 1000 + 43_200_000
      let p = desk.project(e.projectId)
      out.append(Item(at: at, dot: Tint.of(p?.tint).edge, title: duration(e.minutes) + " on " + (p?.name ?? "a project"),
                      sub: (e.description.isEmpty ? "" : e.description + " · ") + Clock.short(e.date),
                      open: { if let id = p?.id { router.open(.projects, .project(id)) } }))
    }
    return out.sorted { $0.at > $1.at }
  }

  private func alert(icon: String, fill: Color, ink: Color, text: String, open: @escaping () -> Void) -> some View {
    Button(action: open) {
      HStack(spacing: 12) {
        Glyph(name: icon, size: 19, color: ink)
        Text(text).font(Face.sans(15)).foregroundStyle(Paper.title).multilineTextAlignment(.leading)
        Spacer(minLength: 0)
        Glyph(name: "chevron-right", size: 15)
      }
      .padding(.horizontal, 16).padding(.vertical, 14)
      .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(fill))
    }
    .buttonStyle(Press())
  }
}

/* Reports: a period's time and money, its days, weeks or months as bars, and
   the same split by project or by client. */
struct ReportsApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(\.horizontalSizeClass) private var width
  @State private var period = "month"
  @State private var by = "project"

  var body: some View {
    AppScreen(title: "Reports", refresh: { await desk.refresh() }) {
      Segments(options: [("week", "Week"), ("month", "Month"), ("quarter", "Quarter"), ("year", "Year")], value: $period)
      MemberPicker()
      let r = range
      let time = desk.scopedEntries().filter { $0.date >= r.from && $0.date <= r.to }
      if width == .regular {
        HStack(alignment: .top, spacing: 14) {
          summary(time, r).frame(maxWidth: .infinity)
          VStack(alignment: .leading, spacing: 12) { breakdown(time) }.frame(maxWidth: .infinity)
        }
      } else {
        summary(time, r)
        breakdown(time)
      }
    }
  }

  private func summary(_ time: [EntryRow], _ r: Range) -> some View {
    let tracked = time.reduce(0) { $0 + $1.minutes }
    let billable = time.filter(\.billable).reduce(0) { $0 + $1.minutes }
    let bills = desk.liveInvoices.filter { ($0.issued ?? "") >= r.from && ($0.issued ?? "") <= r.to }
    let paid = desk.liveInvoices.filter { i in i.paidAt.map { let d = Clock.localDay($0); return d >= r.from && d <= r.to } ?? false }
    return CardBox(padding: 18) {
      VStack(alignment: .leading, spacing: 14) {
        HStack(alignment: .firstTextBaseline) {
          Text(r.title).font(Face.sans(15, .medium))
          Spacer()
          Text(Clock.short(r.from) + "–" + Clock.short(min(r.to, Clock.localDay))).font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
        HStack(alignment: .top, spacing: 12) {
          stat("Tracked", duration(tracked), duration(billable) + " billable")
          /* a member's figures come from their own time: invoices and
             fixed prices belong to the company */
          if desk.scoped {
            stat("Billable value", desk.money(value(time.filter(\.billable))), "from hourly rates")
          } else {
            stat("Invoiced", desk.money(bills.reduce(0) { $0 + $1.total }), desk.money(paid.reduce(0) { $0 + $1.total }) + " paid")
          }
        }
        bars(time, r)
        if desk.scoped {
          Text("Invoices and fixed prices belong to the company, so they are left out of a member's figures.")
            .font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
      }
    }
  }

  private func value(_ time: [EntryRow]) -> Double {
    time.reduce(0) { sum, e in
      guard let p = desk.project(e.projectId), p.model == "hourly" else { return sum }
      return sum + e.minutes / 60 * p.rate
    }
  }

  @ViewBuilder private func breakdown(_ time: [EntryRow]) -> some View {
    Chips(options: [("project", "By project"), ("client", "By client")], value: $by)
    let groups = split(time)
    if groups.isEmpty {
      CardBox { Text("Nothing tracked in this period.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
    } else {
      let top = groups.map(\.minutes).max() ?? 1
      ListCard {
        ForEach(Array(groups.enumerated()), id: \.offset) { i, g in
          if i > 0 { Hairline() }
          VStack(alignment: .leading, spacing: 8) {
            HStack {
              Text(g.name).font(Face.sans(15, .medium)).lineLimit(1)
              Spacer()
              Text(duration(g.minutes) + (g.value > 0 ? " · " + desk.money(g.value) : "")).font(Face.sans(14))
            }
            GeometryReader { geo in
              ZStack(alignment: .leading) {
                Capsule().fill(Paper.sunken)
                Capsule().fill(Paper.accent).frame(width: geo.size.width * CGFloat(g.minutes / max(1, top)))
              }
            }
            .frame(height: 6)
          }
          .padding(.vertical, 12)
        }
      }
    }
  }

  private func stat(_ label: String, _ value: String, _ sub: String) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label).font(Face.sans(12)).foregroundStyle(Paper.muted)
      Text(value).font(Face.figure(26)).lineLimit(1).minimumScaleFactor(0.6)
      Text(sub).font(Face.sans(12)).foregroundStyle(Paper.secondary)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  struct Range { var from: String; var to: String; var title: String; var steps: [(String, String, String)] }

  private var range: Range {
    let today = Clock.localDay
    let y = String(today.prefix(4)), m = Int(today.dropFirst(5).prefix(2)) ?? 1
    switch period {
    case "week":
      let mon = Clock.monday(today)
      return Range(from: mon, to: Clock.addDays(mon, 6), title: "This week",
                   steps: (0..<7).map { i in let d = Clock.addDays(mon, i); return (d, d, Clock.text(d, "EEEEE")) })
    case "quarter":
      let q = (m - 1) / 3
      let first = q * 3 + 1
      return Range(from: monthStart(y, first), to: monthEnd(y, first + 2), title: "Q\(q + 1) \(y)",
                   steps: (0..<3).map { first + $0 }.map { (monthStart(y, $0), monthEnd(y, $0), Clock.text(monthStart(y, $0), "MMM")) })
    case "year":
      return Range(from: y + "-01-01", to: y + "-12-31", title: y,
                   steps: (1...12).map { (monthStart(y, $0), monthEnd(y, $0), Clock.text(monthStart(y, $0), "MMMMM")) })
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

  private func bars(_ time: [EntryRow], _ r: Range) -> some View {
    let sums = r.steps.map { s in time.filter { $0.date >= s.0 && $0.date <= s.1 }.reduce(0) { $0 + $1.minutes } }
    let top = max(60, sums.max() ?? 60)
    let today = Clock.localDay
    return VStack(spacing: 6) {
      HStack(alignment: .bottom, spacing: 8) {
        ForEach(Array(sums.enumerated()), id: \.offset) { i, v in
          RoundedRectangle(cornerRadius: 6, style: .continuous)
            .fill(r.steps[i].0 <= today && today <= r.steps[i].1 ? Paper.title : Paper.accent)
            .frame(height: max(3, CGFloat(v / top) * 110))
            .frame(maxWidth: .infinity)
        }
      }
      .frame(height: 112, alignment: .bottom)
      Hairline()
      HStack(spacing: 8) {
        ForEach(Array(r.steps.enumerated()), id: \.offset) { _, s in
          Text(s.2).font(Face.sans(11)).foregroundStyle(Paper.muted).lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity)
        }
      }
    }
  }

  struct Group { var name: String; var minutes: Double; var value: Double }

  private func split(_ time: [EntryRow]) -> [Group] {
    var acc: [String: Group] = [:]
    for e in time {
      let p = desk.project(e.projectId)
      let key = by == "project" ? (p?.id ?? "none") : (p?.clientId ?? "none")
      let name = by == "project" ? (p?.name ?? "No project") : (desk.clientName(p?.clientId).isEmpty ? "No client" : desk.clientName(p?.clientId))
      var g = acc[key] ?? Group(name: name, minutes: 0, value: 0)
      g.minutes += e.minutes
      if let p, p.model == "hourly", e.billable { g.value += e.minutes / 60 * p.rate }
      acc[key] = g
    }
    return acc.values.sorted { $0.minutes > $1.minutes }
  }
}
