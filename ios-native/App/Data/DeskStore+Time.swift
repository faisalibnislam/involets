import Foundation

/* What Overview and the Timesheet read off the records: days, weeks and
 * months, a running entry's minutes counted on from the timer's clock, and
 * the reload after the timer has written an entry through the Client
 * (entries are never written by desk:save, so the desk asks again). */
extension DeskStore {
  /* "2h 05m", "45m": the design system's Duration (format hm). */
  static func durationText(_ minutes: Int) -> String {
    let m = max(0, minutes)
    return m >= 60 ? "\(m / 60)h \(String(format: "%02d", m % 60))m" : "\(m)m"
  }

  /* An entry's minutes now: a running one counts on from the clock. */
  func minutes(_ e: EntryRow, clock: RunningClock?, at now: Date = Date()) -> Int {
    guard e.running else { return e.mins }
    guard let clock else { return e.mins }
    return max(e.mins, Int(now.timeIntervalSince(clock.anchor) / 60))
  }

  func minutes(_ list: [EntryRow], clock: RunningClock?, at now: Date = Date()) -> Int {
    list.reduce(0) { $0 + minutes($1, clock: clock, at: now) }
  }

  /* What a billable entry is worth: hourly projects only. */
  func value(_ e: EntryRow, clock: RunningClock?, at now: Date = Date()) -> Double {
    guard e.billable, let p = project(e.projectId), p.model == "hourly" else { return 0 }
    return Double(minutes(e, clock: clock, at: now)) / 60 * p.rate
  }

  /* The seven days of the week `offset` weeks from this one, Monday first. */
  static func weekDays(offset: Int, today: String = Clock.localDay) -> [String] {
    let monday = Clock.shift(Clock.monday(today), days: offset * 7)
    return (0..<7).map { Clock.shift(monday, days: $0) }
  }

  /* The month `offset` months from this one as whole weeks, Monday first:
     35 or 42 days, the neighbouring months' days in place. */
  static func monthCells(offset: Int, today: String = Clock.localDay) -> (first: String, cells: [String]) {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "UTC")!
    guard let t = Clock.date(today),
          let start = cal.date(from: cal.dateComponents([.year, .month], from: t)),
          let anchor = cal.date(byAdding: .month, value: offset, to: start) else { return (today, []) }
    let first = Clock.iso(anchor)
    let lead = (cal.component(.weekday, from: anchor) + 5) % 7
    let from = Clock.shift(first, days: -lead)
    let month = cal.component(.month, from: anchor)
    let cells = (0..<42).map { Clock.shift(from, days: $0) }
    let sixth = cells[35...].contains { Clock.date($0).map { cal.component(.month, from: $0) } == month }
    return (first, Array(cells.prefix(sixth ? 42 : 35)))
  }

  static func sameMonth(_ a: String, _ b: String) -> Bool { a.prefix(7) == b.prefix(7) }

  /* After the timer has written or deleted an entry through the Client: the
     desk's copy, asked for again once the write has landed. */
  func reloadAfterTimer() {
    Task {
      for wait in [0.8, 2.4] {
        try? await Task.sleep(for: .seconds(wait))
        await load()
      }
    }
  }
}
