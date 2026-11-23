import SwiftUI

/* Involets for the Mac: a timer in the menu bar, and a window with the
 * desk's records in it. One model behind both (AppModel), so the panel and
 * the window can never disagree about what is running.
 *
 * Scenes: the window ("main", a sidebar of the desk's apps) and Settings
 * (what this Mac decides). The status item and its popover are AppKit's
 * (AppDelegate). The menu bar's commands: Timer (Start or Stop ⌘↩, Add
 * Time ⌘N, Timesheet ⌘T), the sidebar's sections ⌘1…⌘9 under View, and
 * Refresh ⌘R. */
@main
struct InvoletsApp: App {
  @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
  private let model = AppModel.shared

  var body: some Scene {
    Window("Involets", id: "main") {
      MainWindow()
        .environment(model)
        .frame(minWidth: 860, minHeight: 560)
    }
    .defaultSize(width: 1180, height: 760)
    .defaultLaunchBehavior(.suppressed)
    .restorationBehavior(.disabled)
    .commands {
      InvoletsCommands(model: model)
    }

    Settings {
      MacSettingsView()
        .environment(model)
    }
  }
}

struct InvoletsCommands: Commands {
  var model: AppModel
  @Environment(\.openWindow) private var openWindow
  @Environment(\.openSettings) private var openSettings

  var body: some Commands {
    let _ = capture()
    CommandGroup(after: .appInfo) {
      Button("Check for Updates…") { Updater.shared.install() }
    }
    CommandGroup(replacing: .newItem) {
      Button("Add Time…") { addTime() }
        .keyboardShortcut("n")
        .disabled(model.phase != .ready || model.timer.snapshot.trackable.isEmpty)
    }
    CommandMenu("Timer") {
      Button(model.timer.isRunning ? "Stop the Timer" : "Start the Timer") { model.toggle() }
        .keyboardShortcut(.return, modifiers: .command)
        .disabled(model.phase != .ready)
      Menu("Start") {
        let list = Array(model.timer.snapshot.startable.filter(\.tracksTime).prefix(8))
        if list.isEmpty { Text("Nothing to start yet") }
        ForEach(list) { p in
          Button(p.name) {
            let snap = model.timer.snapshot
            let last = snap.entries.last { $0.project == p.id && $0.day == snap.today }
            model.start(p.id, description: last?.description ?? "", entry: last?.id)
          }
        }
      }
      .disabled(model.phase != .ready)
      Button("Add Time…") { addTime() }
        .disabled(model.phase != .ready || model.timer.snapshot.trackable.isEmpty)
      Divider()
      Button("Open Timesheet") { WindowOpener.openMain(.timesheet) }
        .keyboardShortcut("t")
      Button("Show the Panel") { AppDelegate.shared?.showPopover() }
        .keyboardShortcut("k")
    }
    CommandGroup(before: .sidebar) {
      ForEach(Pane.allCases) { s in
        Button(s.title) { WindowOpener.openMain(s) }
          .keyboardShortcut(s.key, modifiers: .command)
      }
      Divider()
      Button("Refresh") { Task { await model.refresh() } }
        .keyboardShortcut("r")
        .disabled(model.phase != .ready)
      Divider()
    }
    CommandGroup(replacing: .help) {
      Button("Involets Help") { NSWorkspace.shared.open(Client.siteURL("/help")) }
      Button("Open the Desk in Your Browser") { NSWorkspace.shared.open(Client.siteURL("/app")) }
      Button("Contact Support") { NSWorkspace.shared.open(Client.siteURL("/support")) }
    }
  }

  /* The actions SwiftUI hands to commands, kept for AppKit's callers (the
     status item, its menu, the Dock). */
  private func capture() {
    WindowOpener.openWindow = openWindow
    WindowOpener.openSettingsAction = openSettings
  }

  /* In the window when it is in front, in the panel otherwise. */
  private func addTime() {
    if NSApp.keyWindow?.identifier?.rawValue.hasPrefix("main") == true {
      model.timer.sheet = model.timer.newDraft()
    } else {
      AppDelegate.shared?.showPopover()
      model.panelSheet = model.timer.newDraft()
    }
  }
}
