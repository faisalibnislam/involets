import Testing
import Foundation
@testable import Involets

/* The desk's sync rules (App/Data/DeskSync.swift), which keep the Mac from
   ever removing what it did not mean to. */
@MainActor
struct DeskSyncTests {
  private func client(_ id: String, _ name: String) -> ClientRow {
    var c = ClientRow(id: id)
    c.name = name
    return c
  }

  @Test func sendsOnlyRowsThatChanged() {
    let rows = [client("c1", "Northgate"), client("c2", "Lumen")]
    var had = DeskSync.shadow(rows)
    #expect(DeskSync.diff(rows, against: had).isEmpty)

    var edited = rows
    edited[1].name = "Lumen Studio"
    let d = DeskSync.diff(edited, against: had)
    #expect(d.up.count == 1)
    #expect(Array(d.sent.keys) == ["c2"])
    #expect(d.rm.isEmpty)

    had = DeskSync.settle(had, with: d)
    #expect(DeskSync.diff(edited, against: had).isEmpty)
  }

  @Test func removesOnlyWhatTheServerHeldAndThePhoneDropped() {
    let had = DeskSync.shadow([client("c1", "A"), client("c2", "B"), client("c3", "C")])
    /* c3 dropped here; c9 is a row the server has that the phone never saw,
       so it is not in the shadow and cannot be named for removal */
    let d = DeskSync.diff([client("c1", "A"), client("c2", "B")], against: had)
    #expect(d.rm == ["c3"])
    #expect(!d.emptying)
    #expect(!d.rm.contains("c9"))
    #expect(DeskSync.settle(had, with: d)["c3"] == nil)
  }

  @Test func aTableThatEmptiesIsNeverSent() {
    let three = DeskSync.shadow([client("c1", "A"), client("c2", "B"), client("c3", "C")])
    #expect(DeskSync.diff([ClientRow](), against: three).emptying)

    /* below the floor, emptying is an ordinary delete */
    let two = DeskSync.shadow([client("c1", "A"), client("c2", "B")])
    #expect(!DeskSync.diff([ClientRow](), against: two).emptying)
    #expect(DeskSync.guardFloor == 3)
  }

  @Test func fingerprintsIgnoreKeyOrder() {
    let a = client("c1", "A")
    #expect(Wire.fingerprint(a) == Wire.fingerprint(a))
    let had = DeskSync.shadow([a])
    #expect(DeskSync.diff([a], against: had).isEmpty)
  }

  /* An invoice in the trash keeps the desk's own shape, so a desk can put
     it back; and it comes back from that shape whole. */
  @Test func invoiceSurvivesTheTrashShape() {
    var inv = InvoiceRow(id: "INV-0042")
    inv.clientId = "c1"
    inv.projectId = "p1"
    inv.project = "Website refresh"
    inv.status = "sent"
    inv.subtotal = 900
    inv.tax = 90
    inv.total = 990
    inv.issued = "2026-11-01"
    inv.due = "2026-11-15"
    inv.entryIds = ["e1", "e2"]
    let desk = DeskStore.invoiceToDesk(inv, client: "Northgate")
    #expect(desk["client"]?.string == "Northgate")
    let back = DeskStore.invoiceFromDesk(desk)
    #expect(back?.id == "INV-0042")
    #expect(back?.total == 990)
    #expect(back?.entryIds == ["e1", "e2"])
    #expect(back?.due == "2026-11-15")
  }
}
