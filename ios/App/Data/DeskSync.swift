import Foundation

/* The arithmetic of the desk's sync, apart from the store so it can be
 * tested on its own (Tests/DeskSyncTests.swift). The rules are the desk's
 * (public/app/involets-backend.js, mirror()):
 *
 * - `shadow` is what the server holds, as the phone last saw it: each row's
 *   encoded bytes, keys sorted, by id.
 * - A save sends the rows whose bytes differ from the shadow (`up`, with the
 *   bytes that went in `sent`), and the ids the shadow has that the store no
 *   longer does (`rm`). A row the server has that the phone never saw is not
 *   in the shadow, so it is never removed.
 * - A store that has emptied a table the server holds three or more rows of
 *   (`emptying`) is a mistake, never a wish: that save is not sent, and the
 *   server's copy is put back. (On 4 October 2026 a production account lost
 *   everything to a store that emptied; this and the server's own guard in
 *   convex/desk.ts are why it cannot happen again.) */
struct SyncDiff {
  var up: [Any]
  var rm: [String]
  var sent: [String: Data]
  var emptying: Bool

  var isEmpty: Bool { up.isEmpty && rm.isEmpty }
}

enum DeskSync {
  /* The fewest rows of a table before emptying it counts as a mistake. */
  static let guardFloor = 3

  static func diff<T: Encodable & Identifiable>(_ rows: [T], against had: [String: Data]) -> SyncDiff where T.ID == String {
    var up: [Any] = []
    var sent: [String: Data] = [:]
    var ids = Set<String>()
    for r in rows {
      ids.insert(r.id)
      let f = Wire.fingerprint(r)
      if had[r.id] != f { up.append(Wire.object(r)); sent[r.id] = f }
    }
    let rm = had.keys.filter { !ids.contains($0) }.sorted()
    return SyncDiff(up: up, rm: rm, sent: sent, emptying: had.count >= guardFloor && rows.isEmpty)
  }

  static func shadow<T: Encodable & Identifiable>(_ rows: [T]) -> [String: Data] where T.ID == String {
    Dictionary(rows.map { ($0.id, Wire.fingerprint($0)) }, uniquingKeysWith: { a, _ in a })
  }

  /* The shadow after a save the server took: what was sent is now what it
     holds, and what was removed is gone. */
  static func settle(_ had: [String: Data], with d: SyncDiff) -> [String: Data] {
    var s = had
    for (id, f) in d.sent { s[id] = f }
    for id in d.rm { s[id] = nil }
    return s
  }
}
