import SwiftUI
import CoreSpotlight

/* Involets for iPhone and iPad, rebuilt as a native app (November 2026).
 *
 * The models are the earlier app's, unchanged in what they do: SessionModel
 * (signed out, code, ready), TimerModel over Shared/Client.swift, and
 * DeskStore for desk:load and desk:save. What changed is everything drawn:
 * the system's tab bar and sidebar, navigation, lists, forms, menus, sheets
 * and Liquid Glass, in light and dark, with Involets' colours, tiles and
 * wallpapers. */
@main
struct InvoletsApp: App {
  @State private var session = SessionModel()
  @State private var nav = Navigator()
  @Environment(\.scenePhase) private var scenePhase
  /* a connect link that came from outside the app, waiting for a yes */
  @State private var pendingConnect: URL?

  /* crash reports first, so a crash while the app starts is caught too */
  init() { CrashReports.start(); Face.register() }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(session)
        .environment(session.timer)
        .environment(session.desk)
        .environment(nav)
        .task { await session.start() }
        .onOpenURL(perform: open)
        .onContinueUserActivity("app.involets.open", perform: nav.continueActivity)
        .onContinueUserActivity(CSSearchableItemActionType, perform: nav.continueActivity)
        .alert(UIDeviceShim.isPad ? "Connect this iPad?" : "Connect this phone?",
               isPresented: Binding(get: { pendingConnect != nil }, set: { if !$0 { pendingConnect = nil } })) {
          Button("Connect") {
            if let url = pendingConnect { Task { if let e = await session.open(url) { session.trouble = e } } }
            pendingConnect = nil
          }
          Button("Cancel", role: .cancel) { pendingConnect = nil }
        } message: {
          Text("Only continue if you just showed this code on your own desk, in Settings → Time tracking. A link from anybody else signs you in to their account, not yours.")
        }
        .onChange(of: scenePhase) { _, phase in
          if phase == .active, session.phase == .ready { Task { await session.refresh() } }
        }
        .onChange(of: session.phase) { _, phase in
          if phase == .signedOut { nav.reset() }
          /* crash reports name the account now signed in, or nobody */
          CrashReports.signedIn(Vault.session()?.accessToken)
        }
    }
  }

  private func open(_ url: URL) {
    /* involets://connect?code=… from outside the app: a link anybody can
       send signs this device in to whichever account made the code, so it
       is asked about first. Scanning the QR inside the app is the person's
       own act and is not. */
    if url.host == "connect" { pendingConnect = url; return }
    if nav.open(url) { return }
    Task { if let error = await session.open(url) { session.trouble = error } }
  }
}

private struct RootView: View {
  @Environment(SessionModel.self) private var session

  var body: some View {
    Group {
      switch session.phase {
      case .loading:
        ZStack {
          WallpaperBackground()
          ProgressView().controlSize(.large)
        }
      case .signedOut: SignInView()
      case .needsCode: CodeView()
      case .ready: MainView()
      }
    }
    .animation(.smooth, value: session.phase)
    .overlay(alignment: .top) { TroubleBanner() }
  }
}

/* What the account refused, or the device could not send: a glass banner
   at the top for a few seconds. */
private struct TroubleBanner: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk

  private var text: String? { session.trouble ?? timer.trouble ?? desk.trouble }

  var body: some View {
    if let text {
      Label(text, systemImage: "exclamationmark.circle.fill")
        .font(.subheadline)
        .padding(.horizontal, 16).padding(.vertical, 12)
        .paperGlass(20)
        .padding(.horizontal, 16)
        .onTapGesture(perform: dismiss)
        .transition(.move(edge: .top).combined(with: .opacity))
        .task(id: text) {
          try? await Task.sleep(for: .seconds(6))
          dismiss()
        }
        .accessibilityAddTraits(.isButton)
        .accessibilityHint("Dismisses the message")
    }
  }

  private func dismiss() {
    withAnimation(.smooth) { session.trouble = nil; timer.trouble = nil; desk.trouble = nil }
  }
}
