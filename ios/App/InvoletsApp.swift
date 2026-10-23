import SwiftUI

/* Involets for iPhone and iPad: the desk's phone home, native — the timer,
 * and the desk's own apps (1.14.00). */
@main
struct InvoletsApp: App {
  @StateObject private var model = AppModel()
  @StateObject private var desk = Desk.shared
  @StateObject private var home = Home()
  @StateObject private var nav = Nav()
  @Environment(\.scenePhase) private var scenePhase

  init() { Face.register() }

  var body: some Scene {
    WindowGroup {
      Root()
        .noEdgeGlass()
        .environmentObject(model)
        .environmentObject(desk)
        .environmentObject(home)
        .environmentObject(nav)
        .environment(\.colorScheme, .light)
        .tint(Paper.title)
        .task { await model.load() }
        .onOpenURL { url in
          /* involets://app/<app>[/<settings section>]: an app opened straight away
             (the home screen widget's links) */
          if url.host == "app" {
            let parts = url.pathComponents.filter { $0 != "/" }
            if let key = parts.first.flatMap(AppKey.init(rawValue:)) {
              nav.open(key, parts.count > 1 ? SettingsSection(rawValue: parts[1]).map(Route.settings) : nil)
            }
            return
          }
          Task { if let error = await model.open(url) { model.trouble = error } }
        }
        .onChange(of: scenePhase) { _, phase in
          if phase == .active, model.phase == .ready { Task { await model.refresh() } }
        }
    }
  }
}

private struct Root: View {
  @EnvironmentObject var model: AppModel

  var body: some View {
    switch model.phase {
    case .loading:
      VStack(spacing: 14) {
        Wordmark(height: 26)
        ProgressView()
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Paper.raised)
    case .signedOut:
      SignInView()
    case .needsCode:
      CodeView()
    case .ready:
      Shell()
    }
  }
}
