import SwiftUI

/* Involets for the Mac: a timer in the menu bar, and nothing else in the
 * way. The status item and its panel are AppKit's (AppDelegate); this is the
 * one scene, Settings (⌘,), and the commands the menu bar shows while the
 * app is in front: Timer (Start or Stop ⌘↩, Start ▸, Add Time ⌘N, Open
 * Timesheet, Show the Panel ⌘K) and Check for Updates. Projects, clients,
 * invoices and the rest are on the desk, a click away. */
@main
struct InvoletsApp: App {
  @NSApplicationDelegateAdaptor(AppDelegate.self) private var delegate
  private let model = AppModel.shared

  /* crash reports first, so a crash while the app starts is caught too */
  init() { CrashReports.start() }

  var body: some Scene {
    Settings {
      MacSettingsView()
        .environment(model)
    }
    .commands {
      InvoletsCommands(model: model)
    }
  }
}

struct InvoletsCommands: Commands {
  var model: AppModel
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
      Button("Open Timesheet") { NSWorkspace.shared.open(Client.siteURL("/app?app=time")) }
        .keyboardShortcut("t")
      Button("Show the Panel") { AppDelegate.shared?.showPopover() }
        .keyboardShortcut("k")
    }
    CommandGroup(replacing: .help) {
      Button("Involets Help") { NSWorkspace.shared.open(Client.siteURL("/help")) }
      Button("Open Your Desk") { NSWorkspace.shared.open(Client.siteURL("/app")) }
      Button("Contact Support") { NSWorkspace.shared.open(Client.siteURL("/support")) }
    }
  }

  /* The action SwiftUI hands to commands, kept for AppKit's callers. */
  private func capture() {
    WindowOpener.openSettingsAction = openSettings
  }

  private func addTime() {
    AppDelegate.shared?.showPopover()
    model.panelSheet = model.timer.newDraft()
  }
}
