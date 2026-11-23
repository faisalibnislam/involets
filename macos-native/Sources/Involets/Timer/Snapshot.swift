import Foundation

/* What /api/extension answers with, typed: the same contract the Chrome
 * extension's popup and the Mac panel read (convex/timer.ts, snapshot).
 * Copied from macos/Sources/Involets/Model.swift, where the reasons for
 * every field being optional are written down: one absent key must never
 * mean no screen at all. */
nonisolated struct Snapshot: Decodable {
  /* When this answer was fetched, for counting the running clock on from it. */
  var fetchedAt = Date()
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
    pending = try? c.decodeIfPresent(Int.self, forKey: .pending) ?? nil
  }

  init() {}

  enum CodingKeys: String, CodingKey {
    case connected, offline, email, who, teams, space, elsewhere, today, running, week, projects, entries, awaySince, awayKind, pending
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
