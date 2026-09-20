import AppKit
import WebKit

/* The app itself: one status item, one popover, and the two web views behind
   them — the panel you can see and the worker you cannot. */
final class AppDelegate: NSObject, NSApplicationDelegate {
  private var statusItem: NSStatusItem!
  /* Loaded once. setBadge runs every minute while a timer is going, and
     re-reading an SVG off disk sixty times an hour to draw the same 18
     points is sixty times more than once. */
  private lazy var mark = Self.markImage()
  private lazy var playing = Self.playImage()
  private let popover = NSPopover()
  private var worker: Worker!
  private var panel: PanelController!
  private var monitor: Any?
  private var settings: SettingsWindowController?
  /* What the bar was last told, so the menu-bar setting can be applied to a
     timer that is already running rather than at the next tick. */
  private var badgeText = ""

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
      button.image = mark
      button.imagePosition = .imageLeading
      button.toolTip = "Involets"
      button.action = #selector(toggle(_:))
      button.target = self
      button.sendAction(on: [.leftMouseUp, .rightMouseUp])
    }

    Hotkey.shared.onPress = { [weak self] in self?.worker.toggleTimer() }
    Hotkey.shared.enable()

    /* --self-test opens and closes the panel on its own a moment after
       launch, says what happened, and quits. It exists because the first
       build of this crashed on the first click and the person who wrote it
       cannot see a menu bar to click: a build can be checked end to end from
       a terminal, without anybody's hands.

       It PRINTS, and it EXITS. The first version did neither -- it left its
       findings in a file and then sat there holding the terminal, which is
       fine for something reading the file afterwards and useless to a person
       who just ran a command and got a blinking cursor. */
    if CommandLine.arguments.contains("--self-test") { runSelfTest() }

    /* --shot-settings <file> does the same for the settings window, which is
       drawn by AppKit rather than by a web view and so is cached out of its
       own view rather than photographed off the screen -- no permission to
       record anything, and it works whatever is in front. */
    if let i = CommandLine.arguments.firstIndex(of: "--shot-settings"), i + 1 < CommandLine.arguments.count {
      let path = CommandLine.arguments[i + 1]
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
        self?.showSettings()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
          guard let view = self?.settings?.window?.contentView else {
            print("could not draw the settings window"); exit(1)
          }
          /* Through the PDF drawing path, not cacheDisplay: caching a
             layer-backed hierarchy brings back the controls and leaves every
             word out of them, which is a picture that lies. */
          let size = view.bounds.size
          guard let drawn = NSImage(data: view.dataWithPDF(inside: view.bounds)) else {
            print("could not draw the settings window"); exit(1)
          }
          let sheet = NSImage(size: size)
          sheet.lockFocus()
          NSColor.windowBackgroundColor.setFill()
          NSBezierPath.fill(NSRect(origin: .zero, size: size))
          drawn.draw(in: NSRect(origin: .zero, size: size))
          sheet.unlockFocus()
          guard
            let tiff = sheet.tiffRepresentation,
            let flat = NSBitmapImageRep(data: tiff),
            let png = flat.representation(using: .png, properties: [:]),
            (try? png.write(to: URL(fileURLWithPath: path))) != nil
          else { print("could not write " + path); exit(1) }
          print("wrote " + path)
          exit(0)
        }
      }
    }

    /* --shot <file> writes a PNG of the panel and quits: the picture a person
       would take, for somebody who cannot see the screen. */
    if let i = CommandLine.arguments.firstIndex(of: "--shot"), i + 1 < CommandLine.arguments.count {
      let path = CommandLine.arguments[i + 1]
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
        guard let self = self, let button = self.statusItem.button else { exit(1) }
        /* Opened first: a web view that is in no window has nothing to be
           photographed, and the picture would come back empty or not at all. */
        self.open(from: button)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
          self.panel.writeSnapshot(to: path) { ok in
            self.popover.performClose(nil)
            print(ok ? "wrote " + path : "could not write " + path)
            exit(ok ? 0 : 1)
          }
        }
      }
    }
  }

  private func runSelfTest() {
    print("Involets — self test")
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
      guard let self = self, let button = self.statusItem.button else {
        print("  ✗ no status item — the menu bar item was never created")
        exit(1)
      }
      self.open(from: button)
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
        let shown = self.popover.isShown
        /* The picture is taken before the popover closes -- see --shot. */
        self.panel.iconIsDrawn { iconDrawn, iconDetail in
        self.popover.performClose(nil)

        let saved = self.worker.store.get(nil)
        let panelLoaded = saved["panelReadyAt"] != nil
        let workerAlive = saved.index(forKey: "running") != nil
        let connect = Site.connectURL.absoluteString
        let rewritten = Bridge.connectTarget(for: URL(string: "https://www.involets.com/connect?ext=involets.macos")!).absoluteString
        let connectOK = rewritten.contains("target=mac") && rewritten.contains("nonce=")

        func line(_ ok: Bool, _ label: String, _ detail: String = "") {
          print("  \(ok ? "✓" : "✗") \(label)\(detail.isEmpty ? "" : " — " + detail)")
        }
        line(workerAlive, "worker", "background.js ran and reached storage")
        line(panelLoaded, "panel", "the view was built and popup.html loaded")
        /* A popover that does not open says nothing about why. The two
           reasons it can fail are worth telling apart: an item that never got
           into the bar (a full menu bar drops the newest one) has no window
           to anchor to, and everything else is the popover itself. */
        let anchored = self.statusItem.button?.window != nil
        let visible = (self.statusItem.button?.window?.frame.width ?? 0) > 0 && self.statusItem.isVisible
        line(shown, "popover", shown ? "opened by the same path a click takes"
             : (!anchored ? "the menu bar item has no window to open from"
                : (!visible ? "the menu bar item is not on screen — the bar may be full" : "the popover refused to open")))
        line(connectOK, "connect", rewritten.replacingOccurrences(of: "https://www.involets.com", with: ""))

        /* Both states of the bar, driven the way the worker drives them. */
        self.setBadge("2:17")
        let whileRunning = self.badgeDescription
        self.setBadge("")
        let whileStopped = self.badgeDescription
        line(whileRunning == "play + 2:17" && whileStopped == "mark, no time",
             "menu bar", "running shows " + whileRunning + ", stopped shows " + whileStopped)
        /* Not a tick: whether you have connected this Mac yet is a fact about
           you, not a verdict on the build, and a ✓ beside "not yet" reads as
           a pass for something that has not happened. */
        print("  · session — " + (saved["session"] != nil ? "connected" : "not yet; use “Connect this Mac…” in the menu bar item"))

        /* Written down as well as printed: the file is still what a script
           reads, and the connect URL minted above is the one it reports. */
        self.worker.store.set(["selfTest": [
          "openedAt": Date().timeIntervalSince1970 * 1000,
          "popoverShown": shown,
          "connectURL": connect,
          "rewrites": rewritten,
        ]])

        /* And what the panel is SHOWING, which is the only check that would
           have caught a panel drawn before the Mac was connected. */
        let connected = saved["session"] != nil
        self.panel.visibleText { text in
          let asksToSignIn = text.contains("Sign in to track time")
          let showsWork = text.contains("THIS WEEK") || text.contains("Add time")
          let panelAgrees = connected ? (!asksToSignIn && showsWork) : asksToSignIn
          line(panelAgrees, "panel says",
               connected
                 ? (panelAgrees ? "your week, not a sign-in screen" : "STILL asking you to sign in, with a session in storage")
                 : "sign in — which is right, nothing is connected")

          /* And whether it reached the account at all. The panel draws an
             Offline strip when the worker's request failed, which is what a
             file:// document's fetch does to a cross-origin API -- green
             everywhere else and useless on screen. Only meaningful once
             there is a session to fetch with. */
          let offline = text.contains("Offline") || text.contains("sent the moment you are back")
          if connected {
            line(!offline, "reaches the account",
                 offline ? "NO — the panel is showing Offline" : "yes, the week came back from the API")
          }

          /* And what it LOOKS like. Everything above this line passed while
             every icon in the panel was a blank shape: the document said
             "play", the mask behind it had been refused, and no amount of
             reading the words would ever have said so. */
          line(iconDrawn, "icons", iconDetail)

          /* The settings window, built and shown by the same call the menu
             makes. It is all programmatic AppKit, so the way it fails is the
             way the panel first failed: not visibly wrong, but not there. */
          self.showSettings()
          let settingsHeight = self.settings?.window?.contentView?.fittingSize.height ?? 0
          self.settings?.close()
          line(settingsHeight > 200, "settings",
               settingsHeight > 200 ? "the window builds and reads this Mac" : "the window did not build")

          let ok = workerAlive && panelLoaded && shown && connectOK && panelAgrees && iconDrawn
            && settingsHeight > 200 && !(connected && offline)
          print(ok ? "All good." : "Something is wrong — see the ✗ above.")
          exit(ok ? 0 : 1)
        }
        }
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
    let prefs = NSMenuItem(title: "Settings…", action: #selector(showSettings), keyEquivalent: ",")
    prefs.target = self
    appMenu.addItem(prefs)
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

  /* A running clock, the way a Mac shows one.
   *
   * Stopped, the bar carries the mark and nothing else. Running, it carries a
   * play triangle and the elapsed time -- which is what every timer in a menu
   * bar looks like, and what can be read from across the desk without
   * clicking anything.
   *
   * The triangle REPLACES the mark rather than joining it. Three things in
   * one menu bar item is an item nobody has room for, and the one dropped is
   * the one you can identify by its neighbours anyway. The tooltip still says
   * Involets.
   *
   * The figure is the extension's, unchanged: "45m" under an hour and "2:17"
   * over it. That is what the toolbar badge says in Chrome and what the desk
   * writes beside an entry; a third way of writing a duration would be one
   * too many. Monospaced digits, or the item resizes on every tick and the
   * whole right end of the bar shuffles sideways. */
  private func setBadge(_ text: String) {
    badgeText = text
    applyBadge()
  }

  /* Applied separately from being told, so that turning the setting off puts
     the bar right immediately rather than at the next minute's tick. */
  private func applyBadge() {
    guard let button = statusItem.button else { return }
    let text = MenuBarTime.isOn ? badgeText : ""
    if text.isEmpty {
      button.image = mark
      button.title = ""
      return
    }
    button.image = playing
    button.attributedTitle = NSAttributedString(
      string: " " + text,
      attributes: [
        .font: NSFont.monospacedDigitSystemFont(ofSize: NSFont.systemFontSize(for: .small), weight: .medium),
      ]
    )
  }

  /* The triangle, from the system's own set so it sits on the same baseline
     and carries the same weight as every other glyph up there. */
  private static func playImage() -> NSImage {
    let config = NSImage.SymbolConfiguration(pointSize: 11, weight: .semibold)
    let image = NSImage(systemSymbolName: "play.fill", accessibilityDescription: "Tracking")?
      .withSymbolConfiguration(config)
    image?.isTemplate = true
    return image ?? markImage()
  }

  /* Both states in words, so the self test can say which one the bar is in
     without anybody having to look at it. */
  private var badgeDescription: String {
    guard let button = statusItem?.button else { return "no status item" }
    let title = button.title.trimmingCharacters(in: .whitespaces)
    return title.isEmpty ? "mark, no time" : "play + " + title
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
    /* Activated FIRST, then shown. A transient popover closes on the next
       event outside it, and the activation is such an event: opening and then
       activating is a race that this app won in a build folder and lost from
       /Applications, where the Dock has an icon to bring forward. Which way
       round it happens to land is not something to leave to the machine. */
    NSApp.activate(ignoringOtherApps: true)
    popover.show(relativeTo: anchor.bounds, of: anchor, preferredEdge: .minY)
    /* A popover in an accessory app does not take key focus on its own, so a
       field inside it could not be typed into. */
    popover.contentViewController?.view.window?.makeKey()
  }

  /* Right-click is the Mac's answer to a settings screen in a panel this
     small: the things that are about the APP rather than about your time. */
  private func showMenu() {
    let menu = NSMenu()

    let open = NSMenuItem(title: "Open Involets", action: #selector(openSite), keyEquivalent: "")
    open.target = self
    menu.addItem(open)

    /* Only while there is nothing to disconnect. Once this Mac is connected,
       connecting again is a settings matter and lives with its opposite. */
    if worker.store.get(["session"])["session"] == nil {
      let reconnect = NSMenuItem(title: "Connect this Mac…", action: #selector(connect), keyEquivalent: "")
      reconnect.target = self
      menu.addItem(reconnect)
    }

    let prefs = NSMenuItem(title: "Settings…", action: #selector(showSettings), keyEquivalent: ",")
    prefs.target = self
    menu.addItem(prefs)

    menu.addItem(.separator())
    let quit = NSMenuItem(title: "Quit Involets", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    menu.addItem(quit)

    statusItem.menu = menu
    statusItem.button?.performClick(nil)
    /* Handed back immediately, or the left click would open the menu too. */
    statusItem.menu = nil
  }

  @objc private func openSite() { NSWorkspace.shared.open(Site.url) }

  /* Built once and kept: the window remembers where it was put, and reads
     everything afresh each time it is shown. */
  @objc private func showSettings() {
    if settings == nil {
      settings = SettingsWindowController(
        store: worker.store,
        onConnect: { [weak self] in self?.connect() },
        onDisconnect: { [weak self] done in
          /* The same message the popup sends in Chrome, to the same worker,
             which is what clears the session, the queue and the badge. */
          self?.worker.deliver(["type": "disconnect"]) { _ in
            DispatchQueue.main.async {
              self?.setBadge("")
              self?.panel.refresh()
              done()
            }
          }
        },
        onMenuBarChange: { [weak self] in self?.applyBadge() }
      )
    }
    settings?.present()
  }
  @objc private func connect() { NSWorkspace.shared.open(Site.connectURL) }

  /* The handoff from the site comes back as involets://connect?…, which is
     this app's half of what externally_connectable does for the extension. */
  func application(_ app: NSApplication, open urls: [URL]) {
    for url in urls where url.scheme == "involets" {
      worker.adopt(url: url)
      popover.performClose(nil)
      /* The session has just arrived, so whatever the panel is holding was
         drawn before it existed. Give it a moment to reach storage, then let
         the panel ask again -- the next open would do it anyway, but being
         connected is exactly the moment to be sure. */
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in self?.panel.refresh() }
    }
  }
}
