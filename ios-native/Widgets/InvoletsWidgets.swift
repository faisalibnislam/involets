import WidgetKit
import SwiftUI
import ActivityKit
import AppIntents

/* The timer outside the app: home screen and lock screen widgets, the Live
 * Activity on the lock screen and in the Dynamic Island, and a Control
 * Center control (also for the Action button). All of it reaches the
 * account through Shared/Client.swift, with the app's sign-in. Drawn as the
 * web desk draws its timer (December 2026): white paper, Inter and Inter
 * Tight (the fonts resources.sh copies into this extension), the green
 * running dot and the round timer button. */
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
        /* white paper, as the desk's timer card */
        .containerBackground(for: .widget) { Color.white }
        .widgetURL(URL(string: "involets://open/timesheet"))
    }
    .configurationDisplayName("Timer")
    .description("Today's time, and the timer with one button.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}

/* The web's paper, faces and timer button (skin.css, the design system's
   TimerButton): black words, Inter for words and Inter Tight for the clock,
   the green running dot, the round button black with a white play, or the
   running green with a dark stop. */
enum Paper {
  static let ink = Color.black
  static let secondary = Color(hex: 0x474747)
  static let muted = Color(hex: 0x616161)
  static let idleDot = Color(hex: 0xB5B9BA)
  static let rule = Color.black.opacity(0.06)
  static let green = Color(hex: 0x1DCB78)
  static let runningSurface = Color(hex: 0xDBF7E9)
  static let runningInk = Color(hex: 0x0F5132)
}

/* the dot and the word: green and Tracking, or grey and Timer */
struct TimerState: View {
  var running: Bool
  var body: some View {
    HStack(spacing: 6) {
      Circle().fill(running ? Paper.green : Paper.idleDot).frame(width: 7, height: 7)
      Text(running ? "Tracking" : "Timer").font(Face.sans(12, .medium)).foregroundStyle(Paper.ink)
    }
    .accessibilityElement(children: .combine)
  }
}

/* the desk's TimerButton, round, pressing an intent */
struct TimerIntentButton: View {
  var running: Bool
  var size: CGFloat = 44

  var body: some View {
    Group {
      if running {
        Button(intent: StopTimerIntent()) { face }
      } else {
        Button(intent: StartLatestIntent()) { face }
      }
    }
    .buttonStyle(.plain)
    .accessibilityLabel(running ? "Stop the timer" : "Start the timer")
  }

  private var face: some View {
    Image(systemName: running ? "stop.fill" : "play.fill")
      .font(.system(size: size * 0.32, weight: .medium))
      .foregroundStyle(running ? Paper.runningInk : .white)
      .frame(width: size, height: size)
      .background(running ? Paper.runningSurface : .black, in: Circle())
      .overlay { if running { Circle().strokeBorder(Paper.green.opacity(0.45), lineWidth: 1) } }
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
            Text(clock.anchor, style: .timer).font(Face.figure(11, .medium)).monospacedDigit().multilineTextAlignment(.center)
          }
        } else {
          VStack(spacing: 0) {
            Image(systemName: "clock").font(.caption2)
            Text(hm(entry.todayMinutes)).font(Face.figure(15, .medium)).monospacedDigit()
          }
        }
      }
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 2) {
        if let clock = entry.clock {
          Label(clock.project, systemImage: "record.circle").font(Face.sans(15, .medium)).lineLimit(1)
          Text(clock.anchor, style: .timer).font(Face.figure(15)).monospacedDigit()
        } else {
          Label("Today", systemImage: "clock").font(Face.sans(15, .medium))
          Text(hm(entry.todayMinutes)).font(Face.figure(15)).monospacedDigit()
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    case .systemMedium:
      HStack(alignment: .top, spacing: 16) {
        main
        Rectangle().fill(Paper.rule).frame(width: 1)
        VStack(alignment: .leading, spacing: 12) {
          figure("Today", hm(entry.todayMinutes))
          figure("This week", hm(entry.weekMinutes))
        }
        .frame(width: 104, alignment: .leading)
      }
    default:
      main
    }
  }

  private func figure(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label).font(Face.sans(12, .medium)).foregroundStyle(Paper.muted)
      Text(value).font(Face.figure(20, .medium)).foregroundStyle(Paper.ink).monospacedDigit()
    }
    .accessibilityElement(children: .combine)
  }

  @ViewBuilder private var main: some View {
    VStack(alignment: .leading, spacing: 0) {
      if !entry.signedIn {
        Image("mark").renderingMode(.template).resizable().frame(width: 18, height: 18)
          .foregroundStyle(Paper.ink)
          .accessibilityLabel("Involets")
        Spacer(minLength: 0)
        Text("Sign in to Involets").font(Face.sans(15, .medium)).foregroundStyle(Paper.ink)
        Text("Open the app to start tracking time.").font(Face.sans(12)).foregroundStyle(Paper.secondary)
          .padding(.top, 2)
      } else {
        TimerState(running: entry.clock != nil)
        Group {
          if let clock = entry.clock {
            Text(clock.anchor, style: .timer)
          } else {
            Text(hm(entry.todayMinutes))
          }
        }
        .font(Face.figure(30))
        .monospacedDigit()
        .foregroundStyle(Paper.ink)
        .lineLimit(1).minimumScaleFactor(0.7)
        .padding(.top, 6)
        Text(line).font(Face.sans(12)).foregroundStyle(Paper.secondary).lineLimit(1)
          .padding(.top, 2)
        Spacer(minLength: 0)
        if entry.clock != nil || entry.latest != nil {
          HStack {
            Spacer(minLength: 0)
            TimerIntentButton(running: entry.clock != nil, size: 40)
          }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }

  private var line: String {
    if let clock = entry.clock { return clock.client.isEmpty ? clock.project : "\(clock.project) \u{00B7} \(clock.client)" }
    if let latest = entry.latest { return "today \u{00B7} \(latest)" }
    return "Nothing running"
  }
}

// MARK: - the Live Activity

struct TimerLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: TimerActivity.self) { context in
      HStack(spacing: 14) {
        VStack(alignment: .leading, spacing: 4) {
          TimerState(running: true)
          Text(context.state.project).font(Face.sans(15, .medium)).foregroundStyle(Paper.ink).lineLimit(1)
          if !context.state.client.isEmpty {
            Text(context.state.client).font(Face.sans(13)).foregroundStyle(Paper.secondary).lineLimit(1)
          }
        }
        Spacer(minLength: 8)
        Text(context.state.anchor, style: .timer)
          .font(Face.figure(30)).monospacedDigit().foregroundStyle(Paper.ink)
          .multilineTextAlignment(.trailing).frame(maxWidth: 130, alignment: .trailing)
        TimerIntentButton(running: true, size: 44)
      }
      .padding(16)
      .environment(\.colorScheme, .light)
      .activityBackgroundTint(.white)
      .activitySystemActionForegroundColor(.black)
      .widgetURL(URL(string: "involets://open/timesheet"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 8) {
            Circle().fill(Paper.green).frame(width: 8, height: 8)
            Text(context.state.project).font(Face.sans(15, .medium)).lineLimit(1)
          }
          .padding(.leading, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(context.state.anchor, style: .timer)
            .font(Face.figure(20, .medium)).monospacedDigit()
            .multilineTextAlignment(.trailing)
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            if !context.state.client.isEmpty {
              Text(context.state.client).font(Face.sans(13)).foregroundStyle(.secondary)
            }
            Spacer()
            TimerIntentButton(running: true, size: 36)
          }
        }
      } compactLeading: {
        Circle().fill(Paper.green).frame(width: 8, height: 8).padding(.leading, 2)
          .accessibilityLabel("Timer running")
      } compactTrailing: {
        Text(context.state.anchor, style: .timer)
          .font(Face.figure(14, .medium)).monospacedDigit().frame(maxWidth: 56)
      } minimal: {
        Circle().fill(Paper.green).frame(width: 8, height: 8)
          .accessibilityLabel("Timer running")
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
      .tint(Paper.green)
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

/* The app is light only. A home screen widget draws its own white paper, so
   its words stay dark in every appearance; the Lock Screen's accessory
   families are tinted by the system and keep its scheme. */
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
