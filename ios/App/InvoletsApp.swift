import SwiftUI

/* Involets for iPhone and iPad.
 *
 * Rebuilt in November 2026 as a smaller app: the home screen is a fixed grid
 * of the desk's core apps on the wallpaper, each app full screen under its
 * own bar. Sign-in, the timer and the apps come back phase by phase; until
 * sign-in does, a Debug build opens the shell with `-InvoletsShell YES`. */
@main
struct InvoletsApp: App {
  @State private var router = Router()

  init() { Face.register() }

  var body: some Scene {
    WindowGroup {
      Root()
        .environment(router)
        .environment(\.colorScheme, .light)
        .tint(Paper.title)
        .noEdgeGlass()
    }
  }
}

private struct Root: View {
  var body: some View {
    if showShell {
      Shell()
    } else {
      SignedOut()
    }
  }

  private var showShell: Bool {
    #if DEBUG
    UserDefaults.standard.bool(forKey: "InvoletsShell")
    #else
    false
    #endif
  }
}

/* Signed out. The sign-in methods arrive in phase 1. */
private struct SignedOut: View {
  var body: some View {
    WallCard {
      VStack(alignment: .leading, spacing: 8) {
        Text("Sign in").font(Face.figure(26, .medium)).foregroundStyle(Paper.title)
        Text("Invoicing and time tracking, on your phone.").font(Face.sans(15)).foregroundStyle(Paper.secondary)
      }
    }
  }
}
