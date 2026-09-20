import Foundation
import SwiftUI

/* What the worker answers with, typed.
 *
 * These are the shapes /api/extension returns and background.js passes
 * through — the same contract popup.js read, which is why the panel could
 * be redrawn in Swift without touching anything behind it. The worker still
 * holds the token, still owns the queue of acts made offline, and is still
 * the only thing that knows what "running" means.
 */
struct Snapshot: Decodable {
  var connected = false
  var offline = false
  var email: String?
  var today: String?
  var running: Running?
  var week: [WeekDay] = []
  var projects: [Project] = []
  var entries: [Entry] = []
  var awaySince: Double?
  var awayKind: String?
  var pending: Int?

  /* EVERY FIELD IS OPTIONAL, AND THAT IS NOT LAZINESS.
   *
   * Swift's synthesised Decodable throws on a key that is not there, default
   * value or no default value -- so one absent field does not give a panel
   * with a gap in it, it gives no panel at all. The worker's answer legibly
   * has two shapes: the full week when it reached the account, and a short
   * one carrying `offline` and the last-known `who` when it did not. A
   * decoder that insisted on both at once would have turned every offline
   * moment into "Connect this Mac", which is the wrong screen with a
   * perfectly good session sitting in storage beside it.
   *
   * It read exactly that way the first time this ran, because `offline` is
   * absent from the ordinary reply.
   */
  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    connected = ((try? c.decodeIfPresent(Bool.self, forKey: .connected)) ?? nil) ?? false
    offline = ((try? c.decodeIfPresent(Bool.self, forKey: .offline)) ?? nil) ?? false
    email = try? c.decodeIfPresent(String.self, forKey: .email) ?? nil
    today = try? c.decodeIfPresent(String.self, forKey: .today) ?? nil
    running = try? c.decodeIfPresent(Running.self, forKey: .running) ?? nil
    week = ((try? c.decodeIfPresent([WeekDay].self, forKey: .week)) ?? nil) ?? []
    projects = ((try? c.decodeIfPresent([Project].self, forKey: .projects)) ?? nil) ?? []
    entries = ((try? c.decodeIfPresent([Entry].self, forKey: .entries)) ?? nil) ?? []
    awaySince = try? c.decodeIfPresent(Double.self, forKey: .awaySince) ?? nil
    awayKind = try? c.decodeIfPresent(String.self, forKey: .awayKind) ?? nil
    pending = try? c.decodeIfPresent(Int.self, forKey: .pending) ?? nil
  }

  init() {}

  enum CodingKeys: String, CodingKey {
    case connected, offline, email, today, running, week, projects, entries, awaySince, awayKind, pending
  }

  struct Running: Decodable {
    var id = ""
    var project: String?
    var description = ""
    var minutes = 0
    var startedAt: String?

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      project = try? c.decodeIfPresent(String.self, forKey: .project) ?? nil
      description = ((try? c.decodeIfPresent(String.self, forKey: .description)) ?? nil) ?? ""
      minutes = ((try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? nil) ?? 0
      startedAt = try? c.decodeIfPresent(String.self, forKey: .startedAt) ?? nil
    }
    enum CodingKeys: String, CodingKey { case id, project, description, minutes, startedAt }
  }

  struct WeekDay: Decodable, Identifiable {
    var day = ""
    var minutes = 0
    var id: String { day }

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      day = ((try? c.decodeIfPresent(String.self, forKey: .day)) ?? nil) ?? ""
      minutes = ((try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? nil) ?? 0
    }
    enum CodingKeys: String, CodingKey { case day, minutes }
  }

  struct Project: Decodable, Identifiable, Hashable {
    var id = ""
    var name = ""
    var client = ""
    var tint: String?

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      name = ((try? c.decodeIfPresent(String.self, forKey: .name)) ?? nil) ?? "Untitled project"
      client = ((try? c.decodeIfPresent(String.self, forKey: .client)) ?? nil) ?? ""
      tint = try? c.decodeIfPresent(String.self, forKey: .tint) ?? nil
    }
    enum CodingKeys: String, CodingKey { case id, name, client, tint }
  }

  struct Entry: Decodable, Identifiable, Hashable {
    var id = ""
    var project: String?
    var description = ""
    var minutes = 0
    var day = ""
    var running = false
    var billable = true

    init(id: String, project: String?, description: String, minutes: Int, day: String, running: Bool) {
      self.id = id; self.project = project; self.description = description
      self.minutes = minutes; self.day = day; self.running = running
    }

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      project = try? c.decodeIfPresent(String.self, forKey: .project) ?? nil
      description = ((try? c.decodeIfPresent(String.self, forKey: .description)) ?? nil) ?? ""
      minutes = ((try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? nil) ?? 0
      day = ((try? c.decodeIfPresent(String.self, forKey: .day)) ?? nil) ?? ""
      running = ((try? c.decodeIfPresent(Bool.self, forKey: .running)) ?? nil) ?? false
      billable = ((try? c.decodeIfPresent(Bool.self, forKey: .billable)) ?? nil) ?? true
    }
    enum CodingKeys: String, CodingKey { case id, project, description, minutes, day, running, billable }
  }

  func project(_ id: String?) -> Project? {
    guard let id = id else { return nil }
    return projects.first { $0.id == id }
  }

  var liveEntry: Entry? { entries.first { $0.running } }

  /* The last thing you were on, which is what the head offers to pick back
     up and what ⏎ does with nothing running. */
  var latest: Entry? { liveEntry ?? entries.filter { $0.day == today }.last ?? entries.last }
}

/* The panel's state, and the only thing in the app that asks the worker
   questions. Everything the view can do is a method here, so there is one
   list of what this app is able to do. */
@MainActor
final class PanelModel: ObservableObject {
  enum Phase { case loading, signedOut, ready }

  @Published private(set) var phase: Phase = .loading
  @Published private(set) var snapshot = Snapshot()
  @Published private(set) var selectedDay: String?
  @Published var saved: Saved?
  @Published var sheet: Draft?
  /* Whether the panel is a window at the moment. The app owns the fact; the
     head draws the pin from it. */
  @Published var pinned = false

  struct Saved: Equatable { var minutes: Int; var name: String }

  /* An entry being written or edited. `id` nil is a new one. */
  struct Draft: Identifiable, Equatable {
    var id: String { entryID ?? "new" }
    var entryID: String?
    var project: String?
    var description: String = ""
    var minutes: Int = 0
    var billable: Bool = true
  }

  private let worker: Worker
  private var ticker: Foundation.Timer?

  init(worker: Worker) { self.worker = worker }

  var day: String { selectedDay ?? snapshot.today ?? "" }
  var isRunning: Bool { snapshot.liveEntry != nil || snapshot.running != nil }
  var rows: [Snapshot.Entry] { snapshot.entries.filter { $0.day == day } }
  var todayMinutes: Int {
    snapshot.week.first { $0.day == snapshot.today }?.minutes ?? 0
  }

  // MARK: - asking

  func load() {
    ask("snapshot") { [weak self] reply in
      guard let self = self else { return }
      guard let snap: Snapshot = decode(reply), snap.connected else {
        self.phase = .signedOut
        return
      }
      self.snapshot = snap
      if self.selectedDay == nil || !snap.week.contains(where: { $0.day == self.selectedDay }) {
        self.selectedDay = snap.today
      }
      self.phase = .ready
      self.retime()
    }
  }

  /* A minute is the panel's unit, so a refresh is worth more than a sum done
     here: the worker derives the figure from started_at, and a panel that
     counted for itself would be the second opinion this app has spent its
     whole life not having. Thirty seconds while something is running, and
     nothing at all when it is not. */
  private func retime() {
    ticker?.invalidate()
    ticker = nil
    guard isRunning else { return }
    ticker = Foundation.Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { [weak self] _ in
      Task { @MainActor in self?.load() }
    }
  }

  func stopTicking() { ticker?.invalidate(); ticker = nil }

  // MARK: - acting

  func start(_ project: String?, description: String = "", entry: String? = nil) {
    guard let project = project else { return }
    /* Starting something else writes the old one down first: one person has
       one clock, and /api/timer/start refuses a second rather than
       switching. The receipt names what was just banked. */
    if let live = snapshot.liveEntry ?? runningEntry() {
      saved = Saved(minutes: live.minutes, name: snapshot.project(live.project)?.name ?? "that project")
      ask("stop") { [weak self] _ in self?.reallyStart(project, description, entry) }
      return
    }
    saved = nil
    reallyStart(project, description, entry)
  }

  private func reallyStart(_ project: String, _ description: String, _ entry: String?) {
    var body: [String: Any] = ["project": project, "description": description]
    if let entry = entry { body["entry"] = entry }
    ask("start", body) { [weak self] _ in self?.load() }
  }

  func stop() {
    if let live = snapshot.liveEntry ?? runningEntry() {
      saved = Saved(minutes: live.minutes, name: snapshot.project(live.project)?.name ?? "that project")
    }
    ask("stop") { [weak self] _ in self?.load() }
  }

  func toggle() {
    if isRunning { stop(); return }
    guard let last = snapshot.latest else { return }
    start(last.project, description: last.description, entry: last.id)
  }

  /* Undo is a start again on what was just stopped -- the same act the
     extension's panel offers, and the reason stop() remembers. */
  func undo() {
    guard let saved = saved else { return }
    self.saved = nil
    if let match = snapshot.entries.last(where: { snapshot.project($0.project)?.name == saved.name }) {
      start(match.project, description: match.description, entry: match.id)
    }
  }

  func keepAway() { ask("clearAway") { [weak self] _ in self?.load() } }
  func trimAway() { ask("trim", [:]) { [weak self] _ in self?.load() } }

  func save(_ draft: Draft) {
    var body: [String: Any] = [
      "project": draft.project ?? "",
      "description": draft.description,
      "minutes": draft.minutes,
      "billable": draft.billable,
      "day": day,
    ]
    if let id = draft.entryID { body["id"] = id }
    ask("saveEntry", body) { [weak self] _ in self?.load() }
  }

  func delete(_ entry: Snapshot.Entry) {
    ask("deleteEntry", ["id": entry.id]) { [weak self] _ in self?.load() }
  }

  func select(_ day: String) { selectedDay = day }

  // MARK: - plumbing

  private func runningEntry() -> Snapshot.Entry? {
    guard let r = snapshot.running else { return nil }
    return Snapshot.Entry(id: r.id, project: r.project, description: r.description, minutes: r.minutes, day: snapshot.today ?? "", running: true)
  }

  private func ask(_ type: String, _ body: [String: Any]? = nil, _ done: @escaping ([String: Any]?) -> Void) {
    var message: [String: Any] = ["type": type]
    if let body = body { message["body"] = body }
    worker.deliver(message) { reply in
      Task { @MainActor in done(reply) }
    }
  }
}

private func decode<T: Decodable>(_ any: [String: Any]?) -> T? {
  guard
    let any = any,
    let data = try? JSONSerialization.data(withJSONObject: any),
    let value = try? JSONDecoder().decode(T.self, from: data)
  else { return nil }
  return value
}
