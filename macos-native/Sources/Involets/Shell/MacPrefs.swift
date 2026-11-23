import SwiftUI
import Carbon.HIToolbox
import ServiceManagement

/* What this Mac decides, and only that (the old app's rule): open at login,
 * the Dock icon, the ⌥⇧T shortcut, whether the bar shows the running time.
 * Rates, rounding, the working week and everything else about your time
 * belong to the account and are set in the window's Settings or on the
 * desk, where they follow you between machines. The keys are the old app's,
 * so an update keeps what was chosen. */
@Observable
final class MacPrefs {
  static let shared = MacPrefs()
  private let d = UserDefaults.standard

  var showInDock: Bool {
    didSet { d.set(showInDock, forKey: "showInDock"); DockPresence.apply() }
  }
  var showTime: Bool {
    didSet { d.set(showTime, forKey: "showTimeInMenuBar") }
  }
  var hotkey: Bool {
    didSet { d.set(hotkey, forKey: "hotkeyEnabled"); AppDelegate.shared?.setHotkey(hotkey) }
  }

  static var hotkeyEnabled: Bool { shared.hotkey }

  init() {
    d.register(defaults: ["showInDock": false, "showTimeInMenuBar": true, "hotkeyEnabled": true])
    showInDock = d.bool(forKey: "showInDock")
    showTime = d.bool(forKey: "showTimeInMenuBar")
    hotkey = d.bool(forKey: "hotkeyEnabled")
  }

  /* Open at login: SMAppService, which keeps a login item only for an app
     it can find again, so the switch explains itself outside Applications
     rather than turning on and quietly doing nothing. */
  var inApplications: Bool {
    let path = Bundle.main.bundlePath
    return path.hasPrefix("/Applications/") || path.hasPrefix(NSHomeDirectory() + "/Applications/")
  }

  var openAtLogin: Bool { SMAppService.mainApp.status == .enabled }

  func setOpenAtLogin(_ on: Bool) -> String? {
    do {
      if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
      return nil
    } catch {
      return "macOS did not allow it: " + error.localizedDescription
    }
  }
}

/* ⌥⇧T, registered with the system so it works whatever is in front: it
   stops what runs, or picks up the last thing you were on. Carbon's
   RegisterEventHotKey is still the one way to own a global shortcut without
   asking for Accessibility. The handler is installed once; turning the
   shortcut off and on registers and unregisters only the key. */
final class Hotkey {
  var onPress: () -> Void = {}
  private var ref: EventHotKeyRef?
  private var handlerInstalled = false

  var enabled = false {
    didSet { enabled ? register() : unregister() }
  }

  private func register() {
    guard ref == nil else { return }
    if !handlerInstalled {
      handlerInstalled = true
      var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
      let me = Unmanaged.passUnretained(self).toOpaque()
      InstallEventHandler(GetApplicationEventTarget(), { _, _, data in
        guard let data else { return noErr }
        let hk = Unmanaged<Hotkey>.fromOpaque(data).takeUnretainedValue()
        DispatchQueue.main.async { MainActor.assumeIsolated { hk.onPress() } }
        return noErr
      }, 1, &spec, me, nil)
    }
    let id = EventHotKeyID(signature: 0x4956_4C54 /* 'IVLT' */, id: 1)
    RegisterEventHotKey(UInt32(kVK_ANSI_T), UInt32(optionKey | shiftKey), id, GetApplicationEventTarget(), 0, &ref)
  }

  private func unregister() {
    if let ref { UnregisterEventHotKey(ref) }
    ref = nil
  }
}

extension AppDelegate {
  func setHotkey(_ on: Bool) { hotkeyRef.enabled = on }
}
