import SwiftUI

/* Overview: what needs doing, the four figures, and what happened lately.
 * The whole space's, deliberately, as on the desk. */
struct OverviewApp: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var nav: Nav

  var body: some View {
    AppScreen(title: "Overview", refresh: { await desk.refresh(); await model.refresh() }) {
      let late = desk.overdue
      if let first = late.sorted(by: { desk.daysOverdue($0) > desk.daysOverdue($1) }).first {
        alert(icon: "triangle-alert", fill: Color(hex: 0xFDECEB), ink: Paper.coral,
              text: late.count == 1
                ? (desk.clientName(first.clientId).isEmpty ? first.id : desk.clientName(first.clientId)) + " is \(desk.daysOverdue(first)) \(desk.daysOverdue(first) == 1 ? "day" : "days") late with " + desk.money(first.total, first.currency)
                : "\(late.count) invoices are overdue") { nav.open(.invoices, .invoice(first.id)) }
      }
      ForEach(desk.waitingDrafts.prefix(3)) { i in
        alert(icon: "repeat", fill: Paper.butter, ink: Paper.title,
              text: "A recurring draft for " + (desk.clientName(i.clientId).isEmpty ? i.project : desk.clientName(i.clientId)) + " is waiting") { nav.open(.invoices, .invoice(i.id)) }
      }
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 150), spacing: 10)], spacing: 10) {
        Figure(label: "This week", value: duration(Double(model.snapshot.week.reduce(0) { $0 + $1.minutes })))
        Figure(label: "Earned this month", value: desk.money(earnedThisMonth))
        Figure(label: "Ready to invoice", value: desk.money(desk.unbilledTotal), fill: Paper.butter)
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
                Circle().fill(a.dot).frame(width: 8, height: 8).padding(.top, 7)
                VStack(alignment: .leading, spacing: 2) {
                  Text(a.title).font(Face.sans(15)).foregroundStyle(Paper.title).multilineTextAlignment(.leading)
                  Text(a.sub).font(Face.sans(13)).foregroundStyle(Paper.muted)
                }
                Spacer(minLength: 0)
              }
              .padding(.vertical, 12).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
      }
    }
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
      .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(fill))
    }
    .buttonStyle(Press())
  }

  private var earnedThisMonth: Double {
    let month = String(Clock.localDay.prefix(7))
    return desk.liveInvoices.filter { $0.status == "paid" && $0.paidAt.map { Clock.localDay($0).hasPrefix(month) } == true }.reduce(0) { $0 + $1.total }
  }

  struct Item { var at: Double; var dot: Color; var title: String; var sub: String; var open: () -> Void }

  private var activity: [Item] {
    var out: [Item] = []
    for i in desk.liveInvoices {
      if let p = i.paidAt {
        out.append(Item(at: p, dot: Color(hex: 0x1DBF73), title: i.id + " paid", sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(p)), open: { nav.open(.invoices, .invoice(i.id)) }))
      }
      if let s = i.sentAt {
        out.append(Item(at: s, dot: Paper.accent, title: i.id + " sent to " + (desk.clientName(i.clientId).isEmpty ? "the client" : desk.clientName(i.clientId)),
                        sub: desk.money(i.total, i.currency) + " · " + Clock.short(Clock.localDay(s)), open: { nav.open(.invoices, .invoice(i.id)) }))
      }
    }
    for e in desk.liveEntries.sorted(by: { $0.date > $1.date }).prefix(8) {
      let at = (Clock.date(e.date)?.timeIntervalSince1970 ?? 0) * 1000 + 43_200_000
      let p = desk.project(e.projectId)
      out.append(Item(at: at, dot: Tint.of(p?.tint).color, title: duration(e.minutes) + " on " + (p?.name ?? "a project"),
                      sub: (e.description.isEmpty ? "" : e.description + " · ") + Clock.short(e.date), open: { if let id = p?.id { nav.open(.projects, .project(id)) } }))
    }
    return out.sorted { $0.at > $1.at }
  }
}

/* Reports: a period's time and money, its weeks or months as bars, and the
   same split by project or by client. A member's figures, in a company,
   come from their own time; invoices and fixed prices belong to the company
   and are left out then, and the screen says so. */
struct ReportsApp: View {
  @EnvironmentObject var desk: Desk
  @ObservedObject private var members = Members.shared
  @State private var period = "month"
  @State private var by = "project"

  var body: some View {
    AppScreen(title: "Reports", refresh: { await desk.refresh() }) {
      HStack(spacing: 10) {
        Segments(options: [("week", "Week"), ("month", "Month"), ("quarter", "Quarter"), ("year", "Year")], value: $period)
        MemberPicker()
      }
      let r = range
      let time = desk.scopedEntries().filter { $0.date >= r.from && $0.date <= r.to }
      let tracked = time.reduce(0) { $0 + $1.minutes }
      let billable = time.filter(\.billable).reduce(0) { $0 + $1.minutes }
      let bills = desk.liveInvoices.filter { ($0.issued ?? "") >= r.from && ($0.issued ?? "") <= r.to }
      let paid = desk.liveInvoices.filter { i in i.paidAt.map { let d = Clock.localDay($0); return d >= r.from && d <= r.to } ?? false }
      CardBox(padding: 18) {
        VStack(alignment: .leading, spacing: 14) {
          HStack(alignment: .firstTextBaseline) {
            Text(r.title).font(Face.sans(15, .medium))
            Spacer()
            Text(Clock.short(r.from) + "–" + Clock.short(min(r.to, Clock.localDay))).font(Face.sans(13)).foregroundStyle(Paper.muted)
          }
          HStack(alignment: .top, spacing: 12) {
            stat("Tracked", duration(tracked), duration(billable) + " billable")
            if desk.scoped {
              stat("Billable value", desk.money(value(time.filter(\.billable))), "from hourly rates")
            } else {
              stat("Invoiced", desk.money(bills.reduce(0) { $0 + $1.total }), desk.money(paid.reduce(0) { $0 + $1.total }) + " paid")
            }
          }
          bars(time, r)
        }
      }
      if desk.scoped {
        Text("Invoices and fixed prices belong to the company, so they are left out of a member's figures.").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
      }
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
  }

  private func stat(_ label: String, _ value: String, _ sub: String) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label).font(Face.sans(12)).foregroundStyle(Paper.muted)
      Text(value).font(Face.figure(26)).lineLimit(1).minimumScaleFactor(0.6)
      Text(sub).font(Face.sans(12)).foregroundStyle(Paper.secondary)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func value(_ time: [EntryRow]) -> Double {
    time.reduce(0) { sum, e in
      guard let p = desk.project(e.projectId), p.model == "hourly" else { return sum }
      return sum + e.minutes / 60 * p.rate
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
                   steps: (0..<7).map { i in let d = Clock.addDays(mon, i); return (d, d, Clock.text(d, "EEEEE")) })
    case "quarter":
      let q = (m - 1) / 3
      let first = q * 3 + 1
      let months = (0..<3).map { first + $0 }
      return Range(from: monthStart(y, first), to: monthEnd(y, first + 2), title: "Q\(q + 1) \(y)",
                   steps: months.map { (monthStart(y, $0), monthEnd(y, $0), Clock.text(monthStart(y, $0), "MMM")) })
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
      if let p = p, p.model == "hourly", e.billable { g.value += e.minutes / 60 * p.rate }
      acc[key] = g
    }
    return acc.values.sorted { $0.minutes > $1.minutes }
  }
}

/* Search: everything in the space, as the desk's search finds it. */
struct SearchApp: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @State private var query = ""
  @FocusState private var focused: Bool

  var body: some View {
    AppScreen(title: "Search") {
      HStack(spacing: 8) {
        Glyph(name: "search", size: 16, color: Paper.muted)
        TextField("Projects, clients, invoices, time", text: $query).font(Face.sans(16)).focused($focused)
          .textInputAutocapitalization(.never).autocorrectionDisabled()
        if !query.isEmpty { Button { query = "" } label: { Glyph(name: "x", size: 14, color: Paper.muted) }.buttonStyle(Press()) }
      }
      .padding(.horizontal, 16).frame(height: 48)
      .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
      let q = query.trimmingCharacters(in: .whitespaces).lowercased()
      if q.isEmpty {
        Text("Type a name, a number or a word from a description.").font(Face.sans(14)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
      } else {
        let projects = desk.liveProjects.filter { $0.name.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q) }
        let clients = desk.clients.filter { $0.name.lowercased().contains(q) || $0.contact.lowercased().contains(q) || $0.email.lowercased().contains(q) }
        let invoices = desk.liveInvoices.filter { $0.id.lowercased().contains(q) || $0.project.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q) }
        let entries = desk.liveEntries.filter { $0.description.lowercased().contains(q) }.sorted { $0.date > $1.date }
        if projects.isEmpty && clients.isEmpty && invoices.isEmpty && entries.isEmpty {
          EmptyNote(icon: "search", title: "Nothing found", text: "Nothing in this space matches “" + query + "”.")
        }
        group("Projects", projects.prefix(8).map { p in (p.id, p.name, desk.clientName(p.clientId), { nav.open(.projects, .project(p.id)) }) })
        group("Clients", clients.prefix(8).map { c in (c.id, c.name, c.contact, { nav.open(.clients, .client(c.id)) }) })
        group("Invoices", invoices.prefix(8).map { i in (i.id, i.id + " · " + desk.money(i.total, i.currency), desk.clientName(i.clientId), { nav.open(.invoices, .invoice(i.id)) }) })
        group("Time", entries.prefix(12).map { e in
          (e.id, e.description, (desk.project(e.projectId)?.name ?? "") + " · " + Clock.short(e.date) + " · " + duration(e.minutes),
           { if let p = e.projectId { nav.open(.projects, .project(p)) } })
        })
      }
    }
    .onAppear { focused = true }
  }

  @ViewBuilder private func group(_ title: String, _ rows: [(String, String, String, () -> Void)]) -> some View {
    if !rows.isEmpty {
      SectionTitle(text: title)
      ListCard {
        ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
          if i > 0 { Hairline() }
          Button(action: r.3) {
            HStack {
              VStack(alignment: .leading, spacing: 2) {
                Text(r.1).font(Face.sans(15, .medium)).foregroundStyle(Paper.title).lineLimit(1)
                if !r.2.isEmpty { Text(r.2).font(Face.sans(13)).foregroundStyle(Paper.muted).lineLimit(1) }
              }
              Spacer()
              Glyph(name: "chevron-right", size: 14, color: Paper.muted)
            }
            .padding(.vertical, 12).contentShape(Rectangle())
          }
          .buttonStyle(.plain)
        }
      }
    }
  }
}

/* The trash: what was deleted, kept until it is deleted for good. */
struct TrashApp: View {
  @EnvironmentObject var desk: Desk
  @State private var purging: TrashRow?
  @State private var emptying = false

  var body: some View {
    AppScreen(title: "Trash", refresh: { await desk.refresh() }) {
      if !desk.trash.isEmpty {
        Button("Empty") { emptying = true }.font(Face.sans(15)).foregroundStyle(Paper.coral).padding(.horizontal, 10)
      }
    } content: {
      if desk.trash.isEmpty {
        EmptyNote(icon: "trash-2", title: "The trash is empty", text: "Deleted projects, clients and invoices wait here until you put them back or delete them for good.")
      } else {
        ListCard {
          ForEach(Array(desk.trash.sorted { $0.removedAt > $1.removedAt }.enumerated()), id: \.element.id) { i, t in
            if i > 0 { Hairline() }
            HStack(spacing: 12) {
              VStack(alignment: .leading, spacing: 2) {
                Text(t.name).font(Face.sans(15, .medium)).lineLimit(1)
                Text(kind(t) + " · deleted " + Clock.short(Clock.localDay(t.removedAt))).font(Face.sans(13)).foregroundStyle(Paper.muted)
              }
              Spacer()
              Menu {
                Button { desk.restore(t) } label: { Label("Put back", systemImage: "arrow.uturn.backward") }
                Button(role: .destructive) { purging = t } label: { Label("Delete for good", systemImage: "trash") }
              } label: {
                Text("Put back").font(Face.sans(14)).foregroundStyle(Paper.title).padding(.horizontal, 14).frame(height: 36).overlay(Capsule().strokeBorder(Paper.border))
              } primaryAction: { desk.restore(t) }
            }
            .padding(.vertical, 12)
          }
        }
      }
    }
    .alert("Delete " + (purging?.name ?? "") + " for good?", isPresented: Binding(get: { purging != nil }, set: { if !$0 { purging = nil } })) {
      Button("Delete for good", role: .destructive) { if let t = purging { desk.purge(t) }; purging = nil }
      Button("Keep it", role: .cancel) { purging = nil }
    } message: { Text("This one cannot be undone.") }
    .alert("Empty the trash?", isPresented: $emptying) {
      Button("Empty trash", role: .destructive) { desk.emptyTrash() }
      Button("Keep it", role: .cancel) {}
    } message: { Text("\(desk.trash.count) \(desk.trash.count == 1 ? "item goes" : "items go") for good. This cannot be undone.") }
  }

  private func kind(_ t: TrashRow) -> String {
    switch t.kind {
    case "project": return "Project" + ((t.rec["client"]?.string).map { $0.isEmpty ? "" : " · " + $0 } ?? "")
    case "client": return "Client"
    case "invoice": return t.payload["rolledBack"]?.bool == true ? "Invoice, rolled back" : "Invoice"
    default: return t.kind.capitalized
    }
  }
}
