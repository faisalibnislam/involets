import AppKit
import CryptoKit
import Foundation

/* UPDATES, FROM THE WEBSITE.
 *
 * The site publishes one small file, /downloads/mac.json, beside the disk
 * image it describes (written by macos/release.mjs when build.sh --dmg runs):
 *
 *   { "version": "1.2.0", "minimum": "1.1.0", "url": "/downloads/Involets.dmg",
 *     "sha256": "…", "size": 1960000, "released": "2026-10-04", "notes": "…" }
 *
 * `version` is the newest app. `minimum` is the oldest one the website still
 * works with: the desk and its API move, and a Mac app from before a change it
 * depends on can stop working without anything on the Mac having changed. An
 * app below the minimum says so in the panel, in an alert, and in the menu
 * bar, and keeps saying so until it is updated.
 *
 * Nothing is installed without the person's say-so. Checking is automatic
 * unless switched off; installing asks, every time, unless "Install updates
 * automatically" has been turned on in Settings, which is the standing yes.
 *
 * Installing is the ordinary Mac thing, done for you: the image is
 * downloaded, its checksum compared with the one the site published, mounted,
 * the app in it checked to be this app at that version, copied over this one,
 * and Involets started again. URLSession does not quarantine what it
 * downloads, so the new copy opens without a second confirmation. Where the
 * app cannot replace itself (run from the disk image, or from a folder this
 * account cannot write to), the image is opened instead so it can be dragged
 * across by hand.
 */
@MainActor
final class Updater: ObservableObject {
  static let shared = Updater()

  /* The site's file. A different one can be named for testing with
     `defaults write com.involets.menubar update.feed <url>`, which is how an
     update is tried against a local copy of the site before it is published. */
  nonisolated static var feed: URL {
    if let s = UserDefaults.standard.string(forKey: "update.feed"), let u = URL(string: s) { return u }
    return URL(string: "https://www.involets.com/downloads/mac.json")!
  }

  struct Release: Decodable, Equatable {
    var version: String
    var minimum: String?
    var url: String
    var sha256: String?
    var size: Int?
    var released: String?
    var notes: String?

    /* relative to the feed it came from, so a test feed downloads from the
       same place */
    var downloadURL: URL { URL(string: url, relativeTo: Updater.feed)?.absoluteURL ?? Site.url }
  }

  enum Phase: Equatable {
    case idle
    case checking
    case upToDate
    case available
    case downloading(Double)
    case installing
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

  nonisolated static var current: String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
  }

  var autoCheck: Bool {
    get { UserDefaults.standard.object(forKey: "update.autoCheck") as? Bool ?? true }
    set { UserDefaults.standard.set(newValue, forKey: "update.autoCheck"); objectWillChange.send(); schedule() }
  }

  var autoInstall: Bool {
    get { UserDefaults.standard.object(forKey: "update.autoInstall") as? Bool ?? false }
    set { UserDefaults.standard.set(newValue, forKey: "update.autoInstall"); objectWillChange.send() }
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
    switch phase {
    case .checking, .downloading, .installing: return
    default: break
    }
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
          if self.autoInstall {
            self.install()
          } else if self.required && !self.quiet && self.alerted != release.version {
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

  /* The ordinary case: asked for, so asked once more with what it is. */
  func confirmAndInstall() {
    guard let release = latest else { return }
    let alert = NSAlert()
    alert.messageText = "Update Involets to \(release.version)?"
    var text = "Involets will download the update, install it and open again. It takes a few seconds, and a running timer keeps running."
    if let notes = release.notes, !notes.isEmpty { text = notes + "\n\n" + text }
    alert.informativeText = text
    alert.addButton(withTitle: "Install and restart")
    alert.addButton(withTitle: "Not now")
    NSApp.activate(ignoringOtherApps: true)
    if alert.runModal() == .alertFirstButtonReturn { install() }
  }

  /* ------------------------------------------------------------ installing */

  private var download: URLSessionDownloadTask?
  private var progress: NSKeyValueObservation?

  func install() {
    guard let release = latest, hasUpdate else { return }
    switch phase {
    case .downloading, .installing: return
    default: break
    }
    phase = .downloading(0)
    let task = URLSession.shared.downloadTask(with: release.downloadURL) { file, response, error in
      /* The temporary file is gone when this returns, so it is moved first. */
      var kept: URL?
      if let file = file {
        let dest = FileManager.default.temporaryDirectory.appendingPathComponent("Involets-\(release.version)-\(UUID().uuidString).dmg")
        if (try? FileManager.default.moveItem(at: file, to: dest)) != nil { kept = dest }
      }
      let status = (response as? HTTPURLResponse)?.statusCode ?? 0
      Task { @MainActor in
        self.progress = nil
        guard let dmg = kept, (200..<300).contains(status) else {
          self.phase = .failed(error == nil ? "The update could not be downloaded." : "Involets could not reach the website.")
          return
        }
        self.phase = .installing
        let result = await Self.apply(dmg: dmg, release: release)
        switch result {
        case .installed(let app):
          try? FileManager.default.removeItem(at: dmg)
          Self.relaunch(app)
        case .openInstead(let reason):
          /* the image already downloaded, opened for a drag by hand */
          self.phase = .failed(reason)
          NSWorkspace.shared.open(dmg)
        case .failed(let reason):
          try? FileManager.default.removeItem(at: dmg)
          self.phase = .failed(reason)
        }
      }
    }
    progress = task.progress.observe(\.fractionCompleted) { p, _ in
      let f = p.fractionCompleted
      Task { @MainActor in if case .downloading = self.phase { self.phase = .downloading(f) } }
    }
    download = task
    task.resume()
  }

  enum Outcome { case installed(URL), openInstead(String), failed(String) }

  /* Off the main thread: hashing, mounting and copying take a moment. */
  nonisolated static func apply(dmg: URL, release: Release) async -> Outcome {
    if let want = release.sha256?.lowercased(), !want.isEmpty {
      guard let data = try? Data(contentsOf: dmg) else { return .failed("The update could not be read.") }
      let got = SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined()
      guard got == want else { return .failed("The update did not match what the website published, so it was not installed.") }
    }

    let here = Bundle.main.bundleURL
    let parent = here.deletingLastPathComponent()
    /* Run from the disk image, or from where macOS put it to keep it apart
       (App Translocation): there is no "here" to replace. */
    if here.path.contains("/AppTranslocation/") || here.path.hasPrefix("/Volumes/") {
      return .openInstead("Move Involets into your Applications folder first. The update is opening so you can drag it across.")
    }
    guard FileManager.default.isWritableFile(atPath: parent.path) else {
      return .openInstead("Involets cannot replace itself in \(parent.path). The update is opening so you can drag it across.")
    }

    let mount = FileManager.default.temporaryDirectory.appendingPathComponent("involets-update-\(UUID().uuidString)")
    try? FileManager.default.createDirectory(at: mount, withIntermediateDirectories: true)
    guard run("/usr/bin/hdiutil", ["attach", dmg.path, "-nobrowse", "-readonly", "-noautoopen", "-mountpoint", mount.path]) else {
      return .failed("The update could not be opened.")
    }
    defer {
      _ = run("/usr/bin/hdiutil", ["detach", mount.path, "-force"])
      try? FileManager.default.removeItem(at: mount)
    }

    let found = mount.appendingPathComponent("Involets.app")
    let info = NSDictionary(contentsOf: found.appendingPathComponent("Contents/Info.plist"))
    guard
      info?["CFBundleIdentifier"] as? String == Bundle.main.bundleIdentifier,
      let version = info?["CFBundleShortVersionString"] as? String,
      compare(version, current) > 0
    else { return .failed("The update was not the Involets it should have been, so it was not installed.") }

    /* Copied beside this one first, then swapped in, so a failure halfway
       leaves the app that was working. */
    let staged = parent.appendingPathComponent(".Involets-\(version).app")
    try? FileManager.default.removeItem(at: staged)
    guard run("/usr/bin/ditto", [found.path, staged.path]) else {
      return .failed("The update could not be copied.")
    }
    do {
      _ = try FileManager.default.replaceItemAt(here, withItemAt: staged)
    } catch {
      try? FileManager.default.removeItem(at: staged)
      return .failed("The update could not replace the app: \(error.localizedDescription)")
    }
    return .installed(here)
  }

  /* Started again once this copy has gone: two copies at once share one
     session and sign each other out (AppDelegate.alreadyRunning). */
  static func relaunch(_ app: URL) {
    let pid = ProcessInfo.processInfo.processIdentifier
    let script = "while /bin/kill -0 \(pid) 2>/dev/null; do /bin/sleep 0.2; done; /usr/bin/open \"\(app.path)\""
    let p = Process()
    p.executableURL = URL(fileURLWithPath: "/bin/sh")
    p.arguments = ["-c", script]
    try? p.run()
    NSApp.terminate(nil)
  }

  @discardableResult
  nonisolated static func run(_ tool: String, _ args: [String]) -> Bool {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: tool)
    p.arguments = args
    p.standardOutput = FileHandle.nullDevice
    p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return false }
    p.waitUntilExit()
    return p.terminationStatus == 0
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
    case .downloading(let f): return f > 0 ? "Downloading the update… \(Int(f * 100))%" : "Downloading the update…"
    case .installing: return "Installing the update…"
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
    switch phase {
    case .checking, .downloading, .installing: return true
    default: return false
    }
  }
}
