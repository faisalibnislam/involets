import SwiftUI
import PhotosUI

/* Clients: a list and a client's page. The list always ends with No
 * client, every project without one, as the desk's card does. Archiving a
 * client takes its projects and invoices out of the lists with it. */
struct ClientsSplit: View {
  @Environment(Navigator.self) private var nav

  var body: some View {
    @Bindable var nav = nav
    NavigationSplitView {
      ClientsList(selection: $nav.client).homeButton()
    } detail: {
      NavigationStack(path: $nav.clientPath) {
        if let id = nav.client {
          ClientDetail(id: id).id(id).routes()
        } else {
          ContentUnavailableView("Choose a client", systemImage: "person.2",
                                 description: Text("Their projects, invoices and details show here."))
        }
      }
    }
  }
}

/* Clients pushed from Today on iPhone, where the tab bar has no room for
   them: the same list, opening each client in the same stack. */
struct ClientsStack: View {
  @State private var selection: String?
  @Environment(Navigator.self) private var nav

  var body: some View {
    ClientsList(selection: $selection)
      .onChange(of: selection) { _, id in
        guard let id else { return }
        nav.todayPath.append(id == NoClient.id ? .noClient : .client(id))
        selection = nil
      }
  }
}

private struct ClientsList: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Binding var selection: String?
  @State private var query = ""
  @State private var archived = false
  @State private var editing: ClientEditRequest?

  var body: some View {
    let list = desk.clients
      .filter { archived == $0.isArchived && matches($0) && desk.inScope($0) }
      .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    List(selection: $selection) {
      if desk.inCompany { MemberPickerRow() }
      if desk.readOnly { ReadOnlyRow() }
      Section {
        ForEach(list) { c in
          ClientRowView(client: c)
            .tag(c.id)
            .contextMenu { ClientActions(client: c, editing: $editing) }
            .swipeActions(edge: .trailing) {
              if !desk.readOnly {
                Button(c.isArchived ? "Unarchive" : "Archive", systemImage: c.isArchived ? "tray.and.arrow.up" : "archivebox") {
                  desk.setClientArchived(c.id, !c.isArchived)
                }
                .tint(.indigo)
              }
            }
        }
      }
      if !archived && query.isEmpty {
        Section {
          Label {
            VStack(alignment: .leading, spacing: 2) {
              Text("No client")
              Text("\(noClientCount) projects").font(.subheadline).foregroundStyle(.secondary)
            }
          } icon: {
            Image(systemName: "folder").foregroundStyle(.secondary)
          }
          .tag(NoClient.id)
        }
      }
    }
    .overlay {
      if desk.loaded && list.isEmpty && (archived || !query.isEmpty) {
        if !query.isEmpty { ContentUnavailableView.search(text: query) }
        else {
          ContentUnavailableView("No archived clients", systemImage: "archivebox",
                                 description: Text("Archiving a client takes its projects and invoices out of the lists, and keeps them in Reports."))
        }
      }
    }
    .navigationTitle(archived ? "Archived clients" : "Clients")
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Clients")
    .refreshable { await session.refresh() }
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Menu("View", systemImage: "line.3.horizontal.decrease") {
          Picker("Show", selection: $archived) {
            Label("Active", systemImage: "person.2").tag(false)
            Label("Archived", systemImage: "archivebox").tag(true)
          }
        }
      }
      ToolbarSpacer(.fixed, placement: .topBarTrailing)
      ToolbarItem(placement: .topBarTrailing) {
        Button("New client", systemImage: "plus") { editing = ClientEditRequest(clientID: nil) }
          .disabled(desk.readOnly)
      }
    }
    .sheet(item: $editing) { req in
      ClientEditor(clientID: req.clientID) { saved in if req.clientID == nil { selection = saved } }
    }
  }

  private var noClientCount: Int { desk.activeProjects.filter { $0.clientId == nil }.count }

  private func matches(_ c: ClientRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || c.name.lowercased().contains(q) || c.contact.lowercased().contains(q) || c.email.lowercased().contains(q)
  }
}

struct ClientEditRequest: Identifiable {
  var clientID: String?
  var id: String { clientID ?? "new" }
}

struct ClientRowView: View {
  @Environment(DeskStore.self) private var desk
  var client: ClientRow

  var body: some View {
    let projects = desk.activeProjects.filter { $0.clientId == client.id }
    let unbilled = projects.reduce(0) { $0 + desk.unbilledValue($1) }
    HStack(spacing: 12) {
      ClientLogo(client: client, size: 36)
      VStack(alignment: .leading, spacing: 2) {
        Text(client.name).font(.body.weight(.medium)).lineLimit(1)
        Text(projects.count == 1 ? "1 project" : "\(projects.count) projects")
          .font(.subheadline).foregroundStyle(.secondary)
      }
      Spacer()
      if unbilled > 0 {
        Text(desk.money(unbilled)).font(.subheadline).monospacedDigit().foregroundStyle(.secondary)
      }
    }
    .padding(.vertical, 2)
  }
}

struct ClientActions: View {
  @Environment(DeskStore.self) private var desk
  var client: ClientRow
  @Binding var editing: ClientEditRequest?

  var body: some View {
    if desk.readOnly {
      Text("This company is read-only")
    } else {
      Button("Edit client", systemImage: "pencil") { editing = ClientEditRequest(clientID: client.id) }
      if client.isArchived {
        Button("Unarchive", systemImage: "tray.and.arrow.up") { desk.setClientArchived(client.id, false) }
      } else {
        Button("Archive", systemImage: "archivebox") { desk.setClientArchived(client.id, true) }
      }
    }
  }
}

/* One client's page; or No client, which has no details to edit. */
struct ClientDetail: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Navigator.self) private var nav
  var id: String
  @State private var editing: ClientEditRequest?
  @State private var newProject: ProjectEditRequest?

  private var isNoClient: Bool { id == NoClient.id }

  var body: some View {
    let c = desk.client(id)
    if isNoClient || c != nil {
      let projects = desk.liveProjects.filter { isNoClient ? $0.clientId == nil : $0.clientId == id }
        .filter { desk.inScope($0) }
      let bills = isNoClient ? [] : desk.liveInvoices.filter { $0.clientId == id && desk.inScope($0) }
      List {
        if let c {
          Section {
            HStack(spacing: 14) {
              ClientLogo(client: c, size: 56)
              VStack(alignment: .leading, spacing: 3) {
                Text(c.contact.isEmpty ? "No contact person" : c.contact)
                  .font(.headline).foregroundStyle(c.contact.isEmpty ? .secondary : .primary)
                Text([c.isArchived ? "Archived" : nil, "Bills in " + (present(c.currency) ?? desk.business.code)]
                  .compactMap { $0 }.joined(separator: " · "))
                  .font(.subheadline).foregroundStyle(.secondary)
              }
            }
            HStack(alignment: .top) {
              Figure(label: "To bill", value: desk.money(projects.filter { !desk.isArchived($0) }.reduce(0) { $0 + desk.unbilledValue($1) }))
              Figure(label: "Outstanding", value: desk.money(bills.filter { ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }))
              Figure(label: "Paid", value: desk.money(bills.filter { $0.status == "paid" }.reduce(0) { $0 + $1.total }))
            }
            .padding(.vertical, 4)
          }
          contactSection(c)
        }
        Section {
          if projects.isEmpty {
            Text("No projects yet.").foregroundStyle(.secondary)
          }
          ForEach(projects) { p in
            NavigationLink(value: Route.project(p.id)) { ProjectRowView(project: p) }
          }
          if !desk.readOnly && !isNoClient {
            Button("New project", systemImage: "plus") { newProject = ProjectEditRequest(projectID: nil, clientID: id) }
          }
        } header: {
          Text("Projects")
        }
        if !bills.isEmpty {
          Section("Invoices") {
            ForEach(bills) { inv in
              NavigationLink(value: Route.invoice(inv.id)) { InvoiceRowView(invoice: inv) }
            }
          }
        }
      }
      .navigationTitle(c?.name ?? "No client")
      .refreshable { await session.refresh() }
      .toolbar {
        if let c {
          ToolbarItem(placement: .topBarTrailing) {
            Menu("Client actions", systemImage: "ellipsis") { ClientActions(client: c, editing: $editing) }
          }
        }
      }
      .sheet(item: $editing) { req in ClientEditor(clientID: req.clientID) }
      .sheet(item: $newProject) { req in ProjectEditor(projectID: nil, clientID: req.clientID) }
    } else {
      ContentUnavailableView("This client is gone", systemImage: "person.2",
                             description: Text("It may be in the trash, or in another space."))
    }
  }

  @ViewBuilder private func contactSection(_ c: ClientRow) -> some View {
    let hasAny = !c.email.isEmpty || !(c.phone ?? "").isEmpty || !(c.website ?? "").isEmpty || !c.address.isEmpty
    if hasAny {
      Section("Details") {
        if !c.email.isEmpty, let url = URL(string: "mailto:" + c.email) {
          Link(destination: url) { LabeledContent("Email", value: c.email) }
        }
        if let phone = c.phone, !phone.isEmpty, let url = URL(string: "tel:" + phone.filter { $0.isNumber || $0 == "+" }) {
          Link(destination: url) { LabeledContent("Phone", value: phone) }
        }
        if let site = c.website, !site.isEmpty, let url = URL(string: site.hasPrefix("http") ? site : "https://" + site) {
          Link(destination: url) { LabeledContent("Website", value: site) }
        }
        if !c.address.isEmpty {
          LabeledContent("Address") { Text(c.address).multilineTextAlignment(.trailing) }
        }
      }
      .tint(.primary)
    }
  }
}

/* Make a client, or change one; Delete client is here too, at the foot,
   behind a question, as on the desk. */
struct ClientEditor: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav
  @Environment(\.dismiss) private var dismiss
  var clientID: String?
  var onSave: ((String) -> Void)? = nil

  @State private var c = ClientRow(id: "")
  @State private var ready = false
  @State private var photo: PhotosPickerItem?
  @State private var confirmDelete = false

  var body: some View {
    NavigationStack {
      Form {
        Section {
          HStack(spacing: 16) {
            ClientLogo(client: c, size: 64)
            VStack(alignment: .leading, spacing: 8) {
              PhotosPicker(c.logo == nil ? "Add a logo" : "Change the logo", selection: $photo, matching: .images)
              if c.logo != nil {
                Button("Remove the logo", role: .destructive) { c.logo = nil }
              }
            }
            .buttonStyle(.borderless)
          }
        }
        Section {
          TextField("Name", text: $c.name, prompt: Text("Northgate Clinic"))
          TextField("Contact person", text: $c.contact)
        }
        Section {
          TextField("Email", text: $c.email).keyboardType(.emailAddress).textContentType(.emailAddress)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
          TextField("Phone", text: Binding(get: { c.phone ?? "" }, set: { c.phone = present($0) })).keyboardType(.phonePad)
          TextField("Website", text: Binding(get: { c.website ?? "" }, set: { c.website = present($0) }))
            .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
          TextField("Address", text: $c.address, axis: .vertical).lineLimit(2...5)
        }
        Section {
          Picker("Currency", selection: Binding(get: { c.currency ?? "" }, set: { c.currency = present($0) })) {
            Text("Your default (\(desk.business.code))").tag("")
            ForEach(Self.currencies, id: \.self) { code in
              Text("\(code) · \(Locale.current.localizedString(forCurrencyCode: code) ?? code)").tag(code)
            }
          }
          .pickerStyle(.navigationLink)
        } footer: {
          Text("The phone and website print under the client's address on the invoice.")
        }
        if clientID != nil && !desk.readOnly {
          Section {
            Button("Delete client", role: .destructive) { confirmDelete = true }
          }
        }
      }
      .navigationTitle(clientID == nil ? "New client" : "Edit client")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button("Save", systemImage: "checkmark") {
            let saved = desk.saveClient(c)
            onSave?(saved.id)
            dismiss()
          }
          .disabled(c.name.trimmingCharacters(in: .whitespaces).isEmpty)
        }
      }
      .confirmationDialog("Delete \(c.name)?", isPresented: $confirmDelete, titleVisibility: .visible) {
        Button("Delete client", role: .destructive) {
          desk.deleteClient(c)
          if nav.client == c.id { nav.client = nil }
          dismiss()
        }
      } message: {
        Text("The client and its projects move to the trash, with their time and invoices, until you put them back.")
      }
      .onAppear {
        guard !ready else { return }
        ready = true
        if let id = clientID, let existing = desk.client(id) { c = existing } else { c = desk.newClient() }
      }
      .onChange(of: photo) { _, item in
        Task {
          if let data = try? await item?.loadTransferable(type: Data.self), let url = Pictures.square(data) { c.logo = url }
        }
      }
    }
  }

  static let currencies: [String] = Locale.commonISOCurrencyCodes
}
