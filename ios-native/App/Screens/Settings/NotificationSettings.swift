import SwiftUI

/* Settings → Notifications: the desk's notices (notif, in the desk's state,
 * so the desk and this app follow one set of switches), the emails, what a
 * notice does when it arrives, and this device's own reminders, which are
 * local notifications kept on it. */
struct NotificationSettingsSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(Notifications.self) private var notes
  @Environment(Overlay.self) private var overlay
  @State private var r = Reminders.shared

  private static let desks: [(String, String, String)] = [
    ("overdue", "An invoice goes overdue", "When an invoice passes its due date unpaid."),
    ("unbilled", "Unbilled work builds up", "When tracked time is worth invoicing."),
    ("recurring", "A recurring invoice is drafted", "When a recurring project drafts its invoice for the period."),
    ("timer", "The timer is still running", "A nudge if it has run past the end of the day."),
    ("apps", "Apps and updates", "Installs, and a newer version of something you have."),
    ("fromApps", "Notices from installed apps", "Reminders, spend summaries, a quote: whatever each app offers."),
  ]

  private func flag(_ key: String, _ on: Bool = true) -> Binding<Bool> {
    Binding(get: { desk.notif(key, default: on) }, set: { desk.setNotif(key, .bool($0)) })
  }

  private var device: String { UIDeviceShim.isPad ? "iPad" : "iPhone" }

  var body: some View {
    let off = !desk.notif("on")
    SettingsCard(title: "On the desk", text: "We only tell you about things you can act on. Nothing here emails a client or leaves your desk.") {
      SettingToggle(label: "Show notifications", detail: "When this is off, the bell stays quiet. Notices still collect in the record.", isOn: flag("on"))
      Rule()
      ForEach(Self.desks, id: \.0) { k in
        SettingToggle(label: k.1, detail: k.2, isOn: flag(k.0), disabled: off)
      }
    }

    SettingsCard(title: "By email", text: "Sent to \(desk.me?.email ?? session.who?.email ?? desk.business.email). These reach you when Involets is closed. The notices above only exist while the desk is open.") {
      SettingToggle(label: "Weekly summary", detail: "Every Monday morning: hours tracked, what is unbilled.", isOn: flag("mailWeekly"))
      SettingToggle(label: "An invoice goes overdue", detail: "When an invoice passes its due date unpaid.", isOn: flag("mailOverdue"))
      SettingToggle(label: "An invoice is paid", isOn: flag("mailPaid"))
      /* kept on the account, not the desk: the server sends it (convex/recurring.ts) */
      SettingToggle(label: "A recurring invoice is drafted", detail: "When a recurring project drafts its invoice, with a link to review it.",
                    isOn: Binding(get: { desk.mailRecurring }, set: { desk.setMailRecurring($0) }))
      SettingToggle(label: "Product news", detail: "A few emails a year. Off by default.", isOn: flag("mailNews", false))
    }

    SettingsCard(title: "When one arrives") {
      SettingToggle(label: "Count on the bell", detail: "The number of unread notices, in the menu bar.", isOn: flag("badge"), disabled: off)
      SettingToggle(label: "Show a passing toast", detail: "A short message in the corner of the desk that fades after a moment.", isOn: flag("toast"), disabled: off)
      Rule()
      PickerField(label: "Keep read notices for", options: [(50, "50 notices"), (150, "150 notices"), (400, "400 notices")],
                  selection: Binding(get: { Int(desk.state["notif"]?["keep"]?.double ?? 150) }, set: { desk.setNotif("keep", .number(Double($0))) }))
      HStack(spacing: 9) {
        PaperButton("Mark everything read", icon: "check", kind: .secondary, size: .sm) {
          notes.markAllRead(); overlay.say("Everything is read")
        }
        PaperButton("Clear the record", icon: "trash-2", kind: .ghost, size: .sm) {
          notes.clear(); overlay.say("The record is cleared")
        }
      }
      .padding(.top, 2)
    }

    /* this device's own reminders: local notifications */
    SettingsCard(title: "On this \(device)", text: "Reminders this \(device) shows itself, whether or not Involets is open.") {
      SettingToggle(label: "Remind me to track my time", detail: "On weekdays, if nothing is tracked by then.", isOn: $r.daily)
      if r.daily {
        PickerField(label: "At", options: Self.times, selection: Binding(
          get: { Self.minutes(r.dailyAt) },
          set: { m in r.dailyAt = Calendar.current.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: Date()) ?? r.dailyAt }))
      }
      SettingToggle(label: "Tell me when a timer runs long", detail: "In case it was left on.", isOn: $r.longTimer)
      if r.longTimer {
        PickerField(label: "After", options: (1...12).map { ($0, "\($0) \($0 == 1 ? "hour" : "hours")") }, selection: $r.longHours)
      }
      SettingToggle(label: "Remind me before an invoice is due", detail: "Two days before, for every invoice sent and not yet paid.", isOn: $r.dueSoon)
      if r.denied && r.anyOn {
        Text("Notifications are off for Involets in the Settings app, so these reminders can't reach you.")
          .font(Typo.supporting).foregroundStyle(P.redInk)
      }
    }
    .animation(.smooth, value: r.daily)
    .animation(.smooth, value: r.longTimer)
    .onChange(of: r.daily) { r.changed(desk, timer.clock) }
    .onChange(of: r.dailyAt) { r.changed(desk, timer.clock) }
    .onChange(of: r.longTimer) { r.changed(desk, timer.clock) }
    .onChange(of: r.longHours) { r.changed(desk, timer.clock) }
    .onChange(of: r.dueSoon) { r.changed(desk, timer.clock) }
  }

  /* every half hour from six in the morning to ten at night */
  private static let times: [(Int, String)] = stride(from: 6 * 60, through: 22 * 60, by: 30).map { m in
    let d = Calendar.current.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: Date()) ?? Date()
    return (m, d.formatted(date: .omitted, time: .shortened))
  }

  private static func minutes(_ d: Date) -> Int {
    let c = Calendar.current.dateComponents([.hour, .minute], from: d)
    let m = (c.hour ?? 9) * 60 + (c.minute ?? 0)
    return (m / 30) * 30
  }
}
