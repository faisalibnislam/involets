import AppKit

/* Settings, in a window, because the Mac has always kept them in one.
 *
 * They were in the status item's right-click menu, which works and is what
 * every small menu bar app does -- and is also somewhere nobody looks. More
 * to the point, a menu is a poor place to say anything: a login item that
 * macOS will refuse needs a sentence of explanation, and a menu row has no
 * room for one.
 *
 * What is in here is deliberately only what this Mac decides. Everything
 * about your time -- rates, rounding, the working week -- belongs to the
 * account and is set on the desk, where it follows you between machines. A
 * second copy of any of that here would be a second copy to drift.
 *
 * Nothing is applied on a close: each control acts the moment it is used,
 * which is the convention and also the honest arrangement, since half of
 * these are system state that can be changed from outside this window
 * anyway. The window re-reads everything each time it opens for exactly
 * that reason.
 */
final class SettingsWindowController: NSWindowController {
  private let store: Store
  private let onConnect: () -> Void
  private let onDisconnect: (@escaping () -> Void) -> Void
  private let onMenuBarChange: () -> Void

  private var login = NSButton()
  private var dock = NSButton()
  private var hotkey = NSButton()
  private var barTime = NSButton()
  private var loginNote = NSTextField()
  private var account = NSTextField()
  private var accountButton = NSButton()

  init(store: Store,
       onConnect: @escaping () -> Void,
       onDisconnect: @escaping (@escaping () -> Void) -> Void,
       onMenuBarChange: @escaping () -> Void) {
    self.store = store
    self.onConnect = onConnect
    self.onDisconnect = onDisconnect
    self.onMenuBarChange = onMenuBarChange

    let window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 460, height: 400),
      styleMask: [.titled, .closable],
      backing: .buffered,
      defer: false
    )
    window.title = "Settings"
    window.isReleasedWhenClosed = false
    super.init(window: window)
    let content = build()
    window.contentView = content
    /* Sized to what is in it, so a sentence that wraps to a second line does
       not end up against the bottom edge. */
    window.setContentSize(content.fittingSize)
    window.center()
  }

  required init?(coder: NSCoder) { fatalError("not from a nib") }

  /* Shown, and brought to the front of whatever else is open. An accessory
     app has no windows in the ⌘-Tab sense, so it has to ask. */
  func present() {
    refresh()
    NSApp.activate(ignoringOtherApps: true)
    window?.makeKeyAndOrderFront(nil)
  }

  // MARK: - the window

  private func build() -> NSView {
    let content = NSView()

    let rows = NSStackView()
    rows.orientation = .vertical
    rows.alignment = .leading
    rows.spacing = 18
    rows.translatesAutoresizingMaskIntoConstraints = false

    rows.addArrangedSubview(heading("General"))

    login = check("Open at login", #selector(toggleLogin))
    loginNote = note("")
    rows.addArrangedSubview(row(login, loginNote))

    dock = check("Show in the Dock", #selector(toggleDock))
    rows.addArrangedSubview(row(dock, note("Off leaves Involets in the menu bar only — no Dock tile and no ⌘-Tab entry.")))

    hotkey = check("Start and stop with ⌥⇧T", #selector(toggleHotkey))
    rows.addArrangedSubview(row(hotkey, note("Works whichever app you are in.")))

    barTime = check("Show the running time in the menu bar", #selector(toggleBarTime))
    rows.addArrangedSubview(row(barTime, note("Off keeps the mark and nothing else while a timer runs.")))

    let line = NSBox()
    line.boxType = .separator
    line.translatesAutoresizingMaskIntoConstraints = false
    rows.addArrangedSubview(line)
    line.widthAnchor.constraint(equalToConstant: 396).isActive = true

    rows.addArrangedSubview(heading("Account"))
    account = note("", width: 396)
    accountButton = NSButton(title: "Connect this Mac…", target: self, action: #selector(accountAction))
    accountButton.bezelStyle = .rounded
    rows.addArrangedSubview(row(nil, account, accountButton))

    content.addSubview(rows)
    NSLayoutConstraint.activate([
      rows.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 32),
      rows.trailingAnchor.constraint(lessThanOrEqualTo: content.trailingAnchor, constant: -32),
      rows.topAnchor.constraint(equalTo: content.topAnchor, constant: 26),
      rows.bottomAnchor.constraint(equalTo: content.bottomAnchor, constant: -26),
    ])
    return content
  }

  private func heading(_ text: String) -> NSTextField {
    let label = NSTextField(labelWithString: text)
    label.font = .systemFont(ofSize: NSFont.systemFontSize, weight: .semibold)
    return label
  }

  /* Width pinned rather than preferred: a wrapping label left to its own
     devices takes the width it is given and then truncates the last line
     instead of wrapping, which is how "no ⌘-Tab entry" became "no ⌘-". */
  private func note(_ text: String, width: CGFloat = 376) -> NSTextField {
    let label = NSTextField(wrappingLabelWithString: text)
    label.font = .systemFont(ofSize: NSFont.smallSystemFontSize)
    label.textColor = .secondaryLabelColor
    label.isSelectable = false
    label.preferredMaxLayoutWidth = width
    label.widthAnchor.constraint(equalToConstant: width).isActive = true
    return label
  }

  private func check(_ title: String, _ action: Selector) -> NSButton {
    let button = NSButton(checkboxWithTitle: title, target: self, action: action)
    return button
  }

  /* A control with its explanation under it, indented to the control's text
     so the sentence reads as belonging to it. */
  private func row(_ control: NSView?, _ explanation: NSView, _ trailing: NSView? = nil) -> NSView {
    let column = NSStackView()
    column.orientation = .vertical
    column.alignment = .leading
    column.spacing = 3
    if let control = control { column.addArrangedSubview(control) }
    let indent = NSStackView()
    indent.orientation = .horizontal
    indent.alignment = .top
    indent.spacing = 0
    if control != nil {
      let spacer = NSView()
      spacer.widthAnchor.constraint(equalToConstant: 20).isActive = true
      indent.addArrangedSubview(spacer)
    }
    indent.addArrangedSubview(explanation)
    column.addArrangedSubview(indent)
    if let trailing = trailing {
      column.addArrangedSubview(trailing)
      column.setCustomSpacing(10, after: indent)
    }
    return column
  }

  // MARK: - what is true right now

  private func refresh() {
    login.state = LoginItem.isEnabled ? .on : .off
    dock.state = DockPresence.isOn ? .on : .off
    hotkey.state = Hotkey.shared.isEnabled ? .on : .off
    barTime.state = MenuBarTime.isOn ? .on : .off

    /* Said before it is needed rather than after it has failed: macOS keeps a
       login item only for an app it can find again, and an app still sitting
       in a build folder or a disk image is not one. */
    /* Offered only where it can work. A switch that can be turned on and
       then quietly does nothing is worse than one that explains itself. */
    login.isEnabled = LoginItem.canRegister
    loginNote.stringValue = LoginItem.canRegister
      ? "Involets starts quietly in the menu bar when you log in."
      : "Move Involets to your Applications folder first — macOS only keeps a login item for an app it can find again."

    let session = store.get(["session"])["session"] as? [String: Any]
    let email = session?["email"] as? String
    account.stringValue = session == nil
      ? "This Mac is not connected to an account yet. Connecting opens Involets in your browser and hands the session back."
      : "Connected as " + (email ?? "your account") + "."
    accountButton.title = session == nil ? "Connect this Mac…" : "Disconnect"
  }

  // MARK: - acts

  @objc private func toggleLogin() {
    LoginItem.set(login.state == .on)
    refresh()
  }

  @objc private func toggleDock() {
    DockPresence.set(dock.state == .on)
    /* Coming back to .regular activates the app, which sends this window
       behind the one that was in front. It asked to be here. */
    window?.makeKeyAndOrderFront(nil)
  }

  @objc private func toggleHotkey() { Hotkey.shared.set(hotkey.state == .on) }

  @objc private func toggleBarTime() {
    MenuBarTime.set(barTime.state == .on)
    onMenuBarChange()
  }

  @objc private func accountAction() {
    let connected = store.get(["session"])["session"] != nil
    guard connected else {
      onConnect()
      /* The handoff happens in a browser and comes back through the URL
         scheme, so there is nothing to wait for here. */
      return
    }
    let alert = NSAlert()
    alert.messageText = "Disconnect this Mac from your account?"
    alert.informativeText = """
    The menu bar app will stop showing your week and the ⌥⇧T shortcut will have nothing to start. Your time is safe — it lives in your account, not on this Mac. Anything not yet sent is still waiting to be sent, and disconnecting discards it.

    You can connect again at any time.
    """
    alert.alertStyle = .warning
    alert.addButton(withTitle: "Disconnect")
    alert.addButton(withTitle: "Cancel")
    guard alert.runModal() == .alertFirstButtonReturn else { return }
    onDisconnect { [weak self] in self?.refresh() }
  }
}
