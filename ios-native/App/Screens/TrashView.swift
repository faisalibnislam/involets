import SwiftUI

/* Trash: deleted projects, clients and invoices, newest first. Swipe to put
 * one back or delete it for good; Empty removes them all, after a question,
 * because that cannot be undone. A project put back comes with its time and
 * invoices, as on the desk. */
struct TrashView: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @State private var confirmEmpty = false
  @State private var purging: TrashRow?

  var body: some View {
    let items = desk.trash.sorted { $0.removedAt > $1.removedAt }
    List {
      if !items.isEmpty {
        Section {
          ForEach(items) { t in
            HStack(spacing: 12) {
              Image(systemName: icon(t))
                .font(.title3).foregroundStyle(.secondary)
                .frame(width: 32)
              VStack(alignment: .leading, spacing: 2) {
                Text(t.name).lineLimit(1)
                Text(kind(t)).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                Text("Deleted " + Clock.short(Clock.localDay(t.removedAt))).font(.caption).foregroundStyle(.tertiary)
              }
              Spacer()
              if !desk.readOnly {
                Button("Put back") { withAnimation(.smooth) { desk.restore(t) } }
                  .buttonStyle(.bordered).buttonBorderShape(.capsule)
              }
            }
            .swipeActions(edge: .trailing, allowsFullSwipe: false) {
              if !desk.readOnly {
                Button("Delete for good", systemImage: "trash", role: .destructive) { purging = t }
              }
            }
            .swipeActions(edge: .leading) {
              if !desk.readOnly {
                Button("Put back", systemImage: "arrow.uturn.backward") { desk.restore(t) }.tint(.blue)
              }
            }
            .contextMenu {
              if !desk.readOnly {
                Button("Put back", systemImage: "arrow.uturn.backward") { desk.restore(t) }
                Button("Delete for good", systemImage: "trash", role: .destructive) { purging = t }
              }
            }
          }
        } footer: {
          Text("Items stay here until you delete them for good.")
        }
      }
    }
    .overlay {
      if items.isEmpty {
        ContentUnavailableView("The trash is empty", systemImage: "trash",
                               description: Text("Deleted projects, clients and invoices wait here until you put them back or delete them for good."))
      }
    }
    .navigationTitle("Trash")
    .refreshable { await session.refresh() }
    .toolbar {
      if !items.isEmpty && !desk.readOnly {
        ToolbarItem(placement: .topBarTrailing) {
          Button("Empty", role: .destructive) { confirmEmpty = true }
        }
      }
    }
    .confirmationDialog("Empty the trash?", isPresented: $confirmEmpty, titleVisibility: .visible) {
      Button("Empty trash", role: .destructive) { desk.emptyTrash() }
    } message: {
      Text("\(items.count) \(items.count == 1 ? "item goes" : "items go") for good. This cannot be undone.")
    }
    .confirmationDialog("Delete \(purging?.name ?? "this") for good?",
                        isPresented: Binding(get: { purging != nil }, set: { if !$0 { purging = nil } }),
                        titleVisibility: .visible) {
      Button("Delete for good", role: .destructive) { if let t = purging { desk.purge(t) }; purging = nil }
    } message: {
      Text("This cannot be undone.")
    }
  }

  private func icon(_ t: TrashRow) -> String {
    switch t.kind {
    case "project": "folder"
    case "client": "person.2"
    case "invoice": "doc.text"
    default: "doc"
    }
  }

  private func kind(_ t: TrashRow) -> String {
    switch t.kind {
    case "project": return "Project" + ((t.rec["client"]?.string).map { $0.isEmpty ? "" : " · " + $0 } ?? "")
    case "client": return "Client"
    case "invoice": return t.payload["rolledBack"]?.bool == true ? "Invoice, rolled back" : "Invoice"
    default: return t.kind.capitalized
    }
  }
}
