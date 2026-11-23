import SwiftUI
import Charts

/* Reports: a period's time and money, its days, weeks or months as a
 * chart, and the same split by project or by client. In a company's space a
 * member's figures come from their own time; invoices and fixed prices
 * belong to the company and are left out, and the screen says so. */
struct ReportsView: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @State private var period = "month"
  @State private var by = "project"

  var body: some View {
    let r = range
    let time = desk.scopedEntries().filter { $0.date >= r.from && $0.date <= r.to }
    List {
      Section {
        Picker("Period", selection: $period) {
          Text("Week").tag("week")
          Text("Month").tag("month")
          Text("Quarter").tag("quarter")
          Text("Year").tag("year")
        }
        .pickerStyle(.segmented)
        .listRowBackground(Color.clear)
        .listRowInsets(EdgeInsets())
      }
      if desk.inCompany { MemberPickerRow() }
      Section {
        summary(time, r)
        chart(time, r)
      } header: {
        HStack {
          Text(r.title)
          Spacer()
          Text(Clock.short(r.from) + "–" + Clock.short(min(r.to, Clock.localDay)))
        }
      } footer: {
        if desk.scoped {
          Text("Invoices and fixed prices belong to the company, so they are left out of a member's figures.")
        }
      }
      breakdown(time)
    }
    .navigationTitle("Reports")
    .refreshable { await session.refresh() }
    .animation(.smooth, value: period)
    .animation(.smooth, value: by)
  }

  private func summary(_ time: [EntryRow], _ r: Range) -> some View {
    let tracked = time.reduce(0) { $0 + $1.minutes }
    let billable = time.filter(\.billable).reduce(0) { $0 + $1.minutes }
    let bills = desk.liveInvoices.filter { ($0.issued ?? "") >= r.from && ($0.issued ?? "") <= r.to }
    let paid = desk.liveInvoices.filter { i in i.paidAt.map { let d = Clock.localDay($0); return d >= r.from && d <= r.to } ?? false }
    return HStack(alignment: .top) {
      VStack(alignment: .leading, spacing: 2) {
        Figure(label: "Tracked", value: duration(tracked))
        Text(duration(billable) + " billable").font(.caption).foregroundStyle(.secondary)
      }
      VStack(alignment: .leading, spacing: 2) {
        if desk.scoped {
          Figure(label: "Billable value", value: desk.money(value(time.filter(\.billable))))
          Text("from hourly rates").font(.caption).foregroundStyle(.secondary)
        } else {
          Figure(label: "Invoiced", value: desk.money(bills.reduce(0) { $0 + $1.total }))
          Text(desk.money(paid.reduce(0) { $0 + $1.total }) + " paid").font(.caption).foregroundStyle(.secondary)
        }
      }
    }
    .padding(.vertical, 4)
  }

  private func value(_ time: [EntryRow]) -> Double {
    time.reduce(0) { sum, e in
      guard let p = desk.project(e.projectId), p.model == "hourly" else { return sum }
      return sum + e.minutes / 60 * p.rate
    }
  }

  private struct Step: Identifiable {
    var id: String { label + from }
    var from: String
    var to: String
    var label: String
    var hours: Double
    var current: Bool
  }

  private func chart(_ time: [EntryRow], _ r: Range) -> some View {
    let today = Clock.localDay
    let steps = r.steps.map { s in
      Step(from: s.0, to: s.1, label: s.2,
           hours: time.filter { $0.date >= s.0 && $0.date <= s.1 }.reduce(0) { $0 + $1.minutes } / 60,
           current: s.0 <= today && today <= s.1)
    }
    return Chart(steps) { s in
      BarMark(x: .value("Period", s.label), y: .value("Hours", s.hours))
        .foregroundStyle(s.current ? AnyShapeStyle(Color.primary) : AnyShapeStyle(Brand.blue))
        .clipShape(.rect(cornerRadius: 6, style: .continuous))
        .accessibilityValue(String(format: "%.1f hours", s.hours))
    }
    .chartYAxis {
      AxisMarks(position: .leading) { v in
        AxisGridLine()
        AxisValueLabel { if let h = v.as(Double.self) { Text("\(Int(h))h") } }
      }
    }
    .frame(height: 180)
    .padding(.vertical, 8)
  }

  @ViewBuilder private func breakdown(_ time: [EntryRow]) -> some View {
    let groups = split(time)
    Section {
      Picker("Split", selection: $by) {
        Text("By project").tag("project")
        Text("By client").tag("client")
      }
      .pickerStyle(.segmented)
      .listRowBackground(Color.clear)
      .listRowInsets(EdgeInsets())
      if groups.isEmpty {
        Text("Nothing tracked in this period.").foregroundStyle(.secondary)
      } else {
        let top = groups.map(\.minutes).max() ?? 1
        ForEach(groups, id: \.name) { g in
          VStack(alignment: .leading, spacing: 8) {
            HStack {
              if let tint = g.tint { ProjectMark(tint: tint, size: 18) }
              Text(g.name).lineLimit(1)
              Spacer()
              Text(duration(g.minutes) + (g.value > 0 ? " · " + desk.money(g.value) : ""))
                .monospacedDigit().foregroundStyle(.secondary)
            }
            ProgressView(value: g.minutes / max(1, top))
              .tint(g.tint.map { Tint.of($0).swatch } ?? Brand.blue)
          }
          .padding(.vertical, 4)
        }
      }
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

  struct Group { var name: String; var tint: String?; var minutes: Double; var value: Double }

  private func split(_ time: [EntryRow]) -> [Group] {
    var acc: [String: Group] = [:]
    for e in time {
      let p = desk.project(e.projectId)
      let key = by == "project" ? (p?.id ?? "none") : (p?.clientId ?? "none")
      let name = by == "project" ? (p?.name ?? "No project") : (desk.clientName(p?.clientId).isEmpty ? "No client" : desk.clientName(p?.clientId))
      var g = acc[key] ?? Group(name: name, tint: by == "project" ? p?.tint : nil, minutes: 0, value: 0)
      g.minutes += e.minutes
      if let p, p.model == "hourly", e.billable { g.value += e.minutes / 60 * p.rate }
      acc[key] = g
    }
    return acc.values.sorted { $0.minutes > $1.minutes }
  }
}
