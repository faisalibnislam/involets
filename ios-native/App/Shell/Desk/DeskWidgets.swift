import SwiftUI

/* The desk's three widgets (DesktopWidget2 in involets-chrome.jsx), drawn on
 * the wallpaper behind the windows when the desk is roomy: Timer on the left
 * (226 wide, 24 in and 24 down), Today and Unbilled on the right. Each is a
 * card, radius 14, padding 16, with an uppercase label and its icon. */
struct DeskWidgetCard<Content: View>: View {
  var title: String
  var icon: String
  var tinted = false
  @ViewBuilder var content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(spacing: 6) {
        Icon(icon, size: 12)
        Text(title).font(Typo.micro).textCase(.uppercase).tracking(0.66)
        Spacer(minLength: 0)
      }
      .foregroundStyle(P.ink.opacity(0.72))
      .frame(minHeight: 22)
      .padding(.bottom, 12)
      .accessibilityAddTraits(.isHeader)
      content
    }
    .padding(16)
    .frame(width: DeskMetric.widgetWidth, alignment: .leading)
    .background(tinted ? P.accentWash : Color.white.opacity(0.9),
                in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(Color.black.opacity(0.10), lineWidth: 1))
    .elevation(.md)
    .accessibilityElement(children: .contain)
  }
}

/* The Timer widget: the clock, what is running, and the compact panel. */
struct DeskTimerWidget: View {
  @Environment(TimerModel.self) private var timer

  var body: some View {
    DeskWidgetCard(title: timer.isRunning ? "Tracking" : "Timer", icon: "clock", tinted: true) {
      Group {
        if let clock = timer.clock {
          RunningTime(anchor: clock.anchor)
        } else {
          Text("0:00")
        }
      }
      .font(Typo.timer).tracking(-1).foregroundStyle(P.ink)
      .padding(.bottom, 4)
      Text(line).font(Typo.sans(11)).foregroundStyle(P.ink.opacity(0.75)).lineLimit(1)
        .padding(.bottom, 10)
      DeskTimerPanel(compact: true)
    }
  }

  private var line: String {
    guard let c = timer.clock else { return "Nothing running" }
    return c.client.isEmpty ? c.project : "\(c.project) \u{00B7} \(c.client)"
  }
}

/* Today: the hours tracked today, and a line under them. */
struct DeskTodayWidget: View {
  @Environment(TimerModel.self) private var timer
  @Environment(DeskNav.self) private var nav

  var body: some View {
    DeskWidgetCard(title: "Today", icon: "calendar-days") {
      TimelineView(.periodic(from: .now, by: 30)) { ctx in
        Text(hm(timer.todayMinutes(at: ctx.date))).font(Typo.moneyLg).foregroundStyle(P.ink)
      }
      Text(caption).font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 6)
    }
    .contentShape(.rect)
    .onTapGesture { nav.open(.timesheet) }
    .hoverEffect(.lift)
    .accessibilityAddTraits(.isButton)
    .accessibilityHint("Opens Timesheet")
  }

  private var caption: String {
    timer.isRunning ? "timer still running" : (timer.todayMinutes(at: .now) == 0 ? "nothing tracked yet" : "tracked today")
  }
}

/* Unbilled: what is tracked and not yet invoiced, and the way to it. */
struct DeskUnbilledWidget: View {
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav

  var body: some View {
    DeskWidgetCard(title: "Unbilled", icon: "circle-dashed") {
      MoneyText(desk.money(desk.unbilledTotal), size: 24)
      Text(caption).font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 6)
      if desk.unbilledProjects > 0 {
        PaperButton("Unbilled projects", icon: "folder-open", kind: .secondary, size: .sm, fill: true) { nav.open(.projects) }
          .padding(.top, 12)
      }
    }
  }

  private var caption: String {
    let n = desk.unbilledProjects
    if n > 0 { return "across \(n) project\(n == 1 ? "" : "s")" }
    return desk.projects.isEmpty ? "nothing tracked to bill" : "everything is billed"
  }
}
