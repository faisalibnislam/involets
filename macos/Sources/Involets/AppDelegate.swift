import AppKit
import Combine
import SwiftUI
import WebKit

/* The app itself: one status item, one popover, and the two web views behind
   them — the panel you can see and the worker you cannot. */
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuDelegate {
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
  /* The panel, when it has been kept open. See keepOpen(). */
  private var kept: NSWindow?
  /* What the bar was last told, so the menu-bar setting can be applied to a
     timer that is already running rather than at the next tick. */
  private var badgeText = ""

  func applicationDidFinishLaunching(_ note: Notification) {
    /* ONE AT A TIME.
     *
     * Two copies of this app sign you out between them. Each runs a worker
     * on the same session; Convex Auth rotates refresh tokens, so the second
     * one's refresh fails, and background.js reads a failed refresh as a
     * sign-in that has ended and clears it. The session is then gone for
     * both, and the only way back is to connect again.
     *
     * So the second copy hands over and leaves. --self-test and --shot are
     * copies too, and they say so rather than quietly taking the session
     * down with them; that is how this was found. */
    if let other = Self.alreadyRunning() {
      if Self.isDiagnostic {
        FileHandle.standardError.write(Data("Involets is already running (pid \(other.processIdentifier)). Quit it first, because two copies share one session and sign each other out.\n".utf8))
        exit(2)
      }
      other.activate(options: [.activateAllWindows])
      NSApp.terminate(nil)
      return
    }

    /* The worker first: the panel asks it what is true as soon as it opens,
       and a panel that opens onto an unanswered question shows a white
       rectangle for as long as the answer takes. */
    /* The worker's badge is the menu bar's text only until the panel knows
       what is running. After that the panel's own clock draws it (see
       PanelModel.tick), so the two cannot disagree; the worker's text is
       then a signal -- running where the panel thinks stopped, or the other
       way round, means something changed elsewhere, and the panel asks. */
    worker = Worker(onBadge: { [weak self] text in
      guard let self = self else { return }
      guard let model = self.panel?.model, model.knowsClock else { self.setBadge(text); return }
      if text.isEmpty == model.isRunning { model.refresh() }
    })
    worker.start()

    /* Menu bar and Dock unless the person has said otherwise -- see
       DockPresence. The main menu goes in either way: without one, an app
       with a Dock icon has no ⌘Q and no Edit menu, so the panel's own fields
       would not take ⌘C or ⌘V. */
    buildMainMenu()
    DockPresence.apply()

    panel = PanelController(worker: worker, store: worker.store)
    panel.model.onBadge = { [weak self] text in self?.setBadge(text) }
    panel.onPin = { [weak self] on in self?.keepOpen(on) }
    panel.isPinned = { [weak self] in self?.kept != nil }
    panel.onConnect = { [weak self] in self?.connect() }
    panel.onSettings = { [weak self] in self?.showSettings() }
    panel.onOpenApp = { [weak self] which in
      self?.popover.performClose(nil)
      NSWorkspace.shared.open(Site.app(which))
    }
    panel.preload()
    popover.contentViewController = panel
    /* Light, always: the panel is the extension's popup, which is white
       paper whatever the Mac is set to (Theme.swift). */
    popover.appearance = NSAppearance(named: .aqua)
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
    /* Whatever the panel's clock said while there was no item to say it on. */
    applyBadge()

    Hotkey.shared.onPress = { [weak self] in self?.worker.toggleTimer() }
    Hotkey.shared.enable()

    /* Updates from the website (Updater.swift). Not in a diagnostic run,
       which must not stop to ask anything. A version the website has moved
       past says so in the menu bar too. */
    Updater.shared.onRequiredChanged = { [weak self] _ in self?.applyBadge() }
    if !Self.isDiagnostic { Updater.shared.start() } else { MainActor.assumeIsolated { Updater.shared.quiet = true } }
    /* --shot --with-update: look at the feed first, so the picture shows the
       panel's update strip as the feed would have it. */
    if CommandLine.arguments.contains("--with-update") { MainActor.assumeIsolated { Updater.shared.check(manual: true) } }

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

    /* --install-update: check the feed and install whatever is newer without
       asking, printing each step. How the updater is tried end to end from a
       terminal, against a feed named with `defaults write … update.feed`. */
    if CommandLine.arguments.contains("--install-update") {
      MainActor.assumeIsolated {
        let updater = Updater.shared
        var watch: AnyCancellable?
        watch = updater.$phase.sink { phase in
          print("update: \(phase)  \(updater.statusLine)"); fflush(stdout)
          switch phase {
          case .available: DispatchQueue.main.async { updater.install() }
          case .upToDate, .failed: watch?.cancel(); DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { exit(0) }
          default: break
          }
        }
        updater.check(manual: true)
      }
    }

    /* --hold-settings [--dark]: the settings window, opened and held for ten
       seconds with its window number printed, so `screencapture -l` can take
       it exactly as it is drawn. The window is SwiftUI now, and the PDF path
       below draws SwiftUI without its materials, its switches' colours or
       the wordmark -- a picture of something else. */
    if CommandLine.arguments.contains("--hold-settings") {
      if CommandLine.arguments.contains("--dark") { NSApp.appearance = NSAppearance(named: .darkAqua) }
      if CommandLine.arguments.contains("--light") { NSApp.appearance = NSAppearance(named: .aqua) }
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
        self?.showSettings()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
          print("window " + String(self?.settings?.window?.windowNumber ?? 0))
          fflush(stdout)
          DispatchQueue.main.asyncAfter(deadline: .now() + 10) { exit(0) }
        }
      }
    }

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
      /* --shot --dark takes the same picture in the other appearance, which
         is the only way to look at both without asking somebody to change a
         system setting and press the button again. */
      if CommandLine.arguments.contains("--dark") {
        NSApp.appearance = NSAppearance(named: .darkAqua)
      } else if CommandLine.arguments.contains("--light") {
        NSApp.appearance = NSAppearance(named: .aqua)
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
        guard let self = self, let button = self.statusItem.button else { exit(1) }
        /* Opened first: a view that is in no window has not been laid out,
           and a view that has not been laid out has no size to draw. */
        self.open(from: button)
        /* --shot --sheet pictures the add-time sheet rather than the day.
           It is the only way to look at it at all: the sheet is reached by
           pressing the plus, and a picture taken from a script cannot press
           anything. Read the result knowing what ImageRenderer does NOT
           draw -- a TextField, a Toggle and a system DatePicker all come
           back as empty boxes -- so this answers the words, the wrap and
           the layout, and says nothing about those three. */
        if CommandLine.arguments.contains("--sheet") {
          /* On today, because that is where the plus is pressed from. A
             cached week left over from yesterday puts the panel on
             yesterday, and the sheet would then be pictured in its
             already-happened state rather than its ordinary one. */
          self.panel.model.select(PanelModel.localDay)
          let snap = self.panel.model.snapshot
          self.panel.model.sheet = PanelModel.Draft(
            entryID: nil,
            project: snap.trackable.first?.id,
            day: PanelModel.localDay
          )
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
          let scheme: ColorScheme? = CommandLine.arguments.contains("--dark") ? .dark
            : (CommandLine.arguments.contains("--light") ? .light : nil)
          let ok = self.panel.writeSnapshot(to: path, scheme: scheme)
          if CommandLine.arguments.contains("--sheet") {
            print("the sheet's real controls, which the picture cannot show:")
            for box in self.panel.controlBoxes() { print("  " + box) }
          }
          self.popover.performClose(nil)
          print(ok ? "wrote " + path : "could not write " + path)
          exit(ok ? 0 : 1)
        }
      }
    }
  }

  private static var isDiagnostic: Bool {
    let flags: Set<String> = ["--self-test", "--shot", "--shot-settings", "--hold-settings", "--install-update"]
    return CommandLine.arguments.contains { flags.contains($0) }
  }

  private static func alreadyRunning() -> NSRunningApplication? {
    guard let id = Bundle.main.bundleIdentifier else { return nil }
    let mine = ProcessInfo.processInfo.processIdentifier
    return NSRunningApplication.runningApplications(withBundleIdentifier: id)
      .first { $0.processIdentifier != mine }
  }

  private func runSelfTest() {
    print("Involets self test")
    DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
      guard let self = self, let button = self.statusItem.button else {
        print("  ✗ no status item: the menu bar item was never created")
        exit(1)
      }
      self.open(from: button)
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
        /* Tried twice, and it says which attempt worked.
         *
         * This has failed four times, every one of them on the first run
         * after the bundle was replaced -- Launch Services is still making
         * up its mind about a freshly copied app, and the activation the
         * popover needs does not land. It has never failed on a second
         * attempt, and a panel that opens on the second press is a
         * different fault from one that never opens, so the test stopped
         * calling them the same thing. */
        var shown = self.popover.isShown
        var secondTry = false
        if !shown {
          secondTry = true
          self.popover.performClose(nil)
          self.open(from: button)
          Thread.sleep(forTimeInterval: 0.6)
          shown = self.popover.isShown
        }
        self.popover.performClose(nil)

        let saved = self.worker.store.get(nil)
        let panelLoaded = saved["panelReadyAt"] != nil
        let workerAlive = saved.index(forKey: "running") != nil
        let connected = saved["session"] != nil
        let connect = Site.connectURL.absoluteString
        let rewritten = Bridge.connectTarget(for: URL(string: "https://www.involets.com/connect?ext=involets.macos")!).absoluteString
        let connectOK = rewritten.contains("target=mac") && rewritten.contains("nonce=")

        /* The failures are collected as well as printed, so the LAST line
           says which ones they were. Twice now a run has failed in a
           terminal that was showing the last two lines of it, and "something
           is wrong" with the ✗ scrolled off the top is a report of nothing. */
        var failed: [String] = []
        func line(_ ok: Bool, _ label: String, _ detail: String = "") {
          if !ok { failed.append(label) }
          print("  \(ok ? "✓" : "✗") \(label)\(detail.isEmpty ? "" : ": " + detail)")
        }

        line(workerAlive, "worker", "background.js ran and reached storage")
        line(panelLoaded, "panel", "the view was built and drew itself")
        /* A popover that does not open says nothing about why. The two
           reasons it can fail are worth telling apart: an item that never got
           into the bar (a full menu bar drops the newest one) has no window
           to anchor to, and everything else is the popover itself. */
        let anchored = self.statusItem.button?.window != nil
        let visible = (self.statusItem.button?.window?.frame.width ?? 0) > 0 && self.statusItem.isVisible
        line(shown, "popover", shown
             ? (secondTry ? "opened on the second attempt (the first was refused, which a fresh copy does)" : "opened by the same path a click takes")
             : (!anchored ? "the menu bar item has no window to open from"
                : (!visible ? "the menu bar item is not on screen (the bar may be full)" : "refused twice, so the popover will not open")))
        line(connectOK, "connect", rewritten.replacingOccurrences(of: "https://www.involets.com", with: ""))

        /* Both states of the bar, driven the way the worker drives them. */
        self.setBadge("2:17")
        let whileRunning = self.badgeDescription
        self.setBadge("")
        let whileStopped = self.badgeDescription
        /* and give the bar back to the panel's clock */
        self.panel.model.redrawBadge()
        line(whileRunning == "play + 2:17" && whileStopped == "mark, no time",
             "menu bar", "running shows " + whileRunning + ", stopped shows " + whileStopped)

        /* Not a tick: whether you have connected this Mac yet is a fact about
           you, not a verdict on the build, and a ✓ beside "not yet" reads as
           a pass for something that has not happened. */
        print("  · session: " + (connected ? "connected" : "not yet; use “Connect this Mac…” in the menu bar item"))

        /* Written down as well as printed: the file is still what a script
           reads, and the connect URL minted above is the one it reports. */
        self.worker.store.set(["selfTest": [
          "openedAt": Date().timeIntervalSince1970 * 1000,
          "popoverShown": shown,
          "connectURL": connect,
          "rewrites": rewritten,
        ]])

        /* WHAT THE PANEL IS SHOWING, which is the check that has caught more
           than all the others put together: a panel asking you to sign in
           with a session in storage, a panel showing Offline on a working
           connection, a panel of blank shapes where the icons belonged. The
           panel can simply be asked now -- it is the app's own view, and it
           knows what is on it. */
        let says = self.panel.describe()
        let panelAgrees = connected ? self.panel.isReady : !self.panel.isReady
        line(panelAgrees, "panel says", says)

        if connected {
          line(!self.panel.isOffline, "reaches the account",
               self.panel.isOffline ? "NO, the panel is showing Offline" : "yes, the week came back from the API")

          /* ONE CLOCK: with something running, the bar must say exactly
             what the panel says -- same minutes, same moment. */
          let model = self.panel.model
          if model.isRunning, let run = model.snapshot.running ?? model.snapshot.liveEntry.map({ Snapshot.Running(id: $0.id, project: $0.project, description: $0.description, minutes: $0.minutes, startedAt: nil) }) {
            let panelSays = PanelModel.badgeText(run.minutes)
            line(self.badgeText == panelSays, "one clock",
                 self.badgeText == panelSays
                   ? "menu bar and panel both say " + panelSays
                   : "menu bar says \(self.badgeText.isEmpty ? "nothing" : self.badgeText), panel says " + panelSays)
          } else {
            print("  · one clock: nothing running to compare")
          }
        }

        /* And what it LOOKS like: drawn, measured and not empty. Everything
           above this line once passed while every icon in the panel was a
           blank shape. */
        let picture = self.panel.snapshot()
        let drew = (picture?.size.height ?? 0) > 120 && (picture?.size.width ?? 0) > 300
        line(drew, "draws", drew
             ? "\(Int(picture?.size.width ?? 0))×\(Int(picture?.size.height ?? 0)) points of panel"
             : "the panel measured as empty")

        /* How long it took to have anything on it. The panel used to wait
           for a whole snapshot -- one to three seconds of nothing, on every
           open -- because it stopped painting from the worker's cache when
           it stopped being popup.js. */
        /* Only meaningful once there is a week to paint: a Mac that has
           never connected has nothing cached and nothing to be quick about. */
        let painted = self.panel.model.paintedIn ?? 99999
        if connected {
          line(painted < 400, "opens in", String(format: "%.0f ms", painted)
               + (painted < 400 ? ", painted from the cache, not the network" : ", WAITING ON THE NETWORK"))
        }

        /* THE PANEL MUST NOT MOVE WHEN THE BAR ITEM GROWS. Starting a timer
           widens the item -- it gains a play triangle and a clock -- and a
           popover anchored to the middle of something getting wider slides
           sideways as it does. Items pack from the right, so the anchor is
           measured from the trailing edge and the distance must not change
           between a bare mark and a running clock. */
        let idle = Self.anchorRect(for: NSRect(x: 0, y: 0, width: 24, height: 22))
        let ticking = Self.anchorRect(for: NSRect(x: 0, y: 0, width: 74, height: 22))
        let idleOffset = 24 - idle.midX
        let tickingOffset = 74 - ticking.midX
        line(abs(idleOffset - tickingOffset) < 0.5, "panel stays put",
             abs(idleOffset - tickingOffset) < 0.5
               ? "anchored \(Int(idleOffset))pt from the item's trailing edge, whatever its width"
               : "the anchor moves \(Int(abs(idleOffset - tickingOffset)))pt when the clock appears")
        let stays = abs(idleOffset - tickingOffset) < 0.5

        /* How long a whole draw of the panel takes. It was formatting dates
           while it drew -- twenty-one DateFormatters per frame in the week
           strip alone, and one font lookup per piece of text -- which is
           what "laggy" was made of. */
        let drawStart = Date()
        for _ in 0..<5 { _ = self.panel.snapshot() }
        let perDraw = Date().timeIntervalSince(drawStart) * 1000 / 5
        line(perDraw < 120, "draws in", String(format: "%.0f ms a frame", perDraw))

        /* And what a screen reader would find on it. The picture cannot
           show a text field -- the renderer draws a placeholder for one --
           and this is also the check on a claim the native panel makes that
           the web one could not: that its controls are real controls. */
        let controls = self.panel.controls()
        let wanted = connected ? 3 : 2
        line(controls.count >= wanted, "controls",
             controls.isEmpty ? "nothing a screen reader could find"
               : "\(controls.count): " + controls.prefix(3).joined(separator: ", "))

        /* What the menu bar item offers without the panel being opened at
           all. It is read out of the cached snapshot, so an empty list is
           not a design decision -- it is a shape that changed. */
        let recents = self.recentProjects()
        if connected {
          line(!recents.isEmpty, "menu bar list",
               recents.isEmpty ? "no projects (the snapshot's shape may have changed)"
                 : String(recents.count) + " to start from, newest first: " + recents.prefix(2).map { $0.name }.joined(separator: ", "))
        }

        /* THE WEEK BEFORE THIS ONE, which nothing in this product could
           reach until now: /api/extension has always drawn the week around
           whatever date it is handed, and every caller handed it today. The
           check walks back, reads what came, and walks home -- three parts
           (an endpoint, a worker message and the model) that have to agree
           about which seven days they mean. */
        if connected {
          let here = self.panel.model.snapshot.week.first?.day ?? ""
          self.panel.model.step(-1)
          DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
            let there = self.panel.model.snapshot.week.first?.day ?? ""
            let moved = !here.isEmpty && !there.isEmpty && there < here
            line(moved, "week before", moved
                 ? "\(here) → \(there), and \(self.panel.model.rows.count == 1 ? "1 entry" : "\(self.panel.model.rows.count) entries") on the day it landed on"
                 : "the strip did not move")

            /* AND HOME AGAIN WITHOUT ASKING. Pressing Today from another
               week used to wait on the account for a week the panel had
               been holding a moment earlier -- the way home was the one
               journey with no map. Measured with no time allowed to pass:
               whatever is on the strip immediately after the press is what
               it drew from memory. */
            let jump = Date()
            self.panel.model.goToday()
            let home = self.panel.model.snapshot.week.first?.day ?? ""
            let onToday = self.panel.model.day == self.panel.model.today
            let instant = home == here && onToday
            line(instant, "and back", instant
                 ? String(format: "today again in %.0f ms, from memory", Date().timeIntervalSince(jump) * 1000)
                 : "pressing Today left the panel on \(home). It is waiting on the account")
            finish(moved && instant)
          }
        } else {
          finish(true)
        }

        func finish(_ weekOK: Bool) {

        /* Kept open and put back, by the same calls the pin makes. The panel
           is ONE view controller moved between a popover and a window, and a
           move that half happens leaves the app with a panel in neither --
           which is a blank menu bar item and no way to get it back. */
        self.keepOpen(true)
        let becameWindow = self.kept != nil && self.kept?.contentViewController === self.panel
        self.keepOpen(false)
        let cameBack = self.kept == nil && self.popover.contentViewController === self.panel
        line(becameWindow && cameBack, "keep open",
             becameWindow
               ? (cameBack ? "the panel becomes a window and goes back" : "it became a window and did not come back")
               : "the panel did not become a window")

        /* The settings window, built and shown by the same call the menu
           makes. It is all programmatic AppKit, so the way it fails is the
           way the panel first failed: not visibly wrong, but not there. */
        self.showSettings()
        let settingsHeight = self.settings?.window?.contentView?.fittingSize.height ?? 0
        self.settings?.close()
        line(settingsHeight > 200, "settings",
             settingsHeight > 200 ? "the window builds and reads this Mac" : "the window did not build")

        let ok = workerAlive && panelLoaded && shown && connectOK && panelAgrees && drew
          && controls.count >= wanted && weekOK && perDraw < 120 && stays
          && !(connected && painted >= 400)
          && becameWindow && cameBack && settingsHeight > 200
          && !(connected && recents.isEmpty) && !(connected && self.panel.isOffline)
        print(ok ? "All good." : "Something is wrong: " + (failed.isEmpty ? "see the ✗ above" : failed.joined(separator: ", ")) + ".")
        exit(ok ? 0 : 1)
        }
      }
    }
  }

  /* KEEPING THE PANEL OPEN.
   *
   * A popover closes the moment you touch anything else, which is right for
   * something you open to press one button and wrong for the thing you are
   * watching. Until this, that was the whole reason the menu bar item had to
   * carry the time: the panel could not be looked at, so the bar did the
   * looking.
   *
   * Pinned, the same view controller moves into a small floating window and
   * stays there while you work -- the SAME controller, so the panel does not
   * reload and the week on screen is the one that was already there.
   * Unpinned, it goes back into the popover.
   */
  private func keepOpen(_ on: Bool) {
    if on {
      if kept != nil { kept?.makeKeyAndOrderFront(nil); return }
      popover.performClose(nil)
      popover.contentViewController = nil

      let size = panel.preferredContentSize
      let window = NSWindow(
        contentRect: NSRect(origin: .zero, size: size),
        styleMask: [.titled, .closable],
        backing: .buffered,
        defer: false
      )
      window.title = "Involets"
      window.titlebarAppearsTransparent = true
      window.isMovableByWindowBackground = true
      /* The panel's own paper, so the title bar reads as part of it rather
         than as a grey strip above it. */
      window.backgroundColor = Paper.nsRaised
      window.appearance = NSAppearance(named: .aqua)
      /* Above ordinary windows, because the point of it is to stay in sight
         while you work in something else. */
      window.level = .floating
      window.isReleasedWhenClosed = false
      window.delegate = self
      window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
      panel.windowed = true
      window.contentViewController = panel
      /* Under the menu bar item it came from, rather than in the middle of
         the screen: it is the same panel, so it should appear where the
         panel was. */
      if let bar = statusItem.button?.window?.frame, let screen = NSScreen.main {
        let x = min(max(bar.midX - size.width / 2, screen.visibleFrame.minX + 8), screen.visibleFrame.maxX - size.width - 8)
        window.setFrameTopLeftPoint(NSPoint(x: x, y: bar.minY - 6))
      } else {
        window.center()
      }
      kept = window
      NSApp.activate(ignoringOtherApps: true)
      window.makeKeyAndOrderFront(nil)
      panel.pinnedChanged(true)
      return
    }

    guard let window = kept else { return }
    kept = nil
    window.delegate = nil
    window.contentViewController = nil
    window.close()
    panel.windowed = false
    popover.contentViewController = panel
    panel.pinnedChanged(false)
  }

  /* The red button is the same act as pressing the pin again. */
  func windowWillClose(_ note: Notification) {
    guard let window = note.object as? NSWindow, window === kept else { return }
    kept = nil
    window.delegate = nil
    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      window.contentViewController = nil
      self.panel.windowed = false
      self.popover.contentViewController = self.panel
      self.panel.pinnedChanged(false)
    }
  }

  /* Small, and every item of it earns its place: Involets for the app menu
     macOS insists on, and Edit so that ⌘A, ⌘C, ⌘V and ⌘Z reach the fields
     inside the panel -- those are menu commands on a Mac, and a text field in
     an app with no Edit menu simply does not answer them. */
  /* Asked for: look now, and if there is something, offer it. */
  @MainActor @objc private func checkForUpdates() {
    let updater = Updater.shared
    var watch: AnyCancellable?
    watch = updater.$phase.dropFirst().sink { [weak self] phase in
      switch phase {
      case .available:
        watch?.cancel()
        DispatchQueue.main.async { updater.confirmAndInstall() }
      case .upToDate, .failed:
        watch?.cancel()
        DispatchQueue.main.async { self?.showSettings() }
      default: break
      }
    }
    updater.check(manual: true)
  }

  private func buildMainMenu() {
    let main = NSMenu()

    let appItem = NSMenuItem()
    let appMenu = NSMenu()
    appMenu.addItem(withTitle: "About Involets", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    appMenu.addItem(.separator())
    let updates = NSMenuItem(title: "Check for Updates…", action: #selector(checkForUpdates), keyEquivalent: "")
    updates.target = self
    appMenu.addItem(updates)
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

    /* THE TIMER MENU.
     *
     * The same four acts the panel offers, in the place a Mac keeps acts: so
     * they have key equivalents, so they can be found through Help's menu
     * search by somebody who has never opened the panel, and so that what
     * this app can do is written down somewhere other than in a popover that
     * closes when you look away.
     *
     * Start/Stop is ⌘⏎ rather than ⌥⇧T because ⌥⇧T is registered with the
     * SYSTEM: as a menu key equivalent as well it would fire twice whenever
     * Involets happened to be in front. */
    let timerItem = NSMenuItem()
    let timer = NSMenu(title: "Timer")
    timerItem.title = "Timer"
    let toggle = NSMenuItem(title: "Start or Stop", action: #selector(menuToggle), keyEquivalent: "\r")
    toggle.keyEquivalentModifierMask = [.command]
    toggle.target = self
    timer.addItem(toggle)
    /* Which project, without opening anything. The same list the menu bar
       item offers, in the place a Mac keeps acts -- so starting something
       new is reachable from the keyboard and turns up in Help's search. */
    let startItem = NSMenuItem(title: "Start", action: nil, keyEquivalent: "")
    startItem.submenu = NSMenu(title: "Start")
    startItem.submenu?.delegate = self
    timer.addItem(startItem)

    let add = NSMenuItem(title: "Add Time…", action: #selector(menuAdd), keyEquivalent: "n")
    add.target = self
    timer.addItem(add)
    let sheet = NSMenuItem(title: "Open Timesheet", action: #selector(menuTimesheet), keyEquivalent: "t")
    sheet.target = self
    timer.addItem(sheet)
    timer.addItem(.separator())
    let keep = NSMenuItem(title: "Keep the Panel Open", action: #selector(menuKeepOpen), keyEquivalent: "k")
    keep.target = self
    keep.state = kept != nil ? .on : .off
    timer.addItem(keep)
    timerItem.submenu = timer
    main.addItem(timerItem)

    NSApp.mainMenu = main
  }

  /* Clicking the Dock icon opens the panel, because on a Mac clicking an
     app's icon shows you the app, and this app is the panel. */
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if let kept = kept { kept.makeKeyAndOrderFront(nil); return true }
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
   * 16.2pt tall: 18pt, the most the 22pt bar holds with the air Apple leaves
   * around its own, read as heavier than the system's glyphs beside it, so
   * it is drawn a tenth smaller. */
  private static func markImage() -> NSImage {
    let fallback = NSImage(size: NSSize(width: 16.2, height: 16.2))
    guard
      let url = Bundle.main.url(forResource: "menubar-icon", withExtension: "svg", subdirectory: "Resources"),
      let image = NSImage(contentsOf: url)
    else { return fallback }
    let side: CGFloat = 16.2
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
    /* The panel's clock can speak before the status item exists -- it
       paints from the cached week during launch. The text is kept in
       badgeText and drawn once the item is made. */
    guard let item = statusItem, let button = item.button else { return }
    var text = MenuBarTime.isOn ? badgeText : ""
    /* An app the website no longer works with says so where it is always
       seen, until it is updated. */
    /* applyBadge is only ever called on the main thread (AppKit, timers). */
    let stale = MainActor.assumeIsolated { Updater.shared.required }
    button.toolTip = stale ? "Involets needs an update to keep working" : "Involets"
    if stale { text = text.isEmpty ? "Update" : text + " \u{00B7} Update" }
    if text.isEmpty {
      button.image = mark
      button.title = ""
      return
    }
    button.image = badgeText.isEmpty || !MenuBarTime.isOn ? mark : playing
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
    /* Kept open, the panel is a window: the bar item brings it forward
       rather than opening a second copy of it in a popover. */
    if let kept = kept {
      if kept.isKeyWindow { kept.orderOut(nil); kept.orderFront(nil); return }
      NSApp.activate(ignoringOtherApps: true)
      kept.makeKeyAndOrderFront(nil)
      return
    }
    if popover.isShown {
      popover.performClose(sender)
      return
    }
    open(from: sender)
  }

  /* WHERE THE PANEL HANGS FROM, AND WHY IT IS NOT THE MIDDLE.
   *
   * Anchored to the whole button, the panel moved sideways the moment a
   * timer started -- and again every time the elapsed figure gained a digit.
   * Nothing about the panel changed: the menu bar ITEM changes width when it
   * grows a play triangle and a clock, and a popover anchored to the middle
   * of something that is getting wider is a popover that slides.
   *
   * Items in the bar are packed from the right, so their trailing edge is
   * the part that stays still. The anchor is a mark's width of it, which
   * means the panel hangs from the same point on screen whether the item
   * says nothing or says 2:17. */
  static func anchorRect(for bounds: NSRect) -> NSRect {
    let width: CGFloat = 22
    guard bounds.width > width else { return bounds }
    return NSRect(x: bounds.maxX - width, y: bounds.minY, width: width, height: bounds.height)
  }

  private static func anchorRect(in button: NSStatusBarButton) -> NSRect {
    anchorRect(for: button.bounds)
  }

  private func open(from anchor: NSStatusBarButton) {
    panel.willOpen()
    MainActor.assumeIsolated { Updater.shared.checkIfStale() }
    /* Activated FIRST, then shown. A transient popover closes on the next
       event outside it, and the activation is such an event: opening and then
       activating is a race that this app won in a build folder and lost from
       /Applications, where the Dock has an icon to bring forward. Which way
       round it happens to land is not something to leave to the machine. */
    NSApp.activate(ignoringOtherApps: true)
    popover.show(relativeTo: Self.anchorRect(in: anchor), of: anchor, preferredEdge: .minY)
    /* A popover in an accessory app does not take key focus on its own, so a
       field inside it could not be typed into. */
    popover.contentViewController?.view.window?.makeKey()
  }

  /* THE BAR ITEM DOES THE COMMON THING ON ITS OWN.
   *
   * Starting and stopping is most of what this app is for, and it used to
   * cost a click to open the panel, a hunt down the list and a second click
   * on a 22-point button. A menu is the Mac's own list: it is one press away,
   * it can be walked with the arrow keys, it reads itself out to VoiceOver,
   * and its rows are as wide as the menu -- none of which is true of a row
   * in a popover.
   *
   * The projects come off the same snapshot the panel draws, so the two can
   * never offer different work. */
  private func showMenu() {
    let menu = NSMenu()

    let running = self.running
    for project in recentProjects() {
      let item = NSMenuItem(title: project.name, action: #selector(pickProject(_:)), keyEquivalent: "")
      item.target = self
      item.representedObject = project.id
      if project.id == running?.project {
        /* A tick, because it is the state of a thing rather than a button:
           choosing it again is how you stop. */
        item.state = .on
        item.toolTip = "Stop the timer"
      } else if let client = project.client, !client.isEmpty {
        item.toolTip = client
      }
      menu.addItem(item)
    }
    if !menu.items.isEmpty { menu.addItem(.separator()) }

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
    /* the one version every platform shares (version.json) */
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    let shown = NSMenuItem(title: "Version " + version, action: nil, keyEquivalent: "")
    shown.isEnabled = false
    menu.addItem(shown)
    let quit = NSMenuItem(title: "Quit Involets", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    menu.addItem(quit)

    statusItem.menu = menu
    statusItem.button?.performClick(nil)
    /* Handed back immediately, or the left click would open the menu too. */
    statusItem.menu = nil
  }

  /* What is running, and what you were lately on -- read out of the snapshot
     the worker cached for the panel rather than asked for again, so opening
     the menu costs nothing and cannot disagree with what the panel shows. */
  private struct Recent { let id: String; let name: String; let client: String? }

  private var snapshot: [String: Any]? {
    guard
      let cache = worker.store.get(["snapshotCache"])["snapshotCache"] as? [String: Any],
      let payload = cache["payload"] as? [String: Any]
    else { return nil }
    return payload
  }

  private var running: (project: String, minutes: Int)? {
    guard let entry = snapshot?["running"] as? [String: Any], let project = entry["project"] as? String else {
      /* Offline, the worker keeps the running entry in storage instead. */
      guard
        let local = worker.store.get(["running"])["running"] as? [String: Any],
        let project = local["project"] as? String
      else { return nil }
      return (project, (local["minutes"] as? Int) ?? 0)
    }
    return (project, (entry["minutes"] as? Int) ?? 0)
  }

  /* Today's work first, in the order it happened, then anything else on the
     account -- six at most, because a menu of everything is a menu nobody
     reads. */
  private func recentProjects() -> [Recent] {
    guard let snapshot = snapshot else { return [] }
    let projects = (snapshot["projects"] as? [[String: Any]]) ?? []
    let entries = (snapshot["entries"] as? [[String: Any]]) ?? []
    var order: [String] = []
    if let live = running?.project { order.append(live) }
    for entry in entries {
      guard let id = entry["project"] as? String, !order.contains(id) else { continue }
      order.append(id)
    }
    for project in projects {
      guard let id = project["id"] as? String, !order.contains(id) else { continue }
      order.append(id)
    }
    return order.prefix(6).compactMap { id in
      guard let project = projects.first(where: { ($0["id"] as? String) == id }) else { return nil }
      return Recent(id: id, name: (project["name"] as? String) ?? "Untitled project", client: project["client"] as? String)
    }
  }

  /* Filled when it is about to be shown, so it is never a list of the
     projects you had last week. */
  func menuNeedsUpdate(_ menu: NSMenu) {
    guard menu.title == "Start" else { return }
    menu.removeAllItems()
    let live = running?.project
    for project in recentProjects() {
      let item = NSMenuItem(title: project.name, action: #selector(pickProject(_:)), keyEquivalent: "")
      item.target = self
      item.representedObject = project.id
      if project.id == live { item.state = .on }
      if let client = project.client, !client.isEmpty { item.toolTip = client }
      menu.addItem(item)
    }
    if menu.items.isEmpty {
      menu.addItem(withTitle: "Nothing to start yet", action: nil, keyEquivalent: "")
    }
  }

  /* The latest entry filed under today for a project, which is the one a
     press of play would pick up. The snapshot's week is the caller's own
     days, so "today" is the day the worker asked for. */
  private func todaysEntry(for project: String) -> [String: Any]? {
    guard let snapshot = snapshot else { return nil }
    let today = snapshot["today"] as? String
    let entries = (snapshot["entries"] as? [[String: Any]]) ?? []
    return entries.last { entry in
      (entry["project"] as? String) == project && (today == nil || (entry["day"] as? String) == today)
    }
  }

  /* Choosing the one that is running stops it; choosing another switches --
     a stop and a start, in that order, because one person has one clock and
     the endpoint refuses a second. */
  @objc private func pickProject(_ sender: NSMenuItem) {
    guard let id = sender.representedObject as? String else { return }
    let live = running?.project
    if live == id {
      worker.deliver(["type": "stop"]) { [weak self] _ in
        DispatchQueue.main.async { self?.panel.refresh() }
      }
      return
    }
    /* Picking up today's sitting on that project, if there is one, rather
       than opening a second row beside it -- the same thing pressing play on
       the row does. */
    var body: [String: Any] = ["project": id, "description": ""]
    if let entry = todaysEntry(for: id) {
      body["entry"] = entry["id"]
      body["description"] = entry["description"] ?? ""
    }
    let go: () -> Void = { [weak self] in
      self?.worker.deliver(["type": "start", "body": body]) { _ in
        DispatchQueue.main.async { self?.panel.refresh() }
      }
    }
    if live != nil {
      worker.deliver(["type": "stop"]) { _ in DispatchQueue.main.async { go() } }
    } else {
      go()
    }
  }

  @objc private func openSite() { NSWorkspace.shared.open(Site.url) }

  /* Every one of these is performed BY THE PANEL, not beside it: the menu
     and the buttons are two doors into one room. */
  /* Through the WORKER, not the panel -- the same path ⌥⇧T takes.
     background.js is the one thing that knows whether a timer is running;
     a panel that has been shut for an hour is holding an hour-old opinion,
     and a menu item that acts on one would stop something that had already
     stopped. */
  @objc private func menuToggle() {
    worker.toggleTimer()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { [weak self] in self?.panel.refresh() }
  }
  @objc private func menuAdd() { showPanel(); panel.command("add") }
  @objc private func menuTimesheet() { panel.command("timesheet") }
  @objc private func menuKeepOpen() { keepOpen(kept == nil) }

  /* Some acts need the panel in front of somebody -- adding time opens a
     sheet, and a sheet inside a popover nobody opened is a sheet nobody
     answers. */
  private func showPanel() {
    if kept != nil { kept?.makeKeyAndOrderFront(nil); return }
    if !popover.isShown, let button = statusItem.button { open(from: button) }
  }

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
              /* Cleared outright, not refreshed: a refresh keeps what is on
                 screen when the answer is not a week, which is right for a
                 dropped connection and wrong for somebody who just left. */
              self?.panel.model.signedOut()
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
