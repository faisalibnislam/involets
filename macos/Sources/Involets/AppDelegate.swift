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

    /* Menu bar and Dock unless the person has said otherwise -- see
       DockPresence. The main menu goes in either way: without one, an app
       with a Dock icon has no ⌘Q and no Edit menu, so the panel's own fields
       would not take ⌘C or ⌘V. */
    buildMainMenu()
    DockPresence.apply()

    panel = PanelController(worker: worker, store: worker.store)
    panel.onOpenedTab = { [weak self] in self?.popover.performClose(nil) }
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
        /* The connect URL goes in the breadcrumb too: it is the one thing
           that cannot be checked by clicking without sending a browser
           somewhere, and it is what the panel's Connect button now rewrites
           to. */
        self.worker.store.set(["selfTest": [
          "openedAt": Date().timeIntervalSince1970 * 1000,
          "popoverShown": shown,
          "connectURL": Site.connectURL.absoluteString,
          "rewrites": Bridge.connectTarget(for: URL(string: "https://www.involets.com/connect?ext=involets.macos")!).absoluteString,
        ]])
      }
    }
  }

  /* Small, and every item of it earns its place: Involets for the app menu
     macOS insists on, and Edit so that ⌘A, ⌘C, ⌘V and ⌘Z reach the fields
     inside the panel -- those are menu commands on a Mac, and a text field in
     an app with no Edit menu simply does not answer them. */
  private func buildMainMenu() {
    let main = NSMenu()

    let appItem = NSMenuItem()
    let appMenu = NSMenu()
    appMenu.addItem(withTitle: "About Involets", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    appMenu.addItem(.separator())
    let hide = NSMenuItem(title: "Hide Involets", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    appMenu.addItem(hide)
    appMenu.addItem(.separator())
    appMenu.addItem(withTitle: "Quit Involets", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    appItem.submenu = appMenu
    main.addItem(appItem)

    let editItem = NSMenuItem()
    let edit = NSMenu(title: "Edit")
    edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
    edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
    edit.addItem(.separator())
    edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    editItem.submenu = edit
    main.addItem(editItem)

    NSApp.mainMenu = main
  }

  /* Clicking the Dock icon opens the panel, because on a Mac clicking an
     app's icon shows you the app, and this app is the panel. */
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !popover.isShown, let button = statusItem?.button { open(from: button) }
    return true
  }

  /* The mark, from the drawing rather than from a guess at it.
   *
   * NSImage reads SVG, so the file goes into the bundle as it was drawn and
   * is asked for whatever size the bar turns out to be: sharp on a Retina
   * display and sharp on one that is not, with no set of PNGs to keep.
   *
   * isTemplate is what makes it behave: macOS then ignores the colours in it
   * entirely and re-tints the silhouette to match the bar, so it is black on
   * a light menu bar, white on a dark one, and white again when the item is
   * held open. A non-template image is the one that looks wrong half the day.
   *
   * 18pt tall, which is what fits the 22pt bar with the air Apple leaves
   * around its own. */
  private static func markImage() -> NSImage {
    let fallback = NSImage(size: NSSize(width: 18, height: 18))
    guard
      let url = Bundle.main.url(forResource: "menubar-icon", withExtension: "svg", subdirectory: "Resources"),
      let image = NSImage(contentsOf: url)
    else { return fallback }
    let side: CGFloat = 18
    let aspect = image.size.height > 0 ? image.size.width / image.size.height : 1
    image.size = NSSize(width: side * aspect, height: side)
    image.isTemplate = true
    return image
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

    let dock = NSMenuItem(title: "Show in Dock", action: #selector(toggleDock), keyEquivalent: "")
    dock.target = self
    dock.state = DockPresence.isOn ? .on : .off
    menu.addItem(dock)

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

  @objc private func toggleDock() { DockPresence.set(!DockPresence.isOn) }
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
