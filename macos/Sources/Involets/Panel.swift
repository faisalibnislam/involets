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
  static var popup: URL { root.appendingPathComponent("popup.html") }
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
  private var web: WKWebView!
  private var bridge: Bridge!

  init(worker: Worker) {
    self.worker = worker
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) { fatalError("not from a nib") }

  override func loadView() {
    bridge = Bridge(store: Store())
    bridge.worker = worker
    let config = WKWebViewConfiguration()
    config.userContentController = Shim.controller(bridge)
    /* Nothing in the panel is a document you scroll to read; it manages its
       own scrolling inside. */
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 380, height: 420), configuration: config)
    web.navigationDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    view = web
    preferredContentSize = NSSize(width: 380, height: 420)
  }

  func willOpen() {
    if web.url == nil {
      web.loadFileURL(Assets.popup, allowingReadAccessTo: Assets.root)
    } else {
      /* Reload the panel's own view of things without reloading the document:
         popup.js asks the worker again whenever it is shown. */
      web.evaluateJavaScript("window.dispatchEvent(new Event('focus'));", completionHandler: nil)
    }
    measure()
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { measure() }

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
        }
      }
    }
  }
}

/* Open at login.
 *
 * SMAppService is the supported way since Ventura and needs no helper bundle
 * and no privileged install. It does need a real .app the system can find
 * again, so a build run straight out of .build will refuse -- which is worth
 * saying out loud rather than failing quietly. */
enum LoginItem {
  static var isEnabled: Bool { SMAppService.mainApp.status == .enabled }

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
