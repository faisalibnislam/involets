package com.airlystudio.involets.data

import kotlinx.serialization.json.JsonObject

/* The arithmetic of the desk's sync, apart from the store so it can be tested
 * on its own (src/test/…/DeskSyncTest.kt). The rules are the desk's
 * (public/app/involets-backend.js, mirror()) and the iPhone's
 * (ios/App/Data/DeskSync.swift):
 *
 * - `shadow` is what the server holds, as the phone last saw it: each row's
 *   canonical JSON (keys sorted), by id.
 * - A save sends the rows whose JSON differs from the shadow (`up`, with what
 *   went in `sent`), and the ids the shadow has that the store no longer does
 *   (`rm`). A row the server has that the phone never saw is not in the
 *   shadow, so it is never removed.
 * - A store that has emptied a table the server holds three or more rows of
 *   (`emptying`) is a mistake, never a wish: that save is not sent, and the
 *   server's copy is put back. (On 4 October 2026 a production account lost
 *   everything to a store that emptied; this and the server's own guard in
 *   convex/desk.ts are why it cannot happen again.) */
data class SyncDiff(
  val up: List<JsonObject>,
  val rm: List<String>,
  val sent: Map<String, String>,
  val emptying: Boolean,
) {
  val isEmpty: Boolean get() = up.isEmpty() && rm.isEmpty()
}

object DeskSync {
  /* The fewest rows of a table before emptying it counts as a mistake. */
  const val GUARD_FLOOR = 3

  fun fingerprint(row: Row): String = canonical(row.toJson())

  fun diff(rows: List<Row>, had: Map<String, String>): SyncDiff {
    val up = mutableListOf<JsonObject>()
    val sent = linkedMapOf<String, String>()
    val ids = HashSet<String>()
    for (r in rows) {
      ids += r.id
      val json = r.toJson()
      val f = canonical(json)
      if (had[r.id] != f) { up += json; sent[r.id] = f }
    }
    val rm = had.keys.filter { it !in ids }.sorted()
    return SyncDiff(up, rm, sent, emptying = had.size >= GUARD_FLOOR && rows.isEmpty())
  }

  fun shadow(rows: List<Row>): Map<String, String> {
    val m = LinkedHashMap<String, String>()
    for (r in rows) if (r.id !in m) m[r.id] = fingerprint(r)
    return m
  }

  /* The shadow after a save the server took: what was sent is now what it
     holds, and what was removed is gone. */
  fun settle(had: Map<String, String>, d: SyncDiff): Map<String, String> {
    val s = LinkedHashMap(had)
    s.putAll(d.sent)
    d.rm.forEach { s.remove(it) }
    return s
  }
}
