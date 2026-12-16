import SwiftUI
import AppKit

/* Involets is a menu bar app: the status item and its panel are the whole
 * of it, with Settings (⌘,) beside them. Everything about your records
 * stays on the desk, one click away.
 *
 * The parts of a menu bar app that are AppKit's: the status item and its
 * popover, the right-click menu, the one copy at a time, the involets://
 * links, the Dock icon. Everything drawn is SwiftUI.
 *
 * The status item is NSStatusItem rather than MenuBarExtra for what
 * MenuBarExtra cannot do: a right-click that starts, stops and switches
 * without opening anything, a popover anchored so it does not slide as the
 * clock beside the mark grows, and opening it from a shortcut. */
final class AppDelegate: NSObject, NSApplicationDelegate, NSPopoverDelegate, NSMenuDelegate {
  static private(set) var shared: AppDelegate!

  let model = AppModel.shared
  private var statusItem: NSStatusItem!
  private let popover = NSPopover()
  private var badgeTimer: Timer?
  let hotkeyRef = Hotkey()

  override init() {
    super.init()
    AppDelegate.shared = self
    /* Nothing here is restored at launch (the window opens on Overview,
       the panel from the bar), so AppKit is told not to keep window state:
       otherwise a crash leaves a "reopen windows?" question that a menu
       bar app, starting at login with no window, would wait on unseen. */
    UserDefaults.standard.register(defaults: ["ApplePersistenceIgnoreState": true, "NSQuitAlwaysKeepsWindows": false])
  }

  func applicationWillFinishLaunching(_ notification: Notification) {
    /* One copy at a time. Two share one sign-in, and Convex Auth rotates the
       refresh token on every renewal, so the second renewal fails and reads
       as a sign-in that has ended: each copy signs the other out. The app
       before this one had the same bundle id and the same rule. */
    let me = ProcessInfo.processInfo.processIdentifier
    if let other = NSRunningApplication.runningApplications(withBundleIdentifier: Bundle.main.bundleIdentifier ?? "com.involets.menubar")
      .first(where: { $0.processIdentifier != me }) {
      if Diagnostics.active {
        FileHandle.standardError.write(Data("Involets is already running (pid \(other.processIdentifier)). Quit it first: two copies share one sign-in and sign each other out.\n".utf8))
        exit(2)
      }
      other.activate()
      exit(0)
    }
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    Face.register()
    DockPresence.apply()

    popover.behavior = .transient
    popover.animates = true
    popover.delegate = self
    let host = NSHostingController(rootView: AnyView(PanelRoot().environment(model)))
    host.sizingOptions = [.preferredContentSize]
    popover.contentViewController = host

    statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    if let button = statusItem.button {
      button.target = self
      button.action = #selector(clicked(_:))
      button.sendAction(on: [.leftMouseUp, .rightMouseUp])
      button.toolTip = "Involets"
      button.setAccessibilityLabel("Involets")
    }
    paintBadge()
    observeBadge()

    hotkeyRef.onPress = { [weak self] in self?.model.toggle() }
    hotkeyRef.enabled = MacPrefs.hotkeyEnabled

    if !Diagnostics.active { Updater.shared.begin() }

    NSWorkspace.shared.notificationCenter.addObserver(forName: NSWorkspace.didWakeNotification, object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { Task { await self?.model.refresh() } }
    }

    Task {
      await model.start()
      paintBadge()
      if Diagnostics.active { await Diagnostics.run(self) }
    }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

  /* The Dock icon, for those who keep it: the panel. */
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !flag { showPopover() }
    return true
  }

  func applicationDidBecomeActive(_ notification: Notification) {
    guard model.phase == .ready else { return }
    Task { await model.refresh() }
  }

  // MARK: - links

  func application(_ application: NSApplication, open urls: [URL]) {
    for url in urls where url.scheme == "involets" { handle(url) }
  }

  /* The desk's answer to Connect this Mac carries the nonce this Mac made,
     and is checked against it (AppModel.open). A bare code is a link any
     page could open, so it is never spent without asking: spending
     somebody else's would sign this Mac in to their account. Google's
     answer is spent at once; only this Mac holds its verifier. */
  private func handle(_ url: URL) {
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    if url.host == "connect", !items.contains(where: { $0.name == "session" }) {
      NSApp.activate()
      let alert = NSAlert()
      alert.messageText = "Connect this Mac to Involets?"
      alert.informativeText = "A web page wants to sign this Mac in with a code from a desk. Connect only if you opened that page yourself."
      alert.addButton(withTitle: "Connect")
      alert.addButton(withTitle: "Cancel")
      guard alert.runModal() == .alertFirstButtonReturn else { return }
    }
    Task {
      if let error = await model.open(url) { model.trouble = error }
      paintBadge()
      showPopover()
    }
  }

  // MARK: - the status item

  @objc private func clicked(_ sender: NSStatusBarButton) {
    let event = NSApp.currentEvent
    if event?.type == .rightMouseUp || event?.modifierFlags.contains(.control) == true {
      showMenu()
    } else {
      togglePopover()
    }
  }

  func togglePopover() {
    if popover.isShown { popover.performClose(nil); return }
    if fallback?.isVisible == true { fallback?.orderOut(nil); return }
    showPopover()
  }

  func showPopover() {
    guard let button = statusItem.button else { return }
    Updater.shared.checkIfStale()
    model.timer.goToday()
    Task { await model.refresh() }
    NSApp.activate()
    /* An item macOS has not put on a screen (a full menu bar, or one the
       person has hidden in System Settings → Menu Bar) has nothing to hang
       a popover from: the same panel opens as a small window instead. */
    if button.window?.screen == nil || (button.window?.frame.height ?? 0) < 1 {
      showPanelWindow()
      return
    }
    /* Hung from a mark's width of the trailing edge, not the middle: items
       pack from the right, so the middle of an item that grows a clock
       moves, and a popover anchored there slides. */
    let rect = NSRect(x: max(0, button.bounds.width - 22), y: 0, width: 22, height: button.bounds.height)
    popover.show(relativeTo: rect, of: button, preferredEdge: .minY)
    popover.contentViewController?.view.window?.makeKey()
  }

  func closePopover() {
    popover.performClose(nil)
    fallback?.orderOut(nil)
  }

  private var fallback: NSPanel?

  private func showPanelWindow() {
    if fallback == nil {
      /* the window follows the panel's own size; preferredContentSize is
         for popovers, and in a window it feeds back into a layout loop */
      let host = NSHostingController(rootView: AnyView(PanelRoot().environment(model)))
      host.sizingOptions = [.intrinsicContentSize]
      let p = NSPanel(contentViewController: host)
      p.styleMask = [.titled, .closable, .fullSizeContentView, .nonactivatingPanel]
      p.titlebarAppearsTransparent = true
      p.titleVisibility = .hidden
      p.isMovableByWindowBackground = true
      p.level = .floating
      p.isReleasedWhenClosed = false
      p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
      p.title = "Involets"
      p.standardWindowButton(.miniaturizeButton)?.isHidden = true
      p.standardWindowButton(.zoomButton)?.isHidden = true
      fallback = p
    }
    guard let p = fallback else { return }
    if let screen = NSScreen.main {
      let v = screen.visibleFrame
      p.layoutIfNeeded()
      p.setFrameTopLeftPoint(NSPoint(x: v.maxX - p.frame.width - 12, y: v.maxY - 8))
    }
    p.makeKeyAndOrderFront(nil)
  }

  /* where the status item is, for the self test */
  var statusDescription: String {
    guard let b = statusItem?.button, let w = b.window else { return "no button window" }
    return "item at \(Int(w.frame.minX)),\(Int(w.frame.minY)) \(Int(w.frame.width))×\(Int(w.frame.height)), visible \(w.isVisible), screen \(w.screen != nil), shown \(popover.isShown)"
  }

  /* the panel's window while it is open (the self test reads it) */
  var panelWindow: NSWindow? {
    if popover.isShown { return popover.contentViewController?.view.window }
    return fallback?.isVisible == true ? fallback : nil
  }

  /* Kept open: dragged off the bar, the popover becomes a small window of
     its own that stays while you work (the old app's pin). */
  func popoverShouldDetach(_ popover: NSPopover) -> Bool { true }

  func popoverDidClose(_ notification: Notification) {
    model.panelSheet = nil
  }

  /* The running time beside the mark, ticking on the minute from the
     clock's own anchor rather than waiting for the account. */
  private func observeBadge() {
    withObservationTracking {
      _ = model.timer.snapshot.running?.id
      _ = model.timer.snapshot.running?.startedAt
      _ = model.phase
      _ = Updater.shared.required
      _ = MacPrefs.shared.showTime
    } onChange: { [weak self] in
      Task { @MainActor in
        self?.paintBadge()
        self?.observeBadge()
      }
    }
  }

  func paintBadge() {
    guard let button = statusItem?.button else { return }
    let clock = RunningClock(model.timer.snapshot)
    var text = ""
    if let clock, MacPrefs.shared.showTime { text = hm(clock.minutes(at: Date())) }
    if Updater.shared.required { text = text.isEmpty ? "Update" : text + " · Update" }
    if clock != nil {
      let img = NSImage(systemSymbolName: "play.fill", accessibilityDescription: "Tracking")?
        .withSymbolConfiguration(.init(pointSize: 11, weight: .semibold))
      img?.isTemplate = true
      button.image = img
    } else {
      button.image = Self.mark
    }
    button.imagePosition = .imageLeading
    button.attributedTitle = NSAttributedString(string: text.isEmpty ? "" : " " + text, attributes: [
      .font: NSFont.monospacedDigitSystemFont(ofSize: NSFont.systemFontSize(for: .small), weight: .medium),
    ])
    button.toolTip = Updater.shared.required ? "Involets needs an update to keep working"
      : (clock.map { "Tracking " + $0.project } ?? "Involets")
    button.setAccessibilityValue(clock.map { "Tracking \($0.project), " + hm($0.minutes(at: Date())) } ?? "Not tracking")

    badgeTimer?.invalidate()
    if let clock {
      /* the next minute boundary of the clock, plus a little */
      let elapsed = Date().timeIntervalSince(clock.anchor)
      let wait = 60 - elapsed.truncatingRemainder(dividingBy: 60) + 0.05
      let t = Timer(timeInterval: wait, repeats: false) { [weak self] _ in
        MainActor.assumeIsolated { self?.paintBadge() }
      }
      t.tolerance = 0.5
      RunLoop.main.add(t, forMode: .common)
      badgeTimer = t
    }
  }

  /* The bar's mark: a template, so macOS tints it for a light or dark bar. */
  static let mark: NSImage? = {
    guard let url = Bundle.main.url(forResource: "menubar-icon", withExtension: "svg"),
          let img = NSImage(contentsOf: url) else {
      let fallback = NSImage(systemSymbolName: "clock", accessibilityDescription: "Involets")
      fallback?.isTemplate = true
      return fallback
    }
    let h: CGFloat = 16.2
    img.size = NSSize(width: img.size.width * h / max(1, img.size.height), height: h)
    img.isTemplate = true
    return img
  }()

  // MARK: - the right-click menu

  /* Today's projects with a tick on the running one: choosing it stops,
     choosing another switches. Then the desk, Settings and Quit. */
  func showMenu() {
    statusItem.menu = quickMenu()
    statusItem.button?.performClick(nil)
    statusItem.menu = nil
  }

  /* what the right-click menu says, for the self test */
  func quickMenuTitles() -> [String] { quickMenu().items.filter { !$0.isSeparatorItem }.map(\.title) }

  private func quickMenu() -> NSMenu {
    let menu = NSMenu()
    menu.autoenablesItems = false
    let snap = model.timer.snapshot
    let running = snap.running?.project
    if model.phase == .ready {
      let list = Array(snap.startable.filter(\.tracksTime).prefix(6))
      if list.isEmpty {
        let none = NSMenuItem(title: "Nothing to start yet", action: nil, keyEquivalent: "")
        none.isEnabled = false
        menu.addItem(none)
      }
      for p in list {
        let item = NSMenuItem(title: p.name, action: #selector(pick(_:)), keyEquivalent: "")
        item.target = self
        item.representedObject = p.id
        item.state = p.id == running ? .on : .off
        item.toolTip = p.id == running ? "Stop the timer" : (p.client.isEmpty ? nil : p.client)
        item.image = Self.dot(Tint.of(p.tint).edge)
        menu.addItem(item)
      }
      if snap.running != nil {
        let stop = NSMenuItem(title: "Stop the Timer", action: #selector(stopTimer), keyEquivalent: "")
        stop.target = self
        menu.addItem(.separator())
        menu.addItem(stop)
      }
      menu.addItem(.separator())
    }
    if model.phase == .signedOut {
      let sign = NSMenuItem(title: "Connect This Mac…", action: #selector(connect), keyEquivalent: "")
      sign.target = self
      menu.addItem(sign)
    }
    let open = NSMenuItem(title: "Open Your Desk", action: #selector(openDesk), keyEquivalent: "")
    open.target = self
    menu.addItem(open)
    let settings = NSMenuItem(title: "Settings…", action: #selector(openSettings), keyEquivalent: ",")
    settings.target = self
    menu.addItem(settings)
    menu.addItem(.separator())
    let version = NSMenuItem(title: "Version " + Version.current, action: nil, keyEquivalent: "")
    version.isEnabled = false
    menu.addItem(version)
    if Updater.shared.available || Updater.shared.required {
      let up = NSMenuItem(title: "Update Involets…", action: #selector(update), keyEquivalent: "")
      up.target = self
      menu.addItem(up)
    }
    menu.addItem(NSMenuItem(title: "Quit Involets", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))
    return menu
  }

  private static func dot(_ color: Color) -> NSImage {
    let img = NSImage(size: NSSize(width: 10, height: 10), flipped: false) { r in
      NSColor(color).setFill()
      NSBezierPath(ovalIn: r.insetBy(dx: 1, dy: 1)).fill()
      NSColor.labelColor.withAlphaComponent(0.25).setStroke()
      NSBezierPath(ovalIn: r.insetBy(dx: 1, dy: 1)).stroke()
      return true
    }
    return img
  }

  @objc private func pick(_ sender: NSMenuItem) {
    guard let id = sender.representedObject as? String else { return }
    let snap = model.timer.snapshot
    if snap.running?.project == id { model.stop(); return }
    /* carry on today's entry for it, as the panel's row would */
    let last = snap.entries.last { $0.project == id && $0.day == snap.today }
    model.start(id, description: last?.description ?? "", entry: last?.id)
  }

  @objc private func stopTimer() { model.stop() }
  @objc private func openDesk() { NSWorkspace.shared.open(Client.siteURL("/app")) }
  @objc private func connect() { model.connectFromDesk() }

  func confirmSignOut() {
    closePopover()
    NSApp.activate()
    let alert = NSAlert()
    alert.messageText = "Sign out of this Mac?"
    alert.informativeText = "This Mac stops showing your timer. You stay signed in on your desk and your other devices."
    alert.addButton(withTitle: "Sign Out")
    alert.addButton(withTitle: "Cancel")
    guard alert.runModal() == .alertFirstButtonReturn else { return }
    Task { await model.signOut(); paintBadge() }
  }
  @objc private func openSettings() { WindowOpener.openSettings() }
  @objc private func update() { Updater.shared.install() }
}

/* Settings, opened from AppKit (the status item, its menu, the panel) with
   the action SwiftUI hands to the app's commands. */
enum WindowOpener {
  nonisolated(unsafe) static var openSettingsAction: OpenSettingsAction?

  static func openSettings() {
    AppDelegate.shared?.closePopover()
    NSApp.activate()
    openSettingsAction?()
  }
}

/* The Dock icon: off by default (a menu bar app), turned on in Settings;
   the activation policy changes at once, no restart. */
enum DockPresence {
  static func apply() {
    NSApp.setActivationPolicy(MacPrefs.shared.showInDock ? .regular : .accessory)
  }
}
