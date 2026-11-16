import SwiftUI

/* Projects: the list, one project's page, and the form that makes or
 * changes one. The figures are the desk's (data.9.js): tracked is the
 * history plus every entry, unbilled never less than nothing, and the badge
 * says Unbilled, Partially billed, Billed or Recurring. Each card is painted
 * in its folder colour's paper and edge, as on the desk. */
struct ProjectsApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @State private var query = ""
  @State private var show = "active"

  var body: some View {
    AppScreen(title: "Projects", refresh: { await session.refresh() }, trailing: {
      IconButton(icon: "plus", label: "New project", enabled: !desk.readOnly) { router.sheet = .editProject(nil) }
    }) {
      SearchField(placeholder: "Search projects", text: $query)
      Segments(options: [("active", "Active"), ("archived", "Archived")], value: $show)
      MemberPicker()
      let list = desk.liveProjects
        .filter { (show == "archived") == desk.isArchived($0) && matches($0) && desk.inScope($0) }
        .sorted { desk.unbilledValue($0) == desk.unbilledValue($1) ? $0.name < $1.name : desk.unbilledValue($0) > desk.unbilledValue($1) }
      if !desk.loaded {
        ProgressView().frame(maxWidth: .infinity).padding(.vertical, 40)
      } else if list.isEmpty {
        if show == "archived" {
          EmptyNote(icon: "archive", title: "No archived projects", text: "A project you archive leaves the lists and keeps its time and invoices.")
        } else if !query.isEmpty {
          EmptyNote(icon: "search", title: "No projects match", text: "Try another word.")
        } else if desk.scoped && !desk.liveProjects.isEmpty {
          MemberEmpty(what: "projects")
        } else {
          EmptyNote(icon: "folder-plus", title: "No projects yet", text: "Time is tracked against a project, and a project is what an invoice bills.",
                    action: desk.readOnly ? nil : ("New project", { router.sheet = .editProject(nil) }))
        }
      } else {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 320), spacing: 12)], spacing: 12) {
          ForEach(list) { p in
            Button { router.go(.project(p.id)) } label: { ProjectCard(project: p) }
              .buttonStyle(Press())
              .holdMenu { Menus.project(p, desk: desk, router: router, timer: timer) }
          }
        }
      }
    }
  }

  private func matches(_ p: ProjectRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || p.name.lowercased().contains(q) || desk.clientName(p.clientId).lowercased().contains(q)
  }
}

extension Badge {
  static func billing(_ b: DeskStore.Billing) -> Badge {
    switch b {
    case .unbilled, .partial: Badge(text: b.label, fill: Paper.butter)
    case .billed: Badge(text: b.label, fill: Paper.mint)
    case .recurring: Badge(text: b.label, fill: Paper.accentSurface)
    }
  }
}

/* A project as the desk's card draws it: its folder colour, the name and
   client, how it bills, and how much of it is billed. */
struct ProjectCard: View {
  @Environment(DeskStore.self) private var desk
  var project: ProjectRow

  var body: some View {
    let p = project
    let tint = Tint.of(p.tint)
    let tracked = desk.trackedMinutes(p)
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 10) {
        Glyph(name: "folder", size: 18)
        Text(p.name).font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        Spacer(minLength: 4)
        Badge.billing(desk.billing(p))
      }
      Text(desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId))
        .font(Face.sans(13)).foregroundStyle(Paper.secondary)
      Text(summary(p, tracked)).font(Face.sans(14)).foregroundStyle(Paper.title)
      GeometryReader { geo in
        ZStack(alignment: .leading) {
          Capsule().fill(Color.white.opacity(0.7))
          Capsule().fill(Paper.title).frame(width: geo.size.width * progress(p, tracked))
        }
      }
      .frame(height: 6)
    }
    .padding(16)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(tint.paper))
    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(tint.edge, lineWidth: 1.5))
  }

  private func summary(_ p: ProjectRow, _ tracked: Double) -> String {
    switch p.model {
    case "fixed":
      return "Fixed " + desk.money(p.price) + " · " + desk.money(p.billed) + " billed"
    case "recurring":
      if let s = desk.schedules.first(where: { $0.projectId == p.id }) {
        let every = s.every == "week" ? "weekly" : (s.every == "month" ? "monthly" : "every \(Int(s.days ?? 30)) days")
        return desk.money(s.amount) + " " + every + (s.paused ? " · paused" : (s.next.map { " · next " + Clock.short($0) } ?? ""))
      }
      return "Recurring"
    default:
      let left = desk.unbilledValue(p)
      return duration(tracked) + (left > 0 ? " · " + desk.money(left) + " to bill" : (tracked > 0 ? " · all billed" : ""))
    }
  }

  private func progress(_ p: ProjectRow, _ tracked: Double) -> CGFloat {
    switch p.model {
    case "fixed": p.price > 0 ? CGFloat(min(1, p.billed / p.price)) : 0
    case "recurring": 0
    default: tracked > 0 ? CGFloat(min(1, p.billedMinutes / tracked)) : 0
    }
  }
}

/* One project's page: who it is for, its figures, Invoice and Start, its
   schedule if it recurs, its time and its invoices. */
struct ProjectDetail: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(\.horizontalSizeClass) private var width
  var projectID: String

  var body: some View {
    if let p = desk.project(projectID), !desk.deletedIDs.contains(projectID) {
      AppScreen(title: p.name, refresh: { await session.refresh() }, trailing: {
        MoreButton(label: "Project actions") { Menus.project(p, desk: desk, router: router, timer: timer) }
      }) {
        header(p)
        figures(p)
        actions(p)
        if p.model == "recurring" { RecurringCard(project: p) }
        if width == .regular {
          HStack(alignment: .top, spacing: 16) {
            VStack(alignment: .leading, spacing: 10) { timeList(p) }
            VStack(alignment: .leading, spacing: 10) { invoiceList(p) }
          }
        } else {
          timeList(p)
          invoiceList(p)
        }
      }
    } else {
      AppScreen(title: "Project") {
        EmptyNote(icon: "folder", title: "This project is gone", text: "It may be in the trash, or in another space.")
      }
    }
  }

  private func header(_ p: ProjectRow) -> some View {
    HStack(spacing: 12) {
      Glyph(name: "folder", size: 18)
        .frame(width: 36, height: 36)
        .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Tint.of(p.tint).paper))
        .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(Tint.of(p.tint).edge, lineWidth: 1.5))
      VStack(alignment: .leading, spacing: 2) {
        Button {
          if let c = p.clientId { router.go(.client(c)) } else { router.go(.noClient) }
        } label: {
          Text(desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId))
            .font(Face.sans(15)).foregroundStyle(Paper.title).underline()
        }
        .buttonStyle(.plain)
        Text(rateLine(p)).font(Face.sans(13)).foregroundStyle(Paper.secondary)
      }
      Spacer()
      Badge.billing(desk.billing(p))
    }
    .padding(.horizontal, 4)
  }

  private func rateLine(_ p: ProjectRow) -> String {
    var line = p.model == "hourly" ? desk.money(p.rate) + " an hour" : (p.model == "fixed" ? "Fixed price " + desk.money(p.price) : "Recurring")
    if desk.inCompany, let o = desk.person(p.owner) { line += " · " + (o.id == desk.me?.id ? "yours" : o.name + "'s") }
    if desk.isArchived(p) { line += " · archived" }
    return line
  }

  private func figures(_ p: ProjectRow) -> some View {
    let cols = Array(repeating: GridItem(.flexible(), spacing: 10), count: 3)
    return LazyVGrid(columns: cols, spacing: 10) {
      if p.model == "hourly" {
        Figure(label: "Tracked", value: duration(desk.trackedMinutes(p)))
        Figure(label: "Billed", value: desk.money(desk.billedValue(p)))
        Figure(label: "To bill", value: desk.money(desk.unbilledValue(p)), fill: Paper.butter)
      } else if p.model == "fixed" {
        Figure(label: "Price", value: desk.money(p.price))
        Figure(label: "Billed", value: desk.money(p.billed))
        Figure(label: "Left", value: desk.money(desk.unbilledValue(p)), fill: Paper.butter)
      } else {
        let s = desk.schedules.first { $0.projectId == p.id }
        Figure(label: "Each time", value: desk.money(s?.amount ?? 0))
        Figure(label: "Billed", value: desk.money(desk.recurringBilled(p)))
        Figure(label: "Next", value: s?.next.map { Clock.short($0) } ?? "None")
      }
    }
  }

  @ViewBuilder private func actions(_ p: ProjectRow) -> some View {
    HStack(spacing: 10) {
      if p.model != "recurring" {
        PillButton(title: "New invoice", icon: "receipt-text", style: .primary, full: true) { router.sheet = .newInvoice(project: p.id) }
      }
      if p.tracksTime && !desk.isArchived(p) {
        let live = timer.snapshot.running?.project == p.id
        PillButton(title: live ? "Stop" : "Start a timer", icon: live ? "square" : "play", style: .secondary, full: true) {
          if live { timer.stop() } else { timer.start(p.id) }
        }
      }
    }
    .disabled(desk.readOnly)
  }

  @ViewBuilder private func timeList(_ p: ProjectRow) -> some View {
    let time = desk.liveEntries.filter { $0.projectId == p.id }.sorted { $0.date > $1.date }
    if p.tracksTime || !time.isEmpty {
      SectionTitle(text: "Time")
      if time.isEmpty {
        CardBox { Text("Nothing tracked yet. Start the timer or add the time you worked.").font(Face.sans(14)).foregroundStyle(Paper.secondary) }
      } else {
        ListCard {
          ForEach(Array(time.prefix(40).enumerated()), id: \.element.id) { i, e in
            if i > 0 { Hairline() }
            HStack(alignment: .top, spacing: 12) {
              VStack(alignment: .leading, spacing: 2) {
                Text(e.description.isEmpty ? "No description" : e.description).font(Face.sans(15))
                  .foregroundStyle(e.description.isEmpty ? Paper.muted : Paper.title).lineLimit(2)
                Text([Clock.short(e.date), desk.inCompany ? (desk.person(e.by)?.name ?? "") : "",
                      e.billed ? "billed" : (e.billable ? "" : "not billable")]
                  .filter { !$0.isEmpty }.joined(separator: " · ")).font(Face.sans(13)).foregroundStyle(Paper.secondary)
              }
              Spacer()
              Text(duration(e.minutes)).font(Face.figure(15, .medium)).foregroundStyle(Paper.title)
            }
            .padding(.vertical, 12)
            .holdMenu(enabled: !e.billed && !desk.readOnly) {
              [MenuEntry(title: e.billable ? "Mark not billable" : "Mark billable", icon: "circle-dollar-sign") { desk.setBillable(e.id, !e.billable) }]
            }
          }
        }
      }
    }
  }

  @ViewBuilder private func invoiceList(_ p: ProjectRow) -> some View {
    let bills = desk.liveInvoices.filter { $0.projectId == p.id || ($0.projectId == nil && $0.project == p.name) }
    if !bills.isEmpty {
      SectionTitle(text: "Invoices")
      ListCard {
        ForEach(Array(bills.enumerated()), id: \.element.id) { i, inv in
          if i > 0 { Hairline() }
          InvoiceLine(invoice: inv)
        }
      }
    }
  }
}

/* An invoice in a list: number, who, status and total. (The Invoices app
   opens it; phase 4.) */
struct InvoiceLine: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  var invoice: InvoiceRow

  var body: some View {
    Button { router.go(.invoice(invoice.id)) } label: {
      HStack(spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text(invoice.id).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
          Text([desk.clientName(invoice.clientId), invoice.issued.map { Clock.short($0) } ?? ""]
            .filter { !$0.isEmpty }.joined(separator: " · ")).font(Face.sans(13)).foregroundStyle(Paper.secondary)
        }
        Spacer()
        VStack(alignment: .trailing, spacing: 4) {
          Text(desk.money(invoice.total, invoice.currency)).font(Face.figure(15, .medium)).foregroundStyle(Paper.title)
          Badge.invoice(desk.status(invoice))
        }
      }
      .padding(.vertical, 12)
      .contentShape(Rectangle())
    }
    .buttonStyle(Press())
  }
}

/* A recurring project's schedule: when it bills next, Pause or Resume, and
   the periods it passed over while paused. */
struct RecurringCard: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  var project: ProjectRow
  @State private var busy = false

  var body: some View {
    let s = desk.schedules.first { $0.projectId == project.id }
    CardBox {
      VStack(alignment: .leading, spacing: 10) {
        Text("Schedule").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
        if let s {
          Text(line(s)).font(Face.sans(14)).foregroundStyle(Paper.secondary)
          Text("Each invoice is a draft, dated the first day of its period. Nothing is sent to your client.")
            .font(Face.sans(13)).foregroundStyle(Paper.secondary)
          HStack(spacing: 8) {
            PillButton(title: s.paused ? "Resume" : "Pause", style: .secondary, busy: busy) { act(s.paused ? "recurring:resume" : "recurring:pause") }
            if !s.missed.isEmpty {
              PillButton(title: "Create the ones I missed", style: .secondary) { act("recurring:createMissed") }
            }
          }
          .disabled(desk.readOnly)
        } else {
          Text("This project has no schedule yet. Edit the project to set the amount and how often it bills.")
            .font(Face.sans(14)).foregroundStyle(Paper.secondary)
        }
      }
    }
  }

  private func line(_ s: ScheduleInfo) -> String {
    let every = s.every == "week" ? "every week" : (s.every == "month" ? "every month" : "every \(Int(s.days ?? 30)) days")
    var out = desk.money(s.amount) + " " + every + ", from " + Clock.long(s.start)
    if s.done { out += ". Finished." } else if s.paused { out += ". Paused." } else if let n = s.next { out += ". Next draft " + Clock.long(n) + "." }
    return out
  }

  private func act(_ path: String) {
    busy = true
    Task {
      if let error = await desk.mutate(path, ["project": project.id]) { session.trouble = error }
      busy = false
    }
  }
}

/* Make a project, or change one. */
struct ProjectEditSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  @Environment(SessionModel.self) private var session
  @Environment(\.dismiss) private var dismiss
  var projectID: String?
  var clientID: String?

  @State private var p = ProjectRow(id: "")
  @State private var rate = ""
  @State private var price = ""
  @State private var every = "month"
  @State private var days = "30"
  @State private var amount = ""
  @State private var start = Date()
  @State private var line = ""
  @State private var ready = false

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: projectID == nil ? "New project" : "Edit project", canDone: !p.name.trimmingCharacters(in: .whitespaces).isEmpty,
                  onCancel: { dismiss() }, onDone: save)
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          FormField(label: "Name", text: $p.name, placeholder: "Website rewrite")
          FormPicker(label: "Client", options: [("", "No client")] + desk.activeClients.map { ($0.id, $0.name) },
                     value: Binding(get: { p.clientId ?? "" }, set: { p.clientId = present($0) }))
          VStack(alignment: .leading, spacing: 8) {
            Text("Colour").font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 10), spacing: 10) {
              ForEach(Tint.all) { t in
                let on = Tint.of(p.tint).id == t.id
                Button { p.tint = t.id } label: {
                  Circle().fill(t.paper)
                    .overlay(Circle().strokeBorder(t.edge, lineWidth: 2))
                    .overlay(Circle().strokeBorder(Paper.title, lineWidth: on ? 2 : 0).padding(-4))
                    .frame(width: 26, height: 26)
                    .frame(maxWidth: .infinity, minHeight: 36)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(t.label)
                .accessibilityAddTraits(on ? .isSelected : [])
              }
            }
          }
          VStack(alignment: .leading, spacing: 8) {
            Text("Billing").font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
            Segments(options: [("hourly", "Hourly"), ("fixed", "Fixed price"), ("recurring", "Recurring")], value: $p.model)
          }
          if p.model == "hourly" {
            FormField(label: "Hourly rate (\(desk.business.code))", text: $rate, placeholder: "75", keyboard: .decimalPad)
          } else if p.model == "fixed" {
            FormField(label: "Price (\(desk.business.code))", text: $price, placeholder: "2,400", keyboard: .decimalPad)
          } else {
            FormField(label: "Amount each time (\(desk.business.code))", text: $amount, placeholder: "1,500", keyboard: .decimalPad)
            FormPicker(label: "Repeats", options: [("week", "Every week"), ("month", "Every month"), ("days", "Every so many days")], value: $every)
            if every == "days" { FormField(label: "Days", text: $days, keyboard: .numberPad) }
            HStack {
              Text("First invoice").font(Face.sans(15)).foregroundStyle(Paper.title)
              Spacer()
              DateField(date: $start)
            }
            FormField(label: "Line on the invoice", text: $line, placeholder: "Monthly retainer")
            Text("Recurring projects do not track time. Each period gets a draft invoice; nothing is ever sent to your client.")
              .font(Face.sans(13)).foregroundStyle(Paper.secondary)
          }
          if desk.inCompany, desk.people.count > 1 {
            FormPicker(label: "Owner", options: desk.people.map { ($0.id, $0.id == desk.me?.id ? $0.name + " (you)" : $0.name) },
                       value: Binding(get: { p.owner ?? desk.me?.id ?? "" }, set: { p.owner = present($0) }))
          }
        }
        .padding(18)
        .frame(maxWidth: 620)
        .frame(maxWidth: .infinity)
      }
    }
    .background(Paper.page)
    .paperSheet()
    .onAppear(perform: seed)
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    if let id = projectID, let existing = desk.project(id) { p = existing } else { p = desk.newProject(client: clientID) }
    rate = p.rate > 0 ? Money.plain(p.rate) : ""
    price = p.price > 0 ? Money.plain(p.price) : ""
    if let s = desk.schedules.first(where: { $0.projectId == p.id }) {
      every = s.every; days = String(Int(s.days ?? 30)); amount = Money.plain(s.amount); line = s.line
      start = Clock.date(s.start) ?? Date()
    } else {
      line = p.name
    }
  }

  private func save() {
    p.rate = Money.parse(rate)
    p.price = Money.parse(price)
    let saved = desk.saveProject(p)
    if saved.model == "recurring", Money.parse(amount) > 0 {
      var args: [String: Any] = ["project": saved.id, "every": every, "amount": Money.parse(amount),
                                 "start": Clock.localFormatter.string(from: start),
                                 "line": line.isEmpty ? saved.name : line, "zone": TimeZone.current.identifier]
      if every == "days" { args["days"] = Double(days) ?? 30 }
      Task {
        /* after the project itself has reached the account */
        try? await Task.sleep(for: .milliseconds(900))
        if let error = await desk.mutate("recurring:save", args) { session.trouble = error }
      }
    }
    dismiss()
    if projectID == nil { router.open(.projects, .project(saved.id)) }
  }
}
