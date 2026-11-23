import SwiftUI
import Sparkle

/* Updates, as the app before this one had them, so moving to this app is an
 * ordinary update and the next one is too:
 *
 * - Sparkle installs them, from /downloads/appcast.xml (SUFeedURL), signed
 *   with the same EdDSA key (SUPublicEDKey, written by build.sh). It checks
 *   every six hours, downloads on its own and installs on quit; its own
 *   window asks when that is turned off.
 * - /downloads/mac.json says what the oldest working version is
 *   (`minimum`, from macos/release.json). Below it, this app says it must
 *   update, in a strip that cannot be put off, an alert once a launch, and
 *   "Update" in the menu bar — how the website retires an old app when a
 *   change to the desk or its API would break it.
 *
 * `defaults write com.involets.menubar update.feed <url to mac.json>` points
 * both at another server, for testing an update locally (README). */
enum Version {
  static var current: String {
    (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "0"
  }

  /* MAJOR.UPDATE.PATCH, compared part by part as numbers (scripts/lib/version.mjs) */
  nonisolated static func isBelow(_ a: String, _ b: String) -> Bool {
    let x = a.split(separator: ".").map { Int($0) ?? 0 }, y = b.split(separator: ".").map { Int($0) ?? 0 }
    for i in 0..<max(x.count, y.count) {
      let p = i < x.count ? x[i] : 0, q = i < y.count ? y[i] : 0
      if p != q { return p < q }
    }
    return false
  }
}

@Observable
final class Updater: NSObject {
  static let shared = Updater()

  private(set) var latest: String?
  private(set) var minimum: String?
  private(set) var checkedAt: Date?
  var snoozed: String? = UserDefaults.standard.string(forKey: "update.snoozed")

  @ObservationIgnored private var controller: SPUStandardUpdaterController?
  @ObservationIgnored private let feedDelegate = FeedDelegate()
  @ObservationIgnored private var alertedRequired = false
  @ObservationIgnored private var timer: Timer?

  static var feed: URL {
    if let s = UserDefaults.standard.string(forKey: "update.feed"), let u = URL(string: s) { return u }
    return URL(string: "https://www.involets.com/downloads/mac.json")!
  }

  var required: Bool { minimum.map { Version.isBelow(Version.current, $0) } ?? false }
  var available: Bool { latest.map { Version.isBelow(Version.current, $0) } ?? false }
  /* the panel's strip: always when required, else until put off for this version */
  var showsStrip: Bool { required || (available && snoozed != latest) }

  var autoCheck: Bool {
    get { controller?.updater.automaticallyChecksForUpdates ?? true }
    set { controller?.updater.automaticallyChecksForUpdates = newValue }
  }
  var autoInstall: Bool {
    get { controller?.updater.automaticallyDownloadsUpdates ?? true }
    set { controller?.updater.automaticallyDownloadsUpdates = newValue }
  }

  /* Only inside a real bundle: a test run or `swift run` has no Info.plist
     for Sparkle to read. */
  func begin() {
    guard Bundle.main.bundleURL.pathExtension == "app" else { return }
    controller = SPUStandardUpdaterController(startingUpdater: true, updaterDelegate: feedDelegate, userDriverDelegate: nil)
    Task {
      try? await Task.sleep(for: .seconds(8))
      await check()
    }
    let t = Timer(timeInterval: 6 * 3600, repeats: true) { [weak self] _ in
      MainActor.assumeIsolated { Task { await self?.check() } }
    }
    t.tolerance = 600
    RunLoop.main.add(t, forMode: .common)
    timer = t
  }

  func checkIfStale() {
    guard let at = checkedAt else { Task { await check() }; return }
    if Date().timeIntervalSince(at) > 6 * 3600 { Task { await check() } }
  }

  /* mac.json: the version on the site and the oldest that still works. */
  func check() async {
    var req = URLRequest(url: Self.feed)
    req.cachePolicy = .reloadIgnoringLocalCacheData
    req.timeoutInterval = 20
    req.setValue("Involets/" + Version.current, forHTTPHeaderField: "User-Agent")
    guard let (data, res) = try? await URLSession.shared.data(for: req), (res as? HTTPURLResponse)?.statusCode == 200,
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
    latest = obj["version"] as? String
    minimum = obj["minimum"] as? String
    checkedAt = Date()
    if required, !alertedRequired {
      alertedRequired = true
      let alert = NSAlert()
      alert.messageText = "Involets needs an update"
      alert.informativeText = "This version no longer works with your account. The update takes a moment, and your timer and your week stay as they are."
      alert.addButton(withTitle: "Update now")
      alert.addButton(withTitle: "Later")
      NSApp.activate()
      if alert.runModal() == .alertFirstButtonReturn { install() }
    }
  }

  /* Sparkle's own window: the notes, the download, the restart. */
  func install() {
    controller?.checkForUpdates(nil)
  }

  func snooze() {
    snoozed = latest
    UserDefaults.standard.set(latest, forKey: "update.snoozed")
  }
}

/* The appcast beside whichever mac.json the app reads, so one default moves both. */
final class FeedDelegate: NSObject, SPUUpdaterDelegate {
  nonisolated func feedURLString(for updater: SPUUpdater) -> String? {
    guard UserDefaults.standard.string(forKey: "update.feed") != nil else { return nil }
    return MainActor.assumeIsolated { Updater.feed.deletingLastPathComponent().appendingPathComponent("appcast.xml").absoluteString }
  }
}
