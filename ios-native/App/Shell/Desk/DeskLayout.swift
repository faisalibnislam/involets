import SwiftUI

/* The desk's furniture, in the web's own figures (the top of
 * public/app/involets-desktop.jsx): the menu bar, the dock, the widget
 * columns and the windows' inset. Everything else is derived from these. */
enum DeskMetric {
  static let barHeight: CGFloat = 38          // BAR_H
  static let barSideInset: CGFloat = 20       // skin.css: margin 0 20px
  static let dockBottom: CGFloat = 12         // DOCK.bottom
  static let dockHeight: CGFloat = 70         // DOCK.height
  static let widgetX: CGFloat = 24            // WIDGETS.x
  static let widgetWidth: CGFloat = 226       // WIDGETS.width
  static let widgetTop: CGFloat = 24          // WIDGETS.top
  static let widgetGap: CGFloat = 30          // WIDGET_GAP
  static let spawnX: CGFloat = 24 + 226 + 24  // SPAWN_X
  static let windowInset: CGFloat = 15        // WINDOW_INSET
  static let snugInset: CGFloat = 12          // WindowFrame2: snug pads 12
  static let titleBar: CGFloat = 38
  static let tabStrip: CGFloat = 46           // skin.css
  static let crumbBar: CGFloat = 38
  static let minWindow = CGSize(width: 460, height: 300)
  /* MIN_DESKTOP, rounded the way the owner measured it: at and above this a
     window manager is usable (floating windows, the widget columns); below
     it one snug window fills the desk. */
  static let roomyWidth: CGFloat = 1014
  /* the menu bar's date and the account's name step out below this */
  static let wideBar: CGFloat = 1100
}

/* A window on the desk. The six the product is (CORE: Overview, Clients,
   Projects, Timesheet, Invoices, Reports) share ONE window, the workspace,
   as its tab strip; every other app opens in a window of its own. */
enum DeskWindowID: Hashable, Identifiable {
  case workspace
  case solo(DeskApp)

  var id: String {
    switch self {
    case .workspace: "workspace"
    case .solo(let a): a.rawValue
    }
  }

  /* CORE, in the order you work through them: the tabs and the dock's tiles */
  static let core: [DeskApp] = DeskApp.dock

  static func of(_ app: DeskApp) -> DeskWindowID {
    core.contains(app) ? .workspace : .solo(app)
  }

  /* the web's APPS table: the size a window opens at */
  var natural: CGSize {
    switch self {
    case .workspace: CGSize(width: 980, height: 620)
    case .solo(let a):
      switch a {
      case .settings: CGSize(width: 900, height: 580)
      case .brand: CGSize(width: 1040, height: 660)
      case .support: CGSize(width: 880, height: 680)
      case .trash: CGSize(width: 880, height: 600)
      case .search: CGSize(width: 720, height: 560)
      case .overview, .invoices: CGSize(width: 980, height: 620)
      case .timesheet: CGSize(width: 940, height: 600)
      case .projects: CGSize(width: 960, height: 600)
      case .clients, .reports: CGSize(width: 940, height: 600)
      }
    }
  }
}

/* The desk's own state beside DeskNav: where each window stands, which are
   filling the desk, and the panel hanging from the menu bar or the dock. */
@Observable
final class DeskChrome {
  var frames: [DeskWindowID: CGRect] = [:]
  var filled: Set<DeskWindowID> = []
  var panel: DeskPanel?
  /* windows opened so far, for the cascade */
  var spawned = 0

  /* The open windows, back to front, from the open apps: the workspace
     stands where its most recently used tab stands. */
  func windows(_ nav: DeskNav) -> [DeskWindowID] {
    var out: [DeskWindowID] = []
    for app in nav.windows {
      let w = DeskWindowID.of(app)
      out.removeAll { $0 == w }
      out.append(w)
    }
    return out
  }

  /* the tab the workspace shows: the core app used last */
  func workspaceTab(_ nav: DeskNav) -> DeskApp {
    nav.windows.last { DeskWindowID.core.contains($0) } ?? .overview
  }

  /* the app a window is showing */
  func app(of w: DeskWindowID, _ nav: DeskNav) -> DeskApp {
    switch w {
    case .workspace: workspaceTab(nav)
    case .solo(let a): a
    }
  }

  func front(_ nav: DeskNav) -> DeskWindowID? { nav.app.map(DeskWindowID.of) }

  func raise(_ w: DeskWindowID, _ nav: DeskNav) {
    nav.open(app(of: w, nav))
  }

  func close(_ w: DeskWindowID, _ nav: DeskNav) {
    switch w {
    case .workspace: for a in DeskWindowID.core where nav.windows.contains(a) { nav.close(a) }
    case .solo(let a): nav.close(a)
    }
    frames[w] = nil
    filled.remove(w)
  }

  /* fitFor: as tall as the desk allows (inset 15 from the bar and the dock),
     the app's own width, cascading 30 to the right from beside the timer. */
  func frame(_ w: DeskWindowID, desk: CGSize, dockReserve: CGFloat) -> CGRect {
    if let f = frames[w] { return clamp(f, desk: desk, dockReserve: dockReserve) }
    let step = CGFloat(spawned % 6)
    let width = min(w.natural.width, max(DeskMetric.minWindow.width, desk.width - 32))
    let height = max(DeskMetric.minWindow.height, desk.height - dockReserve - DeskMetric.windowInset * 2)
    let x = max(16, min(DeskMetric.spawnX + step * 30, desk.width - width - 16))
    let f = CGRect(x: x, y: DeskMetric.windowInset, width: width, height: height)
    return f
  }

  func clamp(_ f: CGRect, desk: CGSize, dockReserve: CGFloat) -> CGRect {
    var r = f
    r.size.width = min(max(r.width, DeskMetric.minWindow.width), desk.width - 8)
    r.size.height = min(max(r.height, DeskMetric.minWindow.height), desk.height - dockReserve - DeskMetric.windowInset)
    r.origin.x = min(max(r.minX, -r.width + 120), desk.width - 120)
    r.origin.y = min(max(r.minY, 0), desk.height - dockReserve - 38)
    return r
  }

  /* remember a window's first frame the moment it opens, so the cascade
     moves on for the next one */
  func place(_ w: DeskWindowID, desk: CGSize, dockReserve: CGFloat) {
    guard frames[w] == nil else { return }
    frames[w] = frame(w, desk: desk, dockReserve: dockReserve)
    spawned += 1
  }

  func reset() {
    frames = [:]; filled = []; spawned = 0
  }
}

/* What hangs from the menu bar or the dock: a menu, the timer panel, all
   apps or the open windows. `anchor` is the control it hangs from, in the
   desk's coordinates. */
struct DeskPanel: Identifiable {
  enum Kind {
    case menu([Overlay.MenuItem], title: String?)
    case timer
  }
  nonisolated enum Edge { case below, above }

  let id = UUID()
  var kind: Kind
  var anchor: CGRect
  var width: CGFloat = 228
  var alignRight = false
  var edge: Edge = .below
}
