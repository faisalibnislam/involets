import Foundation
import UIKit
import ActivityKit
import AppIntents
import WidgetKit

enum UIDeviceShim {
  static var isPad: Bool { UIDevice.current.userInterfaceIdiom == .pad }
}

/* The running timer on the lock screen and in the Dynamic Island: the phone's
 * equivalent of the extension's toolbar badge. The clock is drawn by the
 * system from the moment the sitting's clock read zero (`anchor`), so it
 * counts on with the app suspended and needs no updates to stay right. */
struct TimerActivity: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var anchor: Date
    var project: String
    var client: String
  }
  var entryID: String
}

/* What a snapshot says is running, for the Live Activity and the widget. */
struct RunningClock: Equatable {
  var entryID: String
  var anchor: Date
  var project: String
  var client: String

  init?(_ snap: Snapshot) {
    guard let run = snap.running else { return nil }
    entryID = run.id
    let p = snap.project(run.project)
    project = p?.name ?? "Untitled project"
    client = p?.client ?? ""
    if let started = Clock.instant(run.startedAt) {
      anchor = started.addingTimeInterval(-Double(run.banked ?? 0) * 60)
    } else {
      anchor = snap.fetchedAt.addingTimeInterval(-Double(run.minutes) * 60)
    }
  }
}

enum Live {
  /* Make the lock screen agree with the account: one activity while
     something runs, none when nothing does. Starting one is the app's to do
     (or a LiveActivityIntent's, which runs in the app); ending one may come
     from anywhere. */
  static func sync(_ clock: RunningClock?) async {
    let current = Activity<TimerActivity>.activities
    guard let clock = clock else {
      for a in current { await a.end(nil, dismissalPolicy: .immediate) }
      return
    }
    let state = TimerActivity.ContentState(anchor: clock.anchor, project: clock.project, client: clock.client)
    if let same = current.first(where: { $0.attributes.entryID == clock.entryID }) {
      if same.content.state != state { await same.update(ActivityContent(state: state, staleDate: nil)) }
      for a in current where a.id != same.id { await a.end(nil, dismissalPolicy: .immediate) }
      return
    }
    for a in current { await a.end(nil, dismissalPolicy: .immediate) }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
    _ = try? Activity.request(attributes: TimerActivity(entryID: clock.entryID),
                              content: ActivityContent(state: state, staleDate: nil), pushType: nil)
  }

  /* After any act: the account is asked again, and the lock screen and the
     widgets follow it. */
  static func refresh() async {
    let snap = try? await Client.shared.snapshot()
    if let snap = snap { await sync(RunningClock(snap)) } else if await Client.shared.cached() == nil { await sync(nil) }
    WidgetCenter.shared.reloadAllTimelines()
  }
}

/* Stop, from the Live Activity or a widget. A LiveActivityIntent runs in the
   app's own process (woken in the background if need be), so the stop is made
   with the app's sign-in and the activity ends where it was started. */
struct StopTimerIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Stop the timer"
  static var description = IntentDescription("Stops the Involets timer.")

  func perform() async throws -> some IntentResult {
    _ = await Client.shared.stop()
    await Live.sync(nil)
    await Live.refresh()
    return .result()
  }
}

/* Start again on what you were last doing, from a widget. */
struct StartLatestIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Start the timer"
  static var description = IntentDescription("Starts the Involets timer on what you worked on last.")

  func perform() async throws -> some IntentResult {
    var snap = try? await Client.shared.snapshot()
    if snap == nil { snap = await Client.shared.cached() }
    if let snap = snap {
      let latest = snap.latest
      let project = snap.project(latest?.project)?.tracksTime == true ? latest?.project : snap.trackable.first?.id
      if let project = project {
        /* today's own entry is picked up again; anything older starts fresh today */
        let resume = latest?.project == project && latest?.day == snap.today ? latest?.id : nil
        _ = await Client.shared.start(project: project, description: latest?.description ?? "", entry: resume)
      }
    }
    await Live.refresh()
    return .result()
  }
}
