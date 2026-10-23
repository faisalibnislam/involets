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
      HStack(spacing: 10) {
        SearchField(placeholder: "Find a client", text: $query)
        MemberPicker()
      }
      if desk.clients.contains(where: \.isArchived) {
        Segments(options: [("active", "Active"), ("archived", "Archived")], value: $show)
      }
      let list = desk.clients.filter { (show == "archived") == $0.isArchived && desk.inScope($0) && matches($0) }
        .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
      if desk.clients.isEmpty {
        EmptyNote(icon: "users", title: "No clients yet", text: "A client is who a project is for, and whose name an invoice carries.",
                  action: ("New client", { nav.sheet = .editClient(nil) }))
      } else {
        figures(list)
        billing(list)
      }
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 320), spacing: 12)], spacing: 12) {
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

  /* What a client has been billed: every invoice that is not void. */
  private func billed(_ c: ClientRow) -> Double {
    desk.liveInvoices.filter { $0.clientId == c.id && $0.status != "void" }.reduce(0) { $0 + $1.total }
  }

  /* The desk's four: the top client, billed all time, outstanding, unbilled. */
  private func figures(_ list: [ClientRow]) -> some View {
    let ids = Set(list.map(\.id))
    let bills = desk.liveInvoices.filter { $0.status != "void" && ids.contains($0.clientId ?? "") }
    let owed = bills.filter { ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
    let unbilled = desk.liveProjects.filter { ids.contains($0.clientId ?? "") && !desk.isArchived($0) }.reduce(0) { $0 + desk.unbilledValue($1) }
    let top = list.max { billed($0) < billed($1) }
    let cols = Array(repeating: GridItem(.flexible(), spacing: 12), count: UIDeviceShim.isPad ? 4 : 2)
    return LazyVGrid(columns: cols, spacing: 12) {
      Stat(label: "Top client", value: top.map { billed($0) > 0 ? $0.name : "—" } ?? "—",
           caption: top.map { billed($0) > 0 ? desk.money(billed($0)) + " billed all time" : "Nothing billed yet" } ?? "",
           fill: Color(hex: 0xDDF5E8), small: true)
      Stat(label: "Billed all time", value: desk.money(bills.reduce(0) { $0 + $1.total }), caption: "\(bills.count) \(bills.count == 1 ? "invoice" : "invoices")")
      Stat(label: "Outstanding", value: desk.money(owed), caption: "awaiting payment")
      Stat(label: "Unbilled", value: desk.money(unbilled), caption: "ready to invoice", fill: Paper.butter)
    }
  }

  /* Each client's share of what has been billed, as a bar. */
  @ViewBuilder private func billing(_ list: [ClientRow]) -> some View {
    let rows = list.map { ($0, billed($0)) }.filter { $0.1 > 0 }.sorted { $0.1 > $1.1 }
    if !rows.isEmpty {
      let top = rows.first?.1 ?? 1
      CardBox(padding: 18) {
        VStack(alignment: .leading, spacing: 12) {
          Text("By billing, all time").font(Face.sans(13)).foregroundStyle(Paper.muted)
          ForEach(rows, id: \.0.id) { c, v in
            HStack(spacing: 14) {
              Text(c.name).font(Face.sans(15)).lineLimit(1).frame(width: UIDeviceShim.isPad ? 220 : 110, alignment: .leading)
              GeometryReader { geo in
                ZStack(alignment: .leading) {
                  Capsule().fill(Paper.sunken)
                  Capsule().fill(Color(hex: 0x1DBF73)).frame(width: max(6, geo.size.width * CGFloat(v / max(top, 1))))
                }
              }
              .frame(height: 8)
              Text(desk.money(v)).font(Face.sans(15, .medium)).frame(minWidth: 90, alignment: .trailing)
            }
          }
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
  @EnvironmentObject var nav: Nav
  var client: ClientRow

  var body: some View {
    let own = desk.liveProjects.filter { $0.clientId == client.id && !desk.isArchived($0) }
    let owed = desk.liveInvoices.filter { $0.clientId == client.id && ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
    let unbilled = own.reduce(0) { $0 + desk.unbilledValue($1) }
    ClientCardBody(
      head: AnyView(Mark(name: client.name, logo: client.logo, size: 44)),
      title: client.name,
      sub: [client.contact, client.email].filter { !$0.isEmpty }.joined(separator: " · "),
      owed: desk.money(owed), unbilled: desk.money(unbilled), projects: own.count,
      edit: { nav.sheet = .editClient(client.id) })
  }
}

struct NoClientCard: View {
  @EnvironmentObject var desk: Desk
  var body: some View {
    let own = desk.liveProjects.filter { $0.clientId == nil && !desk.isArchived($0) }
    let owed = desk.liveInvoices.filter { $0.clientId == nil && ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
    ClientCardBody(
      head: AnyView(Glyph(name: "folder", size: 18).frame(width: 44, height: 44).background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Paper.sunken))),
      title: "No client", sub: "Projects not with a client",
      owed: desk.money(owed), unbilled: desk.money(own.reduce(0) { $0 + desk.unbilledValue($1) }), projects: own.count, edit: nil)
  }
}

/* A client as the desk's card draws it: the mark, the name and who to reach,
   then what is owed, what is still to bill, and how many projects. */
struct ClientCardBody: View {
  var head: AnyView
  var title: String
  var sub: String
  var owed: String
  var unbilled: String
  var projects: Int
  var edit: (() -> Void)?

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      HStack(spacing: 12) {
        head
        VStack(alignment: .leading, spacing: 3) {
          Text(title).font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(1)
          if !sub.isEmpty { Text(sub).font(Face.sans(13)).foregroundStyle(Paper.secondary).lineLimit(1) }
        }
        Spacer(minLength: 0)
        if let edit = edit {
          Button(action: edit) { Glyph(name: "pencil", size: 16, color: Paper.secondary).frame(width: 36, height: 36).contentShape(Rectangle()) }
            .buttonStyle(Press()).accessibilityLabel("Edit " + title)
        }
      }
      Hairline()
      HStack(alignment: .bottom, spacing: 22) {
        VStack(alignment: .leading, spacing: 2) {
          Text("Outstanding").font(Face.sans(12)).foregroundStyle(Paper.muted)
          Text(owed).font(Face.figure(18)).foregroundStyle(Paper.title)
        }
        VStack(alignment: .leading, spacing: 2) {
          Text("Unbilled").font(Face.sans(12)).foregroundStyle(Paper.muted)
          Text(unbilled).font(Face.figure(18)).foregroundStyle(Paper.title)
        }
        Spacer(minLength: 0)
        HStack(spacing: 5) {
          Glyph(name: "folder", size: 13, color: Paper.secondary)
          Text("\(projects) \(projects == 1 ? "project" : "projects")").font(Face.sans(13)).foregroundStyle(Paper.secondary)
        }
        .fixedSize()
        .padding(.horizontal, 10).frame(height: 28)
        .background(Capsule().fill(Paper.sunken))
      }
    }
    .padding(18)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
  }
}

/* A figure card with a caption, the desk's KpiCard. */
struct Stat: View {
  var label: String
  var value: String
  var caption: String
  var fill: Color = Paper.raised
  var small = false

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13)).foregroundStyle(fill == Paper.raised ? Paper.muted : Paper.secondary)
      Text(value).font(small ? Face.sans(17, .medium) : Face.figure(24)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.6)
      Text(caption).font(Face.sans(13)).foregroundStyle(Paper.secondary).lineLimit(1)
    }
    .padding(16)
    .frame(maxWidth: .infinity, minHeight: 104, alignment: .topLeading)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(fill).shadow(color: .black.opacity(fill == Paper.raised ? 0.05 : 0), radius: 5, y: 2))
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
