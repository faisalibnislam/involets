import SwiftUI
import CoreSpotlight

/* Involets for iPhone and iPad: the web app, screen for screen, in SwiftUI
 * (December 2026, ios-native/PLAN-web-rebuild.md). The models are the earlier
 * app's, unchanged in what they do: SessionModel (signed out, code, ready),
 * TimerModel over Shared/Client.swift, and DeskStore for desk:load and
 * desk:save. Everything drawn is the web's: the phone layout on iPhone, the
 * desk on iPad, its own menus, sheets and controls, no Liquid Glass. */
@main
struct InvoletsApp: App {
  @State private var session = SessionModel()
  @State private var nav = DeskNav()
  @State private var overlay = Overlay()
  @State private var notes = Notifications()
  @Environment(\.scenePhase) private var scenePhase

  /* crash reports first, so a crash while the app starts is caught too */
  init() { CrashReports.start(); Face.register() }

  var body: some Scene {
    WindowGroup {
      RootView()
        .environment(session)
        .environment(session.timer)
        .environment(session.desk)
        .environment(nav)
        .environment(overlay)
        .environment(notes)
        .task {
          /* the notification centre works out its notices from these */
          notes.attach(session.desk, session.timer)
          #if DEBUG
          let env = ProcessInfo.processInfo.environment
          if env["IV_SAMPLE"] != nil {
            session.startSample()
            /* IV_OPEN=projects opens an app; IV_PUSH=project:p101 pushes a page (screenshots) */
            if let o = env["IV_OPEN"], let a = DeskApp(rawValue: o) { nav.open(a) }
            if let p = env["IV_PUSH"] {
              let parts = p.split(separator: ":", maxSplits: 1).map(String.init)
              switch (parts.first, parts.count > 1 ? parts[1] : "") {
              case ("project", let id): nav.show(.project(id))
              case ("client", let id): nav.show(.client(id))
              case ("invoice", let id): nav.show(.invoice(id))
              case ("settings", let id): nav.show(.settings(id))
              case ("ticket", let id): nav.show(.ticket(id))
              case ("trash", _): nav.show(.trash)
              default: break
              }
            }
            return
          }
          #endif
          await session.start()
        }
        .onOpenURL(perform: open)
        .onContinueUserActivity("app.involets.open", perform: nav.continueActivity)
        .onContinueUserActivity(CSSearchableItemActionType, perform: nav.continueActivity)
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
    if url.host == "connect" {
      overlay.confirm(UIDeviceShim.isPad ? "Connect this iPad?" : "Connect this phone?",
                      message: "Continue only if you just showed this code on your own desk, in Settings → Time tracking. A link from someone else would sign you in to their account instead of yours.",
                      confirm: "Connect", danger: false) {
        Task { if let e = await session.open(url) { session.trouble = e } }
      }
      return
    }
    if nav.open(url) { return }
    Task { if let error = await session.open(url) { session.trouble = error } }
  }
}

private struct RootView: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    Group {
      switch session.phase {
      case .loading:
        ZStack {
          WallpaperBackground()
          ProgressView().controlSize(.large).tint(P.ink)
        }
      case .signedOut: SignInView()
      case .needsCode: CodeView()
      case .ready: DeskRoot()
      }
    }
    .animation(.smooth, value: session.phase)
    .overlay(alignment: .top) { TroubleBanner() }
    .overlayHost()
    /* the timer sheet, the web's bottom sheet, whoever asks for it */
    .onChange(of: timer.sheet) { _, draft in
      if let draft { overlay.present { EntrySheet(draft: draft) } }
    }
    /* a change is announced as it is made; when the account then refuses it,
       the banner says so and the announcement goes */
    .onChange(of: desk.trouble) { _, trouble in
      if trouble != nil { overlay.toast = nil }
    }
  }
}

/* What the account refused, or the device could not send: a white banner
   at the top for a few seconds. */
private struct TroubleBanner: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk

  private var text: String? { session.trouble ?? timer.trouble ?? desk.trouble }

  var body: some View {
    if let text {
      HStack(spacing: 10) {
        Icon("triangle-alert", size: 16)
        Text(text).font(Typo.bodyMedium)
      }
      .foregroundStyle(P.ink)
      .padding(.horizontal, 16).padding(.vertical, 12)
      .paper(Radius.lg, fill: P.butter, elevation: .float)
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
