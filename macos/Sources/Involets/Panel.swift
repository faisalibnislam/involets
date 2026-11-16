import AppKit
import SwiftUI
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
    /* NAMED IN THE USER AGENT. background.js is the extension's file, and
       the one way it knows it is running in this app rather than in Chrome is
       /Involets/ in navigator.userAgent — which nothing here ever set. So the
       Mac recorded its sign-in as "Chrome extension", over the "Involets for
       Mac" that Connect had given it, and the desk's device list said so. */
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
    config.applicationNameForUserAgent = "Involets/" + version
    return config
  }
}

/* The panel: a view controller with the panel in it.
 *
 * 380 wide because that is the design's width, and as tall as the content
 * turns out to be -- SwiftUI measures itself and the popover follows, which
 * is three lines here and was four rounds of asking a web view for its
 * scrollHeight before.
 */
final class PanelController: NSHostingController<PanelRoot> {
  let model: PanelModel
  var onOpenedTab: (() -> Void)?
  var onPin: ((Bool) -> Void)?
  var isPinned: (() -> Bool)?
  var onOpenApp: ((String?) -> Void)?
  var onConnect: (() -> Void)?
  var onSettings: (() -> Void)?
  /* A popover is sized by preferredContentSize; a window is not, so it has
     to be told. */
  var windowed = false

  private let store: Store

  init(worker: Worker, store: Store) {
    self.store = store
    self.model = PanelModel(worker: worker, store: store)
    let model = self.model
    /* The closures are filled in after init -- the root view reads them
       through the box so that assigning one later still reaches the view. */
    let box = Handlers()
    super.init(rootView: PanelRoot(model: model, handlers: box))
    self.handlers = box
    box.pin = { [weak self] in self?.onPin?(!(self?.isPinned?() ?? false)) }
    box.open = { [weak self] which in self?.onOpenApp?(which) }
    box.connect = { [weak self] in self?.onConnect?() }
    box.settings = { [weak self] in self?.onSettings?() }
    sizingOptions = [.preferredContentSize]
    /* No appearance forced here any more. It was, and had to be while the
       palette was light-only: the controls were choosing their own colours
       and drawing dark-mode white on cream. Theme.swift has both ends of the
       ramp now, so the panel follows the Mac. */
  }

  @MainActor required dynamic init?(coder: NSCoder) { fatalError("not from a nib") }

  private var handlers: Handlers?

  /* Asked at launch rather than at the first click, so the panel is drawn
     before you press anything. */
  private var built = false

  func preload() {
    guard !built else { return }
    built = true
    _ = view
    model.load()
    /* A breadcrumb, so a build can be checked from a terminal by somebody
       who cannot see a menu bar. Written once, at launch: it was on the
       open path, and rewriting the whole storage file is not a thing to do
       between a click and a panel appearing. */
    store.set(["panelReadyAt": Date().timeIntervalSince1970 * 1000])
  }

  /* Opened fresh, every time: in Chrome a popup is a new document on every
     click, and a panel that answers with what was true an hour ago is worse
     than one that takes a moment.
     
     Once, though. preload() used to ask as well, so every open made two
     requests for the same week and the second one landed on top of the
     first — two full redraws for one click. */
  func willOpen() {
    model.forgetStaleDay()
    preload()
    model.load()
  }

  func refresh() { model.load() }

  func pinnedChanged(_ on: Bool) { model.pinned = on }

  /* The acts in the Timer menu, performed by the panel itself so that
     the menu and the buttons cannot mean different things. */
  func command(_ name: String) {
    switch name {
    case "toggle": model.toggle()
    case "add":
      model.sheet = PanelModel.Draft(entryID: nil, project: model.snapshot.latest?.project ?? model.snapshot.projects.first?.id)
    case "timesheet": onOpenApp?("time")
    default: break
    }
  }

  /* What the panel is showing, in words, for the self test. The web panel
     had to be asked for document.body.innerText; this one knows. */
  func describe() -> String {
    switch model.phase {
    case .loading: return "still loading"
    case .signedOut: return "Connect this Mac"
    case .ready:
      var parts: [String] = []
      if let live = model.snapshot.liveEntry {
        parts.append("running " + (model.snapshot.project(live.project)?.name ?? "something") + " at " + hm(live.minutes))
      } else {
        parts.append(hm(model.todayMinutes) + " today")
      }
      parts.append("\(model.snapshot.week.count) days")
      parts.append("\(model.rows.count) entries on \(model.day)")
      if model.snapshot.offline { parts.append("OFFLINE") }
      return parts.joined(separator: ", ")
    }
  }

  /* WHAT A SCREEN READER WOULD FIND.
   *
   * Two jobs. It is how the self test checks controls that cannot be drawn
   * to a picture -- ImageRenderer draws a text field as a placeholder, so
   * the add sheet's picture proves its layout and not its fields. And it is
   * the check on a claim this app now makes: a native panel is legible to
   * VoiceOver, where a web view full of masked spans was not.
   */
  /* The same walk, with the geometry. ImageRenderer draws a placeholder for
     a TextField, a Toggle and a system DatePicker, so a picture of the
     add-time sheet cannot say how wide any of them ended up — and "does the
     date control fit in 380 points" is exactly the question a picture is
     for. This asks the real hierarchy instead. */
  func controlBoxes() -> [String] {
    var found: [String] = []
    func walk(_ node: Any, _ depth: Int) {
      if depth > 14 || found.count > 60 { return }
      let element = node as AnyObject
      let role = (element.accessibilityRole?()?.rawValue) ?? ""
      if !role.isEmpty, role != NSAccessibility.Role.group.rawValue, role != NSAccessibility.Role.unknown.rawValue {
        let label = (element.accessibilityLabel?() ?? nil) ?? (element.accessibilityTitle?() ?? nil) ?? ""
        let box = (element.accessibilityFrame?()) ?? .zero
        if box.width > 0 {
          found.append(String(
            format: "%@%@: %.0f×%.0f at x%.0f",
            role.replacingOccurrences(of: "AX", with: ""),
            label.isEmpty ? "" : " “\(label)”",
            box.width, box.height, box.minX - (view.window?.frame.minX ?? 0)
          ))
        }
      }
      for child in element.accessibilityChildren?() ?? [] { walk(child, depth + 1) }
    }
    walk(view, 0)
    return found
  }

  func controls() -> [String] {
    var found: [String] = []
    /* Down the ACCESSIBILITY tree, not the view tree: SwiftUI draws the
       whole panel into one NSView and publishes its controls as elements
       hanging off it, so walking subviews finds exactly one thing and none
       of what is on screen. */
    func walk(_ node: Any, _ depth: Int) {
      if depth > 14 || found.count > 60 { return }
      let element = node as AnyObject
      let role = (element.accessibilityRole?()?.rawValue) ?? ""
      let interesting = [
        NSAccessibility.Role.button.rawValue,
        NSAccessibility.Role.textField.rawValue,
        NSAccessibility.Role.checkBox.rawValue,
        NSAccessibility.Role.popUpButton.rawValue,
      ]
      if interesting.contains(role) {
        let label = (element.accessibilityLabel?() ?? nil) ?? (element.accessibilityTitle?() ?? nil) ?? ""
        found.append(role.replacingOccurrences(of: "AX", with: "") + (label.isEmpty ? "" : " “\(label)”"))
      }
      for child in element.accessibilityChildren?() ?? [] { walk(child, depth + 1) }
    }
    walk(view, 0)
    return found
  }

  var isOffline: Bool { model.snapshot.offline }
  var isReady: Bool { model.phase == .ready }

  /* A picture of the panel, for --shot and for the self test.
   *
   * ImageRenderer, which draws the SwiftUI tree itself. The first attempt
   * used the view's PDF path, as the settings window does -- and it came
   * back with every word in place and not one shape: no play button, no
   * pin, no circle around today, because SwiftUI composites those through
   * layers that a draw(_:) pass never visits. A picture that shows the text
   * and silently drops the controls is worse than no picture, since it is
   * the controls this check exists to look at.
   */
  @MainActor func snapshot(_ scheme: ColorScheme? = nil) -> NSImage? {
    /* The scheme is handed to the CONTENT, not to the app: ImageRenderer
       draws the SwiftUI tree on its own and never sees NSApp.appearance, so
       a dark picture asked for that way comes back light and looks like a
       palette that does not work. */
    let root = PanelRoot(model: model, handlers: handlers ?? Handlers())
      .environment(\.colorScheme, scheme ?? (view.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? .dark : .light))
    let renderer = ImageRenderer(content: root)
    renderer.scale = 2
    /* Proposed rather than left to itself: a ScrollView offered no height at
       all lays out none of its rows, and the picture came back with the week
       strip, the footer, and a blank space where the day's work belongs. */
    renderer.proposedSize = ProposedViewSize(width: 380, height: max(360, view.bounds.height))
    return renderer.nsImage
  }

  func writeSnapshot(to path: String, scheme: ColorScheme? = nil) -> Bool {
    guard
      let image = snapshot(scheme),
      let tiff = image.tiffRepresentation,
      let bitmap = NSBitmapImageRep(data: tiff),
      let png = bitmap.representation(using: .png, properties: [:])
    else { return false }
    return (try? png.write(to: URL(fileURLWithPath: path))) != nil
  }
}

/* The closures the app supplies, in a box the root view can hold. A SwiftUI
   view is a value: handing it a closure that is not known yet means handing
   it something that can be filled in later. */
final class Handlers {
  var pin: () -> Void = {}
  var open: (String?) -> Void = { _ in }
  var connect: () -> Void = {}
  var settings: () -> Void = {}
}

struct PanelRoot: View {
  @ObservedObject var model: PanelModel
  let handlers: Handlers

  var body: some View {
    PanelView(
      model: model,
      pinned: model.pinned,
      onPin: { handlers.pin() },
      onOpen: { handlers.open($0) },
      onConnect: { handlers.connect() },
      onSettings: { handlers.settings() }
    )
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
