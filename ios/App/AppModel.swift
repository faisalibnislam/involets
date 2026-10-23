import SwiftUI
import WidgetKit

/* The app's state, and the only thing in it that asks the client questions:
 * the phone's version of the Mac panel's PanelModel (macos Model.swift), with
 * the same rules. What is on screen after a press is the press; a refresh
 * asked before the press is not believed over it. */
@MainActor
final class AppModel: ObservableObject {
  enum Phase { case loading, signedOut, needsCode, ready }

  @Published private(set) var phase: Phase = .loading
  @Published private(set) var snapshot = Snapshot()
  @Published private(set) var selectedDay: String?
  @Published private(set) var otherWeek: Snapshot?
  @Published var sheet: Draft?
  @Published var trouble: String?
  @Published var codeReason: String?
  @Published var busy = false

  /* An entry being written or edited; `entryID` nil is a new one. */
  struct Draft: Identifiable, Equatable {
    var id: String { entryID ?? "new" }
    var entryID: String?
    var project: String?
    var description = ""
    var minutes = 0
    var billable = true
    var day: String
  }

  /* What the sheet's one button does, read off the duration (the desk's
     sheetIntent, the Mac's PanelModel.Intent). */
  enum Intent {
    case start, add, save
    static func of(entryID: String?, typedMinutes: Int, day: String, today: String) -> Intent {
      if entryID != nil { return .save }
      if typedMinutes > 0 { return .add }
      return day == today ? .start : .add
    }
    var primaryTitle: String { self == .start ? "Start" : (self == .add ? "Add entry" : "Save") }
    var sheetTitle: String { self == .start ? "Start a timer" : (self == .add ? "Add time" : "Edit entry") }
  }

  private var generation = 0
  private var inFlight = 0

  var today: String { snapshot.today ?? Clock.localDay }
  var day: String { selectedDay ?? today }
  /* the week on screen: this one, or the one the arrows walked to */
  var shown: Snapshot { otherWeek ?? snapshot }
  var isRunning: Bool { snapshot.running != nil || snapshot.liveEntry != nil }
  var clock: RunningClock? { RunningClock(snapshot) }
  var rows: [Snapshot.Entry] { shown.entries.filter { $0.day == day } }
  var isOnToday: Bool { day == today }
  var canStepForward: Bool { day < today }

  // MARK: - starting up

  func load() async {
    Face.register()
    if !(await Client.shared.signedIn) { phase = .signedOut; return }
    if let cached = await Client.shared.cached(), phase != .ready {
      snapshot = cached
      phase = .ready
    }
    if let gate = await Client.shared.register(), gate.needs2fa {
      codeReason = gate.reason
      phase = .needsCode
      return
    }
    await refresh()
  }

  func refresh() async {
    let asked = generation
    let clean = inFlight == 0
    do {
      let snap = try await Client.shared.snapshot()
      guard clean, asked == generation, inFlight == 0 else { return }
      snapshot = snap
      phase = .ready
      if let week = otherWeek, !week.week.contains(where: { $0.day == day }) { otherWeek = nil }
      await Live.sync(RunningClock(snap))
      WidgetCenter.shared.reloadAllTimelines()
    } catch let e as APIError where e.status == 401 {
      if !(await Client.shared.signedIn) { signedOut() }
    } catch {
      /* offline: the last week stays, marked */
      if phase != .ready {
        if let cached = await Client.shared.cached() { snapshot = cached; phase = .ready } else { phase = .signedOut }
      }
      snapshot.offline = true
      snapshot.pending = Vault.pending.count
    }
  }

  func signedOut() {
    Desk.shared.reset()
    snapshot = Snapshot()
    otherWeek = nil
    selectedDay = nil
    sheet = nil
    trouble = nil
    phase = .signedOut
    Task { await Live.sync(nil); WidgetCenter.shared.reloadAllTimelines() }
  }

  // MARK: - signing in

  func handle(_ result: SignInResult) async -> String? {
    switch result {
    case .signedIn:
      phase = .loading
      await load()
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

  func appleSignIn(identityToken: String, nonce: String, code: String?, name: String?) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.appleSignIn(identityToken: identityToken, nonce: nonce, code: code, name: name))
  }

  func googleFinish(code: String) async -> String? {
    busy = true; defer { busy = false }
    return await handle(await Client.shared.googleFinish(code: code))
  }

  func verify(_ code: String) async -> String? {
    busy = true; defer { busy = false }
    if let error = await Client.shared.verify2fa(code) { return error }
    phase = .loading
    await load()
    return nil
  }

  func signOut() async {
    await Client.shared.signOut()
    signedOut()
  }

  /* An involets:// link: a QR from the desk (connect) or Google's answer
     (auth). */
  func open(_ url: URL) async -> String? {
    guard url.scheme == "involets" else { return nil }
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let code = items.first { $0.name == "code" }?.value ?? ""
    guard !code.isEmpty else { return nil }
    switch url.host {
    case "connect": return await connect(code: code)
    case "auth": return await googleFinish(code: code)
    default: return nil
    }
  }

  // MARK: - acts

  private func begin() { generation += 1; inFlight += 1 }
  private func done() async { inFlight = max(0, inFlight - 1); await refresh() }

  func start(_ project: String?, description: String = "", entry: String? = nil) {
    begin()
    /* the press, drawn at once */
    let now = ISO8601DateFormatter().string(from: Date())
    snapshot.running = Snapshot.Running(id: entry ?? "pending", project: project, description: description, minutes: 0, startedAt: now)
    for i in snapshot.entries.indices { snapshot.entries[i].running = snapshot.entries[i].id == entry }
    Task {
      await Live.sync(RunningClock(snapshot))
      if let error = await Client.shared.start(project: project, description: description, entry: entry) { trouble = error }
      await done()
    }
  }

  func stop() {
    begin()
    snapshot.running = nil
    for i in snapshot.entries.indices { snapshot.entries[i].running = false }
    Task {
      await Live.sync(nil)
      if let error = await Client.shared.stop() { trouble = error }
      await done()
    }
  }

  func save(_ draft: Draft, minutes: Int) {
    let intent = Intent.of(entryID: draft.entryID, typedMinutes: minutes, day: draft.day, today: today)
    sheet = nil
    if intent == .start { start(draft.project, description: draft.description); return }
    begin()
    Task {
      if let error = await Client.shared.saveEntry(id: draft.entryID, project: draft.project, description: draft.description,
                                                   minutes: minutes, billable: draft.billable, day: draft.day) { trouble = error }
      await done()
    }
  }

  func delete(_ entry: Snapshot.Entry) {
    begin()
    snapshot.entries.removeAll { $0.id == entry.id }
    Task {
      if let error = await Client.shared.deleteEntry(entry.id) { trouble = error }
      await done()
    }
  }

  func setSpace(_ team: String) {
    Task {
      await Client.shared.setSpace(team)
      otherWeek = nil
      selectedDay = nil
      await refresh()
    }
  }

  // MARK: - days

  func select(_ day: String) { selectedDay = day == today ? nil : day }

  func goToday() { selectedDay = nil; otherWeek = nil }

  func stepDay(_ by: Int) {
    let next = Clock.shift(day, days: by)
    if next > today { return }
    selectedDay = next == today ? nil : next
    let inWeek = shown.week.contains { $0.day == next }
    if inWeek { return }
    if snapshot.week.contains(where: { $0.day == next }) { otherWeek = nil; return }
    Task {
      if let snap = try? await Client.shared.snapshot(week: next) { otherWeek = snap }
    }
  }

  /* The figures counted on from the moment the answer came: the running
     entry, and the day it is on. */
  func minutes(of entry: Snapshot.Entry, at now: Date) -> Int {
    guard entry.running, let clock = clock else { return entry.minutes }
    return max(entry.minutes, Int(now.timeIntervalSince(clock.anchor) / 60))
  }

  func total(_ day: Snapshot.WeekDay, at now: Date) -> Int {
    guard let live = shown.entries.first(where: { $0.running && $0.day == day.day }) else { return day.minutes }
    return day.minutes + max(0, minutes(of: live, at: now) - live.minutes)
  }

  func newDraft() -> Draft {
    let recent = snapshot.latest?.project
    let seed = snapshot.project(recent)?.tracksTime == true ? recent : snapshot.trackable.first?.id
    return Draft(entryID: nil, project: seed, day: day)
  }

  var siteURL: URL { URL(string: Client.site + "/app")! }
  func appURL(_ app: String) -> URL { URL(string: Client.site + "/app?app=" + app)! }
  /* Settings → Account on the desk, where an account is deleted (the App
     Store asks that an app which can open an account can also close one) */
  var deleteAccountURL: URL { URL(string: Client.site + "/app?app=settings&tab=account")! }
}
