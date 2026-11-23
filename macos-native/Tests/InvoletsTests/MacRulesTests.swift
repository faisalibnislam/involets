import Testing
import Foundation
@testable import Involets

/* The rules this app took over from background.js and from the app before
   it: time away, the old sign-in, the old connect link, the version gate. */
@MainActor
struct AwayTests {
  let t0 = Date(timeIntervalSince1970: 1_800_000_000)

  @Test func idleIsDatedTenMinutesBack() {
    let a = Absence.next(nil, state: .idle, running: true, now: t0)
    #expect(a?.kind == .idle)
    #expect(a?.since == t0.addingTimeInterval(-600))
    #expect(a?.until == nil)
  }

  @Test func lockingIsDatedAtOnce() {
    let a = Absence.next(nil, state: .locked, running: true, now: t0)
    #expect(a?.since == t0)
    #expect(a?.kind == .locked)
  }

  @Test func nothingRunningMeansNoAbsence() {
    #expect(Absence.next(nil, state: .idle, running: false, now: t0) == nil)
    #expect(Absence.next(nil, state: .locked, running: false, now: t0) == nil)
  }

  @Test func anOpenAbsenceIsNotRestarted() {
    let open = Absence.next(nil, state: .idle, running: true, now: t0)
    let later = Absence.next(open, state: .locked, running: true, now: t0.addingTimeInterval(300))
    #expect(later?.since == open?.since)
    #expect(later?.kind == .locked)
  }

  @Test func comingBackEndsIt() {
    let open = Absence.next(nil, state: .locked, running: true, now: t0)
    let back = Absence.next(open, state: .active, running: true, now: t0.addingTimeInterval(1800))
    #expect(back?.until == t0.addingTimeInterval(1800))
    #expect(back?.minutes() == 30)
    /* a second absence after the first was ended starts afresh */
    let again = Absence.next(back, state: .locked, running: true, now: t0.addingTimeInterval(4000))
    #expect(again?.since == t0.addingTimeInterval(4000))
    #expect(again?.until == nil)
  }
}

@MainActor
struct LegacyTests {
  private func write(_ obj: [String: Any]) throws -> URL {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("legacy-\(UUID().uuidString).json")
    try JSONSerialization.data(withJSONObject: obj).write(to: url)
    return url
  }

  @Test func readsTheOldAppsSession() throws {
    let url = try write([
      "session": ["accessToken": "a.b.c", "refreshToken": "r1", "expiresAt": 1_800_000_000, "email": "mira@studio.com",
                  "apiBase": "https://www.involets.com", "convexUrl": "https://adept-sardine-864.convex.cloud", "own": true],
      "deviceId": "D-1", "space": "abcdefgh12", "pendingActs": [["path": "/timer/stop", "body": ["at": "2026-11-20T10:00:00Z"], "at": "2026-11-20T10:00:00Z"]],
    ])
    let found = try #require(LegacySession.read(from: url))
    #expect(found.session.refreshToken == "r1")
    #expect(found.session.expiresAt == 1_800_000_000)
    #expect(found.session.convexUrl.hasSuffix("convex.cloud"))
    #expect(found.deviceId == "D-1")
    #expect(found.space == "abcdefgh12")
    #expect(found.pending.count == 1)
    #expect(found.pending[0].path == "/timer/stop")
  }

  @Test func ignoresAFileWithNoSession() throws {
    #expect(LegacySession.read(from: try write(["deviceId": "D-1"])) == nil)
    #expect(LegacySession.read(from: try write(["session": ["accessToken": "", "refreshToken": "r", "convexUrl": "x"]])) == nil)
    #expect(LegacySession.read(from: URL(fileURLWithPath: "/nonexistent/storage.json")) == nil)
  }

  @Test func refusesASpaceThatIsNotAnId() throws {
    let url = try write(["session": ["accessToken": "a", "refreshToken": "r", "convexUrl": "https://x.convex.cloud"], "space": "../etc"])
    #expect(LegacySession.read(from: url)?.space == nil)
  }

  @Test func unpacksTheOldConnectLink() {
    let json = #"{"type":"involets:device","code":"abc123","nonce":"n"}"#
    let packed = Data(json.utf8).base64EncodedString()
      .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    #expect(AppModel.unpack(packed)?.code == "abc123")
    #expect(AppModel.unpack(packed)?.nonce == "n")
    #expect(AppModel.unpack("not base64") == nil)
  }

  /* Connect this Mac: only a nonce this Mac made is honoured, and once. */
  @Test func aNonceIsHonouredOnce() {
    let model = AppModel()
    let url = model.connectURL()
    let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
    #expect(items.first { $0.name == "target" }?.value == "mac")
    let nonce = items.first { $0.name == "nonce" }?.value
    #expect(model.spendNonce(nonce))
    #expect(!model.spendNonce(nonce))
    #expect(!model.spendNonce("made-up"))
    #expect(!model.spendNonce(nil))
  }
}

@MainActor
struct VersionTests {
  @Test func comparesPartByPart() {
    #expect(Version.isBelow("1.9.99", "1.10.00"))
    #expect(Version.isBelow("1.15.08", "1.15.100"))
    #expect(!Version.isBelow("1.15.08", "1.15.08"))
    #expect(!Version.isBelow("2.0.00", "1.100.1000"))
    #expect(Version.isBelow("1.0", "1.0.1"))
  }
}
