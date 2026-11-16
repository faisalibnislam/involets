import Foundation
import Security

/* Where the phone keeps what background.js keeps in chrome.storage.local:
 *
 * - the sign-in (tokens, and where the account lives), in the keychain, in a
 *   group the app and the widget share, so a Stop pressed on the lock screen
 *   or a widget is made with the same sign-in as the app;
 * - everything else (the space, the last week fetched, acts made with no
 *   connection, this device's id) in the App Group's defaults. */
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
  static let group = "group.app.involets"
  static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

  static var container: URL {
    FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
      ?? FileManager.default.temporaryDirectory
  }

  private static let service = "app.involets.session"
  private static var accessGroup: String? { Bundle.main.object(forInfoDictionaryKey: "InvoletsKeychainGroup") as? String }

  private static func query() -> [String: Any] {
    var q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: "session",
    ]
    if let g = accessGroup, !g.hasPrefix("$(") { q[kSecAttrAccessGroup as String] = g }
    return q
  }

  static func session() -> Session? {
    var q = query()
    q[kSecReturnData as String] = true
    q[kSecMatchLimit as String] = kSecMatchLimitOne
    var out: AnyObject?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
    return try? JSONDecoder().decode(Session.self, from: data)
  }

  static func setSession(_ session: Session?) {
    SecItemDelete(query() as CFDictionary)
    guard let session = session, let data = try? JSONEncoder().encode(session) else { return }
    var q = query()
    q[kSecValueData as String] = data
    /* readable while the phone is locked after its first unlock: a Stop on
       the lock screen has to be able to reach the account */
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

  /* The last good answer, so the app opens on the week at once and a widget
     has something to draw with no connection. */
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

  static func forget() {
    setSession(nil)
    for key in ["snapshot", "pending", "space", "googleVerifier"] { defaults.removeObject(forKey: key) }
  }
}
