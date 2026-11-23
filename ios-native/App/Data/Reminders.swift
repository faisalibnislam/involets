import SwiftUI
import UserNotifications

/* Reminders, kept on this device: a nudge to track the day's time, a word
 * when a timer has run long, and a reminder before an invoice is due. They
 * are planned again on every refresh (SessionModel), so a day already
 * tracked gets no nudge and a paid invoice no reminder. All off until the
 * person turns one on in Account; the system asks for permission then. */
@Observable
final class Reminders {
  static let shared = Reminders()
  @ObservationIgnored private let d = Vault.defaults

  var daily: Bool { didSet { d.set(daily, forKey: "remind.daily") } }
  var dailyAt: Date { didSet { d.set(dailyAt.timeIntervalSince1970, forKey: "remind.dailyAt") } }
  var longTimer: Bool { didSet { d.set(longTimer, forKey: "remind.long") } }
  var longHours: Int { didSet { d.set(longHours, forKey: "remind.longHours") } }
  var dueSoon: Bool { didSet { d.set(dueSoon, forKey: "remind.due") } }
  /* the system said no: the switches stay as set, and the page says why nothing arrives */
  var denied = false

  private init() {
    daily = d.bool(forKey: "remind.daily")
    let at = d.double(forKey: "remind.dailyAt")
    dailyAt = at > 0 ? Date(timeIntervalSince1970: at) : (Calendar.current.date(bySettingHour: 17, minute: 0, second: 0, of: Date()) ?? Date())
    longTimer = d.bool(forKey: "remind.long")
    let h = d.integer(forKey: "remind.longHours")
    longHours = h == 0 ? 4 : max(1, h)
    dueSoon = d.bool(forKey: "remind.due")
  }

  var anyOn: Bool { daily || longTimer || dueSoon }

  /* A switch changed: ask once for permission, then plan again. */
  func changed(_ desk: DeskStore, _ clock: RunningClock?) {
    guard anyOn else { plan(desk); timer(clock); return }
    Task {
      let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
      denied = !granted
      plan(desk)
      timer(clock)
    }
  }

  func plan(_ desk: DeskStore) {
    let center = UNUserNotificationCenter.current()
    var requests: [UNNotificationRequest] = []
    let cal = Calendar.current
    if daily {
      let hm = cal.dateComponents([.hour, .minute], from: dailyAt)
      for n in 0..<8 {
        guard let day = cal.date(byAdding: .day, value: n, to: Date()) else { continue }
        let wd = cal.component(.weekday, from: day)
        guard wd != 1 && wd != 7 else { continue }
        let iso = Clock.localFormatter.string(from: day)
        if n == 0, desk.minutesOn(iso) > 0 { continue }
        var c = cal.dateComponents([.year, .month, .day], from: day)
        c.hour = hm.hour; c.minute = hm.minute
        guard let fire = cal.date(from: c), fire > Date() else { continue }
        requests.append(Self.request("iv.daily." + iso, "Track today's time", "Start the timer, or add the time you worked.", c))
      }
    }
    if dueSoon {
      for i in desk.openInvoices where desk.status(i) == "sent" {
        guard let due = i.due, let date = Clock.localFormatter.date(from: due), let remind = cal.date(byAdding: .day, value: -2, to: date) else { continue }
        var c = cal.dateComponents([.year, .month, .day], from: remind)
        c.hour = 9
        guard let fire = cal.date(from: c), fire > Date() else { continue }
        requests.append(Self.request("iv.due." + i.id, i.id + " is due in two days",
                                     (desk.clientName(i.clientId).isEmpty ? i.project : desk.clientName(i.clientId)) + " · " + desk.money(i.total, i.currency), c))
      }
    }
    Task {
      let pending = await center.pendingNotificationRequests()
      center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix("iv.daily.") || $0.hasPrefix("iv.due.") })
      for r in requests { try? await center.add(r) }
    }
  }

  /* The running timer, after so many hours, unless it stops first. */
  func timer(_ clock: RunningClock?) {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: ["iv.long"])
    guard longTimer, let c = clock else { return }
    let wait = c.anchor.addingTimeInterval(Double(longHours) * 3600).timeIntervalSinceNow
    guard wait > 5 else { return }
    let content = UNMutableNotificationContent()
    content.title = "Your timer is still running"
    content.body = c.project + " has been on for \(longHours) \(longHours == 1 ? "hour" : "hours"). Stop it if you have finished."
    content.sound = .default
    center.add(UNNotificationRequest(identifier: "iv.long", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
  }

  /* Signed out: nothing about the account is left to fire. */
  func clear() {
    let center = UNUserNotificationCenter.current()
    Task {
      let pending = await center.pendingNotificationRequests()
      center.removePendingNotificationRequests(withIdentifiers: pending.map(\.identifier).filter { $0.hasPrefix("iv.") })
    }
  }

  private static func request(_ id: String, _ title: String, _ body: String, _ when: DateComponents) -> UNNotificationRequest {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    return UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false))
  }
}
