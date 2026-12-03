#if DEBUG
import Foundation

/* What Settings asks the server for, in the simulator's sample (IV_SAMPLE),
   which has no account: two-factor, the sign-ins and a company's people.
   Debug builds only. */
enum SampleSettings {
  @MainActor static func fill(_ f: AccountFacts) {
    let now = Date().timeIntervalSince1970 * 1000
    f.confirmedAt = now - 86_400_000 * 210
    f.twofaOn = true
    f.twofaSince = now - 86_400_000 * 90
    f.codesLeft = 8
    f.sessions = [
      .init(id: "s1", current: true, label: "Involets for iPhone", kind: "phone", agent: "", city: "Bristol", country: "United Kingdom",
            lastActive: now, verified: true),
      .init(id: "s2", current: false, label: "", kind: "desktop", agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15",
            city: "Bristol", country: "United Kingdom", lastActive: now - 3_600_000 * 3, verified: true),
      .init(id: "s3", current: false, label: "Involets for Mac", kind: "mac", agent: "", city: nil, country: "United Kingdom",
            lastActive: now - 86_400_000 * 2, verified: true),
    ]
    f.loaded = true
  }

  static var people: CompanyPeople? {
    CompanyPeople([
      "team": ["id": "t1", "name": "Northgate Studio", "active": true] as [String: Any],
      "me": ["role": "owner"],
      "members": [
        ["id": "u1", "role": "owner", "name": "Mira Holm", "email": "mira@studio.com", "avatar": "av-03"],
        ["id": "u2", "role": "admin", "name": "Sam Reyes", "email": "sam@northgate.co", "avatar": "av-07"],
        ["id": "u3", "role": "member", "name": "Ava Chen", "email": "ava@lumen.co", "avatar": "av-11"],
      ],
      "invites": [["id": "i1", "email": "noah@fieldwork.io", "by": "Mira Holm", "at": Date().timeIntervalSince1970 * 1000 - 86_400_000 * 2] as [String: Any]],
    ] as [String: Any])
  }
}
#endif
