import SwiftUI

/* Search, the tab bar's own search tab: projects, clients, invoices and
 * time in this space, as you type. Each result opens on its page here. */
struct SearchView: View {
  @Environment(DeskStore.self) private var desk
  @State private var query = ""

  var body: some View {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    let projects = q.isEmpty ? [] : desk.liveProjects.filter {
      $0.name.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q)
    }
    let clients = q.isEmpty ? [] : desk.clients.filter {
      $0.name.lowercased().contains(q) || $0.contact.lowercased().contains(q) || $0.email.lowercased().contains(q)
    }
    let invoices = q.isEmpty ? [] : desk.liveInvoices.filter {
      $0.id.lowercased().contains(q) || desk.clientName($0.clientId).lowercased().contains(q) || $0.project.lowercased().contains(q)
    }
    let entries = q.isEmpty ? [] : Array(desk.liveEntries.filter { $0.description.lowercased().contains(q) }
      .sorted { $0.date > $1.date }.prefix(30))

    List {
      if !projects.isEmpty {
        Section("Projects") {
          ForEach(projects) { p in NavigationLink(value: Route.project(p.id)) { ProjectRowView(project: p) } }
        }
      }
      if !clients.isEmpty {
        Section("Clients") {
          ForEach(clients) { c in NavigationLink(value: Route.client(c.id)) { ClientRowView(client: c) } }
        }
      }
      if !invoices.isEmpty {
        Section("Invoices") {
          ForEach(invoices) { i in NavigationLink(value: Route.invoice(i.id)) { InvoiceRowView(invoice: i) } }
        }
      }
      if !entries.isEmpty {
        Section("Time") {
          ForEach(entries) { e in
            NavigationLink(value: Route.project(e.projectId ?? "")) {
              VStack(alignment: .leading, spacing: 2) {
                DeskEntryRow(entry: e)
                Text(desk.project(e.projectId)?.name ?? "No project").font(.caption).foregroundStyle(.secondary)
              }
            }
            .disabled(e.projectId == nil)
          }
        }
      }
    }
    .overlay {
      if q.isEmpty {
        ContentUnavailableView("Search Involets", systemImage: "magnifyingglass",
                               description: Text("Find projects, clients, invoices and time in this space."))
      } else if projects.isEmpty && clients.isEmpty && invoices.isEmpty && entries.isEmpty {
        ContentUnavailableView.search(text: query)
      }
    }
    .navigationTitle("Search")
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Projects, clients, invoices")
  }
}
