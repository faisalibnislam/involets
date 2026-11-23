import SwiftUI

/* Projects: a table you can sort and search, one project's page, and the
 * form that makes or changes one. The figures are the desk's (data.9.js):
 * tracked is the history plus every entry, unbilled never less than
 * nothing, and the badge says Unbilled, Partially billed, Billed or
 * Recurring. Each project carries its folder colour as a swatch. */
struct ProjectsView: View {
  @Environment(AppModel.self) private var model
  @State private var query = ""
  @State private var show = "active"
  @State private var selection: String?
  @State private var sort = [KeyPathComparator(\ProjectLine.unbilled, order: .reverse)]
  @State private var editing: ProjectEdit?
  @State private var invoicing: String?
  @State private var trashing: ProjectRow?

  var body: some View {
    @Bindable var model = model
    let desk = model.desk
    let lines = desk.liveProjects
      .filter { (show == "archived") == desk.isArchived($0) && matches($0) && desk.inScope($0) }
      .map { ProjectLine($0, desk) }
      .sorted(using: sort)

    Group {
      if !desk.loaded {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      } else if lines.isEmpty {
        empty
      } else {
        Table(lines, selection: $selection, sortOrder: $sort) {
          TableColumn("Project", value: \.name) { l in
            HStack(spacing: 8) { TintDot(tint: l.tint); Text(l.name).fontWeight(.medium) }
          }
          .width(min: 160, ideal: 240)
          TableColumn("Client", value: \.client) { l in Text(l.client.isEmpty ? "No client" : l.client).foregroundStyle(l.client.isEmpty ? .secondary : .primary) }
            .width(min: 110, ideal: 170)
          TableColumn("Billing", value: \.model) { l in Text(l.modelLabel).foregroundStyle(.secondary) }.width(110)
          TableColumn("Tracked", value: \.tracked) { l in Text(l.model == "hourly" ? duration(l.tracked) : "—").monospacedDigit() }.width(80)
          TableColumn("To bill", value: \.unbilled) { l in Text(l.unbilled > 0 ? desk.money(l.unbilled) : "—").monospacedDigit() }.width(100)
          TableColumn("Status", value: \.statusLabel) { l in if let p = desk.project(l.id) { BillingBadge(billing: desk.billing(p)) } }.width(130)
        }
        .contextMenu(forSelectionType: String.self) { ids in
          if let id = ids.first, let p = desk.project(id) { ProjectMenu(project: p, editing: $editing, invoicing: $invoicing, trashing: $trashing) }
        } primaryAction: { ids in
          if let id = ids.first { model.projectID = id }
        }
      }
    }
    .searchable(text: $query, placement: .toolbar, prompt: "Search projects")
    .navigationDestination(item: $model.projectID) { id in
      ProjectDetail(projectID: id, editing: $editing, invoicing: $invoicing, trashing: $trashing)
    }
    .toolbar {
      ToolbarItem(placement: .secondaryAction) {
        Picker("Show", selection: $show) { Text("Active").tag("active"); Text("Archived").tag("archived") }
          .pickerStyle(.segmented)
      }
      ToolbarItem(placement: .secondaryAction) {
        Button { editing = ProjectEdit(id: nil, client: nil) } label: { Label("New Project", systemImage: "folder.badge.plus") }
          .disabled(desk.readOnly)
          .help("New project")
      }
    }
    .projectSheets(editing: $editing, invoicing: $invoicing, trashing: $trashing)
  }

  @ViewBuilder private var empty: some View {
    let desk = model.desk
    if show == "archived" {
      ContentUnavailableView("No archived projects", systemImage: "archivebox", description: Text("A project you archive leaves the lists and keeps its time and invoices."))
    } else if !query.isEmpty {
      ContentUnavailableView.search(text: query)
    } else if desk.scoped && !desk.liveProjects.isEmpty {
      MemberEmpty(what: "projects")
    } else {
      ContentUnavailableView {
        Label("No projects yet", systemImage: "folder")
      } description: {
        Text("Time is tracked against a project, and a project is what an invoice bills.")
      } actions: {
        Button("New Project…") { editing = ProjectEdit(id: nil, client: nil) }.disabled(desk.readOnly)
      }
    }
  }

  private func matches(_ p: ProjectRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || p.name.lowercased().contains(q) || model.desk.clientName(p.clientId).lowercased().contains(q)
  }
}

/* A row of the table, with what it sorts by worked out once. */
nonisolated struct ProjectLine: Identifiable, Sendable {
  var id: String
  var tint: String
  var name: String
  var client: String
  var model: String
  var tracked: Double
  var unbilled: Double
  var statusLabel: String

  @MainActor init(_ p: ProjectRow, _ desk: DeskStore) {
    id = p.id; tint = p.tint; name = p.name; client = desk.clientName(p.clientId); model = p.model
    tracked = desk.trackedMinutes(p); unbilled = desk.unbilledValue(p); statusLabel = desk.billing(p).label
  }

  var modelLabel: String { model == "hourly" ? "Hourly" : (model == "fixed" ? "Fixed price" : "Recurring") }
}

struct BillingBadge: View {
  var billing: DeskStore.Billing
  var body: some View {
    switch billing {
    case .unbilled, .partial: Badge(text: billing.label, fill: Ink.butterFill)
    case .billed: Badge(text: billing.label, fill: Ink.paidFill)
    case .recurring: Badge(text: billing.label, fill: Ink.sentFill)
    }
  }
}

struct ProjectEdit: Identifiable, Hashable {
  var id: String?
  var client: String?
  var key: String { (id ?? "new") + "|" + (client ?? "") }
}

/* The same actions on a row's menu, the page's ⋯ and the menu bar. */
struct ProjectMenu: View {
  @Environment(AppModel.self) private var model
  var project: ProjectRow
  @Binding var editing: ProjectEdit?
  @Binding var invoicing: String?
  @Binding var trashing: ProjectRow?

  var body: some View {
    let desk = model.desk
    let p = project
    if p.tracksTime && !desk.isArchived(p) {
      Button("Start a Timer") { model.start(p.id) }.disabled(desk.readOnly)
    }
    if p.model != "recurring" {
      Button("New Invoice…") { invoicing = p.id }.disabled(desk.readOnly)
    }
    Button("Edit Project…") { editing = ProjectEdit(id: p.id, client: nil) }.disabled(desk.readOnly)
    Button(desk.isArchived(p) ? "Unarchive" : "Archive") { desk.setArchived(p, !desk.isArchived(p)) }.disabled(desk.readOnly)
    Divider()
    Button("Move to Trash…", role: .destructive) { trashing = p }.disabled(desk.readOnly)
  }
}

extension View {
  /* The project sheets and the trash question, shared by the list and the page. */
  func projectSheets(editing: Binding<ProjectEdit?>, invoicing: Binding<String?>, trashing: Binding<ProjectRow?>) -> some View {
    modifier(ProjectSheets(editing: editing, invoicing: invoicing, trashing: trashing))
  }
}

struct ProjectSheets: ViewModifier {
  @Environment(AppModel.self) private var model
  @Binding var editing: ProjectEdit?
  @Binding var invoicing: String?
  @Binding var trashing: ProjectRow?

  func body(content: Content) -> some View {
    content
      .sheet(item: $editing) { e in
        ProjectEditSheet(projectID: e.id, clientID: e.client).environment(model)
      }
      .sheet(item: Binding(get: { invoicing.map { IDBox(id: $0) } }, set: { invoicing = $0?.id })) { b in
        NewInvoiceSheet(projectID: b.id).environment(model)
      }
      .confirmationDialog("Move \(trashing?.name ?? "this project") to the trash?", isPresented: Binding(get: { trashing != nil }, set: { if !$0 { trashing = nil } }), presenting: trashing) { p in
        Button("Move to Trash", role: .destructive) {
          model.desk.deleteProject(p)
          if model.projectID == p.id { model.projectID = nil }
        }
      } message: { _ in
        Text("Its time and invoices leave every figure until you put it back from Trash.")
      }
  }
}

struct IDBox: Identifiable { var id: String }

/* One project's page: who it is for, its figures, its schedule if it
   recurs, its time and its invoices. */
struct ProjectDetail: View {
  @Environment(AppModel.self) private var model
  var projectID: String
  @Binding var editing: ProjectEdit?
  @Binding var invoicing: String?
  @Binding var trashing: ProjectRow?

  var body: some View {
    let desk = model.desk
    if let p = desk.project(projectID), !desk.deletedIDs.contains(projectID) {
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          header(p)
          figures(p)
          if p.model == "recurring" { RecurringCard(project: p) }
          HStack(alignment: .top, spacing: 18) {
            timeList(p).frame(maxWidth: .infinity, alignment: .topLeading)
            invoiceList(p).frame(maxWidth: .infinity, alignment: .topLeading)
          }
        }
        .padding(20)
        .frame(maxWidth: 1100)
        .frame(maxWidth: .infinity)
      }
      .navigationTitle(p.name)
      .toolbar {
        ToolbarItemGroup(placement: .secondaryAction) {
          if p.tracksTime && !desk.isArchived(p) {
            Button { model.start(p.id) } label: { Label("Start", systemImage: "play.fill") }.disabled(desk.readOnly)
          }
          if p.model != "recurring" {
            Button { invoicing = p.id } label: { Label("New Invoice", systemImage: "doc.badge.plus") }.disabled(desk.readOnly)
          }
          Menu {
            ProjectMenu(project: p, editing: $editing, invoicing: $invoicing, trashing: $trashing)
          } label: { Label("More", systemImage: "ellipsis.circle") }
        }
      }
    } else {
      ContentUnavailableView("This project is gone", systemImage: "folder", description: Text("It may be in the trash, or in another space."))
    }
  }

  private func header(_ p: ProjectRow) -> some View {
    let desk = model.desk
    return HStack(spacing: 14) {
      RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Tint.of(p.tint).paper)
        .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(Tint.of(p.tint).edge, lineWidth: 1.5))
        .overlay(Image(systemName: "folder.fill").foregroundStyle(.black.opacity(0.75)))
        .frame(width: 44, height: 44)
      VStack(alignment: .leading, spacing: 3) {
        Text(p.name).font(Face.title(26))
        HStack(spacing: 6) {
          if let c = p.clientId {
            Button(desk.clientName(c)) { model.openClient(c) }.buttonStyle(.link)
          } else {
            Text("No client").foregroundStyle(.secondary)
          }
          Text("·").foregroundStyle(.tertiary)
          Text(rateLine(p)).foregroundStyle(.secondary)
        }
      }
      Spacer()
      BillingBadge(billing: desk.billing(p))
    }
  }

  private func rateLine(_ p: ProjectRow) -> String {
    let desk = model.desk
    var line = p.model == "hourly" ? desk.money(p.rate) + " an hour" : (p.model == "fixed" ? "Fixed price " + desk.money(p.price) : "Recurring")
    if desk.inCompany, let o = desk.person(p.owner) { line += " · " + (o.id == desk.me?.id ? "yours" : o.name + "'s") }
    if desk.isArchived(p) { line += " · archived" }
    return line
  }

  private func figures(_ p: ProjectRow) -> some View {
    let desk = model.desk
    return HStack(spacing: 12) {
      if p.model == "hourly" {
        FigureCard(label: "Tracked", value: duration(desk.trackedMinutes(p)))
        FigureCard(label: "To bill", value: desk.money(desk.unbilledValue(p)), note: duration(desk.unbilledMinutes(p)) + " unbilled")
        FigureCard(label: "Billed", value: desk.money(desk.billedValue(p)))
      } else if p.model == "fixed" {
        FigureCard(label: "Price", value: desk.money(p.price))
        FigureCard(label: "Billed", value: desk.money(p.billed))
        FigureCard(label: "Left to bill", value: desk.money(desk.unbilledValue(p)))
      } else {
        FigureCard(label: "Billed so far", value: desk.money(desk.recurringBilled(p)))
        FigureCard(label: "Invoices", value: "\(desk.liveInvoices.filter { $0.projectId == p.id }.count)")
      }
    }
  }

  private func timeList(_ p: ProjectRow) -> some View {
    let desk = model.desk
    let time = desk.liveEntries.filter { $0.projectId == p.id }.sorted { $0.date > $1.date }
    return VStack(alignment: .leading, spacing: 8) {
      Text("Time").font(Face.figure(17, .medium))
      if time.isEmpty {
        Text(p.tracksTime ? "No time on this project yet." : "This project does not track time.").foregroundStyle(.secondary)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(time.prefix(40).enumerated()), id: \.element.id) { i, e in
            if i > 0 { Divider() }
            HStack {
              VStack(alignment: .leading, spacing: 1) {
                Text(e.description.isEmpty ? "No description" : e.description).foregroundStyle(e.description.isEmpty ? .secondary : .primary).lineLimit(1)
                Text(Clock.long(e.date) + (e.billed ? " · billed" : (e.billable ? "" : " · not billable"))).font(.caption).foregroundStyle(.secondary)
              }
              Spacer()
              Text(duration(e.minutes)).monospacedDigit()
            }
            .padding(.vertical, 7).padding(.horizontal, 12)
            .contextMenu {
              Button(e.billable ? "Mark Not Billable" : "Mark Billable") { desk.setBillable(e.id, !e.billable) }
                .disabled(desk.readOnly || e.billed)
            }
          }
        }
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.background.secondary))
        if time.count > 40 { Text("\(time.count - 40) earlier entries are on the desk.").font(.caption).foregroundStyle(.secondary) }
      }
    }
  }

  private func invoiceList(_ p: ProjectRow) -> some View {
    let desk = model.desk
    let list = desk.liveInvoices.filter { $0.projectId == p.id || $0.schedule?.project == p.id }
    return VStack(alignment: .leading, spacing: 8) {
      Text("Invoices").font(Face.figure(17, .medium))
      if list.isEmpty {
        Text("No invoices for this project yet.").foregroundStyle(.secondary)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(list.enumerated()), id: \.element.id) { i, inv in
            if i > 0 { Divider() }
            Button { model.openInvoice(inv.id) } label: {
              HStack {
                Text(inv.id).fontWeight(.medium)
                Text(Clock.long(inv.issued)).foregroundStyle(.secondary)
                Spacer()
                StatusBadge(status: desk.status(inv))
                Text(desk.money(inv.total, inv.currency)).monospacedDigit()
              }
              .padding(.vertical, 7).padding(.horizontal, 12).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
        .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.background.secondary))
      }
    }
  }
}

/* A recurring project's schedule: what it drafts and when, Pause or
   Resume, and the periods it passed over while paused. */
struct RecurringCard: View {
  @Environment(AppModel.self) private var model
  var project: ProjectRow
  @State private var busy = false

  var body: some View {
    let desk = model.desk
    let s = desk.schedules.first { $0.projectId == project.id }
    VStack(alignment: .leading, spacing: 10) {
      Text("Schedule").font(Face.figure(17, .medium))
      if let s {
        Text(line(s))
        if !s.missed.isEmpty {
          Text("\(s.missed.count) \(s.missed.count == 1 ? "period was" : "periods were") passed over while it was paused.").foregroundStyle(.secondary)
        }
        HStack {
          Button(s.paused ? "Resume" : "Pause") { act(s.paused ? "recurring:resume" : "recurring:pause") }
          if !s.missed.isEmpty { Button("Create the Ones I Missed") { act("recurring:createMissed") } }
          if busy { ProgressView().controlSize(.small) }
        }
        .disabled(desk.readOnly || busy || s.done)
        Text("Each period gets a draft invoice; nothing is ever sent to your client.").font(.caption).foregroundStyle(.secondary)
      } else {
        Text("This project has no schedule yet. Edit the project to set the amount and how often it bills.").foregroundStyle(.secondary)
      }
    }
    .padding(16)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.background.secondary))
  }

  private func line(_ s: ScheduleInfo) -> String {
    let desk = model.desk
    let every = s.every == "week" ? "every week" : (s.every == "month" ? "every month" : "every \(Int(s.days ?? 30)) days")
    var out = desk.money(s.amount) + " " + every + ", from " + Clock.long(s.start)
    if s.done { out += ". Finished." } else if s.paused { out += ". Paused." } else if let n = s.next { out += ". Next draft " + Clock.long(n) + "." }
    return out
  }

  private func act(_ path: String) {
    busy = true
    Task {
      if let error = await model.desk.mutate(path, ["project": project.id]) { model.trouble = error }
      busy = false
    }
  }
}

/* Make a project, or change one. */
struct ProjectEditSheet: View {
  @Environment(AppModel.self) private var model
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
    let desk = model.desk
    VStack(alignment: .leading, spacing: 0) {
      Text(projectID == nil ? "New project" : "Edit project").font(Face.figure(20, .medium)).padding([.horizontal, .top], 20)
      Form {
        TextField("Name", text: $p.name, prompt: Text("Website rewrite"))
        Picker("Client", selection: Binding(get: { p.clientId ?? "" }, set: { p.clientId = present($0) })) {
          Text("No client").tag("")
          ForEach(desk.activeClients) { c in Text(c.name).tag(c.id) }
        }
        LabeledContent("Colour") {
          TintPicker(selection: $p.tint)
        }
        Picker("Billing", selection: $p.model) {
          Text("Hourly").tag("hourly"); Text("Fixed price").tag("fixed"); Text("Recurring").tag("recurring")
        }
        .pickerStyle(.segmented)
        if p.model == "hourly" {
          TextField("Hourly rate (\(desk.business.code))", text: $rate, prompt: Text("75"))
        } else if p.model == "fixed" {
          TextField("Price (\(desk.business.code))", text: $price, prompt: Text("2,400"))
        } else {
          TextField("Amount each time (\(desk.business.code))", text: $amount, prompt: Text("1,500"))
          Picker("Repeats", selection: $every) {
            Text("Every week").tag("week"); Text("Every month").tag("month"); Text("Every so many days").tag("days")
          }
          if every == "days" { TextField("Days", text: $days) }
          DatePicker("First invoice", selection: $start, displayedComponents: .date)
          TextField("Line on the invoice", text: $line, prompt: Text("Monthly retainer"))
          Text("Recurring projects do not track time. Each period gets a draft invoice; nothing is ever sent to your client.")
            .font(.callout).foregroundStyle(.secondary)
        }
        if desk.inCompany, desk.people.count > 1 {
          Picker("Owner", selection: Binding(get: { p.owner ?? desk.me?.id ?? "" }, set: { p.owner = present($0) })) {
            ForEach(desk.people) { person in Text(person.id == desk.me?.id ? person.name + " (you)" : person.name).tag(person.id) }
          }
        }
      }
      .formStyle(.grouped)
      HStack {
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button(projectID == nil ? "Create Project" : "Save") { save() }
          .buttonStyle(.pill).keyboardShortcut(.defaultAction)
          .disabled(p.name.trimmingCharacters(in: .whitespaces).isEmpty || desk.readOnly)
      }
      .padding(20)
    }
    .frame(width: 520)
    .onAppear(perform: seed)
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    let desk = model.desk
    if let id = projectID, let existing = desk.project(id) { p = existing } else { p = desk.newProject(client: clientID) }
    rate = p.rate > 0 ? Money.plain(p.rate) : ""
    price = p.price > 0 ? Money.plain(p.price) : ""
    if let s = desk.schedules.first(where: { $0.projectId == p.id }) {
      every = s.every; days = String(Int(s.days ?? 30)); amount = Money.plain(s.amount); line = s.line
      start = Clock.date(s.start).map { Clock.localDateFrom(utcDay: $0) } ?? Date()
    } else {
      line = p.name
    }
  }

  private func save() {
    let desk = model.desk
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
        if let error = await desk.mutate("recurring:save", args) { model.trouble = error }
      }
    }
    dismiss()
    if projectID == nil { model.projectID = saved.id }
  }
}

/* The twenty folder colours, each drawn as its paper and edge. */
struct TintPicker: View {
  @Binding var selection: String

  var body: some View {
    LazyVGrid(columns: Array(repeating: GridItem(.fixed(22), spacing: 6), count: 10), spacing: 6) {
      ForEach(Tint.all) { t in
        let on = Tint.of(selection).id == t.id
        Button { selection = t.id } label: {
          Circle().fill(t.paper)
            .overlay(Circle().strokeBorder(t.edge, lineWidth: 2))
            .overlay(Circle().strokeBorder(Color.primary, lineWidth: on ? 2 : 0).padding(-3))
            .frame(width: 18, height: 18)
            .frame(width: 22, height: 22)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(t.label)
        .accessibilityLabel(t.label)
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
  }
}
