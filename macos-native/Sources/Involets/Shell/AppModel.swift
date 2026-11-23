import SwiftUI
import AuthenticationServices

/* Who is signed in, and what this Mac may open.
 *
 * The sign-in is the Client's: the session in the keychain, renewed once at
 * a time, ended only when the server refuses a renewal. This model follows
 * it — loading, signed out, waiting for a two-factor code, or ready — and
 * holds the three things every surface reads: the timer and the week
 * (TimerModel, /api/extension), the desk's records (DeskStore, desk:load and
 * desk:save) and time away (AwayWatch). The menu bar panel and the window
 * share this one instance, so they can never disagree. */
@Observable
final class AppModel {
  static let shared = AppModel()

  enum Phase { case loading, signedOut, needsCode, ready }

  private(set) var phase: Phase = .loading
  let timer = TimerModel()
  let desk = DeskStore()
  let away = AwayWatch()
  private(set) var who: Snapshot.Who?
  private(set) var codeReason: String?
  var busy = false
  /* something the account refused or this Mac could not send */
  var trouble: String?
  /* the sign-in is one a desk's code made for the old Mac app, which the
     account answers for the timer only: the window asks for a full one */
  private(set) var timerOnly = Vault.timerOnly
  /* the window's open section, and the panel's entry form while it is open */
  var section: Pane = .overview
  var panelSheet: TimerModel.Draft?
  /* the record open in its section, when one is */
  var projectID: String?
  var clientID: String?
  var invoiceID: String?
  /* the question over the window before an invoice action */
  var ask: WindowQuestion?

  func openProject(_ id: String) { projectID = id; section = .projects; WindowOpener.openMain() }
  func openClient(_ id: String) { clientID = id; section = .clients; WindowOpener.openMain() }
  func openInvoice(_ id: String) { invoiceID = id; section = .invoices; WindowOpener.openMain() }

  @ObservationIgnored private var tick: Timer?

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
     nothing does (background.js's alarm is a minute; the panel's clock
     counts on its own between answers), plus on opening and on waking. */
  private func schedule() {
    tick?.invalidate()
    let t = Timer(timeInterval: 60, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self, self.phase == .ready else { return }
        self.ticks += 1
        if self.timer.isRunning || self.ticks % 5 == 0 { Task { await self.refreshTimer() } }
      }
    }
    t.tolerance = 10
    RunLoop.main.add(t, forMode: .common)
    tick = t
  }
  @ObservationIgnored private var ticks = 0

  /* The account, asked again: on opening, on coming back to the front. */
  func refresh() async {
    switch await timer.refresh() {
    case .fresh:
      who = timer.snapshot.who ?? who
      phase = .ready
      await loadDesk()
    case .signedOut:
      signedOut()
    case .offline:
      if phase != .ready { phase = timer.snapshot.connected ? .ready : .signedOut }
    }
  }

  /* Only the timer: what the menu bar needs each minute. */
  func refreshTimer() async {
    if await timer.refresh() == .signedOut { signedOut() }
  }

  /* The records, for a sign-in that may read them. A sign-in the account
     answers for the timer only says so, and the window asks for a full one
     instead of showing empty lists. */
  func loadDesk() async {
    guard !timerOnly else { return }
    await desk.refresh()
    if desk.timerOnly {
      timerOnly = true
      Vault.timerOnly = true
    }
  }

  func accountDeleted() async {
    await Client.shared.signOut()
    signedOut()
  }

  private func signedOut() {
    who = nil
    timer.reset()
    desk.reset()
    away.clear()
    codeReason = nil
    trouble = nil
    timerOnly = false
    phase = .signedOut
  }

  func setSpace(_ team: String) {
    guard team != Vault.space else { return }
    Task {
      await timer.setSpace(team)
      await desk.load(force: true)
    }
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

  /* ⌘⏎ and ⌥⇧T: stop what runs, or pick up the last thing you were on.
     (The old app's shortcut sent a start with no project at all, which made
     an entry nobody could bill; the panel's own button always resumed.) */
  func toggle() {
    if timer.isRunning { stop(); return }
    away.clear()
    timer.startLatest()
  }

  /* The away question's two answers. */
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
      desk.clearTimerOnly()
      timerOnly = false
      Vault.timerOnly = false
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

  /* A full sign-in over a timer-only one: the old one ends on the server
     first, so the account does not list this Mac twice. */
  private func replaceTimerOnly() async {
    guard timerOnly, await Client.shared.signedIn else { return }
    await Client.shared.signOut()
  }

  func signIn(email: String, password: String) async -> String? {
    busy = true; defer { busy = false }
    let wasTimerOnly = timerOnly
    if wasTimerOnly { await replaceTimerOnly() }
    return await handle(await Client.shared.signIn(email: email, password: password))
  }

  func connect(code: String) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.connect(code: code))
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

  /* Continue with Google: the account's own page, in the system's sign-in
     sheet, back to involets://auth with a code. */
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
    if timerOnly { await replaceTimerOnly() }
    return await handle(await Client.shared.googleFinish(code: code))
  }

  /* An involets:// link: a desk's code (connect) or Google's answer (auth).
     A code the desk made for a phone keeps the desk, so it signs the window
     in too; one made for the old Mac app is the timer's only. */
  func open(_ url: URL) async -> String? {
    guard url.scheme == "involets" else { return nil }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let code = items.first { $0.name == "code" }?.value ?? ""
    switch url.host {
    case "connect":
      if !code.isEmpty { return await connect(code: code) }
      /* the old connect page's answer, ?session=… with a code inside */
      if let packed = items.first(where: { $0.name == "session" })?.value, let inner = Self.unpack(packed) {
        return await connect(code: inner)
      }
      return nil
    case "auth":
      guard !code.isEmpty else { return nil }
      return await handle(await Client.shared.googleFinish(code: code))
    default:
      return nil
    }
  }

  /* base64url JSON { type: "involets:device", code, … } (public/connect.html) */
  static func unpack(_ packed: String) -> String? {
    var b64 = packed.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64 += "=" }
    guard let data = Data(base64Encoded: b64),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let code = obj["code"] as? String, !code.isEmpty else { return nil }
    return code
  }
}

/* Where the Google sheet hangs: the key window, or any. */
final class WindowAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
  nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
    MainActor.assumeIsolated { NSApp.keyWindow ?? NSApp.windows.first ?? NSWindow() }
  }
}
