import SwiftUI

/* Clients (the web's ClientsScreen): the eyebrow, the search and New client,
 * Active or Archived once a client is archived; the four figures (Top
 * client, Billed all time, Outstanding, Unbilled), who has paid most, the
 * client cards, and the No client card always last. */
struct ClientsScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone

  @State private var query = ""
  @State private var view = "Active"

  private var actions: WorkActions { WorkActions(desk: desk, overlay: overlay, nav: nav) }

  var body: some View {
    let scoped = desk.clients.filter { desk.inScope($0) }
    let archivedCount = scoped.filter(\.isArchived).count
    let archivedView = view == "Archived" && archivedCount > 0
    let cls = scoped.filter { archivedView ? $0.isArchived : !$0.isArchived }
    let figures = Dictionary(uniqueKeysWithValues: cls.map { ($0.id, desk.figures(client: $0.id)) })
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    let shown = cls.filter { q.isEmpty || ($0.name + " " + $0.contact).lowercased().contains(q) }
      .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }

    ScreenScroll {
      VStack(alignment: .leading, spacing: 14) {
        ScreenHeader(title: "Clients", eyebrow: cls.isEmpty ? nil : "\(cls.count) " + (cls.count == 1 ? "client" : "clients")) {
          WorkMemberPicker()
          SearchField(placeholder: "Find a client", text: $query).frame(width: 210)
          PaperButton("New client", icon: "plus", size: .sm) { actions.newClient() }.disabled(desk.readOnly)
        }
        if archivedCount > 0 {
          Segmented(options: [("Active", "Active"), ("Archived", "Archived")],
                    selection: Binding(get: { archivedView ? "Archived" : "Active" }, set: { view = $0 }), small: true)
        }
      }
      ReadOnlyNotice()
      if archivedView {
        Notice(tone: .info, title: "Archived clients",
               text: "Their projects and invoices are archived with them and still count in Reports. Unarchive one to bring all of it back.")
      }
      if !cls.isEmpty && !archivedView {
        summary(cls, figures: figures)
      }
      if cls.isEmpty && !archivedView && q.isEmpty && !desk.scoped {
        EmptyState(icon: "users", title: "No clients yet", text: "A client is who you bill. Add one, and their projects and invoices gather here.",
                   action: desk.readOnly ? nil : "New client") { actions.newClient() }
      }
      if shown.isEmpty && (archivedView || !q.isEmpty || (cls.isEmpty && !desk.clients.isEmpty && desk.scoped)) {
        if cls.isEmpty && !desk.clients.isEmpty && desk.scoped && !archivedView {
          WorkMemberEmpty(what: "clients", icon: "building-2")
        } else {
          EmptyState(icon: "building-2", title: "No clients match that", text: "Try a different word.", action: "Clear search") { query = "" }
        }
      } else {
        CardGrid(min: 288, spacing: 18) {
          ForEach(shown) { c in
            ClientCardView(name: c.name, client: c, line: [c.contact, c.email].filter { !$0.isEmpty }.joined(separator: " · "),
                           figures: figures[c.id] ?? .init(),
                           corner: desk.readOnly ? nil : (c.isArchived
                             ? (icon: "archive-restore", label: "Unarchive " + c.name, action: { actions.unarchive(c) })
                             : (icon: "pencil", label: "Edit " + c.name, action: { actions.editClient(c) })),
                           onOpen: { nav.push(.client(c.id)) })
              .onLongPressGesture(minimumDuration: 0.45) { overlay.showMenu(actions.clientMenu(c), title: c.name) }
          }
          if !archivedView && q.isEmpty {
            ClientCardView(name: "No client", client: nil, none: true, line: "Projects not with a client",
                           figures: desk.figures(client: nil), corner: nil, onOpen: { nav.push(.noClient) })
              .onLongPressGesture(minimumDuration: 0.45) {
                overlay.showMenu([
                  Overlay.MenuItem(title: "Open", icon: "folder-open") { nav.push(.noClient) },
                  Overlay.MenuItem(title: "New project", icon: "plus") { actions.newProject() },
                ], title: "No client")
              }
          }
        }
      }
    }
    .refreshable { await desk.refresh() }
  }

  /* the four figures and who has paid most */
  @ViewBuilder private func summary(_ cls: [ClientRow], figures: [String: DeskStore.ClientFigures]) -> some View {
    let ranked = cls.map { (c: $0, billed: figures[$0.id]?.billed ?? 0) }.sorted { $0.billed > $1.billed }
    let top = ranked.first
    let invoices = cls.reduce(0) { $0 + (figures[$1.id]?.invoices ?? 0) }
    let billed = ranked.reduce(0) { $0 + $1.billed }
    let outstanding = cls.reduce(0) { $0 + (figures[$1.id]?.outstanding ?? 0) }
    let unbilled = cls.reduce(0) { $0 + (figures[$1.id]?.unbilled ?? 0) }
    let overdue = cls.contains { figures[$0.id]?.overdue ?? false }
    CardGrid(min: 186, spacing: 14) {
      WorkKpi(label: "Top client", value: top?.c.name ?? "\u{2014}", caption: desk.wholeMoney(top?.billed ?? 0) + " billed all time",
              fill: P.sage, plainValue: true)
      WorkKpi(label: "Billed all time", value: desk.wholeMoney(billed), caption: "\(invoices) invoices")
      WorkKpi(label: "Outstanding", value: desk.wholeMoney(outstanding), caption: "awaiting payment", fill: overdue ? P.coral : P.paper)
      WorkKpi(label: "Unbilled", value: desk.wholeMoney(unbilled), caption: "ready to invoice", fill: P.butter)
    }
    Card(padding: 20) {
      FigureLabel("By billing, all time").padding(.bottom, 12)
      VStack(spacing: 10) {
        ForEach(ranked, id: \.c.id) { r in
          HStack(spacing: 12) {
            Button { nav.push(.client(r.c.id)) } label: {
              Text(r.c.name).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.plain)
            .layoutPriority(1.1)
            GeometryReader { g in
              Capsule().fill(P.grey1)
                .overlay(alignment: .leading) {
                  Capsule().fill(P.green).frame(width: g.size.width * ((top?.billed ?? 0) > 0 ? r.billed / (top?.billed ?? 1) : 0))
                }
            }
            .frame(height: 8)
            .layoutPriority(2)
            Text(desk.money(r.billed)).font(Typo.supporting).monospacedDigit().foregroundStyle(r.billed > 0 ? P.ink : P.muted)
              .fixedSize()
          }
          .accessibilityElement(children: .combine)
        }
      }
    }
  }
}
