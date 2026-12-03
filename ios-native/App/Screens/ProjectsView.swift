import SwiftUI

/* Projects: a list and a project's page, side by side on iPad and pushed on
 * iPhone (NavigationSplitView). The figures are the desk's (data.9.js):
 * tracked is the history plus every entry, unbilled never less than
 * nothing, and the badge says Unbilled, Partially billed, Billed or
 * Recurring. */
struct ProjectsSplit: View {
  @Environment(Navigator.self) private var nav

  var body: some View {
    @Bindable var nav = nav
    NavigationSplitView {
      ProjectsList(selection: $nav.project).homeButton()
    } detail: {
      NavigationStack(path: $nav.projectPath) {
        if let id = nav.project {
          ProjectDetail(id: id).id(id).routes()
        } else {
          ContentUnavailableView("Choose a project", systemImage: "folder",
                                 description: Text("Its time, invoices and figures show here."))
        }
      }
    }
  }
}

private struct ProjectsList: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Binding var selection: String?
  @State private var query = ""
  @State private var archived = false
  @State private var editing: ProjectEditRequest?

  var body: some View {
    let list = desk.liveProjects
      .filter { archived == desk.isArchived($0) && matches($0) && desk.inScope($0) }
    let groups = grouped(list)
    List(selection: $selection) {
      if desk.inCompany { MemberPickerRow() }
      if desk.readOnly { ReadOnlyRow() }
      ForEach(groups, id: \.key) { group in
        Section(group.title) {
          ForEach(group.projects) { p in
            ProjectRowView(project: p)
              .tag(p.id)
              .contextMenu { ProjectActions(project: p, editing: $editing) }
              .swipeActions(edge: .trailing) {
                if !desk.readOnly {
                  Button(desk.isArchived(p) ? "Unarchive" : "Archive", systemImage: desk.isArchived(p) ? "tray.and.arrow.up" : "archivebox") {
                    desk.setArchived(p, !desk.isArchived(p))
                  }
                  .tint(.indigo)
                }
              }
          }
        }
      }
    }
    .overlay {
      if !desk.loaded {
        ProgressView()
      } else if list.isEmpty {
        if !query.isEmpty {
          ContentUnavailableView.search(text: query)
        } else if archived {
          ContentUnavailableView("No archived projects", systemImage: "archivebox",
                                 description: Text("A project you archive leaves the lists and keeps its time and invoices."))
        } else if desk.scoped && !desk.liveProjects.isEmpty {
          MemberEmptyView(what: "projects")
        } else {
          ContentUnavailableView {
            Label("No projects yet", systemImage: "folder.badge.plus")
          } description: {
            Text("Time is tracked against a project, and a project is what an invoice bills.")
          } actions: {
            Button("New project") { editing = ProjectEditRequest(projectID: nil, clientID: nil) }
              .buttonStyle(.borderedProminent)
              .disabled(desk.readOnly)
          }
        }
      }
    }
    .navigationTitle(archived ? "Archived projects" : "Projects")
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Projects or clients")
    .refreshable { await session.refresh() }
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Menu("View", systemImage: "line.3.horizontal.decrease") {
          Picker("Show", selection: $archived) {
            Label("Active", systemImage: "folder").tag(false)
            Label("Archived", systemImage: "archivebox").tag(true)
          }
        }
      }
      ToolbarSpacer(.fixed, placement: .topBarTrailing)
      ToolbarItem(placement: .topBarTrailing) {
        Button("New project", systemImage: "plus") { editing = ProjectEditRequest(projectID: nil, clientID: nil) }
          .disabled(desk.readOnly)
      }
    }
    .sheet(item: $editing) { req in
      ProjectEditor(projectID: req.projectID, clientID: req.clientID) { saved in
        if req.projectID == nil { selection = saved }
      }
    }
  }

  private func matches(_ p: ProjectRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || p.name.lowercased().contains(q) || desk.clientName(p.clientId).lowercased().contains(q)
  }

  /* by client, the clients in name order and No client last */
  private func grouped(_ list: [ProjectRow]) -> [(key: String, title: String, projects: [ProjectRow])] {
    var keys: [String] = []
    for p in list where !keys.contains(p.clientId ?? "") { keys.append(p.clientId ?? "") }
    keys.sort { a, b in
      if a.isEmpty { return false }
      if b.isEmpty { return true }
      return desk.clientName(a).localizedCaseInsensitiveCompare(desk.clientName(b)) == .orderedAscending
    }
    return keys.map { k in
      (k, k.isEmpty ? "No client" : desk.clientName(k),
       list.filter { ($0.clientId ?? "") == k }.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending })
    }
  }
}

struct ProjectEditRequest: Identifiable {
  var projectID: String?
  var clientID: String?
  var id: String { (projectID ?? "new") + "|" + (clientID ?? "") }
}

/* A project in a list: its colour, name, how it bills, and what is left. */
struct ProjectRowView: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  var project: ProjectRow

  var body: some View {
    let p = project
    HStack(spacing: 12) {
      ProjectMark(tint: p.tint, size: 28)
      VStack(alignment: .leading, spacing: 3) {
        HStack(spacing: 6) {
          Text(p.name).font(.body.weight(.medium)).lineLimit(1)
          if timer.snapshot.running?.project == p.id {
            Image(systemName: "record.circle").font(.caption).foregroundStyle(Brand.red)
              .symbolEffect(.pulse, options: .repeating)
              .accessibilityLabel("Timer running")
          }
        }
        Text(summary(p)).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
        ProgressView(value: progress(p)).tint(Tint.of(p.tint).swatch).progressViewStyle(.linear)
      }
      Spacer(minLength: 8)
      BillingBadge(billing: desk.billing(p))
    }
    .padding(.vertical, 4)
  }

  private func summary(_ p: ProjectRow) -> String {
    switch p.model {
    case "fixed":
      return "Fixed \(desk.money(p.price)) · \(desk.money(p.billed)) billed"
    case "recurring":
      if let s = desk.schedules.first(where: { $0.projectId == p.id }) {
        let every = s.every == "week" ? "weekly" : (s.every == "month" ? "monthly" : "every \(Int(s.days ?? 30)) days")
        return desk.money(s.amount) + " " + every + (s.paused ? " · paused" : (s.next.map { " · next " + Clock.short($0) } ?? ""))
      }
      return "Recurring"
    default:
      let tracked = desk.trackedMinutes(p), left = desk.unbilledValue(p)
      return duration(tracked) + (left > 0 ? " · \(desk.money(left)) to bill" : (tracked > 0 ? " · all billed" : ""))
    }
  }

  private func progress(_ p: ProjectRow) -> Double {
    switch p.model {
    case "fixed": p.price > 0 ? min(1, p.billed / p.price) : 0
    case "recurring": 0
    default:
      desk.trackedMinutes(p) > 0 ? min(1, p.billedMinutes / desk.trackedMinutes(p)) : 0
    }
  }
}

/* What a project offers, on its page's menu, a press and hold, and a
   right-click: the desk's own list. */
struct ProjectActions: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(Navigator.self) private var nav
  var project: ProjectRow
  @Binding var editing: ProjectEditRequest?
  var onTrash: (() -> Void)? = nil

  var body: some View {
    let p = project
    if desk.readOnly {
      Text("This company is read-only")
    } else {
      if p.tracksTime && !desk.isArchived(p) {
        if timer.snapshot.running?.project == p.id {
          Button("Stop the timer", systemImage: "stop.fill") { timer.stop() }
        } else {
          Button("Start a timer", systemImage: "play.fill") { timer.start(p.id) }
        }
      }
      if p.model != "recurring" {
        Button("New invoice", systemImage: "doc.badge.plus") { nav.newInvoiceFor = .some(p.id) }
      }
      Button("Edit project", systemImage: "pencil") { editing = ProjectEditRequest(projectID: p.id, clientID: nil) }
      if desk.isArchived(p) {
        Button("Unarchive", systemImage: "tray.and.arrow.up") { desk.setArchived(p, false) }
      } else {
        Button("Archive", systemImage: "archivebox") { desk.setArchived(p, true) }
      }
      Divider()
      Button("Move to trash", systemImage: "trash", role: .destructive) {
        desk.deleteProject(p)
        if nav.project == p.id { nav.project = nil }
        onTrash?()
      }
    }
  }
}

/* One project's page. */
struct ProjectDetail: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(Navigator.self) private var nav
  var id: String
  @State private var editing: ProjectEditRequest?
  @State private var confirmTrash = false

  var body: some View {
    if let p = desk.project(id), !desk.deletedIDs.contains(id) {
      List {
        Section {
          header(p)
          figures(p)
        }
        if !desk.readOnly { actions(p) }
        if p.model == "recurring" { RecurringSection(project: p) }
        timeSection(p)
        invoiceSection(p)
      }
      .listStyle(.insetGrouped)
      .navigationTitle(p.name)
      .navigationBarTitleDisplayMode(.large)
      .refreshable { await session.refresh() }
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          Menu("Project actions", systemImage: "ellipsis") {
            ProjectActions(project: p, editing: $editing)
          }
        }
      }
      .sheet(item: $editing) { req in ProjectEditor(projectID: req.projectID, clientID: req.clientID) }
      .userActivity("app.involets.open") { a in
        a.title = p.name
        a.userInfo = ["id": "project:" + p.id]
      }
    } else {
      ContentUnavailableView("This project is gone", systemImage: "folder",
                             description: Text("It may be in the trash, or in another space."))
    }
  }

  private func header(_ p: ProjectRow) -> some View {
    HStack(spacing: 14) {
      ProjectMark(tint: p.tint, size: 40)
      VStack(alignment: .leading, spacing: 3) {
        Button {
          nav.projectPath.append(p.clientId.map { Route.client($0) } ?? .noClient)
        } label: {
          Text(desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId))
            .font(.headline)
        }
        .buttonStyle(.plain)
        Text(rateLine(p)).font(.subheadline).foregroundStyle(.secondary)
      }
      Spacer()
      BillingBadge(billing: desk.billing(p))
    }
  }

  private func rateLine(_ p: ProjectRow) -> String {
    var line = p.model == "hourly" ? desk.money(p.rate) + " an hour" : (p.model == "fixed" ? "Fixed price " + desk.money(p.price) : "Recurring")
    if desk.inCompany, let o = desk.person(p.owner) { line += " · " + (o.id == desk.me?.id ? "yours" : o.name + "'s") }
    if desk.isArchived(p) { line += " · archived" }
    return line
  }

  private func figures(_ p: ProjectRow) -> some View {
    HStack(alignment: .top) {
      if p.model == "hourly" {
        Figure(label: "Tracked", value: duration(desk.trackedMinutes(p)))
        Figure(label: "Billed", value: desk.money(desk.billedValue(p)))
        Figure(label: "To bill", value: desk.money(desk.unbilledValue(p)))
      } else if p.model == "fixed" {
        Figure(label: "Price", value: desk.money(p.price))
        Figure(label: "Billed", value: desk.money(p.billed))
        Figure(label: "Left", value: desk.money(desk.unbilledValue(p)))
      } else {
        let s = desk.schedules.first { $0.projectId == p.id }
        Figure(label: "Each time", value: desk.money(s?.amount ?? 0))
        Figure(label: "Billed", value: desk.money(desk.recurringBilled(p)))
        Figure(label: "Next", value: s?.next.map { Clock.short($0) } ?? "None")
      }
    }
    .padding(.vertical, 4)
  }

  @ViewBuilder private func actions(_ p: ProjectRow) -> some View {
    Section {
      HStack(spacing: 10) {
        if p.model != "recurring" {
          Button { nav.newInvoiceFor = .some(p.id) } label: {
            Label("New invoice", systemImage: "doc.badge.plus").frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
        }
        if p.tracksTime && !desk.isArchived(p) {
          let live = timer.snapshot.running?.project == p.id
          Button { if live { timer.stop() } else { timer.start(p.id) } } label: {
            Label(live ? "Stop" : "Start", systemImage: live ? "stop.fill" : "play.fill").frame(maxWidth: .infinity)
          }
          .buttonStyle(.bordered)
          .tint(live ? Brand.red : nil)
        }
      }
      .controlSize(.large)
      .listRowBackground(Color.clear)
      .listRowInsets(EdgeInsets())
    }
  }

  @ViewBuilder private func timeSection(_ p: ProjectRow) -> some View {
    let time = desk.liveEntries.filter { $0.projectId == p.id }.sorted { $0.date > $1.date }
    if p.tracksTime || !time.isEmpty {
      Section("Time") {
        if time.isEmpty {
          Text("Nothing tracked yet. Start the timer or add the time you worked.")
            .foregroundStyle(.secondary)
        } else {
          ForEach(time.prefix(60)) { e in
            DeskEntryRow(entry: e)
              .swipeActions(edge: .trailing) {
                if !e.billed && !desk.readOnly {
                  Button(e.billable ? "Not billable" : "Billable", systemImage: "dollarsign.circle") {
                    desk.setBillable(e.id, !e.billable)
                  }
                  .tint(.orange)
                }
              }
          }
        }
      }
    }
  }

  @ViewBuilder private func invoiceSection(_ p: ProjectRow) -> some View {
    let bills = desk.liveInvoices.filter { $0.projectId == p.id || ($0.projectId == nil && $0.project == p.name) }
    if !bills.isEmpty {
      Section("Invoices") {
        ForEach(bills) { inv in
          NavigationLink(value: Route.invoice(inv.id)) { InvoiceRowView(invoice: inv) }
        }
      }
    }
  }
}

/* An entry from the desk's records, on a project's page. */
struct DeskEntryRow: View {
  @Environment(DeskStore.self) private var desk
  var entry: EntryRow

  var body: some View {
    let e = entry
    HStack(alignment: .firstTextBaseline, spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        Text(e.description.isEmpty ? "No description" : e.description)
          .foregroundStyle(e.description.isEmpty ? .secondary : .primary).lineLimit(2)
        Text([Clock.short(e.date), desk.inCompany ? (desk.person(e.by)?.name ?? "") : "",
              e.billed ? "billed" : (e.billable ? "" : "not billable")]
          .filter { !$0.isEmpty }.joined(separator: " · "))
          .font(.subheadline).foregroundStyle(.secondary)
      }
      Spacer()
      Text(duration(Double(e.minutes))).monospacedDigit()
    }
  }
}

/* A recurring project's schedule: when it bills next, Pause or Resume, and
   the periods it passed over while paused. */
struct RecurringSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  var project: ProjectRow
  @State private var busy = false

  var body: some View {
    let s = desk.schedules.first { $0.projectId == project.id }
    Section {
      if let s {
        LabeledContent("Schedule", value: line(s))
        if !desk.readOnly {
          Button(s.paused ? "Resume" : "Pause", systemImage: s.paused ? "play" : "pause") {
            act(s.paused ? "recurring:resume" : "recurring:pause")
          }
          if !s.missed.isEmpty {
            Button("Create the ones I missed (\(s.missed.count))", systemImage: "doc.on.doc") { act("recurring:createMissed") }
          }
        }
      } else {
        Text("This project has no schedule yet. Edit the project to set the amount and how often it bills.")
          .foregroundStyle(.secondary)
      }
    } header: {
      Text("Recurring")
    } footer: {
      Text("Each invoice is a draft, dated the first day of its period. Nothing is sent to your client.")
    }
    .disabled(busy)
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

/* Make a project, or change one: the system's form. */
struct ProjectEditor: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(\.dismiss) private var dismiss
  var projectID: String?
  var clientID: String?
  var onSave: ((String) -> Void)? = nil

  @State private var p = ProjectRow(id: "")
  @State private var rate = ""
  @State private var price = ""
  @State private var every = "month"
  @State private var days = 30
  @State private var amount = ""
  @State private var start = Date()
  @State private var line = ""
  @State private var ready = false

  var body: some View {
    NavigationStack {
      Form {
        Section {
          TextField("Name", text: $p.name, prompt: Text("Website rewrite"))
          Picker("Client", selection: Binding(get: { p.clientId ?? "" }, set: { p.clientId = present($0) })) {
            Text("No client").tag("")
            ForEach(desk.activeClients) { c in Text(c.name).tag(c.id) }
          }
          if desk.inCompany, desk.people.count > 1 {
            Picker("Owner", selection: Binding(get: { p.owner ?? desk.me?.id ?? "" }, set: { p.owner = present($0) })) {
              ForEach(desk.people) { person in
                Text(person.id == desk.me?.id ? person.name + " (you)" : person.name).tag(person.id)
              }
            }
          }
        }
        Section("Colour") {
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 10), spacing: 12) {
            ForEach(Tint.all) { t in
              let on = Tint.of(p.tint).id == t.id
              Button { p.tint = t.id } label: {
                Circle().fill(t.swatch.gradient)
                  .frame(width: 26, height: 26)
                  .overlay(Circle().strokeBorder(.primary, lineWidth: on ? 2 : 0).padding(-4))
                  .frame(maxWidth: .infinity, minHeight: 34)
                  .contentShape(.rect)
              }
              .buttonStyle(.plain)
              .accessibilityLabel(t.label)
              .accessibilityAddTraits(on ? .isSelected : [])
            }
          }
          .padding(.vertical, 4)
          .sensoryFeedback(.selection, trigger: p.tint)
        }
        Section {
          Picker("Billing", selection: $p.model) {
            Text("Hourly").tag("hourly")
            Text("Fixed price").tag("fixed")
            Text("Recurring").tag("recurring")
          }
          .pickerStyle(.segmented)
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets())
        } header: {
          Text("Billing")
        }
        Section {
          if p.model == "hourly" {
            moneyField("Hourly rate", text: $rate, prompt: "75")
          } else if p.model == "fixed" {
            moneyField("Price", text: $price, prompt: "2,400")
          } else {
            moneyField("Amount each time", text: $amount, prompt: "1,500")
            Picker("Repeats", selection: $every) {
              Text("Every week").tag("week")
              Text("Every month").tag("month")
              Text("Every so many days").tag("days")
            }
            if every == "days" { Stepper("Every \(days) days", value: $days, in: 2...365) }
            DatePicker("First invoice", selection: $start, displayedComponents: .date)
            TextField("Line on the invoice", text: $line, prompt: Text("Monthly retainer"))
          }
        } footer: {
          if p.model == "recurring" {
            Text("Recurring projects do not track time. Each period gets a draft invoice; nothing is ever sent to your client.")
          }
        }
      }
      .navigationTitle(projectID == nil ? "New project" : "Edit project")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button("Save", systemImage: "checkmark") { save() }
            .disabled(p.name.trimmingCharacters(in: .whitespaces).isEmpty)
        }
      }
      .onAppear(perform: seed)
    }
  }

  private func moneyField(_ label: String, text: Binding<String>, prompt: String) -> some View {
    LabeledContent(label) {
      HStack(spacing: 4) {
        TextField(label, text: text, prompt: Text(prompt))
          .keyboardType(.decimalPad).multilineTextAlignment(.trailing)
        Text(desk.business.code).foregroundStyle(.secondary)
      }
    }
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    if let id = projectID, let existing = desk.project(id) { p = existing } else { p = desk.newProject(client: clientID) }
    rate = p.rate > 0 ? Money.plain(p.rate) : ""
    price = p.price > 0 ? Money.plain(p.price) : ""
    if let s = desk.schedules.first(where: { $0.projectId == p.id }) {
      every = s.every; days = Int(s.days ?? 30); amount = Money.plain(s.amount); line = s.line
      start = Clock.date(s.start) ?? Date()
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
      if every == "days" { args["days"] = Double(days) }
      Task {
        /* after the project itself has reached the account */
        try? await Task.sleep(for: .milliseconds(900))
        if let error = await desk.mutate("recurring:save", args) { session.trouble = error }
      }
    }
    onSave?(saved.id)
    dismiss()
  }
}

/* In a company's space: whose work the lists show (Members.swift). One
   choice for Projects, Clients, Invoices and Reports, as on the desk. */
struct MemberPickerRow: View {
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Picker(selection: Binding(get: { desk.member }, set: { Members.shared.set($0, for: desk.space) })) {
      Text("All members").tag("*")
      ForEach(desk.people) { p in
        Text(p.id == desk.me?.id ? "You" : p.name).tag(p.id)
      }
    } label: {
      Label("Whose work", systemImage: "person.2")
    }
  }
}

struct MemberEmptyView: View {
  @Environment(DeskStore.self) private var desk
  var what: String

  var body: some View {
    ContentUnavailableView {
      Label("No \(what) for \(desk.memberName)", systemImage: "person.crop.circle.badge.questionmark")
    } actions: {
      Button("Show all members") { Members.shared.set("*", for: desk.space) }
    }
  }
}

struct ReadOnlyRow: View {
  var body: some View {
    Label("This company's plan has ended, so its space is read-only until its owner renews it.", systemImage: "lock.fill")
      .font(.subheadline)
      .listRowBackground(Brand.yellowSurface)
  }
}
