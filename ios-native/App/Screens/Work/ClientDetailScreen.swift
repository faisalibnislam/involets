import SwiftUI

/* One client's page, or the No client folder (the web's ClientDetailScreen):
 * New project and New invoice, the ⋯ with Edit client and Archive client
 * (Delete is in the Edit client sheet); the contact line; Outstanding,
 * Unbilled and Billed all time; and the tabs Projects, Invoices and
 * Details. An archived client offers Unarchive instead. */
struct ClientDetailScreen: View {
  var id: String
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  enum Tab: Hashable { case projects, invoices, details }
  @State private var tab: Tab = .projects

  private var none: Bool { id == NoClient.id }
  private var actions: WorkActions { WorkActions(desk: desk, overlay: overlay, nav: nav) }

  var body: some View {
    let c = desk.client(id)
    if none || c != nil {
      page(c)
    } else {
      ScreenScroll {
        EmptyState(icon: "building-2", title: "This client is not here",
                   text: "It may be in another space, or it has been deleted.", action: "Back") { nav.back() }
      }
    }
  }

  private func page(_ c: ClientRow?) -> some View {
    let archived = c?.isArchived ?? false
    let clientID: String? = none ? nil : id
    let projects = (archived ? desk.liveProjects : desk.activeProjects).filter { $0.clientId == clientID && desk.inScope($0) }
    let invoices = desk.clientInvoices(clientID)
    let f = desk.figures(client: clientID)
    let name = c?.name ?? "No client"
    return ScreenScroll {
      VStack(alignment: .leading, spacing: 12) {
        ScreenHeader(title: name, eyebrow: nil) {
          if !desk.readOnly {
            if archived, let c {
              PaperButton("Unarchive", icon: "archive-restore", size: .sm) { actions.unarchive(c) }
            } else {
              PaperButton("New project", icon: "plus", kind: .secondary, size: .sm) { actions.newProject(client: clientID) }
              PaperButton("New invoice", icon: "file-text", size: .sm) { actions.newInvoice(client: id) }
              if let c {
                IconButton("ellipsis", label: c.name + " options", size: 32) {
                  overlay.showMenu([
                    Overlay.MenuItem(title: "Edit client", icon: "pencil") { actions.editClient(c) },
                    Overlay.MenuItem(title: "Archive client", icon: "archive") { actions.archiveClient(c) },
                  ], title: c.name)
                }
              }
            }
          }
        }
        FlowRow(spacing: 12) {
          ClientAvatar(client: c, none: none, size: 20)
          let line = none ? "Every project that is not with a client" : [c?.contact ?? "", c?.email ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")
          if !line.isEmpty { Text(line).font(Typo.body).foregroundStyle(P.secondary) }
          if archived { SoftBadge(text: "Archived") }
          if f.overdue { StatusDot(status: .overdue) }
        }
      }
      ReadOnlyNotice()
      LazyVGrid(columns: phone ? [GridItem(.adaptive(minimum: 150), spacing: 14, alignment: .top)]
                  : Array(repeating: GridItem(.flexible(), spacing: 14, alignment: .top), count: 3), spacing: 14) {
        WorkKpi(label: "Outstanding", value: desk.money(f.outstanding), caption: f.overdue ? "includes overdue" : "awaiting payment",
                fill: f.overdue ? P.coral : P.paper)
        WorkKpi(label: "Unbilled", value: desk.money(f.unbilled), caption: "ready to invoice", fill: P.butter)
        WorkKpi(label: "Billed all time", value: desk.money(f.billed), caption: "\(f.invoices) invoices")
      }
      .padding(.bottom, 8)
      TextTabs(options: [(Tab.projects, "Projects", projects.count), (.invoices, "Invoices", invoices.count)]
                 + (none ? [] : [(Tab.details, "Details", nil)]), selection: $tab)
      switch tab {
      case .projects:
        if projects.isEmpty {
          EmptyState(icon: "folder", title: "No projects yet", text: "A project is what you track time on and invoice.",
                     action: desk.readOnly || archived ? nil : "New project") { actions.newProject(client: clientID) }
        } else {
          CardGrid(min: 260, spacing: 20) {
            ForEach(projects) { p in
              ProjectFolderCard(project: p, onOpen: { nav.push(.project(p.id)) },
                                onMenu: { overlay.showMenu(actions.projectMenu(p), title: p.name) })
                .onLongPressGesture(minimumDuration: 0.45) { overlay.showMenu(actions.projectMenu(p), title: p.name) }
            }
          }
        }
      case .invoices:
        if invoices.isEmpty {
          EmptyState(icon: "file-text", title: "No invoices yet", text: "Invoices for this client show here once you make one.")
        } else {
          RowCard(items: invoices) { i in InvoiceRowView(invoice: i) }
        }
      case .details:
        if let c { details(c) }
      }
    }
    .refreshable { await desk.refresh() }
    .userActivity("app.involets.open", isActive: !none) { a in
      a.title = name
      a.userInfo = ["id": "client:" + id]
    }
  }

  private func details(_ c: ClientRow) -> some View {
    Card(padding: phone ? 20 : 28) {
      FactRows(facts: [
        ("Client name", c.name),
        ("Contact person", c.contact.isEmpty ? "None yet" : c.contact),
        ("Email", c.email.isEmpty ? "None yet" : c.email),
        ("Phone", c.phone ?? "None yet"),
        ("Website", c.website ?? "None yet"),
        ("Billing address", c.address.isEmpty ? "None yet" : c.address),
        ("Currency", c.currency ?? desk.business.code + " (your default)"),
      ])
      if !desk.readOnly {
        Rule().padding(.top, 14)
        PaperButton("Edit client", icon: "pencil", kind: .secondary, size: .sm) { actions.editClient(c) }
          .padding(.top, 14)
      }
    }
    .frame(maxWidth: 460, alignment: .leading)
  }
}
