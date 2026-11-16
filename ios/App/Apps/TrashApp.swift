import SwiftUI

/* The trash: what was deleted, kept until it is put back or deleted for
 * good. Putting back and emptying go through DeskStore, so a project comes
 * back with its time and invoices, as on the desk. */
struct TrashApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router

  var body: some View {
    AppScreen(title: "Trash", refresh: { await desk.refresh() }, trailing: {
      if !desk.trash.isEmpty && !desk.readOnly {
        Button {
          let n = desk.trash.count
          router.confirm = Confirm(title: "Empty the trash?",
                                   message: "\(n) \(n == 1 ? "item goes" : "items go") for good. This cannot be undone.",
                                   action: "Empty trash") { desk.emptyTrash() }
        } label: {
          Text("Empty").font(Face.sans(15)).foregroundStyle(Paper.coral).padding(.horizontal, 10).frame(height: 44).contentShape(Rectangle())
        }
        .buttonStyle(Press())
      }
    }) {
      if desk.trash.isEmpty {
        EmptyNote(icon: "trash-2", title: "The trash is empty", text: "Deleted projects, clients and invoices wait here until you put them back or delete them for good.")
      } else {
        ListCard {
          ForEach(Array(desk.trash.sorted { $0.removedAt > $1.removedAt }.enumerated()), id: \.element.id) { i, t in
            if i > 0 { Hairline() }
            HStack(spacing: 10) {
              Glyph(name: icon(t), size: 18, color: Paper.secondary).frame(width: 24)
              VStack(alignment: .leading, spacing: 2) {
                Text(t.name).font(Face.sans(15, .medium)).lineLimit(1)
                Text(kind(t)).font(Face.sans(13)).foregroundStyle(Paper.muted).lineLimit(1)
                Text("Deleted " + Clock.short(Clock.localDay(t.removedAt))).font(Face.sans(13)).foregroundStyle(Paper.muted)
              }
              Spacer(minLength: 4)
              if !desk.readOnly {
                Button { desk.restore(t) } label: {
                  Text("Put back").font(Face.sans(14)).foregroundStyle(Paper.title)
                    .padding(.horizontal, 14).frame(height: 36).overlay(Capsule().strokeBorder(Paper.border)).contentShape(Capsule())
                }
                .buttonStyle(Press())
                MoreButton(label: "More for " + t.name) { menu(t) }
              }
            }
            .padding(.vertical, 12)
            .holdMenu(enabled: !desk.readOnly) { menu(t) }
          }
        }
        Text("Items stay here until you delete them for good.").font(Face.sans(13)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
      }
    }
  }

  private func menu(_ t: TrashRow) -> [MenuEntry] {
    [
      MenuEntry(title: "Put back", icon: "archive-restore") { desk.restore(t) },
      .line,
      MenuEntry(title: "Delete for good", icon: "trash-2", destructive: true) {
        router.confirm = Confirm(title: "Delete " + t.name + " for good?", message: "This one cannot be undone.", action: "Delete for good") { desk.purge(t) }
      },
    ]
  }

  private func icon(_ t: TrashRow) -> String {
    switch t.kind {
    case "project": "folder"
    case "client": "users"
    case "invoice": "receipt-text"
    default: "file-text"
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
