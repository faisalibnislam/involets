import Foundation
import AppKit
import IOKit

/* Time away with the clock running: the lid closed, the screen locked, or
 * nobody at the keyboard for ten minutes. background.js's idle rules, which
 * the Mac used to run through chrome.idle in a web view (its onStateChanged
 * listener), now here:
 *
 * - away begins, with something running, at the moment the screen locked or
 *   the Mac slept, or ten minutes before "idle" was noticed (IDLE_SECONDS:
 *   idle is only known once it has lasted that long);
 * - an absence already open is not restarted, only its kind updated;
 * - coming back marks when it ended;
 * - starting, stopping or trimming forgets it.
 *
 * The question it leads to is asked in the panel and the window, never as a
 * notification: the extension's page promises "no notifications, no nudges,
 * no prompts about idle time", and a Mac having a Notification Centre is not
 * a reason to break a promise the product makes in writing. */
nonisolated struct Absence: Codable, Equatable {
  var since: Date
  var kind: Kind
  var until: Date?

  enum Kind: String, Codable { case idle, locked }

  /* how long, in whole minutes, at least one */
  func minutes(now: Date = Date()) -> Int { max(1, Int(((until ?? now).timeIntervalSince(since)) / 60)) }

  static let idleSeconds: TimeInterval = 600

  enum State { case active, idle, locked }

  /* background.js's onStateChanged, as a pure function of what was open. */
  static func next(_ open: Absence?, state: State, running: Bool, now: Date = Date()) -> Absence? {
    switch state {
    case .active:
      if var a = open, a.until == nil { a.until = now; return a }
      return open
    case .idle, .locked:
      guard running else { return open }
      let kind: Kind = state == .locked ? .locked : .idle
      if var a = open, a.until == nil { a.kind = kind; return a }
      return Absence(since: state == .idle ? now.addingTimeInterval(-idleSeconds) : now, kind: kind, until: nil)
    }
  }
}

@Observable
final class AwayWatch {
  private(set) var absence: Absence? = AwayWatch.stored {
    didSet { Self.stored = absence }
  }

  /* asked at each change: is anything on the clock */
  @ObservationIgnored var isRunning: () -> Bool = { false }

  @ObservationIgnored private var lastState: Absence.State = .active
  @ObservationIgnored private var poll: Timer?
  @ObservationIgnored private var observers: [NSObjectProtocol] = []

  private static var stored: Absence? {
    get { Vault.defaults.data(forKey: "away").flatMap { try? JSONDecoder().decode(Absence.self, from: $0) } }
    set { Vault.defaults.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "away") }
  }

  func begin() {
    guard poll == nil else { return }
    /* nobody at the keyboard: the system's own count of seconds since the
       last event, asked every twenty seconds, reported only on a change */
    let t = Timer(timeInterval: 20, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated {
        guard let self else { return }
        let idle = Self.hidIdleSeconds() >= Absence.idleSeconds
        if idle, self.lastState == .active { self.report(.idle) }
        if !idle, self.lastState == .idle { self.report(.active) }
      }
    }
    t.tolerance = 5
    RunLoop.main.add(t, forMode: .common)
    poll = t

    let ws = NSWorkspace.shared.notificationCenter
    for name in [NSWorkspace.willSleepNotification, NSWorkspace.screensDidSleepNotification] {
      observers.append(ws.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
        MainActor.assumeIsolated { self?.report(.locked) }
      })
    }
    for name in [NSWorkspace.didWakeNotification, NSWorkspace.screensDidWakeNotification] {
      observers.append(ws.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
        MainActor.assumeIsolated { self?.report(.active) }
      })
    }
    let dc = DistributedNotificationCenter.default()
    observers.append(dc.addObserver(forName: .init("com.apple.screenIsLocked"), object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.report(.locked) }
    })
    observers.append(dc.addObserver(forName: .init("com.apple.screenIsUnlocked"), object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.report(.active) }
    })
  }

  func report(_ state: Absence.State, now: Date = Date()) {
    lastState = state
    absence = Absence.next(absence, state: state, running: isRunning(), now: now)
  }

  /* Started, stopped, trimmed, or "keep it": the absence is settled. */
  func clear() { absence = nil }

  /* What the panel asks about: only while something still runs. */
  var question: Absence? { isRunning() ? absence : nil }

  static func hidIdleSeconds() -> TimeInterval {
    var iterator: io_iterator_t = 0
    guard IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOHIDSystem"), &iterator) == KERN_SUCCESS else { return 0 }
    defer { IOObjectRelease(iterator) }
    let entry = IOIteratorNext(iterator)
    guard entry != 0 else { return 0 }
    defer { IOObjectRelease(entry) }
    var props: Unmanaged<CFMutableDictionary>?
    guard IORegistryEntryCreateCFProperties(entry, &props, kCFAllocatorDefault, 0) == KERN_SUCCESS,
          let dict = props?.takeRetainedValue() as? [String: Any],
          let ns = (dict["HIDIdleTime"] as? NSNumber)?.uint64Value else { return 0 }
    return TimeInterval(ns) / 1_000_000_000
  }
}
