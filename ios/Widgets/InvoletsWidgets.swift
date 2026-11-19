import WidgetKit
import SwiftUI
import ActivityKit
import AppIntents

/* The timer outside the app: a home screen widget (and its lock screen
 * sibling) with today's total and one button, and the Live Activity a
 * running timer shows on the lock screen and in the Dynamic Island. All of
 * it reaches the account through Shared/Client.swift, with the app's sign-in. */
@main
struct InvoletsWidgets: WidgetBundle {
  init() { Face.register() }

  var body: some Widget {
    TimerWidget()
    TimerLiveActivity()
  }
}

// MARK: - the widget

struct TimerEntry: TimelineEntry {
  var date: Date
  var signedIn: Bool
  var clock: RunningClock?
  var todayMinutes: Int
  var latest: String?
}

struct TimerProvider: TimelineProvider {
  func placeholder(in context: Context) -> TimerEntry {
    TimerEntry(date: .now, signedIn: true, clock: nil, todayMinutes: 197, latest: "Website Rewrite")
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
    guard await Client.shared.signedIn else { return TimerEntry(date: .now, signedIn: false, clock: nil, todayMinutes: 0, latest: nil) }
    let snap: Snapshot?
    if let fresh = try? await Client.shared.snapshot() { snap = fresh } else { snap = await Client.shared.cached() }
    guard let s = snap else { return TimerEntry(date: .now, signedIn: true, clock: nil, todayMinutes: 0, latest: nil) }
    let today = s.week.first { $0.day == s.today }?.minutes ?? 0
    let latest = s.project(s.latest?.project)?.name ?? s.trackable.first?.name
    return TimerEntry(date: s.fetchedAt, signedIn: true, clock: RunningClock(s), todayMinutes: today, latest: latest)
  }
}

struct TimerWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "app.involets.timer", provider: TimerProvider()) { entry in
      TimerWidgetView(entry: entry)
        .containerBackground(for: .widget) { Paper.raised }
    }
    .configurationDisplayName("Timer")
    .description("Today's total, and the timer one tap away.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
  }
}

struct TimerWidgetView: View {
  @Environment(\.widgetFamily) private var family
  var entry: TimerEntry

  var body: some View {
    if !entry.signedIn {
      VStack(alignment: .leading, spacing: 6) {
        Wordmark(height: 14)
        Spacer()
        Text("Sign in to track time").font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    } else if family == .accessoryRectangular {
      VStack(alignment: .leading, spacing: 1) {
        if let clock = entry.clock {
          Text(clock.project).font(.headline).lineLimit(1)
          Text(clock.anchor, style: .timer).font(.title3).monospacedDigit()
        } else {
          Text("Today").font(.headline)
          Text(hhmm(entry.todayMinutes)).font(.title3).monospacedDigit()
        }
      }
    } else {
      VStack(alignment: .leading, spacing: 4) {
        HStack {
          Image("mark").renderingMode(.template).resizable().frame(width: 16, height: 16).foregroundStyle(Paper.title)
          Spacer()
          if entry.clock != nil {
            Circle().fill(Paper.accent).frame(width: 10, height: 10)
          }
        }
        Spacer(minLength: 2)
        if let clock = entry.clock {
          if !clock.client.isEmpty {
            Text(clock.client.uppercased()).font(Face.sans(10, .medium)).tracking(0.6).foregroundStyle(Paper.muted).lineLimit(1)
          }
          Text(clock.project).font(Face.sans(14, .medium)).foregroundStyle(Paper.title).lineLimit(family == .systemSmall ? 1 : 2)
          Text(clock.anchor, style: .timer).font(Face.figure(26)).monospacedDigit().foregroundStyle(Paper.title)
        } else {
          Text("Today").font(Face.sans(12, .medium)).foregroundStyle(Paper.muted)
          Text(hhmm(entry.todayMinutes)).font(Face.figure(28)).monospacedDigit().foregroundStyle(Paper.title)
          if let latest = entry.latest, family == .systemMedium {
            Text(latest).font(Face.sans(13)).foregroundStyle(Paper.secondary).lineLimit(1)
          }
        }
        Spacer(minLength: 2)
        if entry.clock != nil {
          Button(intent: StopTimerIntent()) { action("Stop", icon: "square") }.buttonStyle(.plain)
        } else if entry.latest != nil {
          Button(intent: StartLatestIntent()) { action("Start", icon: "play") }.buttonStyle(.plain)
        }
      }
    }
  }

  private func action(_ title: String, icon: String) -> some View {
    HStack(spacing: 6) {
      Glyph(name: icon, size: 12, color: .white)
      Text(title).font(Face.sans(13, .medium)).foregroundStyle(.white)
    }
    .frame(maxWidth: .infinity, minHeight: 32)
    .background(Capsule().fill(Paper.title))
  }
}

// MARK: - the Live Activity

struct TimerLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: TimerActivity.self) { context in
      HStack(spacing: 14) {
        VStack(alignment: .leading, spacing: 2) {
          HStack(spacing: 6) {
            Circle().fill(Paper.accent).frame(width: 8, height: 8)
            Text(context.state.client.isEmpty ? "Tracking" : context.state.client.uppercased())
              .font(Face.sans(11, .medium)).tracking(0.6).foregroundStyle(Paper.muted).lineLimit(1)
          }
          Text(context.state.project).font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(1)
          Text(context.state.anchor, style: .timer).font(Face.figure(30)).monospacedDigit().foregroundStyle(Paper.title)
        }
        Spacer(minLength: 0)
        Button(intent: StopTimerIntent()) {
          Glyph(name: "square", size: 16, color: .white)
            .frame(width: 52, height: 52)
            .background(Circle().fill(Paper.title))
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Stop the timer")
      }
      .padding(16)
      .activityBackgroundTint(Paper.raised)
      .activitySystemActionForegroundColor(Paper.title)
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          VStack(alignment: .leading, spacing: 2) {
            Text(context.state.project).font(.headline).lineLimit(1)
            if !context.state.client.isEmpty { Text(context.state.client).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(context.state.anchor, style: .timer).font(.title2).monospacedDigit().frame(maxWidth: 90, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.bottom) {
          Button(intent: StopTimerIntent()) {
            HStack(spacing: 6) {
              Glyph(name: "square", size: 13, color: Paper.title)
              Text("Stop").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            }
            .frame(maxWidth: .infinity, minHeight: 44)
            .background(Capsule().fill(Paper.accent))
          }
          .buttonStyle(.plain)
        }
      } compactLeading: {
        Circle().fill(Paper.accent).frame(width: 10, height: 10)
      } compactTrailing: {
        Text(context.state.anchor, style: .timer).monospacedDigit().frame(maxWidth: 52)
      } minimal: {
        Circle().fill(Paper.accent).frame(width: 10, height: 10)
      }
    }
  }
}
