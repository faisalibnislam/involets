import SwiftUI

/* The desk itself: the menu bar over the wallpaper, then the desk below it
 * with its widgets (roomy), its windows and the dock; the panels that hang
 * from the chrome over everything. `size` is the safe area's; the shell runs
 * up under the status bar so the bar hangs from the very top edge. */
struct DeskShell: View {
  var size: CGSize
  var topInset: CGFloat

  @Environment(DeskNav.self) private var nav
  @Environment(DeskChrome.self) private var chrome
  @Environment(DeskStore.self) private var desk

  private var roomy: Bool { size.width >= DeskMetric.roomyWidth }
  private var dockReserve: CGFloat { DeskMetric.dockBottom + DeskMetric.dockHeight }
  private var deskSize: CGSize { CGSize(width: size.width, height: size.height - DeskMetric.barHeight) }

  var body: some View {
    VStack(spacing: 0) {
      DeskMenuBar(width: size.width, topInset: topInset)
        .zIndex(2)
      deskArea
        .frame(width: deskSize.width, height: deskSize.height)
    }
    .frame(width: size.width, height: size.height + topInset, alignment: .top)
    .background { WallpaperBackground() }
    .overlay { DeskPopoverLayer(bounds: CGSize(width: size.width, height: size.height + topInset)) }
    .coordinateSpace(.named(DeskSpace.name))
    .background { shortcuts }
    .onChange(of: nav.app) { _, _ in chrome.panel = nil }
    #if DEBUG
    /* IV_ALSO=settings opens a second window over IV_OPEN's (screenshots) */
    .task {
      guard let also = ProcessInfo.processInfo.environment["IV_ALSO"].flatMap(DeskApp.init(rawValue:)) else { return }
      try? await Task.sleep(for: .seconds(1))
      nav.open(also)
    }
    #endif
  }

  // MARK: the desk

  private var deskArea: some View {
    let wins = chrome.windows(nav)
    let front = chrome.front(nav)
    return ZStack(alignment: .topLeading) {
      if roomy { widgets }
      ForEach(Array((roomy ? wins : wins.filter { $0 == front }).enumerated()), id: \.element) { index, w in
        let f = frame(for: w)
        DeskWindowView(window: w, frame: f, active: w == front,
                       movable: roomy && !chrome.filled.contains(w), roomy: roomy) { next in
          chrome.frames[w] = chrome.clamp(next, desk: deskSize, dockReserve: dockReserve)
        }
        .offset(x: f.minX, y: f.minY)
        .zIndex(Double(10 + index))
        .transition(.opacity.combined(with: .scale(scale: 0.98)))
        .onAppear { if roomy { chrome.place(w, desk: deskSize, dockReserve: dockReserve) } }
      }
      DeskDock(width: deskSize.width)
        .frame(width: deskSize.width, height: deskSize.height - DeskMetric.dockBottom, alignment: .bottom)
        .zIndex(1000)
    }
    .frame(width: deskSize.width, height: deskSize.height, alignment: .topLeading)
    .animation(.easeOut(duration: 0.16), value: wins)
  }

  private func frame(for w: DeskWindowID) -> CGRect {
    if !roomy {
      let i = DeskMetric.snugInset
      return CGRect(x: i, y: i, width: deskSize.width - i * 2, height: deskSize.height - dockReserve - i * 2)
    }
    if chrome.filled.contains(w) {
      return CGRect(x: 0, y: 0, width: deskSize.width, height: deskSize.height - dockReserve)
    }
    return chrome.frame(w, desk: deskSize, dockReserve: dockReserve)
  }

  /* Timer on the left; Today, then Unbilled, on the right (widgetLayout:
     the timer takes the first column from the left, the other two the first
     from the right), 24 in and 24 down, 30 between. */
  private var widgets: some View {
    ZStack(alignment: .topLeading) {
      DeskTimerWidget()
        .offset(x: DeskMetric.widgetX, y: DeskMetric.widgetTop)
      VStack(spacing: DeskMetric.widgetGap) {
        DeskTodayWidget()
        DeskUnbilledWidget()
      }
      .offset(x: deskSize.width - DeskMetric.widgetX - DeskMetric.widgetWidth, y: DeskMetric.widgetTop)
    }
    .zIndex(0)
  }

  // MARK: keyboard

  /* ⌘W closes the window in front, ⌘1 to ⌘9 open the apps in the dock's
     order (then Settings, Brand, Support), ⌘K searches, ⌘[ goes back, and
     Escape closes a hanging panel. Held ⌘ lists them. */
  private var shortcuts: some View {
    let apps: [DeskApp] = DeskWindowID.core + [.settings, .brand, .support]
    return ZStack {
      Button("Close window") {
        if let f = chrome.front(nav) { chrome.close(f, nav) }
      }
      .keyboardShortcut("w", modifiers: .command)
      Button("Search") { nav.open(.search) }
        .keyboardShortcut("k", modifiers: .command)
      Button("Back") {
        guard let a = nav.app, var p = nav.paths[a], !p.isEmpty else { return }
        p.removeLast(); nav.paths[a] = p
      }
      .keyboardShortcut("[", modifiers: .command)
      ForEach(Array(apps.enumerated()), id: \.element) { n, app in
        Button(app.title) { nav.open(app) }
          .keyboardShortcut(KeyEquivalent(Character(String(n + 1))), modifiers: .command)
      }
      if chrome.panel != nil {
        Button("Close menu") { chrome.panel = nil }
          .keyboardShortcut(.escape, modifiers: [])
      }
    }
    .opacity(0)
    .frame(width: 0, height: 0)
    .accessibilityHidden(true)
  }
}
