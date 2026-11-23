import SwiftUI
import UniformTypeIdentifiers

/* Clients: who you work for, with what each owes and what is ready to
 * bill, and a No client row at the end for every project without one, as on
 * the desk. A client's page has its projects and invoices; Edit has its
 * details, logo, currency and Delete; Archive puts it and its projects and
 * invoices out of the lists, keeping them in Reports. */
struct ClientsView: View {
  @Environment(AppModel.self) private var model
  @State private var query = ""
  @State private var show = "active"
  @State private var selection: String?
  @State private var editing: IDBox?

  static let noClient = "__none"

  var body: some View {
    @Bindable var model = model
    let desk = model.desk
    let list = desk.clients
      .filter { (show == "archived") == $0.isArchived && desk.inScope($0) && matches($0) }
      .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    let lines = list.map { ClientLine($0, desk) } + (show == "active" && query.isEmpty ? [ClientLine.none(desk)] : [])

    Group {
      if !desk.loaded {
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      } else if list.isEmpty && show == "archived" {
        ContentUnavailableView("No archived clients", systemImage: "archivebox", description: Text("An archived client keeps its projects and invoices out of the lists, and in Reports."))
      } else if list.isEmpty && !query.isEmpty {
        ContentUnavailableView.search(text: query)
      } else {
        VStack(spacing: 0) {
          if show == "active" { figures.padding(16) }
          Table(lines, selection: $selection) {
            TableColumn("Client") { l in
              HStack(spacing: 8) {
                ClientMark(client: l.row, size: 22)
                Text(l.name).fontWeight(.medium).foregroundStyle(l.row == nil ? .secondary : .primary)
              }
            }
            .width(min: 180, ideal: 260)
            TableColumn("Contact") { l in Text(l.contact).foregroundStyle(.secondary) }.width(min: 100, ideal: 160)
            TableColumn("Projects") { l in Text("\(l.projects)").monospacedDigit() }.width(70)
            TableColumn("To bill") { l in Text(l.unbilled > 0 ? desk.money(l.unbilled) : "—").monospacedDigit() }.width(100)
            TableColumn("Outstanding") { l in
              Text(l.outstanding > 0 ? desk.money(l.outstanding) : "—").monospacedDigit().foregroundStyle(l.overdue ? Ink.red : .primary)
            }
            .width(110)
          }
          .contextMenu(forSelectionType: String.self) { ids in
            if let id = ids.first, let c = desk.client(id) { ClientMenu(client: c, editing: $editing) }
          } primaryAction: { ids in
            if let id = ids.first { model.clientID = id }
          }
        }
      }
    }
    .searchable(text: $query, placement: .toolbar, prompt: "Search clients")
    .navigationDestination(item: $model.clientID) { id in
      ClientDetail(clientID: id, editing: $editing)
    }
    .toolbar {
      ToolbarItem(placement: .secondaryAction) {
        Picker("Show", selection: $show) { Text("Active").tag("active"); Text("Archived").tag("archived") }.pickerStyle(.segmented)
      }
      ToolbarItem(placement: .secondaryAction) {
        Button { editing = IDBox(id: "") } label: { Label("New Client", systemImage: "person.badge.plus") }
          .disabled(desk.readOnly)
      }
    }
    .sheet(item: $editing) { b in
      ClientEditSheet(clientID: b.id.isEmpty ? nil : b.id).environment(model)
    }
  }

  private var figures: some View {
    let desk = model.desk
    let active = desk.activeClients.filter { desk.inScope($0) }
    return HStack(spacing: 12) {
      FigureCard(label: "Clients", value: "\(active.count)")
      FigureCard(label: "Ready to invoice", value: desk.money(desk.unbilledTotal))
      FigureCard(label: "Outstanding", value: desk.money(desk.outstanding), alert: !desk.overdue.isEmpty)
      FigureCard(label: "Overdue", value: "\(desk.overdue.count)", alert: !desk.overdue.isEmpty)
    }
  }

  private func matches(_ c: ClientRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || c.name.lowercased().contains(q) || c.contact.lowercased().contains(q) || c.email.lowercased().contains(q)
  }
}

struct ClientLine: Identifiable {
  var row: ClientRow?
  var id: String
  var name: String
  var contact: String
  var projects: Int
  var unbilled: Double
  var outstanding: Double
  var overdue: Bool

  init(_ c: ClientRow, _ desk: DeskStore) {
    row = c; id = c.id; name = c.name; contact = c.contact
    let ps = desk.liveProjects.filter { $0.clientId == c.id }
    projects = ps.count
    unbilled = ps.reduce(0) { $0 + desk.unbilledValue($1) }
    let inv = desk.liveInvoices.filter { $0.clientId == c.id && ["sent", "overdue"].contains(desk.status($0)) }
    outstanding = inv.reduce(0) { $0 + $1.total }
    overdue = inv.contains { desk.status($0) == "overdue" }
  }

  private init(id: String, name: String, projects: Int, unbilled: Double) {
    self.id = id; self.name = name; contact = ""; self.projects = projects; self.unbilled = unbilled; outstanding = 0; overdue = false
  }

  static func none(_ desk: DeskStore) -> ClientLine {
    let ps = desk.activeProjects.filter { $0.clientId == nil }
    return ClientLine(id: ClientsView.noClient, name: "No client", projects: ps.count, unbilled: ps.reduce(0) { $0 + desk.unbilledValue($1) })
  }
}

/* A client's logo, or its first letter on the one blue. */
struct ClientMark: View {
  var client: ClientRow?
  var size: CGFloat = 22

  var body: some View {
    Group {
      if let img = DataImage.image(client?.logo) {
        Image(nsImage: img).resizable().aspectRatio(contentMode: .fill)
      } else if let c = client {
        Ink.blue.overlay(Text(String(c.name.prefix(1)).uppercased()).font(.system(size: size * 0.45, weight: .semibold)).foregroundStyle(.black))
      } else {
        Color.secondary.opacity(0.15).overlay(Image(systemName: "folder").font(.system(size: size * 0.45)).foregroundStyle(.secondary))
      }
    }
    .frame(width: size, height: size)
    .clipShape(RoundedRectangle(cornerRadius: size * 0.25, style: .continuous))
    .accessibilityHidden(true)
  }
}

struct ClientMenu: View {
  @Environment(AppModel.self) private var model
  var client: ClientRow
  @Binding var editing: IDBox?

  var body: some View {
    let desk = model.desk
    Button("Edit Client…") { editing = IDBox(id: client.id) }.disabled(desk.readOnly)
    Button(client.isArchived ? "Unarchive" : "Archive") { desk.setClientArchived(client.id, !client.isArchived) }.disabled(desk.readOnly)
  }
}

struct ClientDetail: View {
  @Environment(AppModel.self) private var model
  var clientID: String
  @Binding var editing: IDBox?
  @State private var projectEdit: ProjectEdit?
  @State private var invoicing: String?
  @State private var trashing: ProjectRow?

  var body: some View {
    let desk = model.desk
    let none = clientID == ClientsView.noClient
    let c = desk.client(clientID)
    if none || c != nil {
      let projects = desk.liveProjects.filter { $0.clientId == (none ? nil : clientID) && desk.inScope($0) }
      let invoices = none ? [] : desk.liveInvoices.filter { $0.clientId == clientID && desk.inScope($0) }
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          HStack(spacing: 14) {
            ClientMark(client: c, size: 48)
            VStack(alignment: .leading, spacing: 3) {
              Text(c?.name ?? "No client").font(Face.title(26))
              if let c {
                Text([c.contact, c.email, c.phone, c.website].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                  .foregroundStyle(.secondary).textSelection(.enabled)
                if !c.address.isEmpty { Text(c.address).foregroundStyle(.secondary).textSelection(.enabled) }
              } else {
                Text("Every project without a client.").foregroundStyle(.secondary)
              }
            }
            Spacer()
            if c?.isArchived == true { Badge(text: "Archived", fill: Ink.draftFill) }
          }
          HStack(spacing: 12) {
            FigureCard(label: "To bill", value: desk.money(projects.reduce(0) { $0 + desk.unbilledValue($1) }))
            FigureCard(label: "Billed", value: desk.money(projects.reduce(0) { $0 + desk.billedValue($1) }))
            FigureCard(label: "Outstanding", value: desk.money(invoices.filter { ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }))
          }
          Text("Projects").font(Face.figure(17, .medium))
          if projects.isEmpty {
            Text("No projects yet.").foregroundStyle(.secondary)
          } else {
            VStack(spacing: 0) {
              ForEach(Array(projects.enumerated()), id: \.element.id) { i, p in
                if i > 0 { Divider() }
                Button { model.openProject(p.id) } label: {
                  HStack {
                    TintDot(tint: p.tint)
                    Text(p.name).fontWeight(.medium)
                    Spacer()
                    Text(desk.unbilledValue(p) > 0 ? desk.money(desk.unbilledValue(p)) + " to bill" : "").foregroundStyle(.secondary)
                    BillingBadge(billing: desk.billing(p))
                  }
                  .padding(.vertical, 8).padding(.horizontal, 12).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .contextMenu { ProjectMenu(project: p, editing: $projectEdit, invoicing: $invoicing, trashing: $trashing) }
              }
            }
            .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.background.secondary))
          }
          if !none {
            Text("Invoices").font(Face.figure(17, .medium))
            if invoices.isEmpty {
              Text("No invoices yet.").foregroundStyle(.secondary)
            } else {
              VStack(spacing: 0) {
                ForEach(Array(invoices.enumerated()), id: \.element.id) { i, inv in
                  if i > 0 { Divider() }
                  Button { model.openInvoice(inv.id) } label: {
                    HStack {
                      Text(inv.id).fontWeight(.medium)
                      Text(inv.project).foregroundStyle(.secondary).lineLimit(1)
                      Spacer()
                      StatusBadge(status: desk.status(inv))
                      Text(desk.money(inv.total, inv.currency)).monospacedDigit()
                    }
                    .padding(.vertical, 8).padding(.horizontal, 12).contentShape(Rectangle())
                  }
                  .buttonStyle(.plain)
                }
              }
              .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.background.secondary))
            }
          }
        }
        .padding(20)
        .frame(maxWidth: 1100)
        .frame(maxWidth: .infinity)
      }
      .navigationTitle(c?.name ?? "No client")
      .toolbar {
        ToolbarItemGroup(placement: .secondaryAction) {
          Button { projectEdit = ProjectEdit(id: nil, client: c?.id) } label: { Label("New Project", systemImage: "folder.badge.plus") }
            .disabled(desk.readOnly)
          if let c {
            Menu { ClientMenu(client: c, editing: $editing) } label: { Label("More", systemImage: "ellipsis.circle") }
          }
        }
      }
      .projectSheets(editing: $projectEdit, invoicing: $invoicing, trashing: $trashing)
    } else {
      ContentUnavailableView("This client is gone", systemImage: "person.2", description: Text("It may be in the trash, or in another space."))
    }
  }
}

/* Make a client, or change one: its details, its logo and its currency.
   Delete is here, last, behind a question. */
struct ClientEditSheet: View {
  @Environment(AppModel.self) private var model
  @Environment(\.dismiss) private var dismiss
  var clientID: String?
  @State private var c = ClientRow(id: "")
  @State private var ready = false
  @State private var confirmDelete = false
  @State private var picking = false

  var body: some View {
    let desk = model.desk
    VStack(alignment: .leading, spacing: 0) {
      Text(clientID == nil ? "New client" : "Edit client").font(Face.figure(20, .medium)).padding([.horizontal, .top], 20)
      Form {
        Section {
          TextField("Name", text: $c.name, prompt: Text("Northgate Studio"))
          TextField("Contact person", text: $c.contact)
          TextField("Email", text: $c.email)
          TextField("Phone", text: Binding(get: { c.phone ?? "" }, set: { c.phone = $0 }))
          TextField("Website", text: Binding(get: { c.website ?? "" }, set: { c.website = $0 }))
          TextField("Address", text: $c.address, axis: .vertical).lineLimit(2...4)
        }
        Section {
          Picker("Currency", selection: Binding(get: { c.currency ?? "" }, set: { c.currency = present($0) })) {
            Text("The business's (" + desk.business.code + ")").tag("")
            ForEach(Currencies.common, id: \.self) { code in Text(code).tag(code) }
          }
          LabeledContent("Logo") {
            HStack {
              ClientMark(client: c, size: 32)
              Button("Choose…") { picking = true }
              if c.logo != nil { Button("Remove") { c.logo = nil } }
            }
          }
        }
        if clientID != nil {
          Section {
            Button("Delete Client…", role: .destructive) { confirmDelete = true }
          } footer: {
            Text("The client and its projects go to the trash, where they can be put back.")
          }
        }
      }
      .formStyle(.grouped)
      HStack {
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button(clientID == nil ? "Create Client" : "Save") {
          desk.saveClient(c)
          dismiss()
        }
        .buttonStyle(.pill).keyboardShortcut(.defaultAction)
        .disabled(c.name.trimmingCharacters(in: .whitespaces).isEmpty || desk.readOnly)
      }
      .padding(20)
    }
    .frame(width: 520)
    .onAppear {
      guard !ready else { return }
      ready = true
      c = clientID.flatMap { desk.client($0) } ?? desk.newClient()
    }
    .fileImporter(isPresented: $picking, allowedContentTypes: [.png, .jpeg, .webP]) { result in
      if case .success(let url) = result {
        let ok = url.startAccessingSecurityScopedResource()
        defer { if ok { url.stopAccessingSecurityScopedResource() } }
        c.logo = Pictures.square(url, side: 128, limit: 120_000)
      }
    }
    .confirmationDialog("Delete \(c.name)?", isPresented: $confirmDelete) {
      Button("Delete Client", role: .destructive) {
        desk.deleteClient(c)
        if model.clientID == c.id { model.clientID = nil }
        dismiss()
      }
    } message: {
      Text("The client and its projects go to the trash. Their time and invoices leave every figure until you put them back.")
    }
  }
}

/* A picture cut square and small, as the desk's IVTEAM.squareImage does:
   the account keeps it as a data URL, checked in convex/lib/uploads.ts. */
enum Pictures {
  static func square(_ url: URL, side: CGFloat, limit: Int) -> String? {
    guard let img = NSImage(contentsOf: url) else { return nil }
    return square(img, side: side, limit: limit)
  }

  static func square(_ img: NSImage, side: CGFloat, limit: Int) -> String? {
    let out = NSImage(size: NSSize(width: side, height: side), flipped: false) { r in
      let s = img.size
      let scale = max(side / max(s.width, 1), side / max(s.height, 1))
      let w = s.width * scale, h = s.height * scale
      img.draw(in: NSRect(x: (side - w) / 2, y: (side - h) / 2, width: w, height: h))
      return true
    }
    guard let tiff = out.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff) else { return nil }
    for q in [0.9, 0.8, 0.65, 0.5] {
      if let data = rep.representation(using: .jpeg, properties: [.compressionFactor: q]) {
        let url = "data:image/jpeg;base64," + data.base64EncodedString()
        if url.utf8.count <= limit { return url }
      }
    }
    return nil
  }
}

enum Currencies {
  static let common = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "JPY", "SEK", "NOK", "DKK", "PLN", "CZK", "INR", "BDT",
                       "PKR", "SGD", "HKD", "AED", "SAR", "ZAR", "BRL", "MXN", "TRY", "ILS", "KRW", "CNY", "IDR", "MYR", "THB", "PHP", "NGN", "KES", "EGP"]
}

/* Trash: what was deleted, kept until it is put back or deleted for good. */
struct TrashView: View {
  @Environment(AppModel.self) private var model
  @State private var selection: String?
  @State private var purging: TrashRow?
  @State private var emptying = false

  var body: some View {
    let desk = model.desk
    let items = desk.trash.sorted { $0.removedAt > $1.removedAt }
    Group {
      if items.isEmpty {
        ContentUnavailableView("The trash is empty", systemImage: "trash", description: Text("Projects, clients and invoices you delete wait here until you put them back or delete them for good."))
      } else {
        Table(items, selection: $selection) {
          TableColumn("Name") { t in Text(t.name).fontWeight(.medium) }
          TableColumn("Kind") { t in Text(t.kind.capitalized).foregroundStyle(.secondary) }.width(90)
          TableColumn("Deleted") { t in
            Text(Date(timeIntervalSince1970: t.removedAt / 1000).formatted(date: .abbreviated, time: .shortened)).foregroundStyle(.secondary)
          }
          .width(170)
          TableColumn("") { t in
            HStack {
              Button("Put Back") { desk.restore(t) }.disabled(desk.readOnly)
              Button("Delete…") { purging = t }.disabled(desk.readOnly)
            }
            .controlSize(.small)
          }
          .width(170)
        }
        .contextMenu(forSelectionType: String.self) { ids in
          if let id = ids.first, let t = desk.trash.first(where: { $0.id == id }) {
            Button("Put Back") { desk.restore(t) }
            Button("Delete for Good…", role: .destructive) { purging = t }
          }
        }
      }
    }
    .toolbar {
      ToolbarItem(placement: .secondaryAction) {
        Button { emptying = true } label: { Label("Empty Trash", systemImage: "trash.slash") }
          .disabled(items.isEmpty || desk.readOnly)
      }
    }
    .confirmationDialog("Delete \(purging?.name ?? "this") for good?", isPresented: Binding(get: { purging != nil }, set: { if !$0 { purging = nil } }), presenting: purging) { t in
      Button("Delete for Good", role: .destructive) { desk.purge(t) }
    } message: { t in
      Text(t.kind == "invoice" ? "The invoice cannot be put back after this." : "Its record and its time cannot be put back after this.")
    }
    .confirmationDialog("Empty the trash?", isPresented: $emptying) {
      Button("Empty Trash", role: .destructive) { desk.emptyTrash() }
    } message: {
      Text("Everything in it is deleted for good, and cannot be put back.")
    }
  }
}
