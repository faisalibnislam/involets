import Foundation
import Sentry

/* Crashes and errors, to Sentry (December 2026). The same file is in
 * macos-native/Sources/Involets/Shell/CrashReports.swift; only the DSN differs.
 *
 * Off until `dsn` is filled in: the DSN of this app's Sentry project, which
 * is public by design (it can only send events). What a report carries: the
 * crash or error, its stack, the iOS version and the device model, the
 * release, and the account's opaque id, read from the sign-in token's `sub`
 * (Convex Auth's "userId|sessionId"; the session half is dropped). Never the
 * email, a name, an IP address, a token or what was typed: sendDefaultPii is
 * off and beforeSend keeps only the user's id. */
nonisolated enum CrashReports {
  /* the "involets-ios" project in Sentry; empty = off */
  static let dsn = "https://ec2b1205434338498f2eb1b06d6bc55f@o4512269877641216.ingest.us.sentry.io/4512523631984640"

  static func start() {
    guard !dsn.isEmpty else { return }
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "unknown"
    SentrySDK.start { options in
      options.dsn = dsn
      options.releaseName = "involets@" + version
      options.sendDefaultPii = false
      options.tracesSampleRate = 0
      /* no release-health sessions: each asks Sentry to record the sender's IP */
      options.enableAutoSessionTracking = false
      options.attachScreenshot = false
      options.attachViewHierarchy = false
      options.beforeSend = { event in
        if let id = event.user?.userId { event.user = User(userId: id) } else { event.user = nil }
        event.request = nil
        return event
      }
    }
    signedIn(Vault.session()?.accessToken)
  }

  /* who is signed in now: their opaque account id, or nobody */
  static func signedIn(_ accessToken: String?) {
    guard !dsn.isEmpty else { return }
    if let id = accountID(accessToken) { SentrySDK.setUser(User(userId: id)) } else { SentrySDK.setUser(nil) }
  }

  /* the account id inside a Convex Auth token, without asking the server */
  static func accountID(_ token: String?) -> String? {
    guard let token else { return nil }
    let parts = token.split(separator: ".")
    guard parts.count == 3 else { return nil }
    var b64 = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64 += "=" }
    guard let data = Data(base64Encoded: b64),
          let claims = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let sub = claims["sub"] as? String, !sub.isEmpty else { return nil }
    return String(sub.split(separator: "|").first ?? Substring(sub))
  }
}
