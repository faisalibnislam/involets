import Foundation
import Security

/* Where the Mac keeps what background.js keeps in chrome.storage.local:
 *
 * - the sign-in (tokens, and where the account lives), in the login
 *   keychain, readable by this app only (its Developer ID signature, so a
 *   Sparkle update of it keeps reading it);
 * - everything else (the space, the last week fetched, acts made with no
 *   connection, this Mac's id) in the app's defaults.
 *
 * The app this one replaces kept all of it, tokens too, in
 * ~/Library/Application Support/Involets/storage.json. LegacySession reads
 * that once, at the first launch, so an update does not sign anybody out. */
nonisolated struct Session: Codable, Equatable {
  var accessToken: String
  var refreshToken: String
  var expiresAt: Double
  var email: String?
  var apiBase: String
  var convexUrl: String
}

/* An act made with no connection, kept with the moment it happened. */
nonisolated struct PendingAct: Codable {
  var path: String
  var body: [String: String]
  var at: String
}

nonisolated enum Vault {
  static var defaults: UserDefaults { .standard }

  /* com.involets.menubar.session; a build tried under another identifier
     keeps its own, so it can never hand the installed app a test sign-in */
  private static var service: String { (Bundle.main.bundleIdentifier ?? "com.involets.menubar") + ".session" }

  private static func query() -> [String: Any] {
    [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: "session",
    ]
  }

  /* Read once and kept: the keychain is asked on every request otherwise. */
  nonisolated(unsafe) private static var cache: Session??
  private static let lock = NSLock()

  static func session() -> Session? {
    lock.lock(); defer { lock.unlock() }
    if let hit = cache { return hit }
    var q = query()
    q[kSecReturnData as String] = true
    q[kSecMatchLimit as String] = kSecMatchLimitOne
    var out: AnyObject?
    let found: Session?
    if SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data {
      found = try? JSONDecoder().decode(Session.self, from: data)
    } else {
      found = nil
    }
    cache = .some(found)
    return found
  }

  static func setSession(_ session: Session?) {
    CrashReports.signedIn(session?.accessToken)
    lock.lock(); defer { lock.unlock() }
    cache = .some(session)
    SecItemDelete(query() as CFDictionary)
    guard let session = session, let data = try? JSONEncoder().encode(session) else { return }
    var q = query()
    q[kSecValueData as String] = data
    q[kSecAttrLabel as String] = "Involets sign-in"
    q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
    SecItemAdd(q as CFDictionary, nil)
  }

  static var space: String {
    get { defaults.string(forKey: "space") ?? "" }
    set { defaults.set(newValue, forKey: "space") }
  }

  static var deviceId: String {
    if let id = defaults.string(forKey: "deviceId") { return id }
    let fresh = UUID().uuidString
    defaults.set(fresh, forKey: "deviceId")
    return fresh
  }

  /* The last good answer, so the panel opens on the week at once. */
  static var snapshotData: Data? {
    get { defaults.data(forKey: "snapshot") }
    set { defaults.set(newValue, forKey: "snapshot") }
  }

  static var pending: [PendingAct] {
    get { (defaults.data(forKey: "pending")).flatMap { try? JSONDecoder().decode([PendingAct].self, from: $0) } ?? [] }
    set { defaults.set(try? JSONEncoder().encode(newValue), forKey: "pending") }
  }

  /* The verifier Convex Auth hands out when the trip to Google starts. */
  static var googleVerifier: String? {
    get { defaults.string(forKey: "googleVerifier") }
    set { defaults.set(newValue, forKey: "googleVerifier") }
  }

  /* A sign-in a desk's code made for the Mac app (kind "mac"): the server
     answers it for the timer only (convex/lib/access.ts, TIMER_ONLY). Set
     when the account says so ("timer-only"), cleared by a new sign-in. */
  static var timerOnly: Bool {
    get { defaults.bool(forKey: "timerOnly") }
    set { defaults.set(newValue, forKey: "timerOnly") }
  }

  /* A sign-in ending forgets the account's things, never this Mac's: its
     id stays, so the account lists it as the same Mac next time
     (background.js's disconnect keeps deviceId too). */
  static func forget() {
    setSession(nil)
    for key in ["snapshot", "pending", "space", "googleVerifier", "timerOnly", "away"] { defaults.removeObject(forKey: key) }
  }
}

/* The sign-in the app before this one kept, adopted once.
 *
 * It wrote chrome.storage.local, for background.js, as one JSON file:
 * `session` = { accessToken, refreshToken, expiresAt (seconds), email,
 * apiBase, convexUrl, own }, beside `deviceId`, `space` and `pendingActs`.
 * The app was never sandboxed, so this is the real Application Support.
 *
 * That session was made from a desk's code for the Mac (kind "mac"), which
 * the account answers for the timer only, so it keeps the menu bar timer
 * going through the update; the window asks for a full sign-in once. The
 * file is left as it is: a person who goes back to the old app finds it
 * again (and, since the refresh token has moved on, is asked to connect). */
enum LegacySession {
  static var file: URL {
    /* for trying the migration with a file of one's own (README) */
    if let p = Vault.defaults.string(forKey: "legacy.file") { return URL(fileURLWithPath: p) }
    return FileManager.default.homeDirectoryForCurrentUser
      .appendingPathComponent("Library/Application Support/Involets/storage.json")
  }

  /* Only the app that replaces the old one adopts its sign-in: a build with
     another identifier, tried beside the installed app, must not spend the
     installed app's refresh token. */
  static var applies: Bool {
    Bundle.main.bundleIdentifier == "com.involets.menubar" || Vault.defaults.string(forKey: "legacy.file") != nil
  }

  private static let doneKey = "legacy.adopted"

  /* What the file holds, read without changing anything. */
  struct Found {
    var session: Session
    var deviceId: String?
    var space: String?
    var pending: [PendingAct]
  }

  static func read(from url: URL = file) -> Found? {
    guard let data = try? Data(contentsOf: url),
          let root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let s = root["session"] as? [String: Any],
          let access = s["accessToken"] as? String, !access.isEmpty,
          let refresh = s["refreshToken"] as? String, !refresh.isEmpty,
          let convex = s["convexUrl"] as? String, !convex.isEmpty else { return nil }
    let expires = (s["expiresAt"] as? Double) ?? (s["expiresAt"] as? NSNumber)?.doubleValue ?? 0
    let api = (s["apiBase"] as? String).flatMap { $0.hasPrefix("http") ? $0 : nil } ?? "https://www.involets.com"
    let session = Session(accessToken: access, refreshToken: refresh, expiresAt: expires,
                          email: s["email"] as? String, apiBase: api, convexUrl: convex)
    var pending: [PendingAct] = []
    for act in (root["pendingActs"] as? [[String: Any]]) ?? [] {
      guard let path = act["path"] as? String, let at = act["at"] as? String else { continue }
      var body: [String: String] = [:]
      for (k, v) in (act["body"] as? [String: Any]) ?? [:] { body[k] = (v as? String) ?? "\(v)" }
      pending.append(PendingAct(path: path, body: body, at: at))
    }
    let space = (root["space"] as? String).flatMap { $0.range(of: "^[a-z0-9]{8,64}$", options: .regularExpression) != nil ? $0 : nil }
    return Found(session: session, deviceId: root["deviceId"] as? String, space: space, pending: pending)
  }

  /* At launch: only when this Mac has no sign-in of its own and has never
     adopted one, so signing out here stays signed out. */
  static func adoptIfNeeded() async {
    guard applies, !Vault.defaults.bool(forKey: doneKey) else { return }
    Vault.defaults.set(true, forKey: doneKey)
    guard Vault.session() == nil, let found = read() else { return }
    if let id = found.deviceId, !id.isEmpty { Vault.defaults.set(id, forKey: "deviceId") }
    if let space = found.space { Vault.space = space }
    if !found.pending.isEmpty { Vault.pending = found.pending }
    await Client.shared.adoptExisting(found.session)
  }
}
