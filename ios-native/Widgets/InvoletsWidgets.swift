import WidgetKit
import SwiftUI
import ActivityKit
import AppIntents

/* The timer outside the app: home screen and lock screen widgets, the Live
 * Activity on the lock screen and in the Dynamic Island, and a Control
 * Center control (also for the Action button). All of it reaches the
 * account through Shared/Client.swift, with the app's sign-in. */
@main
struct InvoletsWidgets: WidgetBundle {
  var body: some Widget {
    TimerWidget()
    TimerLiveActivity()
    TimerControl()
  }
}

// MARK: - the widget

struct TimerEntry: TimelineEntry {
  var date: Date
  var signedIn: Bool
  var clock: RunningClock?
  var todayMinutes: Int
  var weekMinutes: Int
  var latest: String?
}

struct TimerProvider: TimelineProvider {
  func placeholder(in context: Context) -> TimerEntry {
    TimerEntry(date: .now, signedIn: true, clock: nil, todayMinutes: 197, weekMinutes: 1460, latest: "Website rewrite")
  }

  func getSnapshot(in context: Context, completion: @escaping (TimerEntry) -> Void) {
    if context.isPreview { completion(placeholder(in: context)); return }
    Task { completion(await entry()) }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<TimerEntry>) -> Void) {
    Task {
      let e = await entry()
      completion(Timeline(entries: [e], policy: .after(Date().addingTimeInterval(15 * 60))))
    }
  }

  private func entry() async -> TimerEntry {
    guard await Client.shared.signedIn else {
      return TimerEntry(date: .now, signedIn: false, clock: nil, todayMinutes: 0, weekMinutes: 0, latest: nil)
    }
    let snap: Snapshot?
    if let fresh = try? await Client.shared.snapshot() { snap = fresh } else { snap = await Client.shared.cached() }
    guard let s = snap else { return TimerEntry(date: .now, signedIn: true, clock: nil, todayMinutes: 0, weekMinutes: 0, latest: nil) }
    let today = s.week.first { $0.day == s.today }?.minutes ?? 0
    let week = s.week.reduce(0) { $0 + $1.minutes }
    let latest = s.project(s.latest?.project)?.name ?? s.trackable.first?.name
    return TimerEntry(date: s.fetchedAt, signedIn: true, clock: RunningClock(s), todayMinutes: today, weekMinutes: week, latest: latest)
  }
}

struct TimerWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "app.involets.timer", provider: TimerProvider()) { entry in
      TimerWidgetView(entry: entry)
        .modifier(LightOnHomeScreen())
        /* white paper, as the app's timer card (December 2026) */
        .containerBackground(for: .widget) { Color.white }
        .widgetURL(URL(string: "involets://open/timesheet"))
    }
    .configurationDisplayName("Timer")
    .description("Today's time, and the timer with one button.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}

struct TimerWidgetView: View {
  var entry: TimerEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    switch family {
    case .accessoryInline:
      if let clock = entry.clock {
        Label { Text(clock.anchor, style: .timer) } icon: { Image(systemName: "record.circle") }
      } else {
        Label("\(hm(entry.todayMinutes)) today", systemImage: "clock")
      }
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        if let clock = entry.clock {
          VStack(spacing: 0) {
            Image(systemName: "record.circle").font(.caption2)
            Text(clock.anchor, style: .timer).font(.caption2).monospacedDigit().multilineTextAlignment(.center)
          }
        } else {
          VStack(spacing: 0) {
            Image(systemName: "clock").font(.caption2)
            Text(hm(entry.todayMinutes)).font(.headline).monospacedDigit()
          }
        }
      }
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        if let clock = entry.clock {
          Label(clock.project, systemImage: "record.circle").font(.headline).lineLimit(1)
          Text(clock.anchor, style: .timer).monospacedDigit()
        } else {
          Label("Today", systemImage: "clock").font(.headline)
          Text(hm(entry.todayMinutes)).monospacedDigit()
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    case .systemMedium:
      HStack(alignment: .top) {
        main
        Spacer()
        VStack(alignment: .trailing, spacing: 2) {
          Text("This week").font(.caption).foregroundStyle(.secondary)
          Text(hm(entry.weekMinutes)).font(.title3.weight(.semibold)).monospacedDigit()
        }
      }
    default:
      main
    }
  }

  @ViewBuilder private var main: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack {
        Image("mark").renderingMode(.template).resizable().frame(width: 18, height: 18)
          .accessibilityLabel("Involets")
        Spacer()
      }
      Spacer(minLength: 0)
      if !entry.signedIn {
        Text("Sign in to Involets").font(.headline)
        Text("Open the app to start tracking time.").font(.caption).foregroundStyle(.secondary)
      } else if let clock = entry.clock {
        Text(clock.project).font(.headline).lineLimit(2)
        Text(clock.anchor, style: .timer)
          .font(.title2.weight(.semibold)).monospacedDigit()
        Button(intent: StopTimerIntent()) {
          Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity)
        }
        .tint(Brand.red)
      } else {
        Text("Today").font(.caption).foregroundStyle(.secondary)
        Text(hm(entry.todayMinutes)).font(.title.weight(.semibold)).monospacedDigit()
        if let latest = entry.latest {
          Button(intent: StartLatestIntent()) {
            Label(latest, systemImage: "play.fill").lineLimit(1).frame(maxWidth: .infinity)
          }
          .tint(.primary)
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

// MARK: - the Live Activity

struct TimerLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: TimerActivity.self) { context in
      HStack(spacing: 14) {
        Image(systemName: "record.circle").font(.title2).foregroundStyle(Brand.red)
          .symbolEffect(.pulse, options: .repeating)
        VStack(alignment: .leading, spacing: 2) {
          Text(context.state.project).font(.headline).lineLimit(1)
          if !context.state.client.isEmpty {
            Text(context.state.client).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
          }
        }
        Spacer()
        Text(context.state.anchor, style: .timer)
          .font(.title2.weight(.semibold)).monospacedDigit()
          .multilineTextAlignment(.trailing).frame(maxWidth: 110, alignment: .trailing)
        Button(intent: StopTimerIntent()) {
          Image(systemName: "stop.fill")
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.circle)
        .tint(Brand.red)
        .accessibilityLabel("Stop the timer")
      }
      .padding(16)
      .environment(\.colorScheme, .light)
      .activityBackgroundTint(.white)
      .activitySystemActionForegroundColor(.black)
      .widgetURL(URL(string: "involets://open/timesheet"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Label {
            Text(context.state.project).lineLimit(1)
          } icon: {
            Image(systemName: "record.circle").foregroundStyle(Brand.red)
          }
          .font(.headline)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(context.state.anchor, style: .timer)
            .font(.title3.weight(.semibold)).monospacedDigit()
            .multilineTextAlignment(.trailing)
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            if !context.state.client.isEmpty {
              Text(context.state.client).font(.subheadline).foregroundStyle(.secondary)
            }
            Spacer()
            Button(intent: StopTimerIntent()) {
              Label("Stop", systemImage: "stop.fill")
            }
            .buttonStyle(.borderedProminent)
            .tint(Brand.red)
          }
        }
      } compactLeading: {
        Image(systemName: "record.circle").foregroundStyle(Brand.red)
      } compactTrailing: {
        Text(context.state.anchor, style: .timer)
          .monospacedDigit().frame(maxWidth: 56)
      } minimal: {
        Image(systemName: "record.circle").foregroundStyle(Brand.red)
      }
      .widgetURL(URL(string: "involets://open/timesheet"))
    }
  }
}

// MARK: - Control Center and the Action button

struct TimerControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "app.involets.timer.control", provider: TimerControlValue()) { running in
      ControlWidgetToggle("Timer", isOn: running, action: ToggleTimerIntent()) { on in
        Label(on ? "Running" : "Stopped", systemImage: on ? "stop.circle.fill" : "play.circle")
      }
      .tint(Brand.red)
    }
    .displayName("Involets timer")
    .description("Start the timer on what you worked on last, or stop it.")
  }
}

struct TimerControlValue: ControlValueProvider {
  var previewValue: Bool { false }

  func currentValue() async throws -> Bool {
    var snap = await Client.shared.cached()
    if snap == nil { snap = try? await Client.shared.snapshot() }
    return snap.map { RunningClock($0) != nil } ?? false
  }
}

/* The app is light only. A home screen widget draws its own blue paper, so its
   words stay dark in every appearance; the Lock Screen's accessory families
   are tinted by the system and keep its scheme. */
private struct LightOnHomeScreen: ViewModifier {
  @Environment(\.widgetFamily) private var family
  func body(content: Content) -> some View {
    switch family {
    case .systemSmall, .systemMedium, .systemLarge, .systemExtraLarge:
      content.environment(\.colorScheme, .light)
    default:
      content
    }
  }
}
