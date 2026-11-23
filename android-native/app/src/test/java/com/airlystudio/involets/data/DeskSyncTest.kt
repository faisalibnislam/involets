package com.airlystudio.involets.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/* The desk's sync rules (data/DeskSync.kt), which keep a phone from ever
   removing what it did not mean to. The same tests as the iPhone's
   (ios/Tests/DeskSyncTests.swift), case for case. */
class DeskSyncTest {
  private fun client(id: String, name: String) = ClientRow(id = id, name = name)

  @Test fun sendsOnlyRowsThatChanged() {
    val rows = listOf(client("c1", "Northgate"), client("c2", "Lumen"))
    var had = DeskSync.shadow(rows)
    assertTrue(DeskSync.diff(rows, had).isEmpty)

    val edited = listOf(rows[0], rows[1].copy(name = "Lumen Studio"))
    val d = DeskSync.diff(edited, had)
    assertEquals(1, d.up.size)
    assertEquals(listOf("c2"), d.sent.keys.toList())
    assertTrue(d.rm.isEmpty())

    had = DeskSync.settle(had, d)
    assertTrue(DeskSync.diff(edited, had).isEmpty)
  }

  @Test fun removesOnlyWhatTheServerHeldAndThePhoneDropped() {
    val had = DeskSync.shadow(listOf(client("c1", "A"), client("c2", "B"), client("c3", "C")))
    /* c3 dropped here; c9 is a row the server has that the phone never saw,
       so it is not in the shadow and cannot be named for removal */
    val d = DeskSync.diff(listOf(client("c1", "A"), client("c2", "B")), had)
    assertEquals(listOf("c3"), d.rm)
    assertFalse(d.emptying)
    assertFalse("c9" in d.rm)
    assertNull(DeskSync.settle(had, d)["c3"])
  }

  @Test fun aTableThatEmptiesIsNeverSent() {
    val three = DeskSync.shadow(listOf(client("c1", "A"), client("c2", "B"), client("c3", "C")))
    assertTrue(DeskSync.diff(emptyList(), three).emptying)

    /* below the floor, emptying is an ordinary delete */
    val two = DeskSync.shadow(listOf(client("c1", "A"), client("c2", "B")))
    assertFalse(DeskSync.diff(emptyList(), two).emptying)
    assertEquals(3, DeskSync.GUARD_FLOOR)
  }

  @Test fun fingerprintsIgnoreKeyOrder() {
    val a = client("c1", "A")
    assertEquals(DeskSync.fingerprint(a), DeskSync.fingerprint(a))
    val had = DeskSync.shadow(listOf(a))
    assertTrue(DeskSync.diff(listOf(a), had).isEmpty)
    /* the same row read back from the server in another key order */
    val reordered = parseJson("""{"name":"A","address":"","email":"","contact":"","id":"c1"}""").obj!!
    assertEquals(DeskSync.fingerprint(a), DeskSync.fingerprint(ClientRow.from(reordered)))
  }

  /* A row that came down from the server goes back up unchanged: no field
     appears, disappears or changes type on the way (a whole number stays
     whole, an absent optional stays absent, an unknown JSON value survives). */
  @Test fun aRowRoundTripsUnchanged() {
    val server = """{"id":"INV-0007","clientId":"c1","projectId":"p1","project":"Site","status":"sent","currency":"EUR",
      "issued":"2026-11-01","due":"2026-11-15","amount":0,"subtotal":1200.5,"tax":0,"total":1200.5,
      "lines":[{"description":"Design","amount":1200.5,"quantity":"10.00","rate":120.05,"custom":{"k":[1,2]}}],
      "pay":[],"entryIds":["e1"],"sentAt":1762000000000}"""
    val row = InvoiceRow.from(parseJson(server).obj!!)
    assertEquals(canonical(parseJson(server)), canonical(row.toJson()))
    assertTrue(DeskSync.diff(listOf(row), mapOf(row.id to canonical(parseJson(server)))).isEmpty)
  }

  /* An invoice in the trash keeps the desk's own shape, so a desk can put it
     back; and it comes back from that shape whole. */
  @Test fun invoiceSurvivesTheTrashShape() {
    val inv = InvoiceRow(id = "INV-0042", clientId = "c1", projectId = "p1", project = "Website refresh", status = "sent",
      subtotal = 900.0, tax = 90.0, total = 990.0, issued = "2026-11-01", due = "2026-11-15", entryIds = listOf("e1", "e2"))
    val desk = DeskStore.invoiceToDesk(inv, client = "Northgate")
    assertEquals("Northgate", desk.str("client"))
    val back = DeskStore.invoiceFromDesk(desk)
    assertEquals("INV-0042", back?.id)
    assertEquals(990.0, back!!.total, 0.0)
    assertEquals(listOf("e1", "e2"), back.entryIds)
    assertEquals("2026-11-15", back.due)
  }

  @Test fun durationsAndMoneyReadAsTheDeskWritesThem() {
    assertEquals("45m", duration(45.0))
    assertEquals("2h", duration(120.0))
    assertEquals("5h 47m", duration(347.0))
    assertEquals(90, parseMinutes("1:30"))
    assertEquals(90, parseMinutes("1.5"))
    assertEquals(90, parseMinutes("1h 30m"))
    assertEquals("$1,250.50", Money.text(1250.5, "USD"))
    assertEquals(14, DeskStore.days("14 days"))
    assertEquals(0, DeskStore.days("On receipt"))
  }
}
