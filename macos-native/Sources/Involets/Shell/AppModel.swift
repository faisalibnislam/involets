import SwiftUI
import AuthenticationServices
import CryptoKit
import Security

/* Who is signed in, and the two things the menu bar shows: the timer and the
 * week (TimerModel, /api/extension) and time away (AwayWatch).
 *
 * The sign-in is the Client's: the session in the keychain, renewed once at
 * a time, ended only when the server refuses a renewal. This model follows
 * it — loading, signed out, waiting for a two-factor code, or ready. */
@Observable
final class AppModel {
  static let shared = AppModel()

  enum Phase { case loading, signedOut, needsCode, ready }

  private(set) var phase: Phase = .loading
  let timer = TimerModel()
  let away = AwayWatch()
  private(set) var who: Snapshot.Who?
  private(set) var codeReason: String?
  var busy = false
  /* something the account refused or this Mac could not send */
  var trouble: String?
  /* the entry form, while it is open in the panel */
  var panelSheet: TimerModel.Draft?

  @ObservationIgnored private var tick: Timer?
  @ObservationIgnored private var ticks = 0

  init() {
    away.isRunning = { [weak self] in self?.timer.isRunning ?? false }
  }

  // MARK: - starting up

  func start() async {
    await LegacySession.adoptIfNeeded()
    away.begin()
    guard await Client.shared.signedIn else { phase = .signedOut; return }
    await timer.adoptCached()
    if timer.snapshot.connected {
      who = timer.snapshot.who
      phase = .ready
    }
    if let gate = await Client.shared.register(), gate.needs2fa {
      codeReason = gate.reason
      phase = .needsCode
      return
    }
    await refresh()
    schedule()
  }

  /* The week again every minute while something runs and every five when
     nothing does (background.js's alarm is a minute; the clock in the bar
     counts on its own between answers), plus on opening and on waking. */
  private func schedule() {
    tick?.invalidate()
    let t = Timer(timeInterval: 60, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self, self.phase == .ready else { return }
        self.ticks += 1
        if self.timer.isRunning || self.ticks % 5 == 0 { Task { await self.refresh() } }
      }
    }
    t.tolerance = 10
    RunLoop.main.add(t, forMode: .common)
    tick = t
  }

  func refresh() async {
    switch await timer.refresh() {
    case .fresh:
      who = timer.snapshot.who ?? who
      phase = .ready
    case .signedOut:
      signedOut()
    case .offline:
      if phase != .ready { phase = timer.snapshot.connected ? .ready : .signedOut }
    }
  }

  private func signedOut() {
    who = nil
    timer.reset()
    away.clear()
    codeReason = nil
    trouble = nil
    panelSheet = nil
    phase = .signedOut
  }

  func setSpace(_ team: String) {
    guard team != Vault.space else { return }
    Task { await timer.setSpace(team) }
  }

  // MARK: - the timer, with time away settled by each act

  func start(_ project: String?, description: String = "", entry: String? = nil) {
    away.clear()
    timer.start(project, description: description, entry: entry)
  }

  func stop() {
    away.clear()
    timer.stop()
  }

  /* ⌘↩ and ⌥⇧T: stop what runs, or pick up the last thing you were on.
     (The old app's shortcut sent a start with no project at all, which made
     an entry nobody could bill; the panel's own button always resumed.)
     With nothing to pick up, the panel opens on the form. */
  func toggle() {
    if timer.isRunning { stop(); return }
    away.clear()
    timer.startLatest()
    if let draft = timer.sheet {
      timer.sheet = nil
      panelSheet = draft
      AppDelegate.shared?.showPopover()
    }
  }

  func keepAway() { away.clear() }

  func trimAway() {
    guard let a = away.absence else { return }
    away.clear()
    timer.trim(until: a.since)
  }

  // MARK: - signing in

  private func handle(_ result: SignInResult) async -> String? {
    switch result {
    case .signedIn:
      phase = .loading
      await start()
      return nil
    case .needsCode(let reason):
      codeReason = reason
      phase = .needsCode
      return nil
    case .failed(let message):
      return message
    }
  }

  func signIn(email: String, password: String) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.signIn(email: email, password: password))
  }

  func verify(_ code: String) async -> String? {
    busy = true; defer { busy = false }
    if let error = await Client.shared.verify2fa(code) { return error }
    phase = .loading
    await start()
    return nil
  }

  func signOut() async {
    await Client.shared.signOut()
    signedOut()
  }

  // MARK: - connecting from the desk

  /* "Connect this Mac", as the old app did it: the desk's connect page
     (signed in there already, so no password is typed here) mints a code
     for the Mac and hands it back down involets://connect?session=…, with
     the nonce this Mac made. Only a nonce this Mac made, in the last ten
     minutes, is honoured, so a page somebody else wrote cannot push a
     sign-in at it. */
  @ObservationIgnored private var nonces: [String: Date] = [:]

  func connectURL() -> URL {
    let nonce = UUID().uuidString
    nonces[nonce] = Date()
    var c = URLComponents(url: Client.siteURL("/connect"), resolvingAgainstBaseURL: false)
    c?.queryItems = [URLQueryItem(name: "target", value: "mac"), URLQueryItem(name: "nonce", value: nonce)]
    return c?.url ?? Client.siteURL("/connect")
  }

  func connectFromDesk() {
    NSWorkspace.shared.open(connectURL())
  }

  /* True once, for a nonce this Mac made in the last ten minutes. */
  func spendNonce(_ nonce: String?) -> Bool {
    nonces = nonces.filter { Date().timeIntervalSince($0.value) < 600 }
    guard let nonce, nonces[nonce] != nil else { return false }
    nonces[nonce] = nil
    return true
  }

  /* An involets:// link. `connect?session=` is the desk's answer to Connect
     this Mac; `connect?code=` is a phone code from the desk, spent only after
     asking (AppDelegate); `auth?code=` is Google's answer. */
  func open(_ url: URL) async -> String? {
    guard url.scheme == "involets" else { return nil }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let code = items.first { $0.name == "code" }?.value ?? ""
    switch url.host {
    case "connect":
      if let packed = items.first(where: { $0.name == "session" })?.value {
        guard let p = Self.unpack(packed), spendNonce(p.nonce) else {
          return "That connection was not the one this Mac asked for. Choose Connect this Mac again."
        }
        busy = true; defer { busy = false }
        return await handle(await Client.shared.connect(code: p.code))
      }
      guard !code.isEmpty else { return nil }
      busy = true; defer { busy = false }
      return await handle(await Client.shared.connect(code: code))
    case "auth":
      guard !code.isEmpty else { return nil }
      busy = true; defer { busy = false }
      return await handle(await Client.shared.googleFinish(code: code))
    default:
      return nil
    }
  }

  /* base64url JSON { type: "involets:device", code, nonce, … } (public/connect.html) */
  static func unpack(_ packed: String) -> (code: String, nonce: String?)? {
    var b64 = packed.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64 += "=" }
    guard let data = Data(base64Encoded: b64),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let code = obj["code"] as? String, !code.isEmpty else { return nil }
    return (code, obj["nonce"] as? String)
  }

  // MARK: - Continue with Google

  @ObservationIgnored private var webSession: ASWebAuthenticationSession?
  @ObservationIgnored private let anchor = WindowAnchor()

  func google() async -> String? {
    busy = true; defer { busy = false }
    let url: URL
    do { url = try await Client.shared.googleStart() } catch {
      return (error as? APIError)?.message ?? "Google sign-in is not available right now. Use your email and password instead."
    }
    let callback: URL? = await withCheckedContinuation { (c: CheckedContinuation<URL?, Never>) in
      let s = ASWebAuthenticationSession(url: url, callback: .customScheme("involets")) { url, _ in
        c.resume(returning: url)
      }
      s.presentationContextProvider = anchor
      s.prefersEphemeralWebBrowserSession = false
      webSession = s
      if !s.start() { c.resume(returning: nil) }
    }
    webSession = nil
    guard let callback,
          let code = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value
    else { return nil }
    return await handle(await Client.shared.googleFinish(code: code))
  }
}

extension AppModel {
  // MARK: - Sign in with Apple

  /* Only a build signed with the entitlement can ask Apple: a Developer ID
     build with its provisioning profile embedded (build.sh). A build without
     one (a local build, or no profile yet) does not show the button rather
     than show one that cannot work. */
  static let canSignInWithApple: Bool = {
    guard let task = SecTaskCreateFromSelf(nil) else { return false }
    return SecTaskCopyValueForEntitlement(task, "com.apple.developer.applesignin" as CFString, nil) != nil
  }()

  /* A fresh nonce for one request: Apple signs its hash into the identity
     token, and the server checks it against this. */
  static func appleNonce() -> (raw: String, hashed: String) {
    var bytes = [UInt8](repeating: 0, count: 32)
    _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
    let raw = bytes.map { String(format: "%02x", $0) }.joined()
    let hashed = SHA256.hash(data: Data(raw.utf8)).map { String(format: "%02x", $0) }.joined()
    return (raw, hashed)
  }

  /* Apple's answer, as the button hands it back. Nil when signed in, or
     when the person closed Apple's sheet; otherwise what to show. */
  func apple(_ result: Result<ASAuthorization, Error>, nonce: String) async -> String? {
    switch result {
    case .failure(let e):
      if (e as? ASAuthorizationError)?.code == .canceled { return nil }
      return "Signing in with Apple did not work. Try again."
    case .success(let auth):
      guard let credential = auth.credential as? ASAuthorizationAppleIDCredential,
            let tokenData = credential.identityToken, let token = String(data: tokenData, encoding: .utf8) else {
        return "Signing in with Apple did not work. Try again."
      }
      let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
      let name = credential.fullName.map { PersonNameComponentsFormatter().string(from: $0) }
      busy = true; defer { busy = false }
      return await handle(await Client.shared.appleSignIn(identityToken: token, nonce: nonce, code: code, name: name))
    }
  }
}

/* Where the Google sheet hangs: the panel's window, or any. */
final class WindowAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
  nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    MainActor.assumeIsolated { NSApp.keyWindow ?? NSApp.windows.first ?? NSWindow() }
  }
}
