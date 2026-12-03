import SwiftUI

/* The menu bar (involets-desktop.jsx, data-part="menubar"; skin.css): white,
 * 38 tall, hanging from the top edge 20 in from the sides with its bottom
 * corners rounded 18, and the bar's shadow below. On the left the wordmark
 * (the desk's menu), the space switcher and the name of the app in front; on
 * the right the timer, the notifications, the date and time and you. Under
 * 1100 wide the date and your name step out. */
struct DeskMenuBar: View {
  var width: CGFloat
  var topInset: CGFloat

  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskNav.self) private var nav
  @Environment(DeskChrome.self) private var chrome
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(Notifications.self) private var notes
  @Environment(\.openURL) private var openURL

  @State private var logoAnchor: CGRect = .zero
  @State private var appAnchor: CGRect = .zero
  @State private var timerAnchor: CGRect = .zero
  @State private var accountAnchor: CGRect = .zero

  private var wide: Bool { width >= DeskMetric.wideBar }

  var body: some View {
    HStack(spacing: 14) {
      Button { showLogoMenu() } label: { Wordmark(height: 18).foregroundStyle(P.ink) }
        .buttonStyle(BarItemStyle())
        .deskAnchor($logoAnchor)
        .accessibilityLabel("Involets menu")

      SpaceSwitcher()
        .frame(height: 28)

      HStack(spacing: 8) {
        if let front = chrome.front(nav) {
          Rectangle().fill(P.subtle).frame(width: 1, height: 15)
          Button { showAppMenu(front) } label: {
            Text(chrome.app(of: front, nav).title)
              .font(Typo.sans(13, medium: true)).foregroundStyle(P.ink).lineLimit(1)
          }
          .buttonStyle(BarItemStyle())
          .deskAnchor($appAnchor)
          .accessibilityLabel("\(chrome.app(of: front, nav).title) menu")
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      HStack(spacing: 6) {
        timerItem
        bellItem
        Text(clockText)
          .font(Typo.sans(13, medium: true)).foregroundStyle(P.ink)
          .monospacedDigit()
          .lineLimit(1)
          .padding(.horizontal, 10)
          .accessibilityLabel(Date.now.formatted(date: .complete, time: .shortened))
        accountItem
      }
      .fixedSize()
    }
    .padding(.leading, 14).padding(.trailing, 12)
    .frame(height: DeskMetric.barHeight)
    .padding(.top, topInset)
    .background(Color.white,
                in: UnevenRoundedRectangle(bottomLeadingRadius: Radius.xl, bottomTrailingRadius: Radius.xl, style: .continuous))
    .overlay(UnevenRoundedRectangle(bottomLeadingRadius: Radius.xl, bottomTrailingRadius: Radius.xl, style: .continuous)
      .strokeBorder(Color.black.opacity(0.05), lineWidth: 1).padding(.top, -1))
    .shadow(color: .black.opacity(0.03), radius: 0.5, y: 0.5)
    .shadow(color: .black.opacity(0.10), radius: 6, y: 4)
    .padding(.horizontal, DeskMetric.barSideInset)
    .font(Typo.sans(13))
    .foregroundStyle(P.secondary)
    #if DEBUG
    /* IV_PANEL=timer|account|logo opens that panel once (screenshots) */
    .task {
      guard let which = ProcessInfo.processInfo.environment["IV_PANEL"] else { return }
      try? await Task.sleep(for: .seconds(1.5))
      switch which {
      case "timer": chrome.panel = DeskPanel(kind: .timer, anchor: timerAnchor, width: 330, alignRight: true)
      case "account": showAccountMenu()
      case "logo": showLogoMenu()
      default: break
      }
    }
    #endif
  }

  // MARK: the timer

  private var timerItem: some View {
    Button {
      chrome.panel = DeskPanel(kind: .timer, anchor: timerAnchor, width: 330, alignRight: true)
    } label: {
      HStack(spacing: 6) {
        if let clock = timer.clock {
          PulseDot()
          TimelineView(.periodic(from: clock.anchor, by: 1)) { ctx in
            Text(hhmm(max(0, Int(ctx.date.timeIntervalSince(clock.anchor) / 60))))
          }
        } else {
          Icon("clock", size: 13)
          Text("0:00")
        }
      }
      .font(Typo.sans(13, medium: timer.isRunning))
      .monospacedDigit()
      .foregroundStyle(timer.isRunning ? Color(hex: 0x0F5132) : P.secondary)
    }
    .buttonStyle(BarItemStyle(on: isPanel(.timer)))
    .deskAnchor($timerAnchor)
    .accessibilityLabel(timer.isRunning ? "Timer running" : "Timer")
  }

  private var bellItem: some View {
    Button { overlay.present { NotificationCenterSheet() } } label: {
      Icon("bell", size: 15)
        .overlay(alignment: .topTrailing) {
          if notes.unread > 0 {
            Text("\(notes.unread)")
              .font(Typo.sans(9, medium: true)).foregroundStyle(.white)
              .padding(.horizontal, 4).frame(minWidth: 15, minHeight: 15)
              .background(P.red, in: Capsule())
              .offset(x: 7, y: -5)
          }
        }
    }
    .buttonStyle(BarItemStyle())
    .accessibilityLabel(notes.unread > 0 ? "Notifications, \(notes.unread) unread" : "Notifications")
  }

  private var clockText: String {
    let time = Date.now.formatted(.dateTime.hour().minute())
    guard wide else { return time }
    return Date.now.formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated)) + "  " + time
  }

  private var accountItem: some View {
    Button { showAccountMenu() } label: {
      HStack(spacing: 7) {
        AvatarView(who: session.who, size: 20)
        if wide {
          Text(firstName).font(Typo.sans(13, medium: true)).foregroundStyle(P.ink).lineLimit(1)
        }
      }
    }
    .buttonStyle(BarItemStyle(on: isPanel(.account)))
    .deskAnchor($accountAnchor)
    .accessibilityLabel("Account")
  }

  private var firstName: String {
    let n = (session.who?.name ?? "").split(separator: " ").first.map(String.init) ?? ""
    return n.isEmpty ? "You" : n
  }

  // MARK: menus

  private enum Which { case timer, account }
  private func isPanel(_ w: Which) -> Bool {
    guard let p = chrome.panel else { return false }
    switch (w, p.kind) {
    case (.timer, .timer): return true
    case (.account, .menu): return p.anchor == accountAnchor
    default: return false
    }
  }

  private func showLogoMenu() {
    let items: [Overlay.MenuItem] = [
      .init(title: "Change wallpaper\u{2026}", icon: "image") { nav.show(.settings("wallpaper")) },
      .init(title: "Reset desktop", icon: "rotate-ccw") { chrome.reset() },
      .divider(),
      .init(title: "Window overview", icon: "layout-grid") { overlay.present { DeskWindowsSheet() } },
      .init(title: "Keyboard shortcuts", icon: "keyboard") { overlay.present { DeskShortcutsSheet() } },
      .divider(),
      .init(title: "Settings", icon: "settings") { nav.open(.settings) },
    ]
    chrome.panel = DeskPanel(kind: .menu(items, title: nil), anchor: logoAnchor, width: 228)
  }

  private func showAppMenu(_ w: DeskWindowID) {
    chrome.panel = DeskPanel(kind: .menu(chrome.windowMenu(w, nav, desk), title: nil), anchor: appAnchor, width: 222)
  }

  private func showAccountMenu() {
    let items: [Overlay.MenuItem] = [
      .init(title: "Settings", icon: "settings") { nav.open(.settings) },
      .init(title: "Support", icon: "life-buoy") { nav.open(.support) },
      .init(title: "Privacy policy", icon: "shield") { openURL(Client.siteURL("/privacy")) },
      .init(title: "Terms of service", icon: "file-text") { openURL(Client.siteURL("/terms")) },
      .divider(),
      .init(title: "Log out", icon: "log-out", danger: true) { Task { await session.signOut() } },
    ]
    chrome.panel = DeskPanel(kind: .menu(items, title: session.who?.email), anchor: accountAnchor, width: 214, alignRight: true)
  }
}

/* the running dot: the green, breathing (still under Reduce Motion) */
struct PulseDot: View {
  @Environment(\.accessibilityReduceMotion) private var still
  @State private var dim = false
  var body: some View {
    Circle().fill(P.green).frame(width: 6, height: 6)
      .opacity(dim ? 0.35 : 1)
      .onAppear {
        guard !still else { return }
        withAnimation(.easeInOut(duration: 1.1).repeatForever(autoreverses: true)) { dim = true }
      }
  }
}

extension DeskChrome {
  /* the window menu (windowMenuItems): Back, Reset size, Fill the desktop or
     Restore when the desk is roomy, and Close app */
  func windowMenu(_ w: DeskWindowID, _ nav: DeskNav, _ desk: DeskStore, roomy: Bool = true) -> [Overlay.MenuItem] {
    let app = app(of: w, nav)
    let path = nav.paths[app] ?? []
    var items: [Overlay.MenuItem] = []
    if !path.isEmpty {
      let label = path.count > 1 ? "Back to \(DeskRouteTitle.of(path[path.count - 2], desk))" : "Back to \(app.title)"
      items.append(.init(title: label, icon: "chevron-left") {
        var p = path; p.removeLast(); nav.paths[app] = p
      })
    }
    if roomy {
      items.append(.init(title: "Reset size", icon: "rotate-ccw") { self.frames[w] = nil; self.filled.remove(w) })
      let isFilled = filled.contains(w)
      items.append(.init(title: isFilled ? "Restore" : "Fill the desktop", icon: isFilled ? "minimize-2" : "maximize-2") {
        if isFilled { self.filled.remove(w) } else { self.filled.insert(w) }
      })
    }
    if !items.isEmpty { items.append(.divider()) }
    items.append(.init(title: "Close app", icon: "x", danger: true) { self.close(w, nav) })
    return items
  }
}
