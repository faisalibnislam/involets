import SwiftUI

/* The notification centre's data: what the desk tells a person (overdue
 * invoices, recurring drafts, support replies, invitations). Placeholder until
 * the Settings phase fills it from the account. */
@Observable
final class Notifications {
  struct Item: Identifiable, Hashable {
    var id: String
    var title: String
    var body: String
    var when: Date
    var icon: String
    var read: Bool
  }

  var items: [Item] = []
  var unread: Int { items.filter { !$0.read }.count }

  func markAllRead() { for i in items.indices { items[i].read = true } }
}

/* The notification centre: New / Read and Mark all read. Placeholder. */
struct NotificationCenterSheet: View {
  @Environment(Notifications.self) private var notes

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Notifications").font(Typo.display(26))
      if notes.items.isEmpty {
        EmptyState(icon: "bell", title: "All caught up", text: "Nothing new.")
      }
    }
    .padding(22)
  }
}
