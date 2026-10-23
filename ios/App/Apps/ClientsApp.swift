import SwiftUI
import PhotosUI

/* Clients: the list (ending, always, with No client), a client's page, and
 * the form. Archiving a client archives its projects and invoices with it,
 * as on the desk; deleting one takes its projects to the trash too. */
struct ClientsApp: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @ObservedObject private var members = Members.shared
  @State private var query = ""
  @State private var show = "active"

  var body: some View {
    AppScreen(title: "Clients", refresh: { await desk.refresh() }) {
      Button { nav.sheet = .editClient(nil) } label: { Glyph(name: "plus", size: 21).frame(width: 44, height: 44).contentShape(Rectangle()) }
        .buttonStyle(Press()).accessibilityLabel("New client")
    } content: {
      SearchField(placeholder: "Search clients", text: $query)
      HStack(spacing: 10) {
        if desk.clients.contains(where: \.isArchived) {
          Segments(options: [("active", "Active"), ("archived", "Archived")], value: $show)
        }
        MemberPicker()
      }
      let list = desk.clients.filter { (show == "archived") == $0.isArchived && desk.inScope($0) && matches($0) }
        .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
      if list.isEmpty && desk.clients.isEmpty {
        EmptyNote(icon: "users", title: "No clients yet", text: "A client is who a project is for, and whose name an invoice carries.",
                  action: ("New client", { nav.sheet = .editClient(nil) }))
      }
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 300), spacing: 12)], spacing: 12) {
        ForEach(list) { c in
          Button { nav.go(.client(c.id)) } label: { ClientCard(client: c) }
            .buttonStyle(Press())
            .contextMenu { ClientMenu(client: c) }
        }
        if show == "active", query.isEmpty {
          Button { nav.go(.noClient) } label: { NoClientCard() }.buttonStyle(Press())
        }
      }
    }
  }

  private func matches(_ c: ClientRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return q.isEmpty || c.name.lowercased().contains(q) || c.contact.lowercased().contains(q) || c.email.lowercased().contains(q)
  }
}

struct ClientCard: View {
  @EnvironmentObject var desk: Desk
  var client: ClientRow

  var body: some View {
    let own = desk.liveProjects.filter { $0.clientId == client.id && !desk.isArchived($0) }
    let owed = desk.liveInvoices.filter { $0.clientId == client.id && ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
    let unbilled = own.reduce(0) { $0 + desk.unbilledValue($1) }
    HStack(spacing: 12) {
      Mark(name: client.name, logo: client.logo, size: 44)
      VStack(alignment: .leading, spacing: 3) {
        Text(client.name).font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        Text("\(own.count) \(own.count == 1 ? "project" : "projects")" + (owed > 0 ? " · " + desk.money(owed) + " owed" : "") + (unbilled > 0 ? " · " + desk.money(unbilled) + " to bill" : ""))
          .font(Face.sans(13)).foregroundStyle(Paper.secondary).lineLimit(2)
      }
      Spacer(minLength: 0)
      Glyph(name: "chevron-right", size: 15, color: Paper.muted)
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
  }
}

struct NoClientCard: View {
  @EnvironmentObject var desk: Desk
  var body: some View {
    let n = desk.liveProjects.filter { $0.clientId == nil && !desk.isArchived($0) }.count
    HStack(spacing: 12) {
      Glyph(name: "folder", size: 18).frame(width: 44, height: 44).background(Circle().fill(Paper.sunken))
      VStack(alignment: .leading, spacing: 3) {
        Text("No client").font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
        Text("\(n) \(n == 1 ? "project" : "projects") without a client").font(Face.sans(13)).foregroundStyle(Paper.secondary)
      }
      Spacer(minLength: 0)
      Glyph(name: "chevron-right", size: 15, color: Paper.muted)
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Paper.border, style: StrokeStyle(lineWidth: 1, dash: [5, 4])))
  }
}

struct ClientMenu: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var client: ClientRow

  var body: some View {
    Button { nav.sheet = .editProject(nil, client: client.id) } label: { Label("New project", systemImage: "folder.badge.plus") }
    Button { nav.sheet = .editClient(client.id) } label: { Label("Edit client", systemImage: "pencil") }
    if client.isArchived {
      Button { desk.setClientArchived(client.id, false) } label: { Label("Unarchive", systemImage: "tray.and.arrow.up") }
    } else {
      Button { desk.setClientArchived(client.id, true) } label: { Label("Archive", systemImage: "archivebox") }
    }
  }
}

struct ClientDetail: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var clientID: String?

  var body: some View {
    let c = desk.client(clientID)
    AppScreen(title: c?.name ?? "No client", refresh: { await desk.refresh() }) {
      if let c = c {
        Menu { ClientMenu(client: c) } label: { Glyph(name: "ellipsis", size: 20).frame(width: 44, height: 44).contentShape(Rectangle()) }
          .accessibilityLabel("Client actions")
      }
    } content: {
      if clientID != nil && c == nil {
        EmptyNote(icon: "users", title: "This client is gone", text: "It may be in the trash.")
      } else {
        if let c = c { details(c) }
        let own = desk.liveProjects.filter { $0.clientId == clientID }
        let owed = desk.liveInvoices.filter { $0.clientId == clientID && ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
        HStack(spacing: 10) {
          Figure(label: "Projects", value: "\(own.filter { !desk.isArchived($0) }.count)")
          Figure(label: "To bill", value: desk.money(own.reduce(0) { $0 + desk.unbilledValue($1) }), fill: Paper.butter)
          if clientID != nil { Figure(label: "Owed", value: desk.money(owed)) }
        }
        HStack {
          SectionTitle(text: "Projects")
          Button { nav.sheet = .editProject(nil, client: clientID) } label: { Glyph(name: "plus", size: 18).frame(width: 40, height: 40) }.buttonStyle(Press())
        }
        if own.isEmpty {
          CardBox { Text("No projects yet.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
        } else {
          LazyVGrid(columns: [GridItem(.adaptive(minimum: 300), spacing: 12)], spacing: 12) {
            ForEach(own) { p in
              Button { nav.go(.project(p.id)) } label: { ProjectCard(project: p) }.buttonStyle(Press())
            }
          }
        }
        if clientID != nil {
          let bills = desk.liveInvoices.filter { $0.clientId == clientID }
          if !bills.isEmpty {
            SectionTitle(text: "Invoices")
            ListCard {
              ForEach(Array(bills.enumerated()), id: \.element.id) { i, inv in
                if i > 0 { Hairline() }
                InvoiceRowView(invoice: inv).onTapGesture { nav.go(.invoice(inv.id)) }
              }
            }
          }
        }
      }
    }
  }

  private func details(_ c: ClientRow) -> some View {
    CardBox {
      HStack(alignment: .top, spacing: 14) {
        Mark(name: c.name, logo: c.logo, size: 56)
        VStack(alignment: .leading, spacing: 4) {
          if !c.contact.isEmpty { Text(c.contact).font(Face.sans(15, .medium)) }
          if !c.email.isEmpty { Link(c.email, destination: URL(string: "mailto:" + c.email) ?? URL(string: "mailto:")!).font(Face.sans(14)).foregroundStyle(Paper.title) }
          if let ph = c.phone { Text(ph).font(Face.sans(14)).foregroundStyle(Paper.secondary) }
          if let w = c.website { Text(w).font(Face.sans(14)).foregroundStyle(Paper.secondary) }
          if !c.address.isEmpty { Text(c.address).font(Face.sans(14)).foregroundStyle(Paper.secondary) }
          if c.isArchived { Badge(text: "Archived").padding(.top, 4) }
        }
        Spacer(minLength: 0)
      }
    }
  }
}

struct ClientEditSheet: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @Environment(\.dismiss) private var dismiss
  var clientID: String?

  @State private var c = ClientRow(id: "")
  @State private var phone = ""
  @State private var website = ""
  @State private var currency = ""
  @State private var photo: PhotosPickerItem?
  @State private var confirmDelete = false
  @State private var ready = false

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: clientID == nil ? "New client" : "Edit client", canDone: !c.name.trimmingCharacters(in: .whitespaces).isEmpty,
                  onCancel: { dismiss() }, onDone: save)
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          HStack(spacing: 14) {
            Mark(name: c.name.isEmpty ? "?" : c.name, logo: c.logo, size: 56)
            PhotosPicker(selection: $photo, matching: .images) {
              Text(c.logo == nil ? "Add a logo" : "Change the logo").font(Face.sans(15)).foregroundStyle(Paper.title)
                .padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border))
            }
            if c.logo != nil {
              Button("Remove") { c.logo = nil }.font(Face.sans(15)).foregroundStyle(Paper.coral)
            }
          }
          FormField(label: "Name", text: $c.name, placeholder: "Northgate Clinic")
          FormField(label: "Contact person", text: $c.contact, placeholder: "Dana Whitfield")
          FormField(label: "Email", text: $c.email, placeholder: "accounts@northgate.co", keyboard: .emailAddress)
          FormField(label: "Phone", text: $phone, keyboard: .phonePad)
          FormField(label: "Website", text: $website, keyboard: .URL)
          FormArea(label: "Address", text: $c.address)
          FormPicker(label: "Currency", options: [("", "Your default (" + desk.business.code + ")")] + Currencies.common.map { ($0, $0) }, value: $currency)
          if clientID != nil {
            PillButton(title: "Delete client", icon: "trash-2", style: .danger) { confirmDelete = true }
          }
        }
        .padding(18)
      }
    }
    .background(Paper.page)
    .onAppear(perform: seed)
    .onChange(of: photo) { _, item in
      Task {
        if let data = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: data) { c.logo = DataImage.square(img) }
      }
    }
    .alert("Delete " + c.name + "?", isPresented: $confirmDelete) {
      Button("Delete client", role: .destructive) {
        if let real = desk.client(clientID) { desk.deleteClient(real) }
        dismiss()
        if nav.path.last == .client(c.id) { nav.back() }
      }
      Button("Keep it", role: .cancel) {}
    } message: {
      let n = desk.liveProjects.filter { $0.clientId == clientID }.count
      Text(n > 0 ? "Its \(n) \(n == 1 ? "project goes" : "projects go") to the trash too. You can put all of it back." : "It moves to the trash. You can put it back.")
    }
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    c = desk.client(clientID) ?? desk.newClient()
    phone = c.phone ?? ""; website = c.website ?? ""; currency = c.currency ?? ""
  }

  private func save() {
    c.phone = phone; c.website = website; c.currency = currency
    let saved = desk.saveClient(c)
    dismiss()
    if clientID == nil, nav.app == .clients { nav.go(.client(saved.id)) }
  }
}

enum Currencies {
  static let common = ["USD", "EUR", "GBP", "CAD", "AUD", "NZD", "CHF", "SEK", "NOK", "DKK", "JPY", "INR", "BDT", "SGD", "HKD", "AED", "ZAR", "BRL", "MXN", "PLN"]
}
