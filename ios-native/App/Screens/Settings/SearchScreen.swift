import SwiftUI

/* Search everything in this space (the desk's Spotlight): projects,
 * clients, invoices, time and Settings, as you type. Each result opens its
 * record. With nothing typed it suggests what is waiting on you, as the
 * desk does (an overdue invoice). */
struct SearchScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @State private var query = ""
  @FocusState private var focused: Bool

  private struct Hit: Identifiable {
    var id: String
    var label: String
    var meta: String
    var right: String?
    var icon: String
    var tint: String
    var open: () -> Void
  }

  var body: some View {
    let groups = results()
    ScreenScroll {
      field
      if groups.isEmpty {
        Text(query.trimmingCharacters(in: .whitespaces).isEmpty ? "Find projects, clients, invoices and time in this space." : "Nothing matches that.")
          .font(Typo.body).foregroundStyle(P.muted)
          .frame(maxWidth: .infinity)
          .padding(.vertical, 26)
      }
      ForEach(groups, id: \.0) { g in
        VStack(alignment: .leading, spacing: 8) {
          Text(g.0).eyebrow().padding(.horizontal, 4)
          VStack(spacing: 0) {
            ForEach(Array(g.1.enumerated()), id: \.element.id) { i, hit in
              if i > 0 { Rule().padding(.horizontal, 10) }
              row(hit)
            }
          }
          .clipShape(.rect(cornerRadius: Radius.lg, style: .continuous))
          .paper(Radius.lg, elevation: .sm)
        }
      }
    }
    .onAppear {
      focused = true
      #if DEBUG
      /* IV_QUERY=web types a search (screenshots) */
      if let q = ProcessInfo.processInfo.environment["IV_QUERY"], query.isEmpty { query = q }
      #endif
    }
  }

  /* the desk's SearchField, focused as the screen opens */
  private var field: some View {
    HStack(spacing: 9) {
      Icon("search", size: 16).foregroundStyle(P.muted)
      TextField("Search projects, clients, invoices, time, settings", text: $query)
        .font(Typo.input)
        .focused($focused)
        .submitLabel(.search)
        .autocorrectionDisabled()
        .textInputAutocapitalization(.never)
        .onSubmit { results().first?.1.first?.open() }
      if !query.isEmpty {
        Button { query = "" } label: { Icon("x", size: 14).foregroundStyle(P.muted).frame(width: 30, height: 30) }
          .accessibilityLabel("Clear")
      }
    }
    .padding(.horizontal, 12)
    .frame(height: 44)
    .background(Color.white, in: Capsule())
    .overlay(Capsule().strokeBorder(focused ? Color.black : P.subtle, lineWidth: 1))
    .background(Capsule().stroke(P.ring, lineWidth: focused ? 6 : 0))
    .animation(.easeOut(duration: 0.14), value: focused)
  }

  private func row(_ hit: Hit) -> some View {
    Button(action: hit.open) {
      HStack(spacing: 12) {
        TintTile(icon: hit.icon, tint: hit.tint, size: 30, glyph: 16, edge: true)
        VStack(alignment: .leading, spacing: 1) {
          Text(hit.label).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
          if !hit.meta.isEmpty { Text(hit.meta).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if let right = hit.right { Text(right).font(Typo.supporting).monospacedDigit().foregroundStyle(P.secondary) }
      }
      .padding(.horizontal, 10).padding(.vertical, 6)
      .frame(minHeight: 52)
      .contentShape(.rect)
    }
    .buttonStyle(RowPress())
    .accessibilityElement(children: .combine)
  }

  /* SearchView's matching, in the desk's groups */
  private func results() -> [(String, [Hit])] {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    if q.isEmpty {
      let overdue = desk.overdue.map(invoiceHit)
      return overdue.isEmpty ? [] : [("Waiting on you", overdue)]
    }
    let projects = desk.liveProjects.filter {
      $0.name.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q)
    }.map { p in
      Hit(id: "p-" + p.id, label: p.name, meta: desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId),
          right: nil, icon: "folder", tint: p.tint) { nav.show(.project(p.id)) }
    }
    let clients = desk.clients.filter {
      $0.name.lowercased().contains(q) || $0.contact.lowercased().contains(q) || $0.email.lowercased().contains(q)
    }.map { c in
      Hit(id: "c-" + c.id, label: c.name, meta: [c.contact, c.email].filter { !$0.isEmpty }.joined(separator: " · "),
          right: nil, icon: "building-2", tint: "cream") { nav.show(.client(c.id)) }
    }
    let invoices = desk.liveInvoices.filter {
      $0.id.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q) || $0.project.lowercased().contains(q)
    }.map(invoiceHit)
    let entries = desk.liveEntries.filter { $0.description.lowercased().contains(q) }
      .sorted { $0.date > $1.date }.prefix(30)
      .map { e in
        Hit(id: "e-" + e.id, label: e.description.isEmpty ? "No description" : e.description,
            meta: [desk.project(e.projectId)?.name ?? "No project", Clock.long(e.date)].joined(separator: " · "),
            right: hm(e.mins), icon: "clock", tint: desk.project(e.projectId)?.tint ?? "cream") {
          if let p = e.projectId { nav.show(.project(p)) } else { nav.open(.timesheet) }
        }
      }
    let settings = SettingsSection.list(company: desk.inCompany).filter { $0.label.lowercased().contains(q) || q.contains("setting") }.map { s in
      Hit(id: "s-" + s.id, label: s.label, meta: "Settings", right: nil, icon: s.icon, tint: s.tint) { nav.show(.settings(s.id)) }
    }
    return [("Projects", projects), ("Clients", clients), ("Invoices", invoices), ("Time", Array(entries)), ("Settings", settings)]
      .filter { !$0.1.isEmpty }
  }

  private func invoiceHit(_ i: InvoiceRow) -> Hit {
    let status = desk.status(i)
    let client = desk.clientName(i.clientId)
    return Hit(id: "i-" + i.id, label: i.id, meta: [client.isEmpty ? "No client" : client, i.project].filter { !$0.isEmpty }.joined(separator: " · "),
               right: desk.money(i.total, i.currency), icon: "receipt-text", tint: status == "overdue" ? "coral" : "cream") { nav.show(.invoice(i.id)) }
  }
}
