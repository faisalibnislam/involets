import AppKit
import WebKit
import ServiceManagement
import Carbon.HIToolbox

/* Where the web files live inside the bundle. build.sh copies the extension
   folder in whole, so popup.html and background.js sit beside each other
   exactly as they do in Chrome. */
enum Assets {
  static var root: URL {
    Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)
  }
}

enum Shim {
  /* The shim goes in at document start in both web views, so chrome.* exists
     before popup.js or background.js run a single line. */
  static func controller(_ bridge: Bridge) -> WKUserContentController {
    let controller = WKUserContentController()
    if let url = Bundle.main.url(forResource: "chrome-shim", withExtension: "js", subdirectory: "Resources"),
       let source = try? String(contentsOf: url, encoding: .utf8) {
      controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    controller.add(bridge, name: "involets")
    return controller
  }

  /* Both web views are built the same way and on the same origin, which is
     what lets the panel load its own icons -- see Scheme.swift. */
  static func configuration(_ bridge: Bridge) -> WKWebViewConfiguration {
    let config = WKWebViewConfiguration()
    config.userContentController = controller(bridge)
    config.setURLSchemeHandler(AssetHandler(), forURLScheme: AppScheme.scheme)
    return config
  }
}

/* The panel: the extension's popup, in a popover.
 *
 * 380 wide because that is what popup.css is; the height is whatever the
 * document turns out to be, measured after it has drawn rather than guessed,
 * because the panel is a different height when a timer is running, when one
 * has just been stopped, and when there is an away question to answer.
 */
final class PanelController: NSViewController, WKNavigationDelegate {
  private let worker: Worker
  private let store: Store
  private var web: WKWebView!
  private var bridge: Bridge!
  var onOpenedTab: (() -> Void)?
  var onPin: ((Bool) -> Void)?
  var isPinned: (() -> Bool)?
  /* A popover is sized by preferredContentSize; a window is not, so it has
     to be told. */
  var windowed = false

  /* The panel shares the worker's Store rather than opening its own. Two
     instances over one file are two in-memory copies of it, and the second
     write wins whatever the first one said. */
  init(worker: Worker, store: Store) {
    self.worker = worker
    self.store = store
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { fatalError("not from a nib") }

  override func loadView() {
    bridge = Bridge(store: store)
    bridge.worker = worker
    bridge.onOpenedTab = { [weak self] in self?.onOpenedTab?() }
    bridge.onPin = { [weak self] on in self?.onPin?(on) }
    bridge.isPinned = { [weak self] in self?.isPinned?() ?? false }
    let config = Shim.configuration(bridge)
    /* Nothing in the panel is a document you scroll to read; it manages its
       own scrolling inside. */
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 380, height: 420), configuration: config)
    web.navigationDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    view = web
    preferredContentSize = NSSize(width: 380, height: 420)
  }

  /* Built and loaded at launch rather than on the first click.
   *
   * Two reasons, and the first one is a crash: a view controller's view is
   * built the first time somebody asks for it, and willOpen() asked for the
   * web view before anybody had asked for the view -- straight through an
   * implicitly unwrapped nil, every first click. The popover would have
   * built it a moment later, which is exactly the kind of "a moment later"
   * not to depend on.
   *
   * The second is that a panel which starts loading when you click it is a
   * panel that opens empty. This one is drawn before you ask.
   */
  func preload() {
    _ = view
    if web.url == nil { web.load(URLRequest(url: AppScheme.popup)) }
  }

  /* Opened fresh, every time.
   *
   * In Chrome a popup is a new document on every click: it mounts, asks the
   * worker what is true, and is thrown away when you look elsewhere. Here it
   * is one long-lived web view, so the first render is the one you keep --
   * and the first render happened at launch, before this Mac had been
   * connected to anything. The panel went on saying "Sign in to track time"
   * for the rest of the session with a perfectly good session sitting in
   * storage beside it.
   *
   * The previous attempt at this dispatched a focus event and hoped popup.js
   * was listening. It is not; it has no listeners at all. Guessing at
   * somebody else's event was the mistake -- reloading the document is what
   * Chrome actually does, it costs a few milliseconds off local files, and
   * WKWebView holds the old frame until the new one paints, so there is
   * nothing to see. */
  func willOpen() {
    preload()
    refresh()
    measure()
  }

  /* One of the four acts in the Timer menu, performed by the panel itself so
     that the menu and the buttons cannot mean different things. */
  func command(_ name: String) {
    guard isViewLoaded, web != nil else { return }
    web.evaluateJavaScript("window.__ivCommands && window.__ivCommands.\(name) && window.__ivCommands.\(name)();", completionHandler: nil)
  }

  /* Told, rather than asked again: the window can be closed from its own
     red button, which the panel has no way of noticing. */
  func pinnedChanged(_ on: Bool) {
    guard isViewLoaded, web != nil else { return }
    web.evaluateJavaScript("window.__ivPinnedChanged && window.__ivPinnedChanged(\(on ? "true" : "false"));", completionHandler: nil)
  }

  func refresh() {
    guard isViewLoaded, web != nil else { return }
    web.load(URLRequest(url: AppScheme.popup))
  }

  /* The paper the panel is drawn on, asked of the document rather than
     written down twice. The window that holds the panel when it is kept open
     is painted with it, so the title bar is the same colour as the head
     underneath it instead of a grey strip above it. */
  func paper(_ done: @escaping (NSColor?) -> Void) {
    guard isViewLoaded, web != nil else { done(nil); return }
    let js = """
    (function () {
      var c = getComputedStyle(document.body).backgroundColor;
      var m = c && c.match(/rgba?\\(([^)]+)\\)/);
      if (!m) return null;
      var p = m[1].split(',').map(function (n) { return parseFloat(n); });
      return [p[0] / 255, p[1] / 255, p[2] / 255];
    }())
    """
    web.evaluateJavaScript(js) { value, _ in
      guard let rgb = value as? [Double], rgb.count >= 3 else { done(nil); return }
      done(NSColor(srgbRed: rgb[0], green: rgb[1], blue: rgb[2], alpha: 1))
    }
  }

  /* What the panel is actually showing, for the self test. The bug this was
     written for was invisible to every other check: the session was in
     storage, the worker was answering, the popover opened -- and the panel
     said "Sign in to track time" because it had been drawn before any of
     that. Nothing short of reading the words on it would have noticed. */
  func visibleText(_ done: @escaping (String) -> Void) {
    guard isViewLoaded, web != nil else { done(""); return }
    web.evaluateJavaScript("document.body.innerText") { value, _ in
      done((value as? String) ?? "")
    }
  }

  /* What the panel LOOKS like, which is one further than what it says.
   *
   * The bug this was written for could not be read out of the document at
   * all: every icon was present, correctly sized, correctly named -- and
   * drawing nothing, because the mask behind it had been refused. The words
   * were right and the panel was unusable. So the self test takes the picture
   * a person would take, and --shot writes it out to be looked at.
   *
   * takeSnapshot, not a screen capture: it asks the web view what it drew,
   * needs no permission from anybody, and works whether or not the popover
   * happens to be in front. */
  func snapshot(_ done: @escaping (NSImage?) -> Void) {
    guard isViewLoaded, web != nil else { done(nil); return }
    let config = WKSnapshotConfiguration()
    config.afterScreenUpdates = true
    web.takeSnapshot(with: config) { image, _ in done(image) }
  }

  /* Whether the icons are actually drawn: the first one's rectangle, out of
     the picture, asked whether anything in it differs from its own corner.
     An icon is currentColor on paper -- if that patch is all one colour then
     nothing was painted into it. */
  func iconIsDrawn(_ done: @escaping (Bool, String) -> Void) {
    guard isViewLoaded, web != nil else { done(false, "no panel"); return }
    let js = """
    (function () {
      var el = document.querySelector('[data-icon]');
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { name: el.getAttribute('data-icon'), x: r.left, y: r.top, w: r.width, h: r.height };
    }())
    """
    web.evaluateJavaScript(js) { value, _ in
      guard let box = value as? [String: Any],
            let x = box["x"] as? CGFloat, let y = box["y"] as? CGFloat,
            let w = box["w"] as? CGFloat, let h = box["h"] as? CGFloat, w > 2, h > 2
      else { done(false, "no icon on the panel to look at"); return }
      let name = (box["name"] as? String) ?? "icon"
      self.snapshot { image in
        guard let image = image else { done(false, "could not take the picture"); return }
        let painted = Self.hasInk(image, in: CGRect(x: x, y: y, width: w, height: h))
        done(painted, painted ? "the \(name) icon is drawn, not a blank shape" : "the \(name) icon is a blank shape — nothing painted into it")
      }
    }
  }

  func writeSnapshot(to path: String, _ done: @escaping (Bool) -> Void) {
    snapshot { image in
      guard
        let image = image,
        let tiff = image.tiffRepresentation,
        let bitmap = NSBitmapImageRep(data: tiff),
        let png = bitmap.representation(using: .png, properties: [:])
      else { done(false); return }
      done((try? png.write(to: URL(fileURLWithPath: path))) != nil)
    }
  }

  /* CSS pixels from the top-left, which is how the bitmap is laid out too --
     so the only conversion is the backing scale. */
  private static func hasInk(_ image: NSImage, in rect: CGRect) -> Bool {
    guard
      let tiff = image.tiffRepresentation,
      let bitmap = NSBitmapImageRep(data: tiff),
      image.size.width > 0
    else { return false }
    let scale = CGFloat(bitmap.pixelsWide) / image.size.width
    let x0 = max(0, Int(rect.minX * scale)), x1 = min(bitmap.pixelsWide - 1, Int(rect.maxX * scale))
    let y0 = max(0, Int(rect.minY * scale)), y1 = min(bitmap.pixelsHigh - 1, Int(rect.maxY * scale))
    guard x1 > x0, y1 > y0 else { return false }
    var lowest = 2.0, highest = -1.0
    for y in stride(from: y0, through: y1, by: 1) {
      for x in stride(from: x0, through: x1, by: 1) {
        guard let c = bitmap.colorAt(x: x, y: y)?.usingColorSpace(.deviceRGB) else { continue }
        let luminance = 0.2126 * Double(c.redComponent) + 0.7152 * Double(c.greenComponent) + 0.0722 * Double(c.blueComponent)
        lowest = min(lowest, luminance)
        highest = max(highest, luminance)
      }
    }
    /* Paper against ink is not a close thing. A tenth is far more than
       antialiasing or a tint, and far less than a drawn glyph. */
    return highest - lowest > 0.1
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    /* A breadcrumb, so a build can be checked from a terminal by somebody who
       cannot see a menu bar: if this key is in storage.json then the view was
       built, the document loaded and popup.html ran. */
    store.set(["panelReadyAt": Date().timeIntervalSince1970 * 1000])
    measure()
  }

  /* Measured a few times as the panel settles: the first paint is the header
     alone, and the week and the day's rows arrive when the worker answers. */
  private func measure() {
    for delay in [0.15, 0.4, 0.9, 1.6] {
      DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
        self?.web.evaluateJavaScript("document.documentElement.scrollHeight") { value, _ in
          guard let self = self, let h = value as? CGFloat, h > 80 else { return }
          let height = min(max(h, 180), 720)
          if abs(self.preferredContentSize.height - height) < 2 { return }
          self.preferredContentSize = NSSize(width: 380, height: height)
          if self.windowed { self.view.window?.setContentSize(NSSize(width: 380, height: height)) }
        }
      }
    }
  }
}

/* Where the app shows itself.
 *
 * It is a menu bar app that also keeps a Dock icon, because that is what most
 * people expect of something they installed and what makes it findable in the
 * switcher. Somebody who wants only the menu bar can say so, and then it is
 * .accessory: no Dock tile, no ⌘-Tab entry, nothing but the item in the bar.
 *
 * Changed live rather than at the next launch. A setting that asks you to
 * restart the app is a setting that does not believe in itself.
 */
enum DockPresence {
  private static let key = "showInDock"

  static var isOn: Bool {
    UserDefaults.standard.object(forKey: key) as? Bool ?? true
  }

  static func set(_ on: Bool) {
    UserDefaults.standard.set(on, forKey: key)
    apply()
  }

  static func apply() {
    NSApp.setActivationPolicy(isOn ? .regular : .accessory)
    /* Coming back to .regular leaves the app behind whatever was in front,
       which reads as nothing having happened. */
    if isOn { NSApp.activate(ignoringOtherApps: true) }
  }
}

/* What the bar says while a timer is going.
 *
 * On, the item carries the play triangle and the elapsed time, which is what
 * a timer in a menu bar looks like and can be read from across the desk. Off,
 * it carries the mark and nothing else -- the same item all day, for somebody
 * whose menu bar is full or who would rather not have the hour on show in a
 * meeting. What it never does is disagree with the panel. */
enum MenuBarTime {
  private static let key = "showTimeInMenuBar"
  static var isOn: Bool { UserDefaults.standard.object(forKey: key) as? Bool ?? true }
  static func set(_ on: Bool) { UserDefaults.standard.set(on, forKey: key) }
}

/* Open at login.
 *
 * SMAppService is the supported way since Ventura and needs no helper bundle
 * and no privileged install. It does need a real .app the system can find
 * again, so a build run straight out of .build will refuse -- which is worth
 * saying out loud rather than failing quietly. */
enum LoginItem {
  static var isEnabled: Bool { SMAppService.mainApp.status == .enabled }

  /* Whether it is even worth offering. An app the system cannot find again
     -- one still in a build folder, or run out of a disk image -- can be
     registered and will simply not come back, so the settings window says so
     in advance instead of letting the switch fail. */
  static var canRegister: Bool {
    let path = Bundle.main.bundlePath
    let home = FileManager.default.homeDirectoryForCurrentUser.path
    return path.hasPrefix("/Applications/") || path.hasPrefix(home + "/Applications/")
  }

  static func set(_ on: Bool) {
    do {
      if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
    } catch {
      let alert = NSAlert()
      alert.messageText = on ? "Could not add Involets to your login items" : "Could not remove Involets from your login items"
      alert.informativeText = """
      \(error.localizedDescription)

      macOS only keeps a login item for an app it can find again. Move Involets to your Applications folder and try once more.
      """
      alert.alertStyle = .warning
      alert.runModal()
    }
  }
}

/* ⌥⇧T, the same keys the extension asks Chrome for, registered with the
   system so it works whatever is in front. */
final class Hotkey {
  static let shared = Hotkey()
  var onPress: (() -> Void)?
  private var ref: EventHotKeyRef?
  private let defaultsKey = "hotkeyEnabled"

  var isEnabled: Bool {
    UserDefaults.standard.object(forKey: defaultsKey) as? Bool ?? true
  }

  func set(_ on: Bool) {
    UserDefaults.standard.set(on, forKey: defaultsKey)
    if on { enable() } else { disable() }
  }

  func enable() {
    guard isEnabled, ref == nil else { return }
    var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(GetApplicationEventTarget(), { _, _, _ in
      DispatchQueue.main.async { Hotkey.shared.onPress?() }
      return noErr
    }, 1, &spec, nil, nil)
    let id = EventHotKeyID(signature: OSType(0x4956_4C54), id: 1)
    RegisterEventHotKey(UInt32(kVK_ANSI_T), UInt32(optionKey | shiftKey), id, GetApplicationEventTarget(), 0, &ref)
  }

  func disable() {
    if let ref = ref { UnregisterEventHotKey(ref) }
    ref = nil
  }
}

/* How long since the keyboard or the mouse was touched. */
enum Idle {
  static func seconds() -> Double {
    var iterator: io_iterator_t = 0
    guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOHIDSystem"), &iterator) == KERN_SUCCESS else { return 0 }
    defer { IOObjectRelease(iterator) }
    let entry = IOIteratorNext(iterator)
    guard entry != 0 else { return 0 }
    defer { IOObjectRelease(entry) }
    var unmanaged: Unmanaged<CFMutableDictionary>?
    guard IORegistryEntryCreateCFProperties(entry, &unmanaged, kCFAllocatorDefault, 0) == KERN_SUCCESS,
          let props = unmanaged?.takeRetainedValue() as? [String: Any],
          let idle = props["HIDIdleTime"] as? Int64 else { return 0 }
    return Double(idle) / 1_000_000_000
  }
}
