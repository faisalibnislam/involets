import SwiftUI

/* Trash (the web's TrashScreen): everything deleted, whatever it was, each
 * still described in full so the question "is this the one I want back?"
 * can be answered; Put back and Delete forever on each, and Empty trash
 * behind a question. A project put back comes with its time and invoices. */
struct TrashScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  @State private var kind = "Everything"

  private struct Meta { var icon: String; var tint: String; var word: String }
  private static let meta: [String: Meta] = [
    "project": Meta(icon: "folder", tint: "sky", word: "Project"),
    "client": Meta(icon: "building-2", tint: "lavender", word: "Client"),
    "invoice": Meta(icon: "file-text", tint: "sage", word: "Invoice"),
  ]

  var body: some View {
    let all = desk.trash.sorted { $0.removedAt > $1.removedAt }
    let items = all.filter { t in
      switch kind {
      case "Projects": t.kind == "project"
      case "Clients": t.kind == "client"
      case "Invoices": t.kind == "invoice"
      default: true
      }
    }
    ScreenScroll {
      ScreenHeader(title: "Trash", eyebrow: "\(all.count) " + (all.count == 1 ? "item" : "items")) {
        if !all.isEmpty && !desk.readOnly {
          PaperButton("Empty trash", icon: "trash-2", kind: .secondary, size: .sm) {
            overlay.confirm("Empty the trash?",
                            message: "\(all.count) " + (all.count == 1 ? "item goes" : "items go") + " for good. This cannot be undone.",
                            confirm: "Empty trash") {
              desk.emptyTrash()
              overlay.say("Trash emptied", icon: "trash-2")
            }
          }
        }
        Segmented(options: ["Everything", "Projects", "Clients", "Invoices"].map { ($0, $0) }, selection: $kind, small: true)
      }
      ReadOnlyNotice()
      if items.isEmpty {
        EmptyState(icon: "trash-2", title: all.isEmpty ? "The trash is empty" : "Nothing of that kind",
                   text: all.isEmpty ? "Anything you delete waits here until you say so." : "Try another kind, or look at everything.",
                   action: all.isEmpty ? nil : "Show everything") { kind = "Everything" }
      } else {
        LazyVStack(spacing: 10) {
          ForEach(items) { t in row(t) }
        }
      }
    }
    .refreshable { await desk.refresh() }
  }

  private func row(_ t: TrashRow) -> some View {
    let m = Self.meta[t.kind] ?? Self.meta["project"]!
    let tint = Tint.of(m.tint)
    return Card(padding: 20) {
      FlowRow(spacing: 14) {
        HStack(spacing: 14) {
          RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
            .fill(tint.paper)
            .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(tint.edge, lineWidth: 1))
            .frame(width: 38, height: 38)
            .overlay { Icon(m.icon, size: 18).foregroundStyle(P.ink) }
          VStack(alignment: .leading, spacing: 1) {
            Text(t.name).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(2)
            Text(m.word + " · " + describe(t) + " · " + ago(t.removedAt)).font(Typo.supporting).foregroundStyle(P.muted)
              .fixedSize(horizontal: false, vertical: true)
          }
          if t.kind == "invoice", let total = t.rec["total"]?.double, total > 0 {
            Spacer(minLength: 6)
            MoneyText(desk.money(total), size: 15)
          }
        }
        .frame(minWidth: 240, alignment: .leading)
        if !desk.readOnly {
          HStack(spacing: 8) {
            PaperButton("Put back", icon: "rotate-ccw", kind: .secondary, size: .sm) {
              withAnimation(.snappy) { desk.restore(t) }
              overlay.say(t.name + " is back")
            }
            PaperButton("Delete forever", icon: "trash-2", kind: .ghost, size: .sm) {
              overlay.confirm("Delete \(t.name) for good?", message: "This one cannot be undone.", confirm: "Delete for good") {
                withAnimation(.snappy) { desk.purge(t) }
                overlay.say(t.name + " is gone", icon: "trash-2")
              }
            }
          }
        }
      }
    }
    .accessibilityElement(children: .contain)
  }

  private func describe(_ t: TrashRow) -> String {
    switch t.kind {
    case "project":
      let c = t.rec["client"]?.string ?? ""
      return c.isEmpty ? "No client" : c
    case "client":
      let n = (t.payload["projects"]?.array ?? []).count
      return n > 0 ? "\(n) " + (n == 1 ? "project" : "projects") + " deleted with it" : "No projects"
    default:
      return t.rec["client"]?.string ?? ""
    }
  }

  private func ago(_ at: Double) -> String {
    let mins = max(0, Int(((Date().timeIntervalSince1970 * 1000 - at) / 60000).rounded()))
    if mins < 1 { return "Just now" }
    if mins < 60 { return "\(mins) " + (mins == 1 ? "minute ago" : "minutes ago") }
    let hrs = Int((Double(mins) / 60).rounded())
    if hrs < 24 { return "\(hrs) " + (hrs == 1 ? "hour ago" : "hours ago") }
    let days = Int((Double(hrs) / 24).rounded())
    return "\(days) " + (days == 1 ? "day ago" : "days ago")
  }
}
