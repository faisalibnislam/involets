import AppKit
import SwiftUI

/* Settings, in a window, because the Mac has always kept them in one.
 *
 * What is in here is deliberately only what this Mac decides. Everything
 * about your time -- rates, rounding, the working week -- belongs to the
 * account and is set on the desk, where it follows you between machines. A
 * second copy of any of that here would be a second copy to drift.
 *
 * Drawn the way the desk draws Settings (October 2026): white paper, the
 * product's mark at the top with the version under it, cards with a hairline
 * edge, each switch with the sentence that says what it does, and the
 * account in a card of its own. The design system's switch and pills, not
 * the system's, so this window and the panel are one product.
 * The legal pages and the copyright are at the foot and are there whether
 * or not this Mac is connected -- they are about the product, not the
 * account.
 *
 * Nothing is applied on a close: each switch acts the moment it is used,
 * which is the convention and also the honest arrangement, since half of
 * these are system state that can be changed from outside this window. The
 * window re-reads everything each time it opens for exactly that reason.
 */
final class SettingsWindowController: NSWindowController {
  private let model: SettingsModel

  init(store: Store,
       onConnect: @escaping () -> Void,
       onDisconnect: @escaping (@escaping () -> Void) -> Void,
       onMenuBarChange: @escaping () -> Void) {
    let model = SettingsModel(store: store, onConnect: onConnect,
                              onDisconnect: onDisconnect, onMenuBarChange: onMenuBarChange)
    self.model = model

    let window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: SettingsView.width, height: 560),
      styleMask: [.titled, .closable, .fullSizeContentView],
      backing: .buffered,
      defer: false
    )
    /* The mark at the top says what this is, so the title bar gives its
       room to it: transparent, no title drawn, the traffic lights over the
       paper. The title is still set for the Window menu and VoiceOver. */
    window.title = "Involets Settings"
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.isMovableByWindowBackground = true
    window.isReleasedWhenClosed = false
    window.appearance = NSAppearance(named: .aqua)
    window.backgroundColor = Paper.nsRaised
    super.init(window: window)

    let host = NSHostingView(rootView: SettingsView(model: model) { [weak window] in
      /* Coming back to .regular activates the app, which sends this window
         behind the one that was in front. It asked to be here. */
      window?.makeKeyAndOrderFront(nil)
    })
    window.contentView = host
    /* Sized to what is in it, so a sentence that wraps does not end up
       against the bottom edge. */
    window.setContentSize(host.fittingSize)
    window.center()
  }

  required init?(coder: NSCoder) { fatalError("not from a nib") }

  /* Shown, and brought to the front of whatever else is open. An accessory
     app has no windows in the ⌘-Tab sense, so it has to ask. */
  func present() {
    model.refresh()
    if let window = window, let host = window.contentView { window.setContentSize(host.fittingSize) }
    NSApp.activate(ignoringOtherApps: true)
    window?.makeKeyAndOrderFront(nil)
  }
}

/* ------------------------------------------------------------ what is true */

@MainActor
final class SettingsModel: ObservableObject {
  @Published var login = false
  @Published var loginAvailable = true
  @Published var dock = true
  @Published var hotkey = false
  @Published var barTime = true
  @Published var email: String?
  @Published var connected = false

  private let store: Store
  private let onConnect: () -> Void
  private let onDisconnect: (@escaping () -> Void) -> Void
  private let onMenuBarChange: () -> Void

  init(store: Store,
       onConnect: @escaping () -> Void,
       onDisconnect: @escaping (@escaping () -> Void) -> Void,
       onMenuBarChange: @escaping () -> Void) {
    self.store = store
    self.onConnect = onConnect
    self.onDisconnect = onDisconnect
    self.onMenuBarChange = onMenuBarChange
    refresh()
  }

  func refresh() {
    login = LoginItem.isEnabled
    /* Offered only where it can work: macOS keeps a login item only for an
       app it can find again, and one still in a build folder or a disk image
       is not one. A switch that turns on and quietly does nothing is worse
       than one that says why it cannot. */
    loginAvailable = LoginItem.canRegister
    dock = DockPresence.isOn
    hotkey = Hotkey.shared.isEnabled
    barTime = MenuBarTime.isOn
    let kept = store.get(["session", "snapshotCache"])
    let session = kept["session"] as? [String: Any]
    connected = session != nil
    /* A session handed over by Connect carries no address of its own; the
       last week fetched does, in its `who`, which is where the panel's head
       reads it too. */
    let payload = (kept["snapshotCache"] as? [String: Any])?["payload"] as? [String: Any]
    let who = payload?["who"] as? [String: Any]
    email = (session?["email"] as? String) ?? (who?["email"] as? String) ?? (payload?["email"] as? String)
  }

  func setLogin(_ on: Bool) { LoginItem.set(on); refresh() }
  func setDock(_ on: Bool, then: () -> Void) { DockPresence.set(on); dock = on; then() }
  func setHotkey(_ on: Bool) { Hotkey.shared.set(on); hotkey = Hotkey.shared.isEnabled }
  func setBarTime(_ on: Bool) { MenuBarTime.set(on); barTime = on; onMenuBarChange() }

  func connect() {
    /* The handoff happens in a browser and comes back through the URL
       scheme, so there is nothing to wait for here. */
    onConnect()
  }

  func disconnect() {
    let alert = NSAlert()
    alert.messageText = "Disconnect this Mac from your account?"
    alert.informativeText = """
    The menu bar app will stop showing your week and the ⌥⇧T shortcut will have nothing to start. Your time is safe. It lives in your account, not on this Mac. Anything not yet sent is still waiting to be sent, and disconnecting discards it.

    You can connect again at any time.
    """
    alert.alertStyle = .warning
    alert.addButton(withTitle: "Disconnect")
    alert.addButton(withTitle: "Cancel")
    guard alert.runModal() == .alertFirstButtonReturn else { return }
    onDisconnect { [weak self] in Task { @MainActor in self?.refresh() } }
  }

  /* One version, read from the bundle: build.sh writes it from
     extension/manifest.json, the same line the Chrome extension carries. */
  var version: String {
    let info = Bundle.main.infoDictionary
    let short = info?["CFBundleShortVersionString"] as? String ?? "unknown"
    return "Version " + short
  }

  var copyright: String {
    (Bundle.main.infoDictionary?["NSHumanReadableCopyright"] as? String) ?? "© 2026 Space Cherries LLC"
  }
}

/* ------------------------------------------------------------ the window */

struct SettingsView: View {
  static let width: CGFloat = 480
  @ObservedObject var model: SettingsModel
  var bringForward: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      /* The mark, and which build this is. */
      VStack(spacing: 8) {
        Wordmark(height: 24)
        Text(model.version)
          .font(Face.sans(12))
          .foregroundStyle(Paper.muted)
          .textSelection(.enabled)
      }
      .padding(.top, 34)
      .padding(.bottom, 22)

      SettingsGroup(title: "General") {
        SwitchRow(
          title: "Open at login",
          detail: model.loginAvailable
            ? "Involets starts quietly in the menu bar when you log in."
            : "Move Involets to your Applications folder first. macOS only keeps a login item for an app it can find again.",
          isOn: Binding(get: { model.login }, set: { model.setLogin($0) }),
          enabled: model.loginAvailable
        )
        RowDivider()
        SwitchRow(
          title: "Show in the Dock",
          detail: "Off leaves Involets in the menu bar only, with no Dock tile and no ⌘-Tab entry.",
          isOn: Binding(get: { model.dock }, set: { model.setDock($0, then: bringForward) })
        )
      }

      SettingsGroup(title: "Timer") {
        SwitchRow(
          title: "Start and stop with ⌥⇧T",
          detail: "Works whichever app you are in.",
          isOn: Binding(get: { model.hotkey }, set: { model.setHotkey($0) })
        )
        RowDivider()
        SwitchRow(
          title: "Show the running time in the menu bar",
          detail: "Off keeps the mark and nothing else while a timer runs.",
          isOn: Binding(get: { model.barTime }, set: { model.setBarTime($0) })
        )
      }

      SettingsGroup(title: "Updates") {
        UpdatesRow(updater: Updater.shared)
        RowDivider()
        SwitchRow(
          title: "Check for updates automatically",
          detail: "Involets looks for a new version on the website when it starts and every few hours.",
          isOn: Binding(get: { Updater.shared.autoCheck }, set: { Updater.shared.autoCheck = $0; model.objectWillChange.send() })
        )
        RowDivider()
        SwitchRow(
          title: "Install updates automatically",
          detail: "Updates download on their own and are in place the next time Involets opens. Off, Involets asks you first.",
          isOn: Binding(get: { Updater.shared.autoInstall }, set: { Updater.shared.autoInstall = $0; model.objectWillChange.send() })
        )
      }

      SettingsGroup(title: "Account") {
        AccountRow(model: model)
      }

      Footer(copyright: model.copyright)
        .padding(.top, 10)
        .padding(.bottom, 22)
    }
    .padding(.horizontal, 22)
    .frame(width: Self.width)
    .fixedSize(horizontal: false, vertical: true)
    .background(Paper.raised)
    .environment(\.colorScheme, .light)
  }
}

/* A titled card of rows, the grouped look System Settings uses. */
private struct SettingsGroup<Content: View>: View {
  var title: String
  @ViewBuilder var content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(title.uppercased())
        .font(Face.sans(11, .medium)).tracking(0.66)
        .foregroundStyle(Paper.muted)
        .padding(.leading, 4)
      VStack(spacing: 0) { content }
        .background(
          RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.raised)
        )
        .overlay(
          RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Paper.border)
        )
    }
    .padding(.bottom, 16)
  }
}

private struct RowDivider: View {
  var body: some View {
    Paper.hairline.frame(height: 1).padding(.leading, 14)
  }
}

/* A switch with the sentence that says what it does. The whole row is the
   label, so VoiceOver reads the title and the explanation together. */
private struct SwitchRow: View {
  var title: String
  var detail: String
  @Binding var isOn: Bool
  var enabled: Bool = true

  var body: some View {
    HStack(alignment: .center, spacing: 16) {
      VStack(alignment: .leading, spacing: 3) {
        Text(title)
          .font(Face.sans(14, .medium))
          .foregroundStyle(enabled ? Paper.title : Paper.muted)
        Text(detail)
          .font(Face.sans(13))
          .foregroundStyle(Paper.muted)
          .fixedSize(horizontal: false, vertical: true)
      }
      Spacer(minLength: 8)
      Switch(isOn: $isOn, enabled: enabled)
        .accessibilityLabel(title)
        .accessibilityHint(detail)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 11)
    .contentShape(Rectangle())
  }
}

/* Which version this is, what the website has, and the button that goes
   between them: Check for updates, or Update to the newer one. */
private struct UpdatesRow: View {
  @ObservedObject var updater: Updater

  var body: some View {
    HStack(alignment: .center, spacing: 12) {
      Glyph(name: updater.required ? "triangle-alert" : (updater.hasUpdate ? "download" : "refresh-cw"), size: 16,
            color: updater.required ? Paper.coral : Paper.title)
        .frame(width: 34, height: 34)
        .background(Circle().fill(updater.hasUpdate ? (updater.required ? Color(hex: 0xFCE9E7) : Paper.accent) : Paper.sunken))
      VStack(alignment: .leading, spacing: 3) {
        Text("Version " + Updater.current)
          .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
        Text(updater.statusLine)
          .font(Face.sans(13))
          .foregroundStyle(updater.required ? Paper.coral : Paper.muted)
          .fixedSize(horizontal: false, vertical: true)
      }
      Spacer(minLength: 8)
      if updater.hasUpdate {
        PillButton(title: "Update", style: .primary) {
          updater.confirmAndInstall()
        }
      } else {
        PillButton(title: updater.busy ? "Checking…" : "Check now", style: .secondary, enabled: !updater.busy) {
          updater.check(manual: true)
        }
      }
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 12)
  }
}

/* Connected: whose account, and the way out. Not connected: what connecting
   does, and the way in. */
private struct AccountRow: View {
  @ObservedObject var model: SettingsModel

  var body: some View {
    HStack(alignment: .center, spacing: 12) {
      Glyph(name: model.connected ? "user" : "link", size: 16, color: Paper.title)
        .frame(width: 34, height: 34)
        .background(Circle().fill(model.connected ? Paper.accent : Paper.sunken))

      VStack(alignment: .leading, spacing: 3) {
        Text(model.connected ? "Connected" : "Not connected")
          .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
        Text(model.connected
             ? (model.email ?? "your account")
             : "Connecting opens Involets in your browser and hands the session back.")
          .font(Face.sans(13))
          .foregroundStyle(Paper.muted)
          .fixedSize(horizontal: false, vertical: true)
          .textSelection(.enabled)
      }
      Spacer(minLength: 8)
      if model.connected {
        PillButton(title: "Disconnect…", style: .secondary) { model.disconnect() }
      } else {
        PillButton(title: "Connect this Mac", style: .primary) { model.connect() }
      }
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 12)
  }
}

/* The legal pages and the copyright: about the product, so there whether or
   not this Mac is connected. They open in the browser, where they live. */
private struct Footer: View {
  var copyright: String

  var body: some View {
    VStack(spacing: 8) {
      HStack(spacing: 6) {
        FooterLink(title: "Privacy", path: "privacy")
        Dot()
        FooterLink(title: "Terms", path: "terms")
        Dot()
        FooterLink(title: "Support", path: "support")
        Dot()
        FooterLink(title: "involets.com", path: "")
      }
      Text(copyright + ". All rights reserved.")
        .font(Face.sans(12))
        .foregroundStyle(Paper.muted)
    }
    .frame(maxWidth: .infinity)
  }

  private struct Dot: View {
    var body: some View {
      Text("·").font(Face.sans(12)).foregroundStyle(Paper.muted)
    }
  }

  private struct FooterLink: View {
    var title: String
    var path: String
    @State private var hovering = false

    var body: some View {
      /* A Button, not a Link: SwiftUI's Link turns the pointer into a
         pointing hand, and Involets keeps the arrow everywhere. */
      Button { NSWorkspace.shared.open(Site.url.appendingPathComponent(path)) } label: {
        Text(title)
          .font(Face.sans(12, .medium))
          .foregroundStyle(hovering ? Paper.title : Paper.secondary)
          .underline(hovering)
      }
      .buttonStyle(.plain)
      .accessibilityAddTraits(.isLink)
      .onHover { hovering = $0 }
      .help(Site.url.appendingPathComponent(path).absoluteString)
    }
  }
}
