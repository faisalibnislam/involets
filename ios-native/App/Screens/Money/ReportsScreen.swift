import SwiftUI

/* Reports, as the web's ReportsScreen: the range as the eyebrow; 30 days,
 * 6 months, Year or Custom; the reporting currency; Export CSV. Then four
 * figures (Billed, Unbilled, Tracked, Effective rate), Billed by currency when
 * invoices are in more than one, Billed by month (billed and unbilled bars,
 * every month in the range), and By project. In a company a member's figures
 * come from their own hourly time; invoices and fixed prices belong to the
 * company and are left out, and the screen says so. Drafts are not billed. */
struct ReportsScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(\.phone) private var phone

  @State private var range = "6 months"
  @State private var reportCur = ""
  @State private var from = Calendar.current.date(byAdding: .month, value: -2, to: Date()) ?? Date()
  @State private var to = Date()

  /* sample rates against one pivot, as the desk holds them (PER_USD) */
  private static let perUSD: [String: Double] = [
    "USD": 1, "EUR": 0.92, "GBP": 0.79, "INR": 83.2, "CAD": 1.36, "AUD": 1.52, "JPY": 151, "CNY": 7.24, "SGD": 1.34, "AED": 3.67,
    "CHF": 0.88, "BDT": 118, "ZAR": 18.6, "BRL": 5.05, "MXN": 17.1, "NGN": 1480, "KES": 129, "PKR": 278, "PHP": 56.2, "TRY": 32.3,
    "PLN": 3.97, "SEK": 10.5, "NOK": 10.7, "DKK": 6.86,
  ]

  struct Month: Identifiable { var id: String; var label: String; var billed = 0.0; var unbilled = 0.0 }

  var body: some View {
    let cur = reportCur.isEmpty ? desk.business.code : reportCur
    let bounds = span
    let member = desk.scoped ? desk.member : nil
    let theirs: (EntryRow) -> Bool = { e in member == nil || desk.tracked(by: member!, e) }
    let invoices = desk.liveInvoices
    let byCurrency = Dictionary(grouping: invoices, by: { $0.currency.isEmpty ? "USD" : $0.currency }).mapValues { $0.reduce(0) { $0 + $1.total } }
    let currencies = byCurrency.keys.sorted()
    let mixed = currencies.count > 1
    let months = revenue(bounds, cur: cur, member: member, theirs: theirs)
    let billed = months.reduce(0) { $0 + $1.billed }
    let mine = member == nil ? [] : desk.liveEntries.filter(theirs)
    let mineUnbilled = mine.filter { !$0.billed && $0.billable }
    let unbilled = member != nil ? mineUnbilled.reduce(0) { $0 + hourlyValue($1) } : desk.liveProjects.reduce(0) { $0 + desk.unbilledValue($1) }
    let unbilledCount = member != nil
      ? Set(mineUnbilled.filter { hourlyValue($0) > 0 }.compactMap(\.projectId)).count
      : desk.liveProjects.filter { desk.unbilledValue($0) > 0 }.count
    let tracked = member != nil ? mine.reduce(0) { $0 + $1.minutes } : desk.liveProjects.reduce(0) { $0 + desk.trackedMinutes($1) }
    let effective = tracked > 0 ? billed / (tracked / 60) : 0
    let billedAll = invoices.reduce(0) { $0 + convert($1.total, $1.currency, cur) }
    let days = max(0, Calendar.current.dateComponents([.day], from: Calendar.current.startOfDay(for: from), to: Calendar.current.startOfDay(for: to)).day ?? 0)

    ScreenScroll {
      ScreenHeader(title: "Reports", eyebrow: rangeLabel + (mixed ? " · stated in " + cur : "")) {
        MoneyMemberPicker()
        Segmented(options: ["30 days", "6 months", "Year", "Custom"].map { ($0, $0) }, selection: $range, small: true)
        PickerField(options: currencyOptions(currencies).map { ($0, $0) },
                    selection: Binding(get: { cur }, set: { reportCur = $0 }), height: 36, title: "Reporting currency")
          .frame(width: 130)
        PaperButton("Export CSV", icon: "download", kind: .secondary, size: .sm) { exportCSV() }
      }
      if let member {
        let me = member == desk.me?.id
        Text((me ? "Your" : desk.memberName + "\u{2019}s") + " time only. Billed and unbilled show the value of " + (me ? "your" : "their")
             + " hourly time. Invoices and fixed prices belong to the company, so they're left out.")
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
      if range == "Custom" {
        HStack(alignment: .bottom, spacing: 12) {
          DateField(label: "From", date: $from).frame(maxWidth: 176)
          DateField(label: "To", date: $to).frame(maxWidth: 176)
          Text("\(days) \(days == 1 ? "day" : "days")").font(Typo.supporting).foregroundStyle(P.muted).padding(.bottom, 12)
        }
      }

      if desk.liveProjects.isEmpty && invoices.isEmpty {
        EmptyState(icon: "chart-no-axes-column", title: "Nothing to report yet",
                   text: "Reports are built from your time and invoices. Track some time and the figures appear here.")
      } else {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 14, alignment: .top), count: phone ? 2 : 4), spacing: 14) {
          FigureCard(label: "Billed", value: Money.text(billed, cur), caption: range == "Custom" ? "\(days) days" : range, icon: "receipt-text")
          FigureCard(label: "Unbilled", value: Money.text(unbilled, cur),
                     caption: unbilledCount > 0 ? "across \(unbilledCount) " + (unbilledCount == 1 ? "project" : "projects") : "nothing to bill",
                     fill: P.butter)
          FigureCard(label: "Tracked", value: duration(tracked), caption: member != nil ? desk.memberName + "\u{2019}s time" : "all projects", icon: "clock")
          FigureCard(label: "Effective rate", value: Money.text(effective, cur), caption: "billed per tracked hour", icon: "trending-up")
        }
        .padding(.bottom, 8)

        if mixed { currencyCard(currencies, byCurrency, cur: cur, all: billedAll) }

        Card(padding: 20) {
          HStack(alignment: .firstTextBaseline) {
            CardTitle("Billed by month" + (mixed ? ", in " + cur : ""))
            Spacer(minLength: 8)
            Text(Clock.text(Clock.localDay, "MMMM") + " is still open").font(Typo.supporting).foregroundStyle(P.muted)
          }
          .padding(.bottom, 18)
          RevenueBars(months: months, code: cur)
        }
        .padding(.bottom, 8)

        Card(padding: 20) {
          CardTitle("By project").padding(.bottom, 16)
          projectTable(member: member, mine: mine, cur: cur)
        }
      }
    }
    .onAppear { if reportCur.isEmpty { reportCur = desk.business.code } }
  }

  // MARK: the range

  private var today: Date { Clock.localFormatter.date(from: Clock.localDay) ?? Date() }

  private var span: (from: Date, to: Date) {
    let cal = Calendar.current
    switch range {
    case "Custom": return (cal.startOfDay(for: from), cal.startOfDay(for: to))
    case "30 days": return (cal.date(byAdding: .day, value: -29, to: today) ?? today, today)
    default:
      let back = range == "Year" ? 11 : 5
      let start = cal.date(byAdding: .month, value: -back, to: today) ?? today
      return (cal.date(from: cal.dateComponents([.year, .month], from: start)) ?? start, today)
    }
  }

  private var rangeLabel: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    func fmt(_ d: Date, _ p: String) -> String { f.dateFormat = p; return f.string(from: d) }
    let cal = Calendar.current
    switch range {
    case "Custom": return fmt(from, "d MMM yyyy") + " – " + fmt(to, "d MMM yyyy")
    case "30 days":
      let start = cal.date(byAdding: .day, value: -29, to: today) ?? today
      return fmt(start, "d MMMM") + " – " + fmt(today, "d MMMM yyyy")
    default:
      let start = cal.date(byAdding: .month, value: -(range == "Year" ? 11 : 5), to: today) ?? today
      let same = cal.component(.year, from: start) == cal.component(.year, from: today)
      return fmt(start, same ? "MMMM" : "MMMM yyyy") + " – " + fmt(today, "MMMM yyyy")
    }
  }

  private func inRange(_ iso: String?, _ b: (from: Date, to: Date)) -> Date? {
    guard let iso, let d = Clock.localFormatter.date(from: String(iso.prefix(10))) else { return nil }
    return d >= b.from && d <= b.to ? d : nil
  }

  // MARK: the figures

  private func convert(_ amount: Double, _ from: String, _ to: String) -> Double {
    amount / (Self.perUSD[from.isEmpty ? "USD" : from] ?? 1) * (Self.perUSD[to] ?? 1)
  }

  private func hourlyValue(_ e: EntryRow) -> Double {
    guard let p = desk.project(e.projectId), p.model == "hourly" else { return 0 }
    return e.minutes / 60 * p.rate
  }

  private func revenue(_ b: (from: Date, to: Date), cur: String, member: String?, theirs: (EntryRow) -> Bool) -> [Month] {
    let cal = Calendar.current
    let key = { (d: Date) in String(format: "%04d-%02d", cal.component(.year, from: d), cal.component(.month, from: d)) }
    let label = DateFormatter()
    label.locale = Locale(identifier: "en_US_POSIX")
    label.dateFormat = "MMM"
    var months: [Month] = []
    var walk = cal.date(from: cal.dateComponents([.year, .month], from: b.from)) ?? b.from
    let last = cal.date(from: cal.dateComponents([.year, .month], from: b.to)) ?? b.to
    while walk <= last {
      months.append(Month(id: key(walk), label: label.string(from: walk)))
      walk = cal.date(byAdding: .month, value: 1, to: walk) ?? last.addingTimeInterval(1)
    }
    func add(_ d: Date, billed: Double = 0, unbilled: Double = 0) {
      guard let at = months.firstIndex(where: { $0.id == key(d) }) else { return }
      months[at].billed += billed
      months[at].unbilled += unbilled
    }
    let home = desk.business.code
    if member != nil {
      for e in desk.liveEntries where theirs(e) && e.billed {
        if let d = inRange(e.date, b) { add(d, billed: convert(hourlyValue(e), home, cur)) }
      }
    } else {
      for i in desk.liveInvoices where i.status != "draft" {
        if let d = inRange(i.issued, b) { add(d, billed: convert(i.total, i.currency, cur)) }
      }
    }
    for e in desk.liveEntries where !e.billed && e.billable && theirs(e) {
      guard let p = desk.project(e.projectId), p.model == "hourly", let d = inRange(e.date, b) else { continue }
      add(d, unbilled: convert(e.minutes / 60 * p.rate, home, cur))
    }
    return months
  }

  private func currencyOptions(_ used: [String]) -> [String] {
    var out: [String] = []
    for c in [desk.business.code] + used + ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY", "CHF", "SGD", "AED", "BDT"] where !out.contains(c) {
      out.append(c)
    }
    return out
  }

  // MARK: the cards

  private func currencyCard(_ currencies: [String], _ byCurrency: [String: Double], cur: String, all: Double) -> some View {
    Card(padding: 20) {
      VStack(alignment: .leading, spacing: 4) {
        CardTitle("Billed by currency")
        Text("Converted at the rate on each issue date").font(Typo.supporting).foregroundStyle(P.muted)
      }
      .padding(.bottom, 16)
      VStack(spacing: 12) {
        ForEach(currencies, id: \.self) { c in
          let native = byCurrency[c] ?? 0
          let inReport = convert(native, c, cur)
          let share = all > 0 ? inReport / all : 0
          HStack(spacing: 12) {
            HStack(spacing: 7) {
              Text(c).font(Typo.sans(13, medium: true)).foregroundStyle(P.ink)
              if c == cur {
                Text("base").font(Typo.micro).foregroundStyle(P.ink).padding(.horizontal, 7).frame(height: 18)
                  .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
              }
            }
            .frame(minWidth: 74, alignment: .leading)
            Capsule().fill(P.grey1)
              .overlay(alignment: .leading) {
                GeometryReader { g in Capsule().fill(P.green).frame(width: g.size.width * share) }
              }
              .frame(height: 8)
            VStack(alignment: .trailing, spacing: 2) {
              Text(Money.text(native, c)).font(Typo.supporting).monospacedDigit().foregroundStyle(P.secondary)
              Text(Money.text(inReport, cur)).font(Typo.sans(14, medium: true)).monospacedDigit()
                .foregroundStyle(c == cur ? P.ink : P.muted)
            }
          }
          .accessibilityElement(children: .combine)
        }
      }
      Rule().padding(.top, 16).padding(.bottom, 14)
      Text("Every figure above this card is stated in " + cur + ". Invoices keep the currency they were issued in, so changing the reporting currency never rewrites an invoice.")
        .font(Typo.supporting).foregroundStyle(P.muted)
    }
    .padding(.bottom, 8)
  }

  struct ProjectLine: Identifiable { var id: String; var project: ProjectRow; var tracked: Double; var billed: Double; var unbilled: Double }

  @ViewBuilder
  private func projectTable(member: String?, mine: [EntryRow], cur: String) -> some View {
    let home = desk.business.code
    let rows: [ProjectLine] = member != nil
      ? desk.liveProjects.map { p in
          let es = mine.filter { $0.projectId == p.id }
          return ProjectLine(id: p.id, project: p, tracked: es.reduce(0) { $0 + $1.minutes },
                             billed: es.filter(\.billed).reduce(0) { $0 + hourlyValue($1) },
                             unbilled: es.filter { !$0.billed && $0.billable }.reduce(0) { $0 + hourlyValue($1) })
        }.filter { $0.tracked > 0 }
      : desk.liveProjects.map { p in
          ProjectLine(id: p.id, project: p, tracked: desk.trackedMinutes(p),
                      billed: p.model == "hourly" ? p.billedMinutes / 60 * p.rate : p.billed, unbilled: desk.unbilledValue(p))
        }
    if rows.isEmpty {
      Text("No projects to show.").font(Typo.body).foregroundStyle(P.muted)
    } else {
      VStack(spacing: 0) {
        ForEach(Array(rows.enumerated()), id: \.element.id) { i, r in
          let state = desk.billing(r.project)
          VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 9) {
              RoundedRectangle(cornerRadius: 2).fill(Tint.of(r.project.tint).edge).frame(width: 3, height: 20)
              VStack(alignment: .leading, spacing: 1) {
                Text(r.project.name).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
                let client = desk.clientName(r.project.clientId)
                if !client.isEmpty { Text(client).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1) }
              }
              Spacer(minLength: 6)
              HStack(spacing: 6) {
                Circle().fill(statusDot(state)).frame(width: 7, height: 7)
                Text(state.label).font(Typo.supporting).foregroundStyle(P.secondary)
              }
            }
            HStack(spacing: 0) {
              cell("Tracked", hm(Int(r.tracked.rounded())), strong: true)
              cell("Billed", Money.text(convert(r.billed, home, cur), cur), strong: true)
              cell("Unbilled", Money.text(convert(r.unbilled, home, cur), cur), strong: r.unbilled > 0)
            }
            .padding(.leading, 12)
          }
          .padding(.vertical, 12)
          .accessibilityElement(children: .combine)
          if i < rows.count - 1 { Rule() }
        }
      }
    }
  }

  private func cell(_ k: String, _ v: String, strong: Bool) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(k).eyebrow()
      Text(v).font(Typo.sans(13)).monospacedDigit().foregroundStyle(strong ? P.ink : P.muted)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func statusDot(_ b: DeskStore.Billing) -> Color {
    switch b {
    case .billed: P.green
    case .unbilled, .partial: P.yellow
    case .recurring: P.blue
    }
  }

  // MARK: Export CSV

  /* the By project table as it stands, one row a project, shared as a file */
  private func exportCSV() {
    func q(_ s: String) -> String { s.contains(where: { [",", "\"", "\n"].contains($0) }) ? "\"" + s.replacingOccurrences(of: "\"", with: "\"\"") + "\"" : s }
    var lines = ["Project,Client,Status,Billing,Tracked hours,Billed,Unbilled,Currency"]
    for p in desk.liveProjects {
      let billedValue = p.model == "hourly" ? p.billedMinutes / 60 * p.rate : p.billed
      lines.append([p.name, desk.clientName(p.clientId), desk.billing(p).label,
                    p.model == "fixed" ? "Fixed price" : p.model == "recurring" ? "Recurring" : "Hourly",
                    String(format: "%.2f", desk.trackedMinutes(p) / 60), String(format: "%.2f", billedValue),
                    String(format: "%.2f", desk.unbilledValue(p)), desk.business.code].map(q).joined(separator: ","))
    }
    let name = "involets-report-" + range.lowercased().replacingOccurrences(of: " ", with: "-") + ".csv"
    let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
    do {
      try lines.joined(separator: "\n").write(to: url, atomically: true, encoding: .utf8)
      ShareFile.present(url)
    } catch {
      overlay.say("We couldn't save the report", icon: "circle-x")
    }
  }
}

/* The design system's RevenueSummary: a bar a month, billed (green) under
   unbilled (yellow), the month under each, and the legend. No axis, no
   gridlines. */
struct RevenueBars: View {
  var months: [ReportsScreen.Month]
  var code: String
  var height: CGFloat = 148

  var body: some View {
    let top = max(1, months.map { $0.billed + $0.unbilled }.max() ?? 1)
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .bottom, spacing: 10) {
        ForEach(months) { m in
          let total = m.billed + m.unbilled
          let th = max(4, total / top * height)
          let bh = total > 0 ? m.billed / total * th : 0
          VStack(spacing: 0) {
            Rectangle().fill(P.yellow).frame(height: th - bh)
            Rectangle().fill(P.green).frame(height: bh)
          }
          .frame(maxWidth: .infinity)
          .clipShape(.rect(cornerRadius: Radius.xs, style: .continuous))
          .overlay { RoundedRectangle(cornerRadius: Radius.xs, style: .continuous).strokeBorder(Color.black.opacity(0.07), lineWidth: 1) }
          .frame(height: height, alignment: .bottom)
          .accessibilityElement()
          .accessibilityLabel(m.label)
          .accessibilityValue("billed " + Money.text(m.billed, code) + ", unbilled " + Money.text(m.unbilled, code))
        }
      }
      .frame(height: height)
      HStack(spacing: 10) {
        ForEach(months) { m in
          Text(m.label).font(Typo.sans(11)).foregroundStyle(P.faint).lineLimit(1).frame(maxWidth: .infinity)
        }
      }
      .padding(.top, 8)
      .accessibilityHidden(true)
      HStack(spacing: 18) {
        legend(P.green, "Billed")
        legend(P.yellow, "Unbilled")
      }
      .padding(.top, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .overlay(alignment: .top) { Rectangle().fill(P.hairline).frame(height: 1) }
      .padding(.top, 14)
    }
  }

  private func legend(_ c: Color, _ s: String) -> some View {
    HStack(spacing: 7) {
      RoundedRectangle(cornerRadius: 3).fill(c).frame(width: 10, height: 10)
      Text(s).font(Typo.supporting).foregroundStyle(P.secondary)
    }
  }
}
