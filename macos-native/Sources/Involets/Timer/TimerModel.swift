import SwiftUI

/* The timer and the week, as the extension's popup has them:
 * /api/extension's snapshot for the space this Mac is in, and every act
 * through the Client (start, stop, an entry written or deleted). Ported from
 * the iPhone app's ios/App/Timer/TimerModel.swift. With no connection a start or a
 * stop is kept with its moment and sent later (Client.timer); the screen
 * shows the press at once either way.
 *
 * What is on screen after a press is the press: a refresh asked before it
 * is not believed over it (`generation`, `inFlight`). */
@Observable
final class TimerModel {
  private(set) var snapshot = Snapshot()
  private(set) var selectedDay: String?
  /* another week, when the day arrows walk out of this one */
  private(set) var otherWeek: Snapshot?
  /* the entry sheet, while it is open */
  var sheet: Draft?
  var trouble: String?

  private var generation = 0
  private var inFlight = 0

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
     sheetIntent): empty starts the clock today, a length files it, an entry
     being edited is saved. */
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

  enum Outcome { case fresh, offline, signedOut }

  // MARK: - what the screens read

  var today: String { snapshot.today ?? Clock.localDay }
  var day: String { selectedDay ?? today }
  /* the week on screen: this one, or the one the arrows walked to */
  var shown: Snapshot { otherWeek ?? snapshot }
  var isRunning: Bool { snapshot.running != nil || snapshot.liveEntry != nil }
  var clock: RunningClock? { RunningClock(snapshot) }
  var rows: [Snapshot.Entry] { shown.entries.filter { $0.day == day } }
  var isOnToday: Bool { day == today }
  var canStepForward: Bool { day < today }
  var offline: Bool { snapshot.offline }
  var space: String { Vault.space }
  var connected: Bool { snapshot.connected }

  /* The figures counted on from the moment the answer came: the running
     entry, and the day it is on. */
  func minutes(of entry: Snapshot.Entry, at now: Date) -> Int {
    guard entry.running, let clock else { return entry.minutes }
    return max(entry.minutes, Int(now.timeIntervalSince(clock.anchor) / 60))
  }

  func total(_ day: Snapshot.WeekDay, at now: Date) -> Int {
    guard let live = shown.entries.first(where: { $0.running && $0.day == day.day }) else { return day.minutes }
    return day.minutes + max(0, minutes(of: live, at: now) - live.minutes)
  }

  func todayMinutes(at now: Date) -> Int {
    guard let d = snapshot.week.first(where: { $0.day == today }) else {
      return snapshot.entries.filter { $0.day == today }.reduce(0) { $0 + minutes(of: $1, at: now) }
    }
    return total(d, at: now)
  }

  func weekMinutes(at now: Date) -> Int { shown.week.reduce(0) { $0 + total($1, at: now) } }

  // MARK: - loading

  /* The last good week, for the first frame. */
  func adoptCached() async {
    if let cached = await Client.shared.cached() { snapshot = cached }
  }

  func refresh() async -> Outcome {
    let asked = generation
    let clean = inFlight == 0
    do {
      let snap = try await Client.shared.snapshot()
      guard clean, asked == generation, inFlight == 0 else { return .fresh }
      snapshot = snap
      if let week = otherWeek, !week.week.contains(where: { $0.day == day }) { otherWeek = nil }
      return .fresh
    } catch let e as APIError where e.status == 401 {
      return await Client.shared.signedIn ? .offline : .signedOut
    } catch {
      /* no connection: the last week stays, marked */
      snapshot.offline = true
      snapshot.pending = Vault.pending.count
      return .offline
    }
  }

  func reset() {
    snapshot = Snapshot()
    otherWeek = nil
    selectedDay = nil
    sheet = nil
    trouble = nil
  }

  // MARK: - acts

  private func begin() { generation += 1; inFlight += 1 }
  private func done() async { inFlight = max(0, inFlight - 1); _ = await refresh() }

  func start(_ project: String?, description: String = "", entry: String? = nil) {
    begin()
    /* the press, drawn at once */
    let now = ISO8601DateFormatter().string(from: Date())
    snapshot.running = Snapshot.Running(id: entry ?? "pending", project: project, description: description, minutes: 0, startedAt: now)
    for i in snapshot.entries.indices { snapshot.entries[i].running = snapshot.entries[i].id == entry }
    Task {
      if let error = await Client.shared.start(project: project, description: description, entry: entry) { trouble = error }
      await done()
    }
  }

  func stop() {
    begin()
    snapshot.running = nil
    for i in snapshot.entries.indices { snapshot.entries[i].running = false }
    Task {
      if let error = await Client.shared.stop() { trouble = error }
      await done()
    }
  }

  /* The away question's "stop it then": the clock stops at that moment, and
     only the time up to it is kept (api/timer/trim.js). */
  func trim(until: Date) {
    begin()
    snapshot.running = nil
    for i in snapshot.entries.indices { snapshot.entries[i].running = false }
    Task {
      if let error = await Client.shared.trim(until: until) { trouble = error }
      await done()
    }
  }

  /* Start again on what you were last doing, or open the sheet to choose. */
  func startLatest() {
    if let latest = snapshot.latest, snapshot.project(latest.project)?.tracksTime == true {
      start(latest.project, description: latest.description, entry: latest.day == today ? latest.id : nil)
    } else {
      sheet = newDraft()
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

  /* Another space: the timer, the week and the projects are that space's.
     The choice is also kept on the account, so a new sign-in anywhere opens
     in it (users:setLastSpace, as the desk does). */
  func setSpace(_ team: String) async {
    await Client.shared.setSpace(team)
    otherWeek = nil
    selectedDay = nil
    _ = await refresh()
    _ = try? await Client.shared.call("mutation", "users:setLastSpace", ["space": team])
  }

  // MARK: - days

  func select(_ day: String) { selectedDay = day == today ? nil : day }

  func goToday() { selectedDay = nil; otherWeek = nil }

  func stepDay(_ by: Int) {
    let next = Clock.shift(day, days: by)
    if next > today { return }
    selectedDay = next == today ? nil : next
    if shown.week.contains(where: { $0.day == next }) { return }
    if snapshot.week.contains(where: { $0.day == next }) { otherWeek = nil; return }
    Task {
      if let snap = try? await Client.shared.snapshot(week: next) { otherWeek = snap }
    }
  }

  func newDraft() -> Draft {
    let recent = snapshot.latest?.project
    let seed = snapshot.project(recent)?.tracksTime == true ? recent : snapshot.trackable.first?.id
    return Draft(entryID: nil, project: seed, day: day)
  }

  func draft(for entry: Snapshot.Entry) -> Draft {
    Draft(entryID: entry.id, project: entry.project, description: entry.description,
          minutes: entry.minutes, billable: entry.billable, day: entry.day)
  }
}

/* The running clock, counted on from the moment the answer came: the
   entry's start less what it had banked before this run (api/timer.js). */
nonisolated struct RunningClock: Equatable {
  var entryID: String
  var anchor: Date
  var project: String
  var client: String

  init?(_ snap: Snapshot) {
    guard let run = snap.running else { return nil }
    entryID = run.id
    let p = snap.project(run.project)
    project = p?.name ?? "Untitled project"
    client = p?.client ?? ""
    if let started = Clock.instant(run.startedAt) {
      anchor = started.addingTimeInterval(-Double(run.banked ?? 0) * 60)
    } else {
      anchor = snap.fetchedAt.addingTimeInterval(-Double(run.minutes) * 60)
    }
  }

  func minutes(at now: Date) -> Int { max(0, Int(now.timeIntervalSince(anchor) / 60)) }
}

extension TimerModel {
  /* the day on screen, counted on while something runs on it */
  func dayMinutes(at now: Date) -> Int {
    if let d = shown.week.first(where: { $0.day == day }) { return total(d, at: now) }
    return rows.reduce(0) { $0 + minutes(of: $1, at: now) }
  }
}
