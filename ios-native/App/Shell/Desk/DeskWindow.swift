import SwiftUI

/* A window on the desk (WindowFrame2 in involets-chrome.jsx, the radius,
 * edge and shadow from skin.css): white, radius 18, a 38-tall title bar with
 * the close light, Back when the app has a page open, the title centred (a
 * window of its own; the workspace's bar carries none) and the window menu.
 * The workspace has its tab strip of the six under the bar; inside a record a
 * crumb bar says where. Dragged by the title bar and resized from the
 * corner when the desk is roomy; snug (filling the desk, 12 in) when not. */
struct DeskWindowView: View {
  var window: DeskWindowID
  var frame: CGRect
  var active: Bool
  /* floating windows move and resize; a snug or filled one does not */
  var movable: Bool
  /* the desk is wide enough for floating windows */
  var roomy: Bool
  var onFrame: (CGRect) -> Void

  @Environment(DeskNav.self) private var nav
  @Environment(DeskChrome.self) private var chrome
  @Environment(DeskStore.self) private var desk
  @State private var dragStart: CGRect?
  @State private var menuAnchor: CGRect = .zero

  private var app: DeskApp { chrome.app(of: window, nav) }
  private var path: [Route] { nav.paths[app] ?? [] }

  var body: some View {
    VStack(spacing: 0) {
      titleBar
      if window == .workspace { DeskTabStrip(selected: app) }
      if let last = path.last { crumbBar(last) }
      NavigationStack(path: nav.path(app)) {
        AppScreen(app: app)
          .toolbar(.hidden, for: .navigationBar)
          .navigationDestination(for: Route.self) { route in
            RouteScreen(route: route).toolbar(.hidden, for: .navigationBar)
          }
      }
      .id(app)
      .environment(\.phone, false)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(P.page)
    }
    .frame(width: frame.width, height: frame.height)
    .background(Color.white)
    .clipShape(RoundedRectangle(cornerRadius: Radius.xl, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: Radius.xl, style: .continuous).strokeBorder(Color.black.opacity(0.08), lineWidth: 1))
    .overlay(alignment: .bottomTrailing) { if movable { resizeHandle } }
    .elevation(active ? .float : .md)
    .opacity(active ? 1 : 0.96)
    .simultaneousGesture(TapGesture().onEnded { if !active { chrome.raise(window, nav) } })
    .accessibilityElement(children: .contain)
    .accessibilityLabel(title.isEmpty ? app.title : title)
  }

  private var title: String {
    window == .workspace ? "" : app.title
  }

  // MARK: the title bar

  private var titleBar: some View {
    ZStack {
      if !title.isEmpty {
        HStack(spacing: 7) {
          AppIcon(app: app, size: 18)
          Text(title).font(Typo.sans(13, medium: true)).foregroundStyle(active ? P.ink : P.muted).lineLimit(1)
        }
        .padding(.horizontal, 96)
        .allowsHitTesting(false)
        .accessibilityAddTraits(.isHeader)
      }
      HStack(spacing: 10) {
        Button { chrome.close(window, nav) } label: {
          Icon("x", size: 8)
            .foregroundStyle(Color.black.opacity(0.55))
            .frame(width: 22, height: 15)
            .background(P.coral, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.black.opacity(0.16), lineWidth: 1))
            .frame(width: 34, height: 31)
            .contentShape(.rect)
        }
        .buttonStyle(PressScale())
        .hoverEffect(.highlight)
        .accessibilityLabel("Close")
        .padding(.leading, -6)
        if !path.isEmpty {
          Button { back() } label: {
            Icon("chevron-left", size: 16).foregroundStyle(P.ink)
              .frame(width: 30, height: 30).contentShape(Circle())
          }
          .buttonStyle(PressScale())
          .hoverEffect(.highlight)
          .accessibilityLabel(backLabel)
          .padding(.leading, -6)
        }
        Spacer(minLength: 0)
        Button { openMenu() } label: {
          Icon("ellipsis", size: 16).foregroundStyle(P.ink)
            .frame(width: 30, height: 30).contentShape(Circle())
        }
        .buttonStyle(PressScale())
        .hoverEffect(.highlight)
        .deskAnchor($menuAnchor)
        .accessibilityLabel("Window menu")
      }
    }
    .padding(.leading, 12).padding(.trailing, 10)
    .frame(height: DeskMetric.titleBar)
    .background(Color.white)
    .overlay(alignment: .bottom) { Rule() }
    .contentShape(.rect)
    .gesture(moveGesture, including: movable ? .all : .subviews)
    .onTapGesture(count: 2) { if movable { chrome.frames[window] = nil; chrome.filled.remove(window) } }
  }

  private var backLabel: String {
    path.count > 1 ? "Back to \(DeskRouteTitle.of(path[path.count - 2], desk))" : "Back to \(app.title)"
  }

  private func back() {
    var p = path
    if !p.isEmpty { p.removeLast() }
    nav.paths[app] = p
  }

  private func openMenu() {
    let items = chrome.windowMenu(window, nav, desk, roomy: roomy)
    chrome.raise(window, nav)
    chrome.panel = DeskPanel(kind: .menu(items, title: window == .workspace ? app.title : title),
                             anchor: menuAnchor, width: 222, alignRight: true)
  }

  private var moveGesture: some Gesture {
    DragGesture(minimumDistance: 3, coordinateSpace: .named(DeskSpace.name))
      .onChanged { v in
        if dragStart == nil { dragStart = frame; if !active { chrome.raise(window, nav) } }
        guard let s = dragStart else { return }
        onFrame(s.offsetBy(dx: v.translation.width, dy: v.translation.height))
      }
      .onEnded { _ in dragStart = nil }
  }

  /* the corner: 22 square, drawn as two short strokes */
  private var resizeHandle: some View {
    Path { p in
      p.move(to: CGPoint(x: 14, y: 6)); p.addLine(to: CGPoint(x: 6, y: 14))
      p.move(to: CGPoint(x: 14, y: 10)); p.addLine(to: CGPoint(x: 10, y: 14))
    }
    .stroke(P.strong, style: StrokeStyle(lineWidth: 1.2, lineCap: .round))
    .frame(width: 22, height: 22)
    .contentShape(.rect)
    .hoverEffect(.highlight)
    .gesture(
      DragGesture(minimumDistance: 1, coordinateSpace: .named(DeskSpace.name))
        .onChanged { v in
          if dragStart == nil { dragStart = frame; if !active { chrome.raise(window, nav) } }
          guard let s = dragStart else { return }
          onFrame(CGRect(x: s.minX, y: s.minY,
                         width: max(DeskMetric.minWindow.width, s.width + v.translation.width),
                         height: max(DeskMetric.minWindow.height, s.height + v.translation.height)))
        }
        .onEnded { _ in dragStart = nil }
    )
    .accessibilityLabel("Resize window")
  }

  // MARK: where you are

  /* the section, then the record (C.Crumbs): on its own line under the tabs */
  private func crumbBar(_ here: Route) -> some View {
    HStack(spacing: 6) {
      Button { nav.paths[app] = [] } label: {
        HStack(spacing: 6) {
          AppIcon(app: app, size: 15)
          Text(app.title).font(Typo.supporting).foregroundStyle(P.secondary)
        }
        .padding(.horizontal, 6).frame(height: 28)
        .contentShape(.rect)
      }
      .buttonStyle(BarItemStyle())
      .padding(.leading, -16)
      Icon("chevron-right", size: 13).foregroundStyle(P.faint)
      Text(DeskRouteTitle.of(here, desk)).font(Typo.supportingMedium).foregroundStyle(P.ink).lineLimit(1)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, 28)
    .frame(height: DeskMetric.crumbBar)
    .background(Color.white)
    .overlay(alignment: .bottom) { Rule() }
  }
}

/* The workspace's tab strip (WindowTabs, as skin.css draws it): 46 tall on
   the page ground; six equal pill tabs, 36 tall, each with its app's small
   icon; the open one white with a hairline lift. The six are always there and
   carry no close: closing the window closes them. */
struct DeskTabStrip: View {
  var selected: DeskApp
  @Environment(DeskNav.self) private var nav
  @Environment(DeskStore.self) private var desk

  var body: some View {
    HStack(spacing: 4) {
      ForEach(DeskWindowID.core) { app in
        let on = app == selected
        Button { nav.open(app) } label: {
          HStack(spacing: 6) {
            AppIcon(app: app, size: 15)
            Text(app.title).font(Typo.sans(13, medium: on)).foregroundStyle(on ? P.ink : P.secondary)
              .lineLimit(1)
            Spacer(minLength: 0)
          }
          .padding(.leading, 12).padding(.trailing, 6)
          .frame(maxWidth: .infinity, minHeight: 36, maxHeight: 36)
          .background {
            if on {
              Capsule().fill(Color.white)
                .shadow(color: .black.opacity(0.035), radius: 0.5, y: 0.5)
                .shadow(color: .black.opacity(0.03), radius: 1, y: 0.5)
            }
          }
          .contentShape(Capsule())
        }
        .buttonStyle(TabPress())
        .hoverEffect(.highlight)
        .accessibilityLabel(app.title)
        .accessibilityAddTraits(on ? [.isSelected, .isButton] : .isButton)
      }
    }
    .padding(.horizontal, 4)
    .padding(.leading, 6).padding(.trailing, 8)
    .frame(height: DeskMetric.tabStrip)
    .background(P.page)
  }

  private struct TabPress: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
      configuration.label
        .background(configuration.isPressed ? Color.black.opacity(0.05) : .clear, in: Capsule())
    }
  }
}

/* A pushed page's name, as the crumbs and the window menu say it. */
enum DeskRouteTitle {
  static func of(_ route: Route, _ desk: DeskStore) -> String {
    switch route {
    case .project(let id): desk.project(id)?.name ?? "Project"
    case .client(let id): desk.client(id)?.name ?? "Client"
    case .noClient: "No client"
    case .invoice(let id): id
    case .settings(let s): SettingsSections.title(s)
    case .trash: "Trash"
    case .ticket: "Support"
    }
  }
}
