import AppKit
import Foundation
import Sparkle

/* UPDATES, FROM THE WEBSITE.
 *
 * Sparkle installs them (October 2026, 1.14.07). It reads the appcast,
 * /downloads/appcast.xml, which macos/release.mjs writes beside the disk image
 * with the image's EdDSA signature (the private key is in the releasing Mac's
 * Keychain, the public one is SUPublicEDKey in Info.plist), so a changed file
 * on the website alone cannot install anything. Sparkle draws its own window:
 * what is new, Install, Skip, Remind me later.
 *
 * This file still reads /downloads/mac.json, the one small file the site has
 * published since 1.2:
 *
 *   { "version": "1.2.0", "minimum": "1.1.0", "url": "/downloads/Involets.dmg",
 *     "sha256": "…", "size": 1960000, "released": "2026-10-04", "notes": "…" }
 *
 * for two reasons. Apps from before Sparkle install from it (their own
 * updater, which checked the checksum and copied the app over itself), so it
 * must stay published. And `minimum` is the oldest app the website still works
 * with: an app below it says so in the panel, in an alert and in the menu bar
 * until it is updated, and Sparkle is told the same through the appcast's
 * criticalUpdate. The panel's strip and Settings show what mac.json says;
 * every Install goes to Sparkle.
 *
 * Checking is automatic unless switched off. Installing on its own is on by
 * default (SUAutomaticallyUpdate): Sparkle downloads quietly and the new
 * version is in place the next time Involets starts. Off, Sparkle asks.
 */
@MainActor
final class Updater: ObservableObject {
  static let shared = Updater()

  /* The site's file. A different one can be named for testing with
     `defaults write com.involets.menubar update.feed <url>`, which is how an
     update is tried against a local copy of the site before it is published;
     Sparkle then reads appcast.xml beside it. */
  nonisolated static var feed: URL {
    if let s = UserDefaults.standard.string(forKey: "update.feed"), let u = URL(string: s) { return u }
    return URL(string: "https://www.involets.com/downloads/mac.json")!
  }

  nonisolated static var appcast: URL {
    URL(string: "appcast.xml", relativeTo: feed)!.absoluteURL
  }

  struct Release: Decodable, Equatable {
    var version: String
    var minimum: String?
    var url: String
    var sha256: String?
    var size: Int?
    var released: String?
    var notes: String?
  }

  enum Phase: Equatable {
    case idle
    case checking
    case upToDate
    case available
    case failed(String)
  }

  @Published private(set) var phase: Phase = .idle
  @Published private(set) var latest: Release?
  @Published private(set) var lastChecked: Date?
  /* The website no longer works with this version. */
  @Published private(set) var required = false
  /* "Later" on the panel's strip, for this version. A required update cannot
     be put off this way. */
  @Published private(set) var snoozed: String? = UserDefaults.standard.string(forKey: "update.snoozed")

  var onRequiredChanged: ((Bool) -> Void)?
  /* Set for a diagnostic run, which must never stop on an alert. */
  var quiet = false

  /* Started in start(), never in a diagnostic run: Sparkle would look on its
     own and could put a window up. */
  private let feedDelegate = FeedDelegate()
  private lazy var sparkle = SPUStandardUpdaterController(startingUpdater: false, updaterDelegate: feedDelegate, userDriverDelegate: nil)

  nonisolated static var current: String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
  }

  var autoCheck: Bool {
    get { UserDefaults.standard.object(forKey: "update.autoCheck") as? Bool ?? true }
    set {
      UserDefaults.standard.set(newValue, forKey: "update.autoCheck")
      sparkle.updater.automaticallyChecksForUpdates = newValue
      objectWillChange.send(); schedule()
    }
  }

  /* Sparkle's own setting, so its window's "Automatically download and
     install updates in the future" and this switch are the same thing. */
  var autoInstall: Bool {
    get { sparkle.updater.automaticallyDownloadsUpdates }
    set { sparkle.updater.automaticallyDownloadsUpdates = newValue; objectWillChange.send() }
  }

  var hasUpdate: Bool {
    guard let latest = latest else { return false }
    return Self.compare(latest.version, Self.current) > 0
  }

  /* Whether the panel's strip should be showing. */
  var showsStrip: Bool {
    guard hasUpdate else { return false }
    if required { return true }
    return snoozed != latest?.version
  }

  private var timer: Timer?
  private var alerted: String?

  /* ------------------------------------------------------------ checking */

  /* Shortly after launch, and every six hours while it runs. */
  func start() {
    sparkle.updater.automaticallyChecksForUpdates = autoCheck
    sparkle.startUpdater()
    schedule()
    DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
      guard let self = self else { return }
      if self.autoCheck { self.check(manual: false) }
    }
  }

  private func schedule() {
    timer?.invalidate()
    timer = nil
    guard autoCheck else { return }
    let t = Timer(timeInterval: 6 * 3600, repeats: true) { [weak self] _ in
      Task { @MainActor in self?.check(manual: false) }
    }
    RunLoop.main.add(t, forMode: .common)
    timer = t
  }

  /* When the panel opens and the last look is old, look again: a Mac that
     sleeps all night does not run its timers. */
  func checkIfStale() {
    guard autoCheck else { return }
    if let last = lastChecked, Date().timeIntervalSince(last) < 6 * 3600 { return }
    check(manual: false)
  }

  func check(manual: Bool) {
    if phase == .checking { return }
    phase = .checking
    var request = URLRequest(url: Self.feed, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
    request.setValue("Involets/" + Self.current, forHTTPHeaderField: "User-Agent")
    URLSession.shared.dataTask(with: request) { data, response, error in
      let ok = (response as? HTTPURLResponse).map { (200..<300).contains($0.statusCode) } ?? false
      let release = ok ? data.flatMap { try? JSONDecoder().decode(Release.self, from: $0) } : nil
      Task { @MainActor in
        self.lastChecked = Date()
        guard let release = release else {
          self.phase = manual ? .failed(error == nil ? "The update information could not be read." : "Involets could not reach the website.") : .idle
          return
        }
        self.latest = release
        let wasRequired = self.required
        self.required = release.minimum.map { Self.compare(Self.current, $0) < 0 } ?? false
        if self.required != wasRequired { self.onRequiredChanged?(self.required) }
        if self.hasUpdate {
          self.phase = .available
          if self.required && !self.quiet && self.alerted != release.version {
            self.alerted = release.version
            self.askRequired()
          }
        } else {
          self.phase = .upToDate
        }
      }
    }.resume()
  }

  func snooze() {
    guard let v = latest?.version, !required else { return }
    snoozed = v
    UserDefaults.standard.set(v, forKey: "update.snoozed")
  }

  /* ------------------------------------------------------------ asking */

  /* The website has moved past this version. Said once per launch as an
     alert, because a strip in a panel nobody opens is not telling anybody,
     and then kept in the panel and the menu bar until it is done. */
  private func askRequired() {
    guard let release = latest else { return }
    let alert = NSAlert()
    alert.messageText = "Involets needs an update"
    alert.informativeText = "This version (\(Self.current)) no longer works with Involets on the web, so the timer may not start, stop or show your week. Version \(release.version) fixes that. Your time is safe in your account."
    alert.alertStyle = .warning
    alert.addButton(withTitle: "Update now")
    alert.addButton(withTitle: "Later")
    NSApp.activate(ignoringOtherApps: true)
    if alert.runModal() == .alertFirstButtonReturn { install() }
  }

  /* Asked for, from the strip, Settings or the app menu: Sparkle's window,
     which says what is new and asks once more. */
  func confirmAndInstall() { install() }

  func install() {
    guard !quiet else { return }
    NSApp.activate(ignoringOtherApps: true)
    sparkle.checkForUpdates(nil)
  }

  /* "1.10.0" is newer than "1.9.2": numbers, part by part. */
  nonisolated static func compare(_ a: String, _ b: String) -> Int {
    let x = a.split(separator: ".").map { Int($0) ?? 0 }
    let y = b.split(separator: ".").map { Int($0) ?? 0 }
    for i in 0..<max(x.count, y.count) {
      let l = i < x.count ? x[i] : 0, r = i < y.count ? y[i] : 0
      if l != r { return l < r ? -1 : 1 }
    }
    return 0
  }

  /* ------------------------------------------------------------ words */

  var statusLine: String {
    switch phase {
    case .checking: return "Checking for updates…"
    case .failed(let why): return why
    case .available, .upToDate, .idle:
      if hasUpdate, let v = latest?.version {
        return required ? "Version \(v) is needed: this one no longer works with Involets on the web." : "Version \(v) is available."
      }
      if let last = lastChecked {
        let f = RelativeDateTimeFormatter()
        f.unitsStyle = .full
        return "Up to date. Checked " + f.localizedString(for: last, relativeTo: Date()) + "."
      }
      return "Involets checks for updates on its own."
    }
  }

  var busy: Bool {
    phase == .checking
  }
}

/* Sparkle asks for the feed each time it looks, so a test feed named with
   `update.feed` is followed without a restart. */
private final class FeedDelegate: NSObject, SPUUpdaterDelegate {
  func feedURLString(for updater: SPUUpdater) -> String? {
    Updater.appcast.absoluteString
  }
}
