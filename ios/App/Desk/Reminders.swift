import SwiftUI
import UserNotifications

/* Reminders, kept on this device: a nudge to track the day's time, a word
 * when a timer has run long, and a reminder before an invoice is due. They
 * are planned again whenever the records change, so a day already tracked
 * gets no nudge and a paid invoice no reminder. */
@MainActor
final class Reminders: ObservableObject {
  static let shared = Reminders()
  private let d = Vault.defaults

  @Published var daily: Bool { didSet { d.set(daily, forKey: "remind.daily") } }
  @Published var dailyAt: Date { didSet { d.set(dailyAt.timeIntervalSince1970, forKey: "remind.dailyAt") } }
  @Published var longTimer: Bool { didSet { d.set(longTimer, forKey: "remind.long") } }
  @Published var longHours: Int { didSet { d.set(longHours, forKey: "remind.longHours") } }
  @Published var dueSoon: Bool { didSet { d.set(dueSoon, forKey: "remind.due") } }

  private init() {
    daily = d.bool(forKey: "remind.daily")
    let at = d.double(forKey: "remind.dailyAt")
    dailyAt = at > 0 ? Date(timeIntervalSince1970: at) : (Calendar.current.date(bySettingHour: 17, minute: 0, second: 0, of: Date()) ?? Date())
    longTimer = d.bool(forKey: "remind.long")
    longHours = max(1, d.integer(forKey: "remind.longHours") == 0 ? 4 : d.integer(forKey: "remind.longHours"))
    dueSoon = d.bool(forKey: "remind.due")
  }

  func changed(_ desk: Desk) {
    if daily || longTimer || dueSoon {
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
    }
    Self.plan(desk)
  }

  static func plan(_ desk: Desk) {
    let me = shared
    let center = UNUserNotificationCenter.current()
    center.getPendingNotificationRequests { pending in
      let ours = pending.map(\.identifier).filter { $0.hasPrefix("iv.daily.") || $0.hasPrefix("iv.due.") }
      center.removePendingNotificationRequests(withIdentifiers: ours)
    }
    let cal = Calendar.current
    if me.daily {
      let hm = cal.dateComponents([.hour, .minute], from: me.dailyAt)
      for n in 0..<8 {
        guard let day = cal.date(byAdding: .day, value: n, to: Date()) else { continue }
        let wd = cal.component(.weekday, from: day)
        guard wd != 1 && wd != 7 else { continue }
        let iso = Clock.localFormatter.string(from: day)
        if n == 0, desk.minutesOn(iso) > 0 { continue }
        var c = cal.dateComponents([.year, .month, .day], from: day)
        c.hour = hm.hour; c.minute = hm.minute
        guard let fire = cal.date(from: c), fire > Date() else { continue }
        add("iv.daily." + iso, "Track today's time", "Start the timer, or add the time you worked.", c)
      }
    }
    if me.dueSoon {
      for i in desk.openInvoices where desk.status(i) == "sent" {
        guard let due = i.due, let date = Clock.localFormatter.date(from: due), let remind = cal.date(byAdding: .day, value: -2, to: date) else { continue }
        var c = cal.dateComponents([.year, .month, .day], from: remind)
        c.hour = 9
        guard let fire = cal.date(from: c), fire > Date() else { continue }
        add("iv.due." + i.id, i.id + " is due in two days",
            (desk.clientName(i.clientId).isEmpty ? i.project : desk.clientName(i.clientId)) + " · " + desk.money(i.total, i.currency), c)
      }
    }
  }

  /* The running timer, after so many hours, unless it stops first. */
  static func timer(_ clock: RunningClock?) {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: ["iv.long"])
    guard shared.longTimer, let c = clock else { return }
    let fire = c.anchor.addingTimeInterval(Double(shared.longHours) * 3600)
    let wait = fire.timeIntervalSinceNow
    guard wait > 5 else { return }
    let content = UNMutableNotificationContent()
    content.title = "Your timer is still running"
    content.body = c.project + " has been on for \(shared.longHours) \(shared.longHours == 1 ? "hour" : "hours"). Stop it if you have finished."
    content.sound = .default
    center.add(UNNotificationRequest(identifier: "iv.long", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
  }

  private static func add(_ id: String, _ title: String, _ body: String, _ when: DateComponents) {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
  }
}

/* The space as spreadsheets, as the desk's Export builds them: RFC 4180, a
 * BOM for Excel, and a quote before anything a spreadsheet would read as a
 * formula. */
enum Export {
  static let kinds: [(String, String)] = [("entries", "Time entries"), ("invoices", "Invoices"), ("projects", "Projects"), ("clients", "Clients")]

  private static func cell(_ v: String) -> String {
    var s = v
    if let f = s.first, "=+-@\t\r".contains(f) { s = "'" + s }
    return s.contains(where: { $0 == "\"" || $0 == "," || $0 == "\n" || $0 == "\r" }) ? "\"" + s.replacingOccurrences(of: "\"", with: "\"\"") + "\"" : s
  }
  private static func table(_ cols: [String], _ rows: [[String]]) -> String {
    "\u{FEFF}" + ([cols.joined(separator: ",")] + rows.map { $0.map(cell).joined(separator: ",") }).joined(separator: "\r\n") + "\r\n"
  }
  private static func hours(_ m: Double) -> String { String(format: "%.2f", (m / 0.6).rounded() / 100) }
  private static func money(_ n: Double) -> String { String(format: "%.2f", n) }

  @MainActor
  static func file(_ kind: String, _ desk: Desk) -> URL? {
    let name: String, text: String
    switch kind {
    case "invoices":
      name = "involets-invoices.csv"
      text = table(["id", "status", "client", "project", "issued", "due", "paid", "currency", "subtotal", "tax", "total"],
                   desk.liveInvoices.map { i in
                     [i.id, desk.status(i), desk.clientName(i.clientId), i.project, i.issued ?? "", i.due ?? "",
                      i.paidAt.map { Clock.localDay($0) } ?? "", i.currency, money(i.subtotal), money(i.tax), money(i.total)]
                   })
    case "projects":
      name = "involets-projects.csv"
      text = table(["id", "name", "client", "billing", "rate", "price", "tracked minutes", "tracked hours", "billed minutes", "billed", "unbilled", "archived"],
                   desk.liveProjects.map { p in
                     [p.id, p.name, desk.clientName(p.clientId), p.model, money(p.rate), money(p.price), String(Int(desk.trackedMinutes(p))),
                      hours(desk.trackedMinutes(p)), String(Int(p.billedMinutes)), money(desk.billedValue(p)), money(desk.unbilledValue(p)), desk.isArchived(p) ? "yes" : "no"]
                   })
    case "clients":
      name = "involets-clients.csv"
      text = table(["id", "name", "contact", "email", "phone", "website", "address", "currency", "archived"],
                   desk.clients.map { c in [c.id, c.name, c.contact, c.email, c.phone ?? "", c.website ?? "", c.address, c.currency ?? "", c.isArchived ? "yes" : "no"] })
    default:
      name = "involets-time-entries.csv"
      text = table(["id", "date", "start", "project", "client", "description", "minutes", "hours", "billable", "billed", "running", "note"],
                   desk.liveEntries.map { e in
                     let p = desk.project(e.projectId)
                     return [e.id, e.date, e.startTime, p?.name ?? "", desk.clientName(p?.clientId), e.description, String(e.mins), hours(e.minutes),
                             e.billable ? "yes" : "no", e.billed ? "yes" : "no", e.running ? "yes" : "no", e.note ?? ""]
                   })
    }
    let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
    do { try text.data(using: .utf8)?.write(to: url); return url } catch { return nil }
  }
}
