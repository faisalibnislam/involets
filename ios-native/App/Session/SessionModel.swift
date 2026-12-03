import SwiftUI
import WidgetKit

/* Who is signed in, and whether the app may open on them.
 *
 * The sign-in itself is the Client's (Shared/Client.swift), shared with the
 * widget and the Live Activity: the session in the keychain, renewed once at
 * a time, ended only when the server refuses a renewal. This model only
 * follows it: loading, signed out, waiting for a two-factor code, or ready.
 * The phases are the old AppModel's; the timer moves to TimerModel. */
@Observable
final class SessionModel {
  enum Phase { case loading, signedOut, needsCode, ready }

  private(set) var phase: Phase = .loading
  /* the timer and the week, which also say whose account it is */
  let timer = TimerModel()
  /* the desk's records for the same space: projects, clients, invoices */
  let desk = DeskStore()
  /* whose account, for the avatar and the account menu */
  private(set) var who: Snapshot.Who?
  /* why the account asks for a code, in its own words */
  private(set) var codeReason: String?
  var busy = false
  /* something the account refused or the phone could not send, shown on
     butter at the top for a few seconds */
  var trouble: String?

  // MARK: - starting up

  func start() async {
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
  }

  /* The account, asked again: on opening, on coming back to the front. */
  func refresh() async {
    #if DEBUG
    if Self.sample { return }
    #endif
    switch await timer.refresh() {
    case .fresh:
      await desk.refresh()
      who = timer.snapshot.who ?? who
      phase = .ready
      Spotlight.index(desk)
      if Reminders.shared.anyOn {
        Reminders.shared.plan(desk)
        Reminders.shared.timer(timer.clock)
      }
    case .signedOut:
      signedOut()
    case .offline:
      /* no connection: the last answer stands, or there is nothing to open on */
      if phase != .ready { phase = timer.snapshot.connected ? .ready : .signedOut }
    }
  }

  /* The account is gone (Account → Delete): its sign-in ended on the server,
     so only this device's copy is left to clear. */
  func accountDeleted() async {
    await Client.shared.signOut()
    signedOut()
  }

  private func signedOut() {
    Reminders.shared.clear()
    Spotlight.clear()
    who = nil
    timer.reset()
    desk.reset()
    codeReason = nil
    trouble = nil
    phase = .signedOut
    Task {
      await Live.sync(nil)
      WidgetCenter.shared.reloadAllTimelines()
    }
  }

  /* Another space: the timer, the week and the records are all that
     space's. */
  func setSpace(_ team: String) {
    guard team != Vault.space else { return }
    Task {
      await timer.setSpace(team)
      await desk.load(force: true)
    }
  }

  // MARK: - signing in

  private func handle(_ result: SignInResult) async -> String? {
    switch result {
    case .signedIn:
      phase = .loading
      await start()
      WidgetCenter.shared.reloadAllTimelines()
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

  func connect(code: String) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.connect(code: code))
  }

  func apple(identityToken: String, nonce: String, code: String?, name: String?) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.appleSignIn(identityToken: identityToken, nonce: nonce, code: code, name: name))
  }

  func google(code: String) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.googleFinish(code: code))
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

  /* An involets:// link: a QR from the desk (connect) or Google's answer
     (auth). Anything else is not a sign-in and is left alone. */
  func open(_ url: URL) async -> String? {
    guard url.scheme == "involets" else { return nil }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let code = items.first { $0.name == "code" }?.value ?? ""
    guard !code.isEmpty else { return nil }
    switch url.host {
    case "connect": return await connect(code: code)
    case "auth": return await google(code: code)
    default: return nil
    }
  }
}

#if DEBUG
extension SessionModel {
  /* The simulator's way in without an account (IV_SAMPLE=1): ready, with the
     sample records. Never in a release build. */
  static var sample = false

  func startSample() {
    Self.sample = true
    who = try? JSONDecoder().decode(Snapshot.Who.self, from: Data(#"{"name":"Mira Holm","email":"mira@studio.com","avatar":"av-03"}"#.utf8))
    desk.loadSample()
    timer.loadSample()
    phase = .ready
  }
}
#endif
