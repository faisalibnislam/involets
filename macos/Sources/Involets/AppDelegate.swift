import AppKit
import WebKit

/* The app itself: one status item, one popover, and the two web views behind
   them — the panel you can see and the worker you cannot. */
final class AppDelegate: NSObject, NSApplicationDelegate {
  private var statusItem: NSStatusItem!
  private let popover = NSPopover()
  private var worker: Worker!
  private var panel: PanelController!
  private var monitor: Any?

  func applicationDidFinishLaunching(_ note: Notification) {
    /* The worker first: the panel asks it what is true as soon as it opens,
       and a panel that opens onto an unanswered question shows a white
       rectangle for as long as the answer takes. */
    worker = Worker(onBadge: { [weak self] text in self?.setBadge(text) })
    worker.start()

    panel = PanelController(worker: worker, store: worker.store)
    panel.preload()
    popover.contentViewController = panel
    popover.behavior = .transient
    popover.animates = false

    statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    if let button = statusItem.button {
      button.image = Self.markImage()
      button.image?.isTemplate = true
      button.imagePosition = .imageLeading
      button.action = #selector(toggle(_:))
      button.target = self
      button.sendAction(on: [.leftMouseUp, .rightMouseUp])
    }

    Hotkey.shared.onPress = { [weak self] in self?.worker.toggleTimer() }
    Hotkey.shared.enable()

    /* --self-test opens and closes the panel on its own a moment after
       launch, and writes down that it survived. It exists because the first
       build of this crashed on the first click and the person who wrote it
       cannot see a menu bar to click: a build can now be checked from a
       terminal, end to end, without anybody's hands. */
    if CommandLine.arguments.contains("--self-test") { runSelfTest() }
  }

  private func runSelfTest() {
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
      guard let self = self, let button = self.statusItem.button else { return }
      self.open(from: button)
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
        let shown = self.popover.isShown
        self.popover.performClose(nil)
        self.worker.store.set(["selfTest": ["openedAt": Date().timeIntervalSince1970 * 1000, "popoverShown": shown]])
      }
    }
  }

  /* The mark, drawn rather than shipped as a PNG: a template image has to be
     a silhouette to tint correctly in a dark menu bar, and the wordmark's
     glyph is a simple enough shape to draw. */
  private static func markImage() -> NSImage {
    let size = NSSize(width: 15, height: 15)
    return NSImage(size: size, flipped: false) { rect in
      let c = NSPoint(x: rect.midX, y: rect.midY)
      let r: CGFloat = 5.4
      NSColor.black.setFill()
      /* six petals around a centre — the wordmark's flower, at menu bar size */
      for i in 0..<6 {
        let a = (Double(i) / 6.0) * 2 * .pi
        let p = NSPoint(x: c.x + cos(a) * r * 0.62, y: c.y + sin(a) * r * 0.62)
        NSBezierPath(ovalIn: NSRect(x: p.x - 2.0, y: p.y - 2.0, width: 4.0, height: 4.0)).fill()
      }
      NSBezierPath(ovalIn: NSRect(x: c.x - 1.7, y: c.y - 1.7, width: 3.4, height: 3.4)).fill()
      return true
    }
  }

  /* The running time sits beside the mark, which is where the extension puts
     it in the toolbar and where a Mac puts anything it wants you to be able
     to read without clicking. Monospaced digits, or the item resizes on every
     tick and the whole right end of the menu bar shuffles. */
  private func setBadge(_ text: String) {
    guard let button = statusItem.button else { return }
    if text.isEmpty {
      button.title = ""
      return
    }
    button.attributedTitle = NSAttributedString(
      string: " " + text,
      attributes: [
        .font: NSFont.monospacedDigitSystemFont(ofSize: NSFont.systemFontSize(for: .small), weight: .medium),
      ]
    )
  }

  @objc private func toggle(_ sender: NSStatusBarButton) {
    if NSApp.currentEvent?.type == .rightMouseUp {
      showMenu()
      return
    }
    if popover.isShown {
      popover.performClose(sender)
      return
    }
    open(from: sender)
  }

  private func open(from anchor: NSStatusBarButton) {
    panel.willOpen()
    popover.show(relativeTo: anchor.bounds, of: anchor, preferredEdge: .minY)
    /* A popover in an accessory app does not take key focus on its own, so a
       field inside it could not be typed into. */
    NSApp.activate(ignoringOtherApps: true)
    popover.contentViewController?.view.window?.makeKey()
  }

  /* Right-click is the Mac's answer to a settings screen in a panel this
     small: the things that are about the APP rather than about your time. */
  private func showMenu() {
    let menu = NSMenu()

    let login = NSMenuItem(title: "Open at login", action: #selector(toggleLogin), keyEquivalent: "")
    login.target = self
    login.state = LoginItem.isEnabled ? .on : .off
    menu.addItem(login)

    let hotkey = NSMenuItem(title: "Start/stop with ⌥⇧T", action: #selector(toggleHotkey), keyEquivalent: "")
    hotkey.target = self
    hotkey.state = Hotkey.shared.isEnabled ? .on : .off
    menu.addItem(hotkey)

    menu.addItem(.separator())

    let open = NSMenuItem(title: "Open Involets", action: #selector(openSite), keyEquivalent: "")
    open.target = self
    menu.addItem(open)

    let reconnect = NSMenuItem(title: "Connect this Mac…", action: #selector(connect), keyEquivalent: "")
    reconnect.target = self
    menu.addItem(reconnect)

    menu.addItem(.separator())
    let quit = NSMenuItem(title: "Quit Involets", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    menu.addItem(quit)

    statusItem.menu = menu
    statusItem.button?.performClick(nil)
    /* Handed back immediately, or the left click would open the menu too. */
    statusItem.menu = nil
  }

  @objc private func toggleLogin() { LoginItem.set(!LoginItem.isEnabled) }
  @objc private func toggleHotkey() { Hotkey.shared.set(!Hotkey.shared.isEnabled) }
  @objc private func openSite() { NSWorkspace.shared.open(Site.url) }
  @objc private func connect() { NSWorkspace.shared.open(Site.connectURL) }

  /* The handoff from the site comes back as involets://connect?…, which is
     this app's half of what externally_connectable does for the extension. */
  func application(_ app: NSApplication, open urls: [URL]) {
    for url in urls where url.scheme == "involets" {
      worker.adopt(url: url)
      popover.performClose(nil)
    }
  }
}
