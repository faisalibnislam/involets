package com.airlystudio.involets.data

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/* The store's own rules, against a pretend account that records every call:
   what goes up, what never does, and what a delete leaves behind. */
@OptIn(ExperimentalCoroutinesApi::class)
class DeskStoreTest {
  private class FakeAccount(var load: JsonObject) : DeskBackend {
    val calls = mutableListOf<Pair<String, JsonObject>>()
    var refuseSave: ApiError? = null
    var deskState: JsonObject = jobj("desk" to jobj("state" to jobj("payMethods" to jarr(emptyList()))))
    override var space = ""
    override var memberPicks: Map<String, String> = emptyMap()
    override suspend fun call(kind: String, path: String, args: JsonObject): JsonElement? {
      calls += path to args
      return when (path) {
        "desk:load" -> load
        "desk:save" -> { refuseSave?.let { throw it }; keep(args); null }
        "desk:state" -> deskState
        "desk:saveState" -> { deskState = jobj("desk" to jobj("state" to args["desk"]!!)); null }
        else -> null
      }
    }
    /* the server keeps what it was sent, as desk:save does */
    private fun keep(args: JsonObject) {
      val next = LinkedHashMap<String, JsonElement>(load)
      for (table in listOf("clients", "projects", "entries", "invoices", "trash")) {
        val ups = args["upsert"][table].arr ?: emptyList()
        val gone = (args["remove"][table].arr ?: emptyList()).mapNotNull { it.string }.toSet()
        val ids = ups.mapNotNull { it["id"].string }.toSet()
        val rows = load.list(table).filter { it["id"].string !in gone && it["id"].string !in ids } + ups
        next[table] = jarr(rows)
      }
      args["business"]?.let { next["business"] = it }
      load = JsonObject(next)
    }

    fun saves() = calls.filter { it.first == "desk:save" }.map { it.second }
  }

  private fun seed() = parseJson("""{
    "clients":[{"id":"c1","name":"Northgate","contact":"","email":"","address":""},
               {"id":"c2","name":"Lumen","contact":"","email":"","address":""},
               {"id":"c3","name":"Orbit","contact":"","email":"","address":""}],
    "projects":[{"id":"p1","name":"Website","clientId":"c1","tint":"sky","model":"hourly","rate":100,"price":0,"billed":0,
                 "billedMinutes":0,"historyMinutes":0,"archived":false}],
    "entries":[{"id":"e1","projectId":"p1","description":"Design","day":"2026-11-02","entryDate":"2026-11-02","startTime":"09:00",
                "minutes":90,"billable":true,"billed":false,"running":false,"share":false},
               {"id":"e2","projectId":"p1","description":"Build","day":"2026-11-03","entryDate":"2026-11-03","startTime":"09:00",
                "minutes":30,"billable":true,"billed":false,"running":false,"share":false}],
    "invoices":[],"trash":[],
    "business":{"name":"Studio","currency":"$","currencyCode":"USD","taxRate":10,"invoicePrefix":"INV-","invoiceNext":7}
  }""").obj!!

  private suspend fun TestScope.ready(account: FakeAccount): DeskStore {
    val store = DeskStore(account, this)
    store.loadAccount()
    store.load(force = true)
    return store
  }

  @Test fun anEditSendsOnlyTheRowThatChanged() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    store.saveClient(store.client("c2")!!.copy(name = "Lumen Studio"))
    advanceUntilIdle()
    val save = account.saves().single()
    val up = save["upsert"].obj!!
    assertEquals(setOf("clients"), up.keys)
    assertEquals(listOf("c2"), up.list("clients").map { it["id"].string })
    assertTrue(save["remove"].obj!!.isEmpty())
    assertFalse(store.waiting)
  }

  @Test fun aRunOfEditsIsOneSave() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    for (name in listOf("L", "Lu", "Lum", "Lume", "Lumen!")) store.saveClient(store.client("c2")!!.copy(name = name))
    advanceUntilIdle()
    assertEquals(1, account.saves().size)
  }

  @Test fun aDeleteFilesATrashItemInTheSameSave() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    store.deleteClient(store.client("c1")!!)
    advanceUntilIdle()
    val save = account.saves().single()
    assertEquals(listOf("c1"), save["remove"]["clients"].arr!!.map { it.string })
    val item = save["upsert"]["trash"].arr!!.single()
    assertEquals("client", item["kind"].string)
    assertEquals("c1", item["payload"]["rec"]["id"].string)
    assertEquals(listOf("p1"), item["payload"]["projects"].arr!!.map { it.string })
    /* and its project is listed as deleted on the desk's state */
    assertTrue("p1" in store.deletedIDs)
  }

  @Test fun aTableThatEmptiesIsPutBackNotSent() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    /* three clients gone without the trash: what a store gone wrong looks like */
    store.overwriteForTest(clients = emptyList())
    store.setBillable("e1", false)
    advanceUntilIdle()
    assertTrue(account.saves().isEmpty())
    assertEquals(3, store.clients.size)
  }

  @Test fun anInvoiceAndItsRollbackLeaveTheBooksAsTheyWere() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    val p = store.project("p1")!!
    assertEquals(200.0, store.unbilledValue(p), 0.001)
    val number = store.nextNumber()
    assertEquals("INV-0007", number)
    val inv = store.createInvoice(DeskStore.NewInvoice(p, number, "2026-11-10", "2026-11-24", listOf("e1", "e2"), 0.0, currency = "USD"))
    assertEquals(200.0, inv.subtotal, 0.001)
    assertEquals(220.0, inv.total, 0.001)
    assertEquals(2, inv.lineItems.size)
    assertEquals(0.0, store.unbilledValue(store.project("p1")!!), 0.001)
    assertEquals("INV-0008", store.nextNumber())
    advanceUntilIdle()

    store.rollback(inv.id)
    advanceUntilIdle()
    assertEquals(200.0, store.unbilledValue(store.project("p1")!!), 0.001)
    assertTrue(store.entries.none { it.billed })
    val item = store.trash.first()
    assertEquals("invoice", item.kind)
    assertEquals(true, item.payload["rolledBack"].bool)
    /* and it is in the trash as the desk keeps an invoice, whole */
    assertEquals(inv.total, DeskStore.invoiceFromDesk(item.rec)!!.total, 0.001)
  }

  @Test fun aRefusedSaveTakesTheAccountsCopy() = runTest {
    val account = FakeAccount(seed())
    val store = ready(account)
    account.refuseSave = ApiError(400, "Those removals are not covered by the trash.", "mass-delete")
    store.saveClient(store.client("c2")!!.copy(name = "Changed"))
    advanceUntilIdle()
    assertEquals("Lumen", store.client("c2")!!.name)
    assertEquals("Those removals are not covered by the trash.", store.trouble)
  }

  @Test fun aCompanyWhosePlanEndedIsReadOnly() = runTest {
    val load = seed().with("team" to jobj("id" to jstr("t1"), "name" to jstr("Acme"), "role" to jstr("owner"), "active" to jbool(false)))
    val account = FakeAccount(load).apply { space = "t1" }
    val store = ready(account)
    assertTrue(store.readOnly)
    store.saveClient(store.client("c2")!!.copy(name = "Changed"))
    advanceUntilIdle()
    assertTrue(account.saves().isEmpty())
    assertEquals(DeskStore.READ_ONLY, store.trouble)
  }

  @Test fun aStatePatchKeepsWhatTheDeskSaved() = runTest {
    val account = FakeAccount(seed())
    account.deskState = jobj("desk" to jobj("state" to jobj("payMethods" to jarr(listOf(jobj("kind" to jstr("bank")))), "paper" to jstr("bliss-mls-1"))))
    val store = ready(account)
    store.pickWallpaper("sunny-hills")
    advanceUntilIdle()
    val saved = account.deskState["desk"]["state"].obj!!
    assertEquals("sunny-hills", saved.str("paper"))
    assertEquals(1, saved.list("payMethods").size)
  }
}
