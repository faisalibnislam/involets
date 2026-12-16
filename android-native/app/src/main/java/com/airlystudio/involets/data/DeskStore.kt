package com.airlystudio.involets.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlin.math.max
import kotlin.random.Random

/* How the store reaches the account and the device, so the sync rules can be
   tested without either (src/test). The app's own is LiveBackend. */
interface DeskBackend {
  suspend fun call(kind: String, path: String, args: JsonObject = JsonObject(emptyMap())): JsonElement?
  /* the space this device is in: "" for personal, else a company's id */
  var space: String
  /* whose work, per company (involet.member.v1) */
  var memberPicks: Map<String, String>
}

object LiveBackend : DeskBackend {
  override suspend fun call(kind: String, path: String, args: JsonObject) = Client.call(kind, path, args)
  override var space: String
    get() = Vault.space
    set(value) { Client.setSpace(value) }
  override var memberPicks: Map<String, String>
    get() = Vault.memberPicks
    set(value) { Vault.memberPicks = value }
}

/* The desk's records on the phone: projects, clients, entries, invoices, the
 * trash and the business, for the space the phone is in, read from desk:load
 * and written back through desk:save, exactly as the desk itself does
 * (public/app/involets-backend.js) and as the iPhone does
 * (ios/App/Data/DeskStore.swift, which this follows function for function).
 * The timer stays where it was (the Client and its /api endpoints, shared with
 * the widgets, the tile and the notification) and this is everything else.
 *
 * THE SYNC IS THE DESK'S. `shadow` is what the server holds, as the phone last
 * saw it. A save sends the rows that differ and the ids the server has that
 * the phone no longer does; a row the server has that the phone never saw is
 * left alone. An answer that arrives while something is waiting to go up is
 * not applied over it.
 *
 * AND SO ARE THE GUARDS. A save that would remove every row of a table (3 or
 * more) is never sent (the server's copy is put back instead) and the server
 * refuses (mass-delete) removals no trash item covers. Every delete here files
 * a trash item first, as the desk does, so a delete is always covered and
 * always undoable. */
class DeskStore(
  private val backend: DeskBackend,
  private val scope: CoroutineScope,
  private val saveDelayMs: Long = 450,
  private val offlineRetryMs: Long = 8_000,
) {
  var clients by mutableStateOf(listOf<ClientRow>()); private set
  var projects by mutableStateOf(listOf<ProjectRow>()); private set
  var entries by mutableStateOf(listOf<EntryRow>()); private set
  var invoices by mutableStateOf(listOf<InvoiceRow>()); private set
  var trash by mutableStateOf(listOf<TrashRow>()); private set
  var business by mutableStateOf(BusinessRow()); private set
  var team by mutableStateOf<SpaceInfo?>(null); private set
  var people by mutableStateOf(listOf<Person>()); private set
  var schedules by mutableStateOf(listOf<ScheduleInfo>()); private set
  var mailRecurring by mutableStateOf(true); private set
  /* the desk's own state (desk:state): deleted and archived projects, the
     personal space's payment methods and brand, the wallpaper */
  var state by mutableStateOf<JsonObject>(JsonObject(emptyMap())); private set
  var me by mutableStateOf<Me?>(null); private set
  var companies by mutableStateOf<Companies?>(null); private set
  var loaded by mutableStateOf(false); private set
  var trouble by mutableStateOf<String?>(null)
  private var loadTrouble: String? = null
  var syncing by mutableStateOf(false); private set
  var spaceNow by mutableStateOf(backend.space); private set
  var memberPicks by mutableStateOf(backend.memberPicks); private set

  private var shadow: MutableMap<String, Map<String, String>> = mutableMapOf()
  private var shadowBusiness: String? = null
  private var dirty = false
  private var saveJob: Job? = null
  private var loadedSpace: String? = null

  val space: String get() = spaceNow
  val inCompany: Boolean get() = space.isNotEmpty()
  /* a member reads a company's settings; its owner and admins change them */
  val canEditBusiness: Boolean get() = !inCompany || (team?.canEdit ?: false)
  val readOnly: Boolean get() = inCompany && team?.active == false
  /* exposed for the tests: is anything waiting to go up */
  val waiting: Boolean get() = dirty || saveJob != null

  // MARK: reading

  /* Everything, for the space the phone is in. */
  suspend fun load(force: Boolean = false) {
    val want = space
    if (want != loadedSpace) { dirty = false; shadow = mutableMapOf(); shadowBusiness = null }
    val args = if (want.isEmpty()) JsonObject(emptyMap()) else jobj("team" to jstr(want))
    try {
      val value = backend.call("query", "desk:load", args)
      if (want != space) return
      val d = DeskLoad.from(value) ?: return
      /* something waiting to go up: its own save answers for it */
      if (!force && (dirty || saveJob != null)) return
      apply(d)
      loadedSpace = want
      loaded = true
      /* a first look that failed (no connection yet) is answered now */
      if (loadTrouble != null && trouble == loadTrouble) trouble = null
      loadTrouble = null
    } catch (e: ApiError) {
      if (want.isNotEmpty() && e.status != null && e.status != 401 && e.code != "stepup") {
        /* a company this person has left: back to their own space */
        setSpace("")
        load(force = true)
      } else if (!loaded) {
        trouble = e.message
        loadTrouble = e.message
      }
    }
  }

  private fun apply(d: DeskLoad) {
    clients = d.clients
    projects = d.projects
    entries = d.entries
    invoices = d.invoices
    trash = d.trash
    business = d.business ?: BusinessRow()
    team = d.team
    people = d.people
    schedules = d.schedules
    mailRecurring = d.mailRecurring
    shadow = mutableMapOf(
      "clients" to DeskSync.shadow(d.clients), "projects" to DeskSync.shadow(d.projects),
      "entries" to DeskSync.shadow(d.entries), "invoices" to DeskSync.shadow(d.invoices), "trash" to DeskSync.shadow(d.trash),
    )
    shadowBusiness = d.business?.let { canonical(it.toJson()) }
  }

  /* Who is signed in, their companies, and the desk's own state. */
  suspend fun loadAccount() {
    runCatching { Me.from(backend.call("query", "users:me")) }.getOrNull()?.let { me = it }
    runCatching { Companies.from(backend.call("query", "teams:mine")) }.getOrNull()?.let { companies = it }
    runCatching { backend.call("query", "desk:state") }.getOrNull()?.let { o ->
      state = o["desk"]["state"].obj ?: JsonObject(emptyMap())
    }
  }

  suspend fun refresh() {
    loadAccount()
    load()
  }

  fun reset() {
    clients = emptyList(); projects = emptyList(); entries = emptyList(); invoices = emptyList(); trash = emptyList()
    business = BusinessRow(); team = null; people = emptyList(); schedules = emptyList()
    state = JsonObject(emptyMap()); me = null; companies = null; loaded = false
    shadow = mutableMapOf(); shadowBusiness = null; dirty = false; loadedSpace = null
    saveJob?.cancel(); saveJob = null
  }

  /* Another space: the device remembers it (as the desk does, on the account
     too), and everything is read again for it. */
  fun setSpace(team: String) {
    backend.space = team
    spaceNow = team
    scope.launch { runCatching { backend.call("mutation", "users:setLastSpace", jobj("space" to jstr(team))) } }
  }

  suspend fun switchSpace(team: String) {
    if (team == space) return
    saveJob?.cancel(); saveJob = null
    if (dirty) flush()
    setSpace(team)
    loaded = false
    load(force = true)
  }

  // MARK: writing

  /* Every edit ends here: the save goes up a moment later, so a run of edits
     (typing a name) is one request. */
  private fun commit() {
    if (readOnly) {
      trouble = READ_ONLY
      scope.launch { load(force = true) }
      return
    }
    dirty = true
    saveJob?.cancel()
    saveJob = scope.launch {
      delay(saveDelayMs)
      saveJob = null
      flush()
    }
  }

  private fun diff(table: String, rows: List<Row>) = DeskSync.diff(rows, shadow[table] ?: emptyMap())

  /* Send what is waiting now, without the pause (the app going to the background). */
  suspend fun flushNow() {
    if (saveJob == null) return
    saveJob?.cancel(); saveJob = null
    flush()
  }

  internal suspend fun flush() {
    val c = diff("clients", clients); val p = diff("projects", projects); val e = diff("entries", entries)
    val i = diff("invoices", invoices); val t = diff("trash", trash)
    /* a store that emptied by mistake never reaches the account */
    if (c.emptying || p.emptying || e.emptying || i.emptying || t.emptying) {
      dirty = false
      load(force = true)
      return
    }
    val bizJson = business.toJson()
    val bizPrint = canonical(bizJson)
    val bizChanged = loaded && bizPrint != shadowBusiness
    val tables = listOf("clients" to c, "projects" to p, "entries" to e, "invoices" to i, "trash" to t)
    val upsert = JsonObject(tables.filter { it.second.up.isNotEmpty() }.associate { (n, d) -> n to JsonArray(d.up) })
    val remove = JsonObject(tables.filter { it.second.rm.isNotEmpty() }.associate { (n, d) -> n to jstrings(d.rm) })
    if (upsert.isEmpty() && remove.isEmpty() && !bizChanged) { dirty = false; return }
    val args = jobj("upsert" to upsert, "remove" to remove, "business" to bizJson.takeIf { bizChanged },
      "team" to space.takeIf { it.isNotEmpty() }?.let(::jstr))
    syncing = true
    try {
      backend.call("mutation", "desk:save", args)
      for ((name, d) in tables) shadow[name] = DeskSync.settle(shadow[name] ?: emptyMap(), d)
      if (bizChanged) shadowBusiness = bizPrint
      if (saveJob == null) dirty = false
      syncing = false
      load()
    } catch (err: ApiError) {
      syncing = false
      if (err.status != null) {
        /* refused: the account's copy is the record */
        trouble = err.message
        dirty = false
        load(force = true)
      } else {
        trouble = "Saved on this device. We'll upload it when you're back online."
        delay(offlineRetryMs)
        if (dirty && saveJob == null) flush()
      }
    }
  }

  /* The desk's own state, one key at a time: read the newest, change only
     what was asked, write it back, so a phone that touched the deleted
     projects cannot erase the payment methods a desk just saved. */
  fun patchState(change: (JsonObject) -> JsonObject, done: ((Boolean) -> Unit)? = null) {
    state = change(state)
    scope.launch {
      /* not read, not written: a state built from nothing would replace
         everything the desk keeps there */
      val held = try { backend.call("query", "desk:state") } catch (e: ApiError) {
        trouble = "We couldn't save that. Try again."; done?.invoke(false); return@launch
      }
      var theirs = held["desk"]["state"].obj ?: JsonObject(emptyMap())
      /* nothing saved yet: the desk's own empty state (pullDeskState), never one key alone */
      if (theirs.isEmpty()) theirs = jobj("payMethods" to JsonArray(emptyList()), "brand" to JsonObject(emptyMap()), "installed" to JsonArray(emptyList()))
      theirs = change(theirs)
      me?.id?.let { theirs = theirs.with("__account" to jstr(it)) }
      try {
        backend.call("mutation", "desk:saveState", jobj("desk" to theirs))
        state = theirs
        done?.invoke(true)
      } catch (e: ApiError) {
        trouble = "We couldn't save that. Try again."
        done?.invoke(false)
      }
    }
  }

  /* What a store gone wrong looks like, for the tests of the guard. */
  @androidx.annotation.VisibleForTesting
  internal fun overwriteForTest(clients: List<ClientRow>) { this.clients = clients }

  // MARK: ids and lookups

  fun client(id: String?): ClientRow? = id?.let { i -> clients.firstOrNull { it.id == i } }
  fun project(id: String?): ProjectRow? = id?.let { i -> projects.firstOrNull { it.id == i } }
  fun invoice(id: String?): InvoiceRow? = id?.let { i -> invoices.firstOrNull { it.id == i } }
  fun person(id: String?): Person? = id?.let { i -> people.firstOrNull { it.id == i } }
  fun clientName(id: String?): String = client(id)?.name ?: ""
  fun schedule(projectId: String): ScheduleInfo? = schedules.firstOrNull { it.projectId == projectId }

  // MARK: the desk's state, read

  private val projectState: JsonObject get() = state["projectState"].obj ?: JsonObject(emptyMap())
  val deletedIDs: Set<String> get() = projectState.strings("deleted").toSet()
  val archivedIDs: Set<String> get() = projectState.strings("archived").toSet()
  val paper: String? get() = state.strOrNull("paper")

  /* Projects that are not in the trash. */
  val liveProjects: List<ProjectRow> get() { val gone = deletedIDs; return projects.filter { it.id !in gone } }
  fun isArchived(p: ProjectRow): Boolean = p.archived || p.id in archivedIDs || (client(p.clientId)?.isArchived ?: false)
  val activeProjects: List<ProjectRow> get() = liveProjects.filter { !isArchived(it) }
  val trackableProjects: List<ProjectRow> get() = activeProjects.filter { it.tracksTime }

  /* Entries and invoices of projects in the trash are out of every figure, as
     on the desk, until they are put back. */
  val liveEntries: List<EntryRow> get() { val gone = deletedIDs; return entries.filter { e -> e.projectId?.let { it !in gone } ?: true } }
  val liveInvoices: List<InvoiceRow> get() { val gone = deletedIDs; return invoices.filter { i -> i.projectId?.let { it !in gone } ?: true } }
  val activeClients: List<ClientRow> get() = clients.filter { !it.isArchived }

  // MARK: figures (data.9.js, the same rules)

  fun trackedMinutes(p: ProjectRow): Double = p.historyMinutes + entries.filter { it.projectId == p.id }.sumOf { it.minutes }
  fun unbilledMinutes(p: ProjectRow): Double = if (p.model != "hourly") 0.0 else max(0.0, trackedMinutes(p) - p.billedMinutes)
  fun unbilledValue(p: ProjectRow): Double = when (p.model) {
    "hourly" -> unbilledMinutes(p) / 60 * p.rate
    "recurring" -> 0.0
    else -> max(0.0, p.price - p.billed)
  }
  fun billedValue(p: ProjectRow): Double = when (p.model) {
    "hourly" -> minOf(p.billedMinutes, trackedMinutes(p)) / 60 * p.rate
    "recurring" -> recurringBilled(p)
    else -> p.billed
  }
  fun recurringBilled(p: ProjectRow): Double =
    liveInvoices.filter { it.schedule?.project == p.id || it.projectId == p.id }.sumOf { it.subtotal }

  enum class Billing(val label: String) { Unbilled("Unbilled"), Partial("Partially billed"), Billed("Billed"), Recurring("Recurring") }

  fun billing(p: ProjectRow): Billing {
    if (p.model == "recurring") return Billing.Recurring
    val billed = if (p.model == "hourly") p.billedMinutes / 60 * p.rate else p.billed
    if (billed <= 0) return Billing.Unbilled
    if (unbilledValue(p) <= 0) return Billing.Billed
    return Billing.Partial
  }

  val unbilledTotal: Double get() = activeProjects.sumOf { unbilledValue(it) }
  val unbilledProjects: Int get() = activeProjects.count { unbilledValue(it) > 0 }

  /* What an invoice's status reads as today: a sent one past its due date is
     overdue, whether or not a desk has written that down yet. */
  fun status(i: InvoiceRow): String {
    if (i.status != "sent" && i.status != "overdue") return i.status
    val due = Clock.date(i.due) ?: return i.status
    val today = Clock.date(Clock.localDay) ?: return i.status
    return if (due < today) "overdue" else "sent"
  }
  fun daysOverdue(i: InvoiceRow): Int {
    if (status(i) != "overdue") return 0
    val due = Clock.date(i.due) ?: return 0
    val today = Clock.date(Clock.localDay) ?: return 0
    return java.time.temporal.ChronoUnit.DAYS.between(due, today).toInt()
  }
  fun invoiceArchived(i: InvoiceRow): Boolean = client(i.clientId)?.isArchived ?: false
  val openInvoices: List<InvoiceRow> get() = liveInvoices.filter { !invoiceArchived(it) }
  val outstanding: Double get() = openInvoices.filter { status(it) in setOf("sent", "overdue") }.sumOf { it.total }
  val overdue: List<InvoiceRow> get() = openInvoices.filter { status(it) == "overdue" }
  val waitingDrafts: List<InvoiceRow> get() = openInvoices.filter { it.status == "draft" && it.schedule != null }

  fun minutesOn(day: String): Int = liveEntries.filter { it.date == day }.sumOf { it.mins }

  /* the invoice's sum, in its own currency */
  fun money(amount: Double, code: String? = null): String = Money.text(amount, code ?: business.code)

  // MARK: whose work, in a company's space (IVTEAM.memberScope on the desk)

  /* the member whose work the lists show: "*" outside a company; you until
     somebody picks; everybody's when the one picked has left */
  val member: String
    get() {
      if (!inCompany) return "*"
      val m = memberPicks[space] ?: me?.id ?: "*"
      return if (m == "*" || people.isEmpty() || person(m) != null) m else "*"
    }
  val scoped: Boolean get() = member != "*"

  fun setMember(m: String) {
    val next = memberPicks + (space to m)
    memberPicks = next
    backend.memberPicks = next
  }

  /* an entry not back from the server has no `by` yet, and is yours */
  fun trackedBy(member: String, e: EntryRow): Boolean = (e.by ?: me?.id) == member
  fun scopedEntries(): List<EntryRow> = if (!scoped) liveEntries else liveEntries.filter { trackedBy(member, it) }

  /* a member's projects: theirs, or ones they have tracked time on; an
     unowned project with no time yet is everybody's */
  fun inScope(p: ProjectRow): Boolean {
    if (!scoped) return true
    if (p.owner == member) return true
    val time = liveEntries.filter { it.projectId == p.id }
    if (p.owner == null && time.isEmpty()) return true
    return time.any { trackedBy(member, it) }
  }
  fun inScope(c: ClientRow): Boolean = !scoped || liveProjects.any { it.clientId == c.id && inScope(it) }
  fun inScope(i: InvoiceRow): Boolean {
    if (!scoped) return true
    if (project(i.projectId)?.owner == member) return true
    val mine = liveEntries.filter { trackedBy(member, it) }.map { it.id }.toSet()
    return i.entryIds.any { it in mine }
  }
  val memberName: String
    get() = when (member) { "*" -> "All members"; me?.id -> "You"; else -> person(member)?.name ?: "A member" }

  /* The Timesheet is the timer's view: in a company, your own entries. */
  val myEntries: List<EntryRow> get() = if (!inCompany) liveEntries else liveEntries.filter { trackedBy(me?.id ?: "", it) }

  // MARK: clients

  fun newClient(): ClientRow = ClientRow(id = uid("c"))

  fun saveClient(c: ClientRow): ClientRow {
    val row = c.copy(logo = present(c.logo), phone = present(c.phone), website = present(c.website), currency = present(c.currency),
      archived = if (c.archived == false) null else c.archived)
    clients = clients.upsert(row)
    commit()
    return row
  }

  fun setClientArchived(id: String, on: Boolean) {
    clients = clients.map { if (it.id == id) it.copy(archived = if (on) true else null) else it }
    commit()
  }

  /* To the trash with its projects, as the desk does (deleteClient). */
  fun deleteClient(c: ClientRow) {
    val own = liveProjects.filter { it.clientId == c.id }.map { it.id }
    val payload = jobj("rec" to c.toJson(), "projects" to jstrings(own))
    trash = listOf(TrashRow(trashID(), "client", payload, Clock.nowMillis())) + trash
    clients = clients.filter { it.id != c.id }
    if (own.isNotEmpty()) addDeleted(own)
    commit()
  }

  // MARK: projects

  fun newProject(client: String? = null): ProjectRow =
    ProjectRow(id = uid("p"), clientId = client, tint = Tint.all.random().id, owner = if (inCompany) me?.id else null)

  fun saveProject(p: ProjectRow): ProjectRow {
    val row = p.copy(clientId = present(p.clientId), owner = present(p.owner), name = p.name.ifBlank { "Untitled project" })
    projects = projects.upsert(row)
    commit()
    return row
  }

  fun setArchived(p: ProjectRow, on: Boolean) {
    projects = projects.map { if (it.id == p.id) it.copy(archived = on) else it }
    commit()
    patchState({ s ->
      val ps = s["projectState"].obj ?: jobj("archived" to JsonArray(emptyList()), "deleted" to JsonArray(emptyList()))
      val list = ps.strings("archived").filter { it != p.id } + (if (on) listOf(p.id) else emptyList())
      s.with("projectState" to ps.with("archived" to jstrings(list), "deleted" to (ps["deleted"] ?: JsonArray(emptyList()))))
    })
  }

  private fun addDeleted(ids: List<String>) {
    patchState({ s ->
      val ps = s["projectState"].obj ?: jobj("archived" to JsonArray(emptyList()), "deleted" to JsonArray(emptyList()))
      val del = ps.strings("deleted").toMutableList()
      for (id in ids) if (id !in del) del += id
      s.with("projectState" to ps.with("deleted" to jstrings(del), "archived" to jstrings(ps.strings("archived").filter { it !in ids })))
    })
  }

  private fun removeDeleted(ids: List<String>) {
    patchState({ s ->
      val ps = s["projectState"].obj ?: jobj("archived" to JsonArray(emptyList()), "deleted" to JsonArray(emptyList()))
      s.with("projectState" to ps.with("deleted" to jstrings(ps.strings("deleted").filter { it !in ids }),
        "archived" to (ps["archived"] ?: JsonArray(emptyList()))))
    })
  }

  /* To the trash: the project stays on the account, listed as deleted, so it
     leaves every figure until it is put back. */
  fun deleteProject(p: ProjectRow) {
    val rec = jobj("id" to jstr(p.id), "name" to jstr(p.name), "client" to jstr(clientName(p.clientId)))
    trash = listOf(TrashRow(trashID(), "project", jobj("rec" to rec), Clock.nowMillis())) + trash
    addDeleted(listOf(p.id))
    commit()
  }

  // MARK: the trash

  fun restore(t: TrashRow) {
    trash = trash.filter { it.id != t.id }
    when (t.kind) {
      "invoice" -> invoiceFromDesk(t.rec)?.let { inv -> if (invoices.none { it.id == inv.id }) invoices = listOf(inv) + invoices }
      "client" -> {
        t.rec.obj?.let(ClientRow::from)?.takeIf { it.id.isNotEmpty() }?.let { c -> if (clients.none { it.id == c.id }) clients = clients + c }
        val ids = t.payload.obj?.strings("projects") ?: emptyList()
        putBack(t)
        removeDeleted(ids)
      }
      "project" -> {
        putBack(t)
        t.rec["id"].string?.let { removeDeleted(listOf(it)) }
      }
    }
    commit()
  }

  /* What a desk carried into the item (its entries and invoices, in the
     desk's own shape) goes back on the account. */
  private fun putBack(t: TrashRow) {
    val o = t.payload.obj ?: return
    for (e in o.list("entries")) entryFromDesk(e)?.let { row -> if (entries.none { it.id == row.id }) entries = entries + row }
    for (i in o.list("invoices")) invoiceFromDesk(i)?.let { row -> if (invoices.none { it.id == row.id }) invoices = listOf(row) + invoices }
  }

  /* Gone for good: the item, and for a project its record and its time. */
  fun purge(t: TrashRow) {
    var gone = emptyList<String>()
    if (t.kind == "project") t.rec["id"].string?.let { gone = listOf(it) }
    if (t.kind == "client") gone = t.payload.obj?.strings("projects") ?: emptyList()
    for (id in gone) {
      projects = projects.filter { it.id != id }
      entries = entries.filter { it.projectId != id }
      trash = trash.filter { !(it.kind == "project" && it.rec["id"].string == id) }
    }
    trash = trash.filter { it.id != t.id }
    if (gone.isNotEmpty()) {
      for (id in gone) if (schedules.any { it.projectId == id }) {
        scope.launch { runCatching { backend.call("mutation", "recurring:remove", spaceArgs(jobj("project" to jstr(id)))) } }
      }
      removeDeleted(gone)
    }
    commit()
  }

  fun emptyTrash() { for (t in trash.toList()) purge(t) }

  // MARK: invoices

  /* The next number, as IVINV does it: whichever is higher, Settings' next or
     one past the highest already used, kept at the width last used. */
  fun nextNumber(): String {
    val prefix = business.invoicePrefix.ifEmpty { "INV-" }
    var best = 0; var width = 4
    for (i in invoices) {
      if (!i.id.startsWith(prefix)) continue
      val tail = i.id.removePrefix(prefix)
      if (tail.isEmpty() || !tail.all { it.isDigit() }) continue
      val n = tail.toIntOrNull() ?: continue
      width = max(width, tail.length); best = max(best, n)
    }
    val n = max(business.invoiceNext.toInt(), best + 1)
    return prefix + n.toString().padStart(width, '0')
  }

  private fun consume(number: String) {
    val prefix = business.invoicePrefix.ifEmpty { "INV-" }
    val tail = number.removePrefix(prefix)
    if (!number.startsWith(prefix) || tail.isEmpty() || !tail.all { it.isDigit() }) return
    val n = tail.toIntOrNull() ?: return
    if (n + 1.0 > business.invoiceNext) business = business.copy(invoiceNext = n + 1.0)
  }

  /* The saved payment methods: a company's on its business, the personal
     space's in the desk's state. */
  val payMethods: List<JsonElement>
    get() = if (inCompany) business.payMethods.arr ?: emptyList() else state.list("payMethods")

  /* The invoice branding (BRAND_DEFAULT on the desk). */
  val brand: JsonObject
    get() {
      val b = (if (inCompany) business.brand else state["brand"]).obj
      return if (b == null || b.isEmpty()) BRAND_DEFAULT else b
    }

  data class NewInvoice(
    val project: ProjectRow,
    val number: String,
    val issued: String,
    val due: String,
    val entryIDs: List<String>,
    val amount: Double,
    val detail: Boolean = true,
    val tax: Boolean = true,
    val notes: String = "",
    val contact: InvoiceContact? = null,
    val currency: String,
  )

  data class Draft(val lines: List<InvoiceLine>, val subtotal: Double, val tax: Double, val total: Double)

  fun unbilledEntries(p: ProjectRow): List<EntryRow> =
    liveEntries.filter { it.projectId == p.id && it.billable && !it.billed && !it.running }.sortedBy { it.date }

  /* The lines and the sums for a new invoice, as CreateInvoiceScreen makes
     them: a line per entry (or one line for all of them), or a part payment
     on a fixed price. */
  fun draft(spec: NewInvoice): Draft {
    val p = spec.project
    var lines = emptyList<InvoiceLine>()
    val subtotal: Double
    if (p.model == "hourly") {
      val chosen = unbilledEntries(p).filter { it.id in spec.entryIDs }
      val minutes = chosen.sumOf { it.minutes }
      subtotal = minutes / 60 * p.rate
      if (spec.detail) {
        lines = chosen.map { e ->
          InvoiceLine(e.description.ifEmpty { p.name }, Clock.short(e.date), "%.2f".format(java.util.Locale.US, e.minutes / 60), p.rate, e.minutes / 60 * p.rate)
        }
      } else if (chosen.isNotEmpty()) {
        lines = listOf(InvoiceLine(p.name, "${chosen.size} ${if (chosen.size == 1) "entry" else "entries"}",
          "%.2f".format(java.util.Locale.US, minutes / 60), p.rate, subtotal))
      }
    } else {
      subtotal = spec.amount
      lines = listOf(InvoiceLine(p.name + ": part payment", "Fixed-price project · " + business.currency + Money.plain(p.price) + " total", amount = spec.amount))
    }
    val tax = if (spec.tax) subtotal * business.taxRate / 100 else 0.0
    return Draft(lines, subtotal, tax, subtotal + tax)
  }

  /* IV.addInvoice: the invoice, the time it bills marked billed, and what it
     took off the project written down so rolling it back puts back exactly
     that. */
  fun createInvoice(spec: NewInvoice): InvoiceRow {
    val p = spec.project
    val sums = draft(spec)
    val ids = if (p.model == "hourly") spec.entryIDs else emptyList()
    var minutes = 0.0
    entries = entries.map { e -> if (e.id in ids) { minutes += e.minutes; e.copy(billed = true) } else e }
    projects = projects.map {
      if (it.id != p.id) it else if (p.model == "hourly") it.copy(billedMinutes = it.billedMinutes + minutes) else it.copy(billed = it.billed + sums.subtotal)
    }
    val inv = InvoiceRow(
      id = spec.number, clientId = p.clientId, projectId = p.id, project = p.name, status = "draft", currency = spec.currency,
      issued = spec.issued, due = spec.due, lines = InvoiceRow.linesJson(sums.lines), subtotal = sums.subtotal, tax = sums.tax,
      total = sums.total, pay = JsonArray(payMethods.map { m -> m.obj?.with("save" to null) ?: m }), entryIds = ids,
      notes = present(spec.notes), contact = if (inCompany) spec.contact else null,
      posted = jobj("minutes" to jnum(minutes), "amount" to jnum(sums.subtotal)),
    )
    invoices = listOf(inv) + invoices
    consume(spec.number)
    commit()
    return inv
  }

  fun saveInvoice(inv: InvoiceRow) {
    if (invoices.none { it.id == inv.id }) return
    invoices = invoices.map { if (it.id == inv.id) inv else it }
    commit()
  }

  /* A draft's lines changed by hand: the sums follow. */
  fun setLines(id: String, lines: List<InvoiceLine>, taxed: Boolean? = null) {
    val cur = invoice(id) ?: return
    val subtotal = lines.sumOf { it.amount }
    val wasTaxed = cur.tax > 0 || (cur.subtotal == 0.0 && business.taxRate > 0)
    val tax = if (taxed ?: wasTaxed) subtotal * business.taxRate / 100 else 0.0
    saveInvoice(cur.copy(lines = InvoiceRow.linesJson(lines), subtotal = subtotal, tax = tax, total = subtotal + tax))
  }

  fun markSent(id: String) { invoice(id)?.takeIf { it.status == "draft" }?.let { saveInvoice(it.copy(status = "sent", sentAt = Clock.nowMillis())) } }
  fun unmarkSent(id: String) { invoice(id)?.takeIf { it.status == "sent" || it.status == "overdue" }?.let { saveInvoice(it.copy(status = "draft", sentAt = null)) } }
  fun markPaid(id: String) { invoice(id)?.let { saveInvoice(it.copy(status = "paid", paidAt = Clock.nowMillis())) } }
  fun unmarkPaid(id: String) {
    invoice(id)?.takeIf { it.status == "paid" }?.let { saveInvoice(it.copy(status = if (it.sentAt != null) "sent" else "draft", paidAt = null)) }
  }

  /* The document goes; the books stay as they are. */
  fun deleteInvoice(id: String) {
    val inv = invoice(id) ?: return
    trash = listOf(TrashRow(trashID(), "invoice", jobj("rec" to invoiceToDesk(inv, clientName(inv.clientId))), Clock.nowMillis())) + trash
    invoices = invoices.filter { it.id != id }
    commit()
  }

  /* IV.rollbackInvoice: the work goes back to unbilled and the project gets
     its value back, and the invoice goes to the trash. */
  fun rollback(id: String) {
    val inv = invoice(id) ?: return
    var named = 0
    entries = entries.map { e -> if (e.id in inv.entryIds && e.billed) { named++; e.copy(billed = false) } else e }
    var minutes = 0.0; var amount = 0.0
    val posted = inv.posted.obj
    if (posted != null) {
      minutes = posted.num("minutes"); amount = posted.num("amount")
    } else {
      for (l in inv.lineItems) l.quantity?.toDoubleOrNull()?.let { h -> minutes += Math.rint(h * 60) }
      amount = inv.subtotal
    }
    val p = projects.firstOrNull { it.id == inv.projectId } ?: projects.firstOrNull { it.name == inv.project }
    if (p != null && (minutes > 0 || amount > 0)) {
      projects = projects.map {
        if (it.id != p.id) it else if (p.model == "hourly") it.copy(billedMinutes = max(0.0, p.billedMinutes - minutes)) else it.copy(billed = max(0.0, p.billed - amount))
      }
      if (named == 0 && p.model == "hourly") {
        var left = minutes
        val order = entries.indices.sortedByDescending { entries[it].date }
        val next = entries.toMutableList()
        for (at in order) {
          val e = next[at]
          if (e.projectId == p.id && e.billed && left > 0) { next[at] = e.copy(billed = false); left -= e.minutes }
        }
        entries = next
      }
    }
    trash = listOf(TrashRow(trashID(), "invoice", jobj("rec" to invoiceToDesk(inv, clientName(inv.clientId)), "rolledBack" to jbool(true)), Clock.nowMillis())) + trash
    invoices = invoices.filter { it.id != id }
    commit()
  }

  /* A company invoice names its own contact person: the project's owner,
     else you (IVTEAM.contactFor). */
  fun contactFor(p: ProjectRow?): InvoiceContact? {
    if (!inCompany) return null
    val who = person(p?.owner) ?: person(me?.id) ?: return null
    return InvoiceContact(who.id, who.name, who.title, who.email, who.phone)
  }

  // MARK: entries (marks only; time itself goes through the Client)

  fun setBillable(id: String, on: Boolean) {
    entries = entries.map { if (it.id == id) it.copy(billable = on) else it }
    commit()
  }

  // MARK: settings

  fun saveBusiness(b: BusinessRow) {
    if (!canEditBusiness) { trouble = "Only the company's owner and admins can change its settings."; return }
    business = b
    commit()
  }

  /* The personal space's payment methods live in the desk's state; a company's on its business. */
  fun savePayMethods(list: List<JsonElement>) {
    if (inCompany) saveBusiness(business.copy(payMethods = JsonArray(list)))
    else patchState({ it.with("payMethods" to JsonArray(list)) })
  }

  suspend fun setMailRecurring(on: Boolean): String? {
    mailRecurring = on
    return try { backend.call("mutation", "recurring:setMail", jobj("on" to jbool(on))); null }
    catch (e: ApiError) { mailRecurring = !on; e.message }
  }

  fun pickWallpaper(id: String, done: ((Boolean) -> Unit)? = null) = patchState({ it.with("paper" to jstr(id)) }, done)

  /* One of the account's own mutations outside the sync (a recurring
     schedule's), in this space; then a fresh load. The error, or null. */
  suspend fun mutate(path: String, args: JsonObject): String? {
    val failed = try { backend.call("mutation", path, spaceArgs(args)); null } catch (e: ApiError) { e.message }
    load(force = true)
    return failed
  }

  /* Any other of the account's functions, for Account's own reads and writes. */
  suspend fun call(kind: String, path: String, args: JsonObject = JsonObject(emptyMap())) = backend.call(kind, path, args)

  fun spaceArgs(extra: JsonObject = JsonObject(emptyMap())): JsonObject =
    if (space.isEmpty()) extra else extra.with("team" to jstr(space))

  companion object {
    const val READ_ONLY = "This company's plan has ended, so its space is read-only until its owner renews it."

    val BRAND_DEFAULT = jobj(
      "mode" to jstr("default"), "logo" to jstr("none"), "logoName" to jstr(""), "primary" to jstr("#4F5CB2"),
      "accent" to jstr("#3B6E96"), "background" to jstr("#FAF7F1"), "heading" to jstr("Recoleta"), "body" to jstr("Public Sans"),
    )

    fun trashID(): String = "t${System.currentTimeMillis()}-${Random.nextInt(1, 10000)}"

    fun uid(prefix: String): String {
      val t = System.currentTimeMillis().toString(36)
      val r = Random.nextInt(0, 46656).toString(36).padStart(3, '0')
      return prefix + t + r
    }

    /* "14 days", "30 days", "On receipt": the leading number, else nothing. */
    fun days(terms: String): Int = Regex("\\d+").find(terms)?.value?.toIntOrNull() ?: 0

    /* An invoice as the desk holds it (fromInvoice), which is what a trash
       item keeps, so a desk can put it back. */
    fun invoiceToDesk(i: InvoiceRow, client: String): JsonObject = jobj(
      "id" to jstr(i.id), "clientId" to jstr(i.clientId ?: ""), "project" to jstr(i.project), "status" to jstr(i.status),
      "currency" to jstr(i.currency), "amount" to jnum(i.amount), "subtotal" to jnum(i.subtotal), "tax" to jnum(i.tax),
      "total" to jnum(i.total), "lines" to i.lines, "pay" to i.pay, "projectId" to jstr(i.projectId ?: ""),
      "entryIds" to jstrings(i.entryIds), "client" to jstr(client),
      "issued" to i.issued?.let(::jstr), "due" to i.due?.let(::jstr), "posted" to i.posted, "notes" to i.notes?.let(::jstr),
      "schedule" to i.schedule?.toJson(), "contact" to i.contact?.toJson(),
      "sentAt" to i.sentAt?.let { jstr(Clock.isoInstant(it)) }, "paidAt" to i.paidAt?.let { jstr(Clock.isoInstant(it)) },
    )

    /* And back (toInvoice). */
    fun invoiceFromDesk(e: JsonElement?): InvoiceRow? {
      val j = e.obj ?: return null
      val id = j.strOrNull("id")?.takeIf { it.isNotEmpty() } ?: return null
      val st = j.str("status", "draft")
      return InvoiceRow(
        id = id, clientId = present(j.strOrNull("clientId")), projectId = present(j.strOrNull("projectId")), project = j.str("project"),
        status = if (st in setOf("draft", "sent", "paid", "overdue", "void")) st else "draft", currency = j.str("currency", "USD"),
        issued = j.strOrNull("issued")?.takeIf { it.length == 10 }, due = j.strOrNull("due")?.takeIf { it.length == 10 },
        amount = j.num("amount"), subtotal = j.num("subtotal"), tax = j.num("tax"), total = j.num("total"),
        lines = j.value("lines") ?: JsonArray(emptyList()), pay = j.value("pay") ?: JsonArray(emptyList()),
        entryIds = j.strings("entryIds"), posted = j.value("posted"), notes = present(j.strOrNull("notes")),
        schedule = InvoiceSchedule.from(j["schedule"].obj), contact = InvoiceContact.from(j["contact"].obj),
        sentAt = Clock.instantMillis(j["sentAt"]), paidAt = Clock.instantMillis(j["paidAt"]),
      )
    }

    /* An entry as a desk filed it in a trash item (fromEntry), back to a row. */
    fun entryFromDesk(e: JsonElement?): EntryRow? {
      val j = e.obj ?: return null
      val id = j.strOrNull("id")?.takeIf { it.isNotEmpty() } ?: return null
      val date = j.strOrNull("date") ?: j.strOrNull("entryDate")
      return EntryRow(
        id = id, projectId = present(j.strOrNull("project") ?: j.strOrNull("projectId")), description = j.str("description"),
        day = j.str("day", "today"), entryDate = date?.takeIf { it.length == 10 }, startTime = j.strOrNull("start") ?: j.str("startTime"),
        minutes = Math.rint(j.num("minutes")), billable = j.flag("billable", true), billed = j.flag("billed"), running = false,
        note = present(j.strOrNull("note")), share = j.flag("share"),
      )
    }
  }
}

private fun <T : Row> List<T>.upsert(row: T): List<T> =
  if (any { it.id == row.id }) map { if (it.id == row.id) row else it } else this + row

