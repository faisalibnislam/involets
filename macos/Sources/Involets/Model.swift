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
  /* whose account: the popup's head reads the name, the address and the
     picture from it (api/extension.js; the worker keeps the last one for
     when it is offline) */
  var who: Who?
  /* The spaces there are (the person's own, then each team they are in),
     which one this answer is about, and a timer running in another one. */
  var teams: [Team] = []
  var space: String = ""
  var elsewhere: Elsewhere?
  var today: String?
  var running: Running?
  var week: [WeekDay] = []
  var projects: [Project] = []
  var entries: [Entry] = []
  var awaySince: Double?
  var awayKind: String?
  var awayUntil: Double?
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
    who = try? c.decodeIfPresent(Who.self, forKey: .who) ?? nil
    teams = ((try? c.decodeIfPresent([Team].self, forKey: .teams)) ?? nil) ?? []
    space = ((try? c.decodeIfPresent(String.self, forKey: .space)) ?? nil) ?? ""
    elsewhere = try? c.decodeIfPresent(Elsewhere.self, forKey: .elsewhere) ?? nil
    today = try? c.decodeIfPresent(String.self, forKey: .today) ?? nil
    running = try? c.decodeIfPresent(Running.self, forKey: .running) ?? nil
    week = ((try? c.decodeIfPresent([WeekDay].self, forKey: .week)) ?? nil) ?? []
    projects = ((try? c.decodeIfPresent([Project].self, forKey: .projects)) ?? nil) ?? []
    entries = ((try? c.decodeIfPresent([Entry].self, forKey: .entries)) ?? nil) ?? []
    awaySince = try? c.decodeIfPresent(Double.self, forKey: .awaySince) ?? nil
    awayKind = try? c.decodeIfPresent(String.self, forKey: .awayKind) ?? nil
    awayUntil = try? c.decodeIfPresent(Double.self, forKey: .awayUntil) ?? nil
    pending = try? c.decodeIfPresent(Int.self, forKey: .pending) ?? nil
  }

  init() {}

  enum CodingKeys: String, CodingKey {
    case connected, offline, email, who, teams, space, elsewhere, today, running, week, projects, entries, awaySince, awayKind, awayUntil, pending
  }

  struct Team: Decodable, Identifiable, Hashable {
    var id = ""
    var name = ""
    var mark: String?
    var active = true
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      name = ((try? c.decodeIfPresent(String.self, forKey: .name)) ?? nil) ?? "Company"
      mark = try? c.decodeIfPresent(String.self, forKey: .mark) ?? nil
      active = ((try? c.decodeIfPresent(Bool.self, forKey: .active)) ?? nil) ?? true
    }
    enum CodingKeys: String, CodingKey { case id, name, mark, active }
  }

  struct Elsewhere: Decodable {
    var name = ""
    var minutes = 0
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      name = ((try? c.decodeIfPresent(String.self, forKey: .name)) ?? nil) ?? ""
      minutes = ((try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? nil) ?? 0
    }
    enum CodingKeys: String, CodingKey { case name, minutes }
  }

  struct Who: Decodable {
    var name: String?
    var email: String?
    var avatar: String?
    var photo: String?

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      name = try? c.decodeIfPresent(String.self, forKey: .name) ?? nil
      email = try? c.decodeIfPresent(String.self, forKey: .email) ?? nil
      avatar = try? c.decodeIfPresent(String.self, forKey: .avatar) ?? nil
      photo = try? c.decodeIfPresent(String.self, forKey: .photo) ?? nil
    }
    enum CodingKeys: String, CodingKey { case name, email, avatar, photo }
  }

  struct Running: Decodable {
    var id = ""
    var project: String?
    var description = ""
    var minutes = 0
    var startedAt: String?
    /* Minutes already on the entry before this run -- see api/timer.js. */
    var banked: Int?

    init(id: String, project: String?, description: String, minutes: Int, startedAt: String?) {
      self.id = id; self.project = project; self.description = description
      self.minutes = minutes; self.startedAt = startedAt
    }

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      project = try? c.decodeIfPresent(String.self, forKey: .project) ?? nil
      description = ((try? c.decodeIfPresent(String.self, forKey: .description)) ?? nil) ?? ""
      minutes = ((try? c.decodeIfPresent(Int.self, forKey: .minutes)) ?? nil) ?? 0
      startedAt = try? c.decodeIfPresent(String.self, forKey: .startedAt) ?? nil
      banked = try? c.decodeIfPresent(Int.self, forKey: .banked) ?? nil
    }
    enum CodingKeys: String, CodingKey { case id, project, description, minutes, startedAt, banked }
  }

  struct WeekDay: Decodable, Identifiable {
    var day = ""
    var minutes = 0
    var id: String { day }

    init(day: String, minutes: Int) { self.day = day; self.minutes = minutes }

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
    /* "hourly" or "fixed", and the panel cares because only one of them has
       somewhere to put an hour. The account has always sent it; this struct
       simply did not read it, so the Mac offered fixed-price projects the
       desk and the extension had stopped offering long ago. */
    var model = "hourly"
    var tracksTime: Bool { model == "hourly" }

    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = ((try? c.decodeIfPresent(String.self, forKey: .id)) ?? nil) ?? ""
      name = ((try? c.decodeIfPresent(String.self, forKey: .name)) ?? nil) ?? "Untitled project"
      client = ((try? c.decodeIfPresent(String.self, forKey: .client)) ?? nil) ?? ""
      tint = try? c.decodeIfPresent(String.self, forKey: .tint) ?? nil
      /* An answer from before this field was read carries no model, and the
         safe reading of "unknown" is the one that keeps the project usable. */
      model = ((try? c.decodeIfPresent(String.self, forKey: .model)) ?? nil) ?? "hourly"
    }
    enum CodingKeys: String, CodingKey { case id, name, client, tint, model }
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

  /* The projects an hour can be logged against, which is the list every
     picker in the product draws from — IV.timeProjectOptions on the web,
     this here. A fixed-price project bills against its value, so an hour
     logged to one changes nothing, and offering it is a promise the app
     cannot keep. */
  var trackable: [Project] { projects.filter(\.tracksTime) }

  var liveEntry: Entry? { entries.first { $0.running } }

  /* The last thing you were on, which is what the head offers to pick back
     up and what ⏎ does with nothing running. */
  var latest: Entry? { liveEntry ?? entries.filter { $0.day == today }.last ?? entries.last }

  /* Everything you could start, the likeliest first: what is on the clock,
     then what today has already had, then the rest of the account in its
     own order. Starting a project with nothing tracked yet is the ordinary
     case at nine in the morning, and it is the one the panel had no way of
     doing at all — every Start button hung off an entry that already
     existed, so a day could only be continued, never begun. */
  var startable: [Project] {
    var order: [String] = []
    if let live = liveEntry?.project { order.append(live) }
    for entry in entries.filter({ $0.day == today }).reversed() {
      guard let id = entry.project, !order.contains(id) else { continue }
      order.append(id)
    }
    for project in projects where !order.contains(project.id) { order.append(project.id) }
    return order.compactMap { id in projects.first { $0.id == id } }
  }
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
  @Published var sheet: Draft?
  /* What the account said when it would not do something. The panel changes
     on the press now and sends the act behind it, which is what makes it
     quick -- and which means a refusal would otherwise be invisible: the
     guess stays on screen, the refresh quietly replaces it, and the person
     is left believing a minute was tracked that was not. */
  @Published var trouble: String?
  /* Whether the panel is a window at the moment. The app owns the fact; the
     head draws the pin from it. */
  @Published var pinned = false

  /* An entry being written or edited. `id` nil is a new one. */
  /* WHAT THE ADD-TIME SHEET IS ABOUT TO DO, read off the duration and
   * nothing else. The web's sheetIntent, in Swift, and deliberately the same
   * three lines: starting a timer and writing down an hour already worked
   * ask the same questions, and the one fact that separates them is whether
   * the work has happened yet.
   *
   * Out here rather than inside the view because the button's words and the
   * act behind them are one decision, and a decision hidden in a private
   * computed property is one nothing can check. */
  enum Intent {
    case start, add, save

    static func of(entryID: String?, typedMinutes: Int, day: String, today: String) -> Intent {
      if entryID != nil { return .save }
      if typedMinutes > 0 { return .add }
      /* A clock can only start now, so a day that is not today is itself a
         statement that the work is already done. */
      return day == today ? .start : .add
    }

    var primaryTitle: String {
      switch self {
      case .start: return "Start"
      case .add: return "Add entry"
      case .save: return "Save"
      }
    }

    var sheetTitle: String {
      switch self {
      case .start: return "Start a timer"
      case .add: return "Add time"
      case .save: return "Edit entry"
      }
    }
  }

  struct Draft: Identifiable, Equatable {
    var id: String { entryID ?? "new" }
    var entryID: String?
    var project: String?
    var description: String = ""
    var minutes: Int = 0
    var billable: Bool = true
    /* The day this entry belongs to. It was whatever day the strip happened
       to be showing when the sheet was saved, which is right until somebody
       wants to disagree with it — and there was no way to. */
    var day: String?
  }

  private let worker: Worker
  private let store: Store
  private var ticker: Foundation.Timer?

  init(worker: Worker, store: Store) {
    self.worker = worker
    self.store = store
  }

  /* THE DAY THE PERSON IS HAVING, decided here rather than taken from the
     answer. When the panel is showing another week the server is asked about
     that week and reports its anchor as `today`, which is true of the
     question and false of the calendar. */
  static var localDay: String { Clock.localDay }

  var today: String { snapshot.today ?? Self.localDay }
  var day: String { selectedDay ?? today }
  /* Nil while the panel is showing the week it is in. */
  @Published private(set) var otherWeek: String?
  var isThisWeek: Bool { otherWeek == nil }
  var isRunning: Bool { snapshot.liveEntry != nil || snapshot.running != nil }
  var rows: [Snapshot.Entry] { snapshot.entries.filter { $0.day == day } }
  var todayMinutes: Int { snapshot.week.first { $0.day == today }?.minutes ?? 0 }
  var dayMinutes: Int { snapshot.week.first { $0.day == day }?.minutes ?? 0 }

  // MARK: - asking

  /* THE CACHE PAINTS FIRST, AND IT IS NOT AN OPTIMISATION.
   *
   * A snapshot is a round trip to the account through the worker, and it
   * measures between one and three seconds -- most of it /api/extension
   * asking the database four questions. Waiting for it means a panel that
   * opens empty and stays empty for as long as it takes, every single time.
   *
   * The worker already writes every good answer to storage for exactly this
   * reason, and popup.js painted from it before asking for a fresh one. That
   * is the behaviour this panel lost when it stopped being popup.js, and the
   * reason the app felt slow: Swift can read that file with no round trip at
   * all, so the panel is drawn before the request has left.
   *
   * Old enough and it is not worth showing: a week from a fortnight ago is
   * not a faster answer, it is a wrong one. */
  func load() {
    if askedAt == nil { askedAt = Date() }
    paintFromCache()
    refresh()
  }

  /* WHAT IS ON SCREEN AFTER A PRESS IS THE PRESS.
   *
   * start() and stop() change the model at once and send the act. But a
   * snapshot already on its way -- the refresh the PREVIOUS press asked for,
   * or the half-minute tick -- was answered before this press reached the
   * account, and applying it put the old state back: Stop, then Start
   * again for a second or two, then Stop when the right answer came. So
   * every act bumps `generation` and counts itself in flight, and a snapshot
   * is only applied if nothing was pressed since it was asked for and
   * nothing is still on its way. The act's own refresh, sent once the
   * account has answered, is the one that trues the guess up. */
  private var generation = 0
  private var inFlight = 0
  private func begin() {
    generation += 1
    inFlight += 1
    /* A worker that never answers must not freeze the panel on its guess:
       after fifteen seconds with nothing pressed since, the account is
       asked again and believed. */
    let mine = generation
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in
      guard let self = self, self.generation == mine, self.inFlight > 0 else { return }
      self.inFlight = 0
      self.refresh()
    }
  }
  private func done() { inFlight = max(0, inFlight - 1); refresh() }

  func refresh() {
    if let anchor = otherWeek { loadWeek(anchor); return }
    let asked = generation
    /* Asked while another act was still on its way, the answer may describe
       the account between the two -- a stop landed, the next start not yet.
       Only a snapshot asked with nothing in flight is believed. */
    let askedClean = inFlight == 0
    ask("snapshot") { [weak self] reply in
      guard let self = self else { return }
      guard askedClean, asked == self.generation, self.inFlight == 0 else { return }
      guard let snap: Snapshot = decode(reply) else {
        /* No answer at all -- the worker was slow or the reply would not
           read. Only when nothing has ever been painted; a failed refresh
           over a panel already showing your week should leave it showing
           your week. */
        if self.phase != .ready { self.phase = .signedOut }
        return
      }
      /* An ANSWER that says nobody is signed in is not a failed refresh:
         the session is gone -- disconnected in Settings, or ended by the
         server. Keeping the last week on screen then showed an account
         that had been left, until the app was quit. */
      guard snap.connected else { self.signedOut(); return }
      /* Asked while this week was on screen, answered after the arrows
         moved to another: kept for the way back, but not drawn over the
         week now being looked at. */
      if self.otherWeek != nil { if !snap.offline { self.keep(snap) }; return }
      /* OFFLINE IS NOT AN EMPTY WEEK. The worker's offline answer carries no
         week, projects or running entry, and applying it whole blanked the
         panel and took the clock out of the menu bar the moment the wifi
         dropped. What is on screen stays; only the strip and the count of
         acts waiting change. With nothing on screen yet, the last week this
         Mac saw is painted first. */
      if snap.offline {
        if self.phase != .ready { self.paintFromCache(); if self.phase != .ready { self.apply(snap) } }
        self.snapshot.offline = true
        self.snapshot.pending = snap.pending
        return
      }
      self.apply(snap)
    }
  }

  /* Everything this panel knew about the account, let go of at once: the
     week, the weeks walked to, the selection, anything half-done. What is
     left is the Connect screen. */
  func signedOut() {
    stopTicking()
    snapshot = Snapshot()
    selectedDay = nil
    otherWeek = nil
    fetched = [:]
    cells = []
    sheet = nil
    trouble = nil
    phase = .signedOut
    anchor = nil
    tick()
  }

  private func paintFromCache() {
    guard phase != .ready else { return }
    guard
      let cache = store.get(["snapshotCache"])["snapshotCache"] as? [String: Any],
      let at = cache["at"] as? Double,
      Date().timeIntervalSince1970 * 1000 - at < 12 * 60 * 60 * 1000,
      let payload = cache["payload"] as? [String: Any],
      let snap: Snapshot = decode(payload),
      snap.connected, !snap.offline
    else { return }
    apply(snap)
  }

  /* THE STRIP, WORKED OUT ONCE.
   *
   * Everything the seven day cells draw, computed when the week changes
   * rather than while SwiftUI is drawing it. The strip re-renders on every
   * hover, and formatting dates in there was the panel's whole lag. */
  struct Cell: Identifiable {
    var id: String { day }
    var day: String
    var heading: String
    var number: String
    var long: String
    var minutes: Int
    var isToday: Bool
    /* True while the totals for this week are still on their way. */
    var pending: Bool
  }

  @Published private(set) var cells: [Cell] = []

  /* ONE CLOCK, AND THE MENU BAR READS IT.
   *
   * The panel showed the server's figure, refreshed every thirty seconds and
   * rounded to the nearest minute; the menu bar counted on its own from
   * started_at alone, on a one-minute alarm set whenever it happened to be
   * set. So a resumed sitting read 5m in the panel and 0m in the bar, and
   * even a fresh one turned over in the two places seconds apart.
   *
   * Now there is one anchor -- the moment the running sitting's clock read
   * zero: started_at less the minutes already banked on it -- and one rule,
   * whole minutes since the anchor, rounded down, as the server now does
   * too. The panel's figures are rewritten from it exactly on each minute
   * boundary, and the same tick hands the menu bar its text, so the two
   * change in the same instant. */
  private var anchor: Date?
  private var minuteTimer: Foundation.Timer?
  /* The menu bar's text, told on every tick and every change of state. */
  var onBadge: ((String) -> Void)?
  /* Whether the model knows what is running yet -- until the first snapshot
     it does not, and the worker's own badge is the better answer. */
  var knowsClock: Bool { phase == .ready }

  private static func instant(_ iso: String?) -> Date? {
    guard let raw = iso, !raw.isEmpty else { return nil }
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let d = f.date(from: raw) { return d }
    f.formatOptions = [.withInternetDateTime]
    if let d = f.date(from: raw) { return d }
    /* Postgres writes six places of fraction, which the formatter will not
       always take; the seconds are all this needs. */
    let trimmed = raw.replacingOccurrences(of: "\\.\\d+", with: "", options: .regularExpression)
    return f.date(from: trimmed)
  }

  /* Where the anchor comes from a snapshot: started_at and banked when the
     account sent them, else the figure it sent, counted back from now. */
  private func anchorFromSnapshot() {
    guard let run = snapshot.running ?? snapshot.liveEntry.map({ Snapshot.Running(id: $0.id, project: $0.project, description: $0.description, minutes: $0.minutes, startedAt: nil) }) else {
      anchor = nil
      return
    }
    if let started = Self.instant(run.startedAt), let banked = run.banked {
      anchor = started.addingTimeInterval(-Double(banked) * 60)
    } else {
      anchor = Date().addingTimeInterval(-Double(run.minutes) * 60)
    }
  }

  /* Say the current figure again, now -- after something else wrote to the
     bar (the self-test does, to check both of its states). */
  func redrawBadge() { tick() }

  static func badgeText(_ minutes: Int) -> String {
    minutes < 60 ? "\(minutes)m" : "\(minutes / 60):" + String(format: "%02d", minutes % 60)
  }

  /* Rewrite the running figures from the anchor, tell the menu bar, and
     wake again on the next minute boundary. */
  private func tick() {
    minuteTimer?.invalidate()
    minuteTimer = nil
    guard let anchor = anchor, isRunning else {
      onBadge?("")
      return
    }
    let minutes = max(0, Int(floor(Date().timeIntervalSince(anchor) / 60)))
    let runningId = snapshot.running?.id ?? snapshot.liveEntry?.id
    var previous: Int?
    if let i = snapshot.entries.firstIndex(where: { $0.running || $0.id == runningId }) {
      previous = snapshot.entries[i].minutes
      if previous != minutes { snapshot.entries[i].minutes = minutes }
      /* The day's total moves with it, so the strip agrees with the row. */
      if let was = previous, was != minutes,
         let d = snapshot.week.firstIndex(where: { $0.day == snapshot.entries[i].day }) {
        snapshot.week[d].minutes = max(0, snapshot.week[d].minutes + (minutes - was))
        buildCells()
      }
    }
    if snapshot.running != nil, snapshot.running?.minutes != minutes { snapshot.running?.minutes = minutes }
    onBadge?(Self.badgeText(minutes))
    let next = anchor.addingTimeInterval(Double(minutes + 1) * 60 + 0.05)
    let timer = Foundation.Timer(fire: next, interval: 0, repeats: false) { [weak self] _ in
      Task { @MainActor in self?.tick() }
    }
    RunLoop.main.add(timer, forMode: .common)
    minuteTimer = timer
  }

  private func buildCells(pending: Bool = false) {
    let today = self.today
    cells = snapshot.week.map { day in
      Cell(
        day: day.day,
        heading: Clock.text(day.day, "EEE").uppercased(),
        number: Clock.text(day.day, "d"),
        long: Clock.text(day.day, "full"),
        minutes: day.minutes,
        isToday: day.day == today,
        pending: pending
      )
    }
  }

  /* How long the panel took to have something on it, measured from the
     first ask. It was two to three seconds when every open waited for the
     network; the check exists so that it cannot quietly become that again. */
  private(set) var paintedIn: Double?
  private var askedAt: Date?

  private func apply(_ snap: Snapshot) {
    if paintedIn == nil, let askedAt = askedAt { paintedIn = Date().timeIntervalSince(askedAt) * 1000 }
    /* KEPT, LIKE ANY OTHER WEEK.
     *
     * Only the weeks reached with the arrows were being remembered, and the
     * week you START in is not one of those -- so walking away and pressing
     * Today found nothing to show and waited on the account, about a second,
     * for a week it had been holding a moment earlier. The way home was the
     * one journey with no map. */
    keep(snap)
    snapshot = snap
    if selectedDay == nil || !snap.week.contains(where: { $0.day == selectedDay }) {
      selectedDay = snap.today
    }
    phase = .ready
    anchorFromSnapshot()
    buildCells()
    tick()
    retime()
  }

  /* A minute is the panel's unit, so a refresh is worth more than a sum done
     here: the worker derives the figure from started_at, and a panel that
     counted for itself would be the second opinion this app has spent its
     whole life not having. A minute while something is running -- the
     panel's unit, and half the requests of the thirty seconds it was, all
     day, panel open or shut -- and nothing at all when it is not. */
  private func retime() {
    ticker?.invalidate()
    ticker = nil
    guard isRunning else { return }
    ticker = Foundation.Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
      Task { @MainActor in self?.load() }
    }
  }

  func stopTicking() { ticker?.invalidate(); ticker = nil }

  // MARK: - acting

  /* EVERY ACT SHOWS AT ONCE, AND IS SENT BEHIND IT.
   *
   * A press used to wait for the round trip and then for a whole fresh
   * snapshot before anything on screen moved -- two to four seconds of a
   * panel that looked broken, during which the obvious thing to do is press
   * again, which is how "it does not work at all" comes about.
   *
   * So the model is changed here, the act goes out, and the next snapshot
   * trues it up. If the server disagrees, the truth arrives a second later
   * and replaces the guess; the guesses are small and the disagreements are
   * rare, because the rules being guessed at are the ones this app has
   * always known: one clock, and a stop banks what was on it.
   */
  func start(_ project: String?, description: String = "", entry: String? = nil, billable: Bool? = nil) {
    guard let project = project else { return }
    let live = snapshot.liveEntry ?? runningEntry()
    assumeRunning(project: project, description: description, entry: entry)
    begin()

    /* Starting something else writes the old one down first: one person has
       one clock, and /api/timer/start refuses a second rather than
       switching. */
    if live != nil {
      ask("stop") { [weak self] _ in self?.reallyStart(project, description, entry, billable) }
      return
    }
    reallyStart(project, description, entry, billable)
  }

  private func reallyStart(_ project: String, _ description: String, _ entry: String?, _ billable: Bool?) {
    var body: [String: Any] = ["project": project, "description": description]
    if let entry = entry { body["entry"] = entry }
    /* Billable switched off in the sheet is sent; left out, the server
       counts the time as billable, as the desk does. */
    if let billable = billable { body["billable"] = billable }
    ask("start", body) { [weak self] _ in self?.done() }
  }

  func stop() {
    assumeStopped()
    begin()
    ask("stop") { [weak self] _ in self?.done() }
  }

  /* The guesses. Each one is what the endpoint is about to do. */
  private func assumeRunning(project: String, description: String, entry: String?) {
    let today = snapshot.today ?? ""
    for i in snapshot.entries.indices { snapshot.entries[i].running = false }
    if let entry = entry, let i = snapshot.entries.firstIndex(where: { $0.id == entry && $0.day == today }) {
      snapshot.entries[i].running = true
      snapshot.running = Snapshot.Running(id: entry, project: project, description: snapshot.entries[i].description, minutes: snapshot.entries[i].minutes, startedAt: nil)
    } else {
      /* Its own id, because two quick presses would otherwise put two rows
         with the same one into a ForEach, and SwiftUI is entitled to take a
         dim view of that. */
      let id = "pending-" + UUID().uuidString
      snapshot.entries.removeAll { $0.id.hasPrefix("pending") }
      snapshot.entries.append(Snapshot.Entry(id: id, project: project, description: description, minutes: 0, day: today, running: true))
      snapshot.running = Snapshot.Running(id: id, project: project, description: description, minutes: 0, startedAt: nil)
    }
    selectedDay = snapshot.today
    /* The press moves the clock: a resumed sitting carries on from its
       minutes, a new one from zero -- in the panel and the bar at once. */
    anchor = Date().addingTimeInterval(-Double(snapshot.running?.minutes ?? 0) * 60)
    tick()
    retime()
  }

  private func assumeStopped() {
    for i in snapshot.entries.indices { snapshot.entries[i].running = false }
    snapshot.running = nil
    anchor = nil
    tick()
    retime()
  }

  func toggle() {
    if isRunning { stop(); return }
    guard let last = snapshot.latest else { return }
    start(last.project, description: last.description, entry: last.id)
  }

  /* Another space: the worker remembers it and files new timers and entries
     there; the panel goes back to today and asks again. */
  func switchSpace(_ id: String) {
    guard id != snapshot.space else { return }
    generation += 1
    snapshot.space = id
    snapshot.elsewhere = nil
    /* The weeks kept so far belong to the space they were fetched in, and
       so do the rows on screen: shown under the new space's name they were
       somebody else's time. */
    fetched = [:]
    snapshot.entries = []
    snapshot.week = snapshot.week.map { var d = $0; d.minutes = 0; return d }
    buildCells()
    goToday()
    ask("space", ["team": id]) { [weak self] _ in self?.refresh() }
  }

  func keepAway() {
    snapshot.awaySince = nil
    ask("clearAway") { [weak self] _ in self?.refresh() }
  }

  func trimAway() {
    snapshot.awaySince = nil
    assumeStopped()
    ask("trim", [:]) { [weak self] _ in self?.refresh() }
  }

  func save(_ draft: Draft) {
    /* The day the sheet was asked about, which is the strip's day until the
       date field is used to say otherwise. */
    let on = draft.day ?? day
    var body: [String: Any] = [
      "project": draft.project ?? "",
      "description": draft.description,
      "minutes": draft.minutes,
      "billable": draft.billable,
      "day": on,
    ]
    if let id = draft.entryID { body["id"] = id }
    if let id = draft.entryID, let i = snapshot.entries.firstIndex(where: { $0.id == id }) {
      snapshot.entries[i].project = draft.project
      snapshot.entries[i].description = draft.description
      snapshot.entries[i].minutes = draft.minutes
      snapshot.entries[i].billable = draft.billable
      snapshot.entries[i].day = on
    } else {
      snapshot.entries.append(Snapshot.Entry(id: "pending-" + UUID().uuidString, project: draft.project, description: draft.description, minutes: draft.minutes, day: on, running: false))
    }
    ask("saveEntry", body) { [weak self] _ in self?.refresh() }
  }

  func delete(_ entry: Snapshot.Entry) {
    snapshot.entries.removeAll { $0.id == entry.id }
    ask("deleteEntry", ["id": entry.id]) { [weak self] _ in self?.refresh() }
  }

  func select(_ day: String) { selectedDay = day }

  /* Back and forward a week. The week that is asked for is the one seven
     days from the first day of the one on screen, so it walks rather than
     counting from today -- which is the only way that stays right when the
     panel has been open across midnight on a Sunday. */
  /* A STEP IS INSTANT, AND THEN IT IS TRUE.
   *
   * The week that is being moved to is known here: it is seven days from the
   * one on screen, and this app can count. So the strip changes on the press
   * -- the right dates, in the right order, with the totals it already knows
   * -- and the account is asked in the background for the ones it does not.
   *
   * Before this, pressing the arrow did nothing for the second or so the
   * request took, which on a control you press repeatedly is the difference
   * between browsing a calendar and operating a machine. */
  func step(_ weeks: Int) {
    guard let first = snapshot.week.first?.day, let date = Self.date(first) else { return }
    let moved = date.addingTimeInterval(Double(weeks) * 7 * 86400)
    let anchor = Self.iso(moved)
    let home = Self.date(today).map { Self.iso(Self.monday(of: $0)) }
    otherWeek = (home == Self.iso(Self.monday(of: moved))) ? nil : anchor

    if let known = cachedWeek(for: anchor) {
      show(known, anchor: anchor)
    } else {
      /* The dates are certain even when the totals are not. */
      let monday = Self.monday(of: moved)
      snapshot.week = (0..<7).map { n in
        Snapshot.WeekDay(day: Self.iso(monday.addingTimeInterval(Double(n) * 86400)), minutes: 0)
      }
      snapshot.entries = []
      selectedDay = snapshot.week.first?.day
      buildCells(pending: true)
    }
    loadWeek(anchor)
  }

  /* BACK AND FORWARD A DAY, WHICH IS WHAT THE ARROWS DO.
   *
   * The day moves and is selected; the week follows only when the day walks
   * off the edge of it -- back from a Monday lands on the Sunday before, with
   * that week drawn. The same rule as the desk's panel and the extension, so
   * the three arrows mean one thing. Never past today: there is nothing to
   * see in a day that has not happened. */
  var canStepForward: Bool { day < today }

  func stepDay(_ days: Int) {
    guard let from = Self.date(day) else { return }
    let target = Self.iso(from.addingTimeInterval(Double(days) * 86400 + 3600))
    guard target <= today else { return }
    if snapshot.week.contains(where: { $0.day == target }) {
      selectedDay = target
      return
    }
    guard let moved = Self.date(target) else { return }
    let home = Self.date(today).map { Self.iso(Self.monday(of: $0)) }
    otherWeek = (home == Self.iso(Self.monday(of: moved))) ? nil : target
    if let known = cachedWeek(for: target) {
      show(known, anchor: target)
    } else {
      let monday = Self.monday(of: moved)
      snapshot.week = (0..<7).map { n in
        Snapshot.WeekDay(day: Self.iso(monday.addingTimeInterval(Double(n) * 86400 + 3600)), minutes: 0)
      }
      snapshot.entries = []
      selectedDay = target
      buildCells(pending: true)
    }
    loadWeek(target)
  }

  /* Back to the day you are actually having, from wherever the strip has
     wandered -- another day of this week, or another week entirely. One
     control for both, because "take me back" is one thought. */
  func goToday() {
    let wasAway = otherWeek != nil
    otherWeek = nil
    if wasAway, let known = cachedWeek(for: today) {
      show(known, anchor: today)
    }
    selectedDay = today
    buildCells()
    if wasAway { refresh() }
  }

  var isOnToday: Bool { isThisWeek && day == today }

  /* Weeks that have already been fetched, so walking back and forth over
     the same fortnight asks the account once. */
  private var fetched: [String: Snapshot] = [:]

  private func keep(_ snap: Snapshot) {
    guard let first = snap.week.first?.day, let date = Self.date(first) else { return }
    fetched[Self.iso(Self.monday(of: date))] = snap
  }

  private func cachedWeek(for anchor: String) -> Snapshot? {
    guard let date = Self.date(anchor) else { return nil }
    return fetched[Self.iso(Self.monday(of: date))]
  }

  private func show(_ snap: Snapshot, anchor: String) {
    var snap = snap
    snap.today = today
    snapshot = snap
    /* The day already chosen, when this is still its week -- a background
       refresh of the week on screen must not move the selection. Otherwise
       the day that was asked for, so a step of a day lands on that day; and
       a week reached some other way opens on its first day with time in it. */
    let has = { (d: String?) in d.map { d in snap.week.contains(where: { $0.day == d }) } ?? false }
    selectedDay = has(selectedDay) ? selectedDay
      : has(anchor) ? anchor
      : (snap.week.first(where: { $0.minutes > 0 })?.day ?? snap.week.first?.day)
    phase = .ready
    buildCells()
  }

  private func loadWeek(_ anchor: String) {
    ask("week", ["day": anchor]) { [weak self] reply in
      guard let self = self, let snap: Snapshot = decode(reply) else { return }
      /* The session ended while another week was on screen. */
      guard snap.connected else { self.signedOut(); return }
      guard !snap.offline else { return }
      self.keep(snap)
      /* Only if the panel is still looking at the week that was asked for:
         two quick presses of the arrow must not be answered out of order. */
      guard self.otherWeek == anchor || (self.otherWeek == nil && self.isSameWeek(anchor)) else { return }
      self.show(snap, anchor: anchor)
    }
  }

  private func isSameWeek(_ anchor: String) -> Bool {
    guard let a = Self.date(anchor), let b = Self.date(today) else { return false }
    return Self.iso(Self.monday(of: a)) == Self.iso(Self.monday(of: b))
  }

  static func date(_ iso: String) -> Date? { Clock.date(iso) }
  static func iso(_ date: Date) -> String { Clock.iso(date) }

  static func monday(of date: Date) -> Date {
    var cal = Calendar(identifier: .iso8601)
    cal.timeZone = TimeZone(identifier: "UTC")!
    let weekday = cal.component(.weekday, from: date)
    let back = (weekday + 5) % 7
    return cal.date(byAdding: .day, value: -back, to: date) ?? date
  }

  // MARK: - plumbing

  private func runningEntry() -> Snapshot.Entry? {
    guard let r = snapshot.running else { return nil }
    return Snapshot.Entry(id: r.id, project: r.project, description: r.description, minutes: r.minutes, day: snapshot.today ?? "", running: true)
  }

  private func ask(_ type: String, _ body: [String: Any]? = nil, _ done: @escaping ([String: Any]?) -> Void) {
    var message: [String: Any] = ["type": type]
    if let body = body { message["body"] = body }
    worker.deliver(message) { reply in
      Task { @MainActor in
        self.noted(reply)
        done(reply)
      }
    }
  }

  /* A reply that says it did not work, read rather than discarded. */
  /* Only an act that went through clears a refusal. The snapshot every act
     asks for straight after carries `connected`, and clearing on that took
     the message down within a second of putting it up. */
  private func noted(_ reply: [String: Any]?) {
    guard let reply = reply, let ok = reply["ok"] as? Bool else { return }
    if !ok {
      let said = (reply["error"] as? String) ?? ""
      /* A path and a status ("/timer/start → 403") is not a sentence. */
      trouble = said.isEmpty || said.hasPrefix("/") ? "That did not reach your account. Try again." : said
    } else {
      trouble = nil
    }
  }

  /* Opened on a new day, the panel opens on today: the day kept from
     yesterday's last look is not the one anybody means. */
  func forgetStaleDay() {
    if let today = snapshot.today, today != PanelModel.localDay, selectedDay == today { selectedDay = nil }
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
