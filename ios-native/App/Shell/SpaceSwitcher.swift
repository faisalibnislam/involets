import SwiftUI

/* The space switcher in the bar (involets-team.jsx): your face or the
 * company's mark, its name, the chevrons; a menu of Personal and each
 * company hangs under the bar. */
struct SpaceSwitcher: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  private var current: Snapshot.Team? { timer.snapshot.teams.first { $0.id == Vault.space } }
  private var title: String { Vault.space.isEmpty ? "Personal" : (current?.name ?? desk.team?.name ?? "Company") }

  var body: some View {
    Button {
      guard !timer.snapshot.teams.isEmpty else { return }
      var items: [Overlay.MenuItem] = [
        .init(title: "Personal", icon: "user", checked: Vault.space.isEmpty) { session.setSpace("") },
      ]
      for t in timer.snapshot.teams {
        items.append(.init(title: t.name, icon: t.active ? "building-2" : "lock", checked: Vault.space == t.id) { session.setSpace(t.id) })
      }
      overlay.showMenu(items, title: "Spaces", fromBar: true)
    } label: {
      HStack(spacing: 8) {
        SpaceMark(team: current, size: 22)
        Text(title).font(Typo.sans(15)).foregroundStyle(P.ink).lineLimit(1).frame(maxWidth: 160, alignment: .leading)
        if !timer.snapshot.teams.isEmpty { Icon("chevrons-up-down", size: 12).foregroundStyle(P.muted) }
      }
    }
    .buttonStyle(BarButtonStyle())
    .accessibilityLabel("Space: \(title)")
  }
}

/* A company's picture or its first letter; a person icon for Personal. */
struct SpaceMark: View {
  var team: Snapshot.Team?
  var size: CGFloat = 22

  var body: some View {
    if let team {
      Group {
        if let img = Pictures.image(team.mark) {
          Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
        } else {
          ZStack {
            P.blue
            Text(String(team.name.prefix(1)).uppercased()).font(Typo.sans(size * 0.5, medium: true)).foregroundStyle(P.ink)
          }
        }
      }
      .frame(width: size, height: size)
      .clipShape(.rect(cornerRadius: size * 0.28, style: .continuous))
    } else {
      Icon("user", size: 17).foregroundStyle(P.secondary).frame(width: size, height: size)
    }
  }
}

/* The bell: a round 40 with an unread dot; the notification centre opens
   under the bar (drawn by the Settings phase's NotificationCenterSheet). */
struct NotificationBell: View {
  @Environment(Overlay.self) private var overlay
  @Environment(Notifications.self) private var notes

  var body: some View {
    Button {
      overlay.present { NotificationCenterSheet() }
    } label: {
      Icon("bell", size: 18).foregroundStyle(P.ink)
        .frame(width: 40, height: 40)
        .overlay(alignment: .topTrailing) {
          if notes.unread > 0 { CountDot(count: nil).offset(x: -6, y: 6) }
        }
    }
    .buttonStyle(BarButtonStyle())
    .accessibilityLabel(notes.unread > 0 ? "Notifications, \(notes.unread) unread" : "Notifications")
  }
}
