import SwiftUI

/* Involets for iPhone and iPad: the timer, and nothing the Chrome extension
 * does not do. */
@main
struct InvoletsApp: App {
  @StateObject private var model = AppModel()
  @Environment(\.scenePhase) private var scenePhase

  init() { Face.register() }

  var body: some Scene {
    WindowGroup {
      Root()
        .environmentObject(model)
        .environment(\.colorScheme, .light)
        .tint(Paper.title)
        .task { await model.load() }
        .onOpenURL { url in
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
      PanelScreen()
    }
  }
}
