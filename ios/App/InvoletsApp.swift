import SwiftUI

/* Involets for iPhone and iPad.
 *
 * Rebuilt in November 2026 as a smaller app: the home screen is a fixed grid
 * of the desk's core apps on the wallpaper, each app full screen under its
 * own bar. The sign-in, the timer and the desk's records each have one model
 * (SessionModel, then TimerModel and DeskStore as they return), handed down
 * through the environment. */
@main
struct InvoletsApp: App {
  @State private var session = SessionModel()
  @State private var router = Router()
  @Environment(\.scenePhase) private var scenePhase
  /* a connect link that came from outside the app, waiting for a yes */
  @State private var linkConfirm: Confirm?

  init() { Face.register() }

  var body: some Scene {
    WindowGroup {
      Root()
        .environment(session)
        .environment(session.timer)
        .environment(session.desk)
        .environment(router)
        .environment(\.colorScheme, .light)
        .tint(Paper.title)
        .noEdgeGlass()
        .task { await session.start() }
        .onOpenURL(perform: open)
        .confirmCard($linkConfirm)
        .onChange(of: scenePhase) { _, phase in
          if phase == .active, session.phase == .ready { Task { await session.refresh() } }
        }
        /* signed out (or the account deleted): the next sign-in opens on the home screen */
        .onChange(of: session.phase) { _, phase in
          if phase == .signedOut { router.home(); router.sheet = nil; router.confirm = nil }
        }
    }
  }

  private func open(_ url: URL) {
    /* involets://connect?code=… from outside the app: a link anybody can
       send signs this phone in to whichever account made the code, so it is
       asked about first. Scanning the QR inside the app is the person's own
       act and is not. */
    if url.host == "connect" {
      linkConfirm = Confirm(
        title: "Connect this " + (UIDeviceShim.isPad ? "iPad?" : "phone?"),
        message: "Only continue if you just showed this code on your own desk, in Settings → Time tracking. A link from anybody else signs you in to their account, not yours.",
        action: "Connect", danger: false, cancel: "Cancel"
      ) { Task { if let error = await session.open(url) { session.trouble = error } } }
      return
    }
    Task { if let error = await session.open(url) { session.trouble = error } }
  }
}

private struct Root: View {
  @Environment(SessionModel.self) private var session

  var body: some View {
    Group {
      switch session.phase {
      case .loading: LoadingView()
      case .signedOut: SignInView()
      case .needsCode: CodeView()
      case .ready: Shell()
      }
    }
    .overlay(alignment: .top) { Trouble() }
  }
}

/* What the account refused, or the phone could not send, on butter at the
   top for a few seconds. */
struct Trouble: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer

  var body: some View {
    if let text = session.trouble ?? timer.trouble {
      Strip(icon: "circle-alert", text: text) { dismiss() }
        .padding(.horizontal, 16)
        /* in from the top; out softly, a short lift and a fade */
        .transition(.asymmetric(insertion: .move(edge: .top).combined(with: .opacity),
                                removal: .offset(y: -8).combined(with: .opacity)))
        .task(id: text) {
          try? await Task.sleep(for: .seconds(6))
          dismiss()
        }
    }
  }

  private func dismiss() {
    withAnimation(.easeOut(duration: 0.15)) { session.trouble = nil; timer.trouble = nil }
  }
}
