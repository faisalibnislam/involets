import SwiftUI

/* The dock (Dock2 in involets-chrome.jsx, dock-tray in skin.css): white,
 * radius 18, 12 from the bottom, the light shadow. The six the product is,
 * any other app with a window open, a divider, then the desk's own: All apps,
 * Search, Windows and Trash. A dot under each open app; Invoices carries the
 * overdue count. Press and hold a tile for its menu. */
struct DeskDock: View {
  @Environment(DeskNav.self) private var nav
  @Environment(DeskChrome.self) private var chrome
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  /* tiles shrink together when the dock outgrows the desk, never below .7 */
  var width: CGFloat

  private var opened: [DeskApp] {
    var out: [DeskApp] = []
    for a in nav.windows where !DeskWindowID.core.contains(a) && a != .trash && a != .search && !out.contains(a) { out.append(a) }
    return out
  }

  private var scale: CGFloat {
    let tiles = CGFloat(DeskWindowID.core.count + opened.count + 4)
    let natural = tiles * 48 + 9 + (tiles) * 6 + 16
    let avail = width * 0.96 - 26
    return natural > avail ? max(0.7, avail / natural) : 1
  }

  var body: some View {
    let s = scale
    HStack(spacing: 6 * s) {
      ForEach(DeskWindowID.core + opened) { app in
        DockTile(label: app.title, running: nav.windows.contains(app), badge: app == .invoices ? desk.overdue.count : 0, size: 48 * s,
                 art: { AppIcon(app: app, size: 48 * s) },
                 open: { nav.open(app) },
                 menu: { anchor in appMenu(app, anchor) })
      }
      Rectangle().fill(P.subtle).frame(width: 1, height: 30 * s).padding(.horizontal, 4)
      DockTile(label: "All apps", running: false, size: 48 * s,
               art: { DockArt(fill: Color(hex: 0x2A2E35), glyph: "app-drawer", dark: false, size: 48 * s) },
               open: { overlay.present { DeskAllAppsSheet() } },
               menu: { anchor in
                 chrome.panel = DeskPanel(kind: .menu([
                   .init(title: "Show all apps", icon: "grid-2x2") { overlay.present { DeskAllAppsSheet() } },
                   .init(title: "Reset the desktop", icon: "rotate-ccw") { chrome.reset() },
                 ], title: "All apps"), anchor: anchor, width: 214, edge: .above)
               })
      DockTile(label: "Search", running: nav.windows.contains(.search), size: 48 * s,
               art: { AppIcon(app: .search, size: 48 * s) },
               open: { nav.open(.search) },
               menu: { anchor in
                 chrome.panel = DeskPanel(kind: .menu([
                   .init(title: "Search everything", icon: "search") { nav.open(.search) },
                 ], title: "Search"), anchor: anchor, width: 214, edge: .above)
               })
      DockTile(label: "Windows", running: false, size: 48 * s,
               art: { DockArt(fill: P.blue, glyph: "app-mission", dark: true, size: 48 * s) },
               open: { overlay.present { DeskWindowsSheet() } },
               menu: { anchor in
                 var items: [Overlay.MenuItem] = [
                   .init(title: "Open the overview", icon: "layout-grid") { overlay.present { DeskWindowsSheet() } },
                 ]
                 if !nav.windows.isEmpty {
                   items.append(.init(title: "Close all windows", icon: "x", danger: true) { closeAll() })
                 }
                 chrome.panel = DeskPanel(kind: .menu(items, title: "Windows"), anchor: anchor, width: 214, edge: .above)
               })
      DockTile(label: "Trash", running: nav.windows.contains(.trash), size: 48 * s,
               art: { AppIcon(app: .trash, size: 48 * s) },
               open: { nav.open(.trash) },
               menu: { anchor in
                 var items: [Overlay.MenuItem] = [
                   .init(title: "Open the trash", icon: "trash-2") { nav.open(.trash) },
                 ]
                 if !desk.trash.isEmpty, !desk.readOnly {
                   items.append(.init(title: "Empty the trash", icon: "trash-2", danger: true) {
                     overlay.confirm("Empty the trash?", message: "Everything in the trash is deleted for good. This can\u{2019}t be undone.",
                                     confirm: "Empty trash") { desk.emptyTrash() }
                   })
                 }
                 chrome.panel = DeskPanel(kind: .menu(items, title: "Trash"), anchor: anchor, width: 214, edge: .above)
               })
    }
    .padding(.horizontal, 8).padding(.top, 8).padding(.bottom, 11)
    .background(Color.white, in: RoundedRectangle(cornerRadius: Radius.xl, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: Radius.xl, style: .continuous).strokeBorder(Color.black.opacity(0.05), lineWidth: 1))
    .shadow(color: .black.opacity(0.03), radius: 0.5, y: 0.5)
    .shadow(color: .black.opacity(0.10), radius: 6, y: 4)
  }

  private func appMenu(_ app: DeskApp, _ anchor: CGRect) {
    let open = nav.windows.contains(app)
    var items: [Overlay.MenuItem] = [
      .init(title: open ? "Bring to front" : "Open \(app.title)", icon: nil) { nav.open(app) },
    ]
    if open {
      items.append(.divider())
      items.append(.init(title: "Close app", icon: "x", danger: true) {
        if DeskWindowID.core.contains(app) { nav.close(app) } else { chrome.close(.solo(app), nav) }
      })
    }
    chrome.panel = DeskPanel(kind: .menu(items, title: app.title), anchor: anchor, width: 214, edge: .above)
  }

  private func closeAll() {
    for w in chrome.windows(nav) { chrome.close(w, nav) }
  }
}

/* One tile: the round icon, lifting under the pointer; the open dot sits in
   the tray's bottom padding so it never pushes the icons off centre. */
private struct DockTile<Art: View>: View {
  var label: String
  var running: Bool
  var badge = 0
  var size: CGFloat
  @ViewBuilder var art: Art
  var open: () -> Void
  var menu: (CGRect) -> Void
  @State private var anchor: CGRect = .zero

  var body: some View {
    Button(action: open) {
      art
        .frame(width: size, height: size)
        .overlay(alignment: .topTrailing) {
          if badge > 0 {
            Text("\(badge)").font(Typo.sans(10, medium: true)).foregroundStyle(.white)
              .padding(.horizontal, 4).frame(minWidth: 17, minHeight: 17)
              .background(P.red, in: Capsule())
              .offset(x: 2, y: -2)
          }
        }
        .contentShape(Circle())
    }
    .buttonStyle(PressScale(scale: 0.92))
    .hoverEffect(.lift)
    .help(label)
    .simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in menu(anchor) })
    .sensoryFeedback(.impact(weight: .light), trigger: running)
    .overlay(alignment: .bottom) {
      if running {
        Circle().fill(P.secondary).frame(width: 4, height: 4).offset(y: 7)
      }
    }
    .deskAnchor($anchor)
    .accessibilityLabel(badge > 0 ? "\(label), \(badge) overdue" : label)
    .accessibilityValue(running ? "Open" : "")
    .accessibilityAction(named: "Show menu") { menu(anchor) }
  }
}

/* the desk's own tiles that have no app behind them (FLAT: drawer, mission) */
private struct DockArt: View {
  var fill: Color
  var glyph: String
  var dark: Bool
  var size: CGFloat

  var body: some View {
    Circle().fill(fill)
      .frame(width: size, height: size)
      .overlay {
        Image(glyph).renderingMode(.template).resizable().interpolation(.high)
          .frame(width: size * 0.56, height: size * 0.56)
          .foregroundStyle(dark ? Color(hex: 0x111216) : .white)
      }
      .shadow(color: .black.opacity(0.07), radius: 1, y: 1.2)
      .accessibilityHidden(true)
  }
}

/* All apps (the desk's drawer): every app, open or not, as a grid of tiles. */
struct DeskAllAppsSheet: View {
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay

  private let apps: [DeskApp] = DeskApp.homeGrid + [.trash]

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("All apps").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 5), spacing: 18) {
        ForEach(apps) { app in
          Button {
            overlay.dismissSheet()
            nav.open(app)
          } label: {
            VStack(spacing: 6) {
              AppIcon(app: app, size: 58)
              Text(app.title).font(Typo.label).foregroundStyle(P.ink).lineLimit(1)
            }
            .frame(maxWidth: .infinity)
            .contentShape(.rect)
          }
          .buttonStyle(PressScale(scale: 0.92))
          .hoverEffect(.lift)
          .accessibilityLabel(app.title)
        }
      }
    }
    .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 28)
  }
}

/* Windows (the desk's overview): every open window, front first, to bring
   forward or close; and Close all windows. */
struct DeskWindowsSheet: View {
  @Environment(DeskNav.self) private var nav
  @Environment(DeskChrome.self) private var chrome
  @Environment(Overlay.self) private var overlay

  var body: some View {
    let wins = Array(chrome.windows(nav).reversed())
    VStack(alignment: .leading, spacing: 16) {
      Text("Windows").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
      if wins.isEmpty {
        EmptyState(icon: "layout-grid", title: "No windows open", text: "Open an app from the dock and it appears here.")
      } else {
        RowCard(items: wins) { w in
          let app = chrome.app(of: w, nav)
          HStack(spacing: 12) {
            AppIcon(app: app, size: 30)
            VStack(alignment: .leading, spacing: 2) {
              Text(w == .workspace ? "Workspace" : app.title).font(Typo.item).foregroundStyle(P.ink)
              Text(w == .workspace ? "Showing \(app.title)" : "Its own window").font(Typo.supporting).foregroundStyle(P.muted)
            }
            Spacer(minLength: 8)
            if chrome.front(nav) == w {
              Text("In front").font(Typo.label).foregroundStyle(P.secondary)
                .padding(.horizontal, 8).frame(height: 22).background(P.grey1, in: Capsule())
            }
            IconButton("x", label: "Close \(app.title)", size: 30, kind: .ghost) { chrome.close(w, nav) }
          }
          .padding(.horizontal, 14).padding(.vertical, 10)
          .contentShape(.rect)
          .onTapGesture {
            chrome.raise(w, nav)
            overlay.dismissSheet()
          }
          .accessibilityAddTraits(.isButton)
        }
        PaperButton("Close all windows", icon: "x", kind: .danger, size: .md) {
          for w in wins { chrome.close(w, nav) }
          overlay.dismissSheet()
        }
      }
    }
    .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 28)
  }
}

/* Keyboard shortcuts (C.Shortcuts): what the desk answers with a keyboard. */
struct DeskShortcutsSheet: View {
  private struct Row: Identifiable {
    var keys: String
    var what: String
    var id: String { keys }
  }

  private let rows: [Row] = [
    Row(keys: "\u{2318}K", what: "Search everything"),
    Row(keys: "\u{2318}W", what: "Close the window in front"),
    Row(keys: "\u{2318}1 \u{2013} \u{2318}6", what: "Overview, Clients, Projects, Timesheet, Invoices, Reports"),
    Row(keys: "\u{2318}7", what: "Settings"),
    Row(keys: "\u{2318}8", what: "Brand"),
    Row(keys: "\u{2318}9", what: "Support"),
    Row(keys: "\u{2318}[", what: "Back"),
  ]

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      Text("Keyboard shortcuts").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
      RowCard(items: rows) { row in
        HStack(spacing: 12) {
          Text(row.what).font(Typo.body).foregroundStyle(P.ink)
          Spacer(minLength: 8)
          Text(row.keys).font(Typo.sans(13, medium: true)).foregroundStyle(P.secondary)
            .padding(.horizontal, 8).frame(height: 24)
            .background(P.grey1, in: RoundedRectangle(cornerRadius: Radius.xs + 2, style: .continuous))
        }
        .padding(.horizontal, 14).padding(.vertical, 11)
      }
    }
    .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 28)
  }
}
