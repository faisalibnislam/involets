package com.airlystudio.involets.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/* The account's records, in the shape convex/desk.ts keeps them and desk:save
 * accepts them: the same fields, the same names, nothing extra (the validator
 * refuses a key it does not know) and no nulls (an optional field is absent,
 * never null). A row read from desk:load can go straight back to desk:save,
 * which is what lets the sync send only what changed. The same rules as
 * ios/App/Data/Rows.swift, field for field.
 *
 * Every number is a Double because the account stores numbers, and a reader
 * that insisted on Int would turn one fractional minute into no desk at all. */

interface Row {
  val id: String
  fun toJson(): JsonObject
}

data class ClientRow(
  override val id: String,
  val name: String = "",
  val contact: String = "",
  val email: String = "",
  val address: String = "",
  val logo: String? = null,
  val archived: Boolean? = null,
  val phone: String? = null,
  val website: String? = null,
  val currency: String? = null,
) : Row {
  val isArchived: Boolean get() = archived == true

  override fun toJson() = jobj(
    "id" to jstr(id), "name" to jstr(name), "contact" to jstr(contact), "email" to jstr(email), "address" to jstr(address),
    "logo" to logo?.let(::jstr), "archived" to archived?.let(::jbool), "phone" to phone?.let(::jstr),
    "website" to website?.let(::jstr), "currency" to currency?.let(::jstr),
  )

  companion object {
    fun from(o: JsonObject) = ClientRow(
      id = o.str("id"), name = o.str("name"), contact = o.str("contact"), email = o.str("email"), address = o.str("address"),
      logo = o.strOrNull("logo"), archived = o.flagOrNull("archived"), phone = o.strOrNull("phone"),
      website = o.strOrNull("website"), currency = o.strOrNull("currency"),
    )
  }
}

data class ProjectRow(
  override val id: String,
  val name: String = "",
  val clientId: String? = null,
  val tint: String = "sky",
  /* hourly, fixed or recurring */
  val model: String = "hourly",
  val rate: Double = 0.0,
  val price: Double = 0.0,
  val billed: Double = 0.0,
  val billedMinutes: Double = 0.0,
  val historyMinutes: Double = 0.0,
  val archived: Boolean = false,
  /* in a company's space: the member who owns it */
  val owner: String? = null,
) : Row {
  val tracksTime: Boolean get() = model == "hourly"

  override fun toJson() = jobj(
    "id" to jstr(id), "name" to jstr(name), "clientId" to clientId?.let(::jstr), "tint" to jstr(tint), "model" to jstr(model),
    "rate" to jnum(rate), "price" to jnum(price), "billed" to jnum(billed), "billedMinutes" to jnum(billedMinutes),
    "historyMinutes" to jnum(historyMinutes), "archived" to jbool(archived), "owner" to owner?.let(::jstr),
  )

  companion object {
    fun from(o: JsonObject) = ProjectRow(
      id = o.str("id"), name = o.str("name"), clientId = present(o.strOrNull("clientId")), tint = o.str("tint", "sky"),
      model = o.str("model", "hourly"), rate = o.num("rate"), price = o.num("price"), billed = o.num("billed"),
      billedMinutes = o.num("billedMinutes"), historyMinutes = o.num("historyMinutes"), archived = o.flag("archived"),
      owner = present(o.strOrNull("owner")),
    )
  }
}

data class EntryRow(
  override val id: String,
  val projectId: String? = null,
  val description: String = "",
  val day: String = "",
  val entryDate: String? = null,
  val startTime: String = "",
  val minutes: Double = 0.0,
  val billable: Boolean = true,
  val billed: Boolean = false,
  val running: Boolean = false,
  val startedAt: Double? = null,
  val note: String? = null,
  val share: Boolean = false,
  /* in a company's space, who tracked it: the server's own record */
  val by: String? = null,
) : Row {
  /* The day it was worked, as a date: the stamp, else a day that is a date. */
  val date: String
    get() {
      if (entryDate != null && entryDate.length == 10) return entryDate
      if (day.length == 10 && day[4] == '-') return day
      return ""
    }
  val mins: Int get() = Math.round(minutes).toInt()

  override fun toJson() = jobj(
    "id" to jstr(id), "projectId" to projectId?.let(::jstr), "description" to jstr(description), "day" to jstr(day),
    "entryDate" to entryDate?.let(::jstr), "startTime" to jstr(startTime), "minutes" to jnum(minutes),
    "billable" to jbool(billable), "billed" to jbool(billed), "running" to jbool(running),
    "startedAt" to startedAt?.let(::jnum), "note" to note?.let(::jstr), "share" to jbool(share), "by" to by?.let(::jstr),
  )

  companion object {
    fun from(o: JsonObject) = EntryRow(
      id = o.str("id"), projectId = present(o.strOrNull("projectId")), description = o.str("description"), day = o.str("day"),
      entryDate = o.strOrNull("entryDate"), startTime = o.str("startTime"), minutes = o.num("minutes"),
      billable = o.flag("billable", true), billed = o.flag("billed"), running = o.flag("running"),
      startedAt = o.numOrNull("startedAt"), note = o.strOrNull("note"), share = o.flag("share"), by = present(o.strOrNull("by")),
    )
  }
}

data class InvoiceContact(val id: String = "", val name: String = "", val title: String = "", val email: String = "", val phone: String = "") {
  fun toJson() = jobj("id" to jstr(id), "name" to jstr(name), "title" to jstr(title), "email" to jstr(email), "phone" to jstr(phone))
  companion object {
    fun from(o: JsonObject?) = o?.takeIf { it.strOrNull("id") != null }?.let {
      InvoiceContact(it.str("id"), it.str("name"), it.str("title"), it.str("email"), it.str("phone"))
    }
  }
}

data class InvoiceSchedule(val project: String = "", val period: String = "", val until: String = "") {
  fun toJson() = jobj("project" to jstr(project), "period" to jstr(period), "until" to jstr(until))
  companion object {
    fun from(o: JsonObject?) = o?.takeIf { it.strOrNull("project") != null }?.let { InvoiceSchedule(it.str("project"), it.str("period"), it.str("until")) }
  }
}

data class InvoiceLine(
  val description: String = "",
  val detail: String = "",
  /* hours, written as the desk writes them ("1.50"); null on a fixed line */
  val quantity: String? = null,
  val rate: Double? = null,
  val amount: Double = 0.0,
) {
  fun toJson() = jobj(
    "description" to jstr(description), "amount" to jnum(amount), "detail" to detail.takeIf { it.isNotEmpty() }?.let(::jstr),
    "quantity" to quantity?.let(::jstr), "rate" to rate?.let(::jnum),
  )
}

data class InvoiceRow(
  override val id: String,
  val clientId: String? = null,
  val projectId: String? = null,
  val project: String = "",
  /* draft, sent, paid, overdue or void */
  val status: String = "draft",
  val currency: String = "USD",
  val issued: String? = null,
  val due: String? = null,
  val amount: Double = 0.0,
  val subtotal: Double = 0.0,
  val tax: Double = 0.0,
  val total: Double = 0.0,
  val lines: JsonElement = JsonArray(emptyList()),
  val pay: JsonElement = JsonArray(emptyList()),
  val paidAt: Double? = null,
  val sentAt: Double? = null,
  val entryIds: List<String> = emptyList(),
  val posted: JsonElement? = null,
  val notes: String? = null,
  val schedule: InvoiceSchedule? = null,
  val contact: InvoiceContact? = null,
) : Row {
  val lineItems: List<InvoiceLine>
    get() = (lines.arr ?: emptyList()).mapNotNull { it.obj }.map { l ->
      InvoiceLine(l.str("description"), l.str("detail"), l.strOrNull("quantity"), l.numOrNull("rate"), l.num("amount"))
    }

  override fun toJson() = jobj(
    "id" to jstr(id), "clientId" to clientId?.let(::jstr), "projectId" to projectId?.let(::jstr), "project" to jstr(project),
    "status" to jstr(status), "currency" to jstr(currency), "issued" to issued?.let(::jstr), "due" to due?.let(::jstr),
    "amount" to jnum(amount), "subtotal" to jnum(subtotal), "tax" to jnum(tax), "total" to jnum(total),
    "lines" to lines, "pay" to pay, "paidAt" to paidAt?.let(::jnum), "sentAt" to sentAt?.let(::jnum),
    "entryIds" to jstrings(entryIds), "posted" to posted, "notes" to notes?.let(::jstr),
    "schedule" to schedule?.toJson(), "contact" to contact?.toJson(),
  )

  companion object {
    fun linesJson(items: List<InvoiceLine>): JsonArray = JsonArray(items.map { it.toJson() })

    fun from(o: JsonObject) = InvoiceRow(
      id = o.str("id"), clientId = present(o.strOrNull("clientId")), projectId = present(o.strOrNull("projectId")),
      project = o.str("project"), status = o.str("status", "draft"), currency = o.str("currency", "USD"),
      issued = o.strOrNull("issued"), due = o.strOrNull("due"), amount = o.num("amount"), subtotal = o.num("subtotal"),
      tax = o.num("tax"), total = o.num("total"), lines = o.value("lines") ?: JsonArray(emptyList()),
      pay = o.value("pay") ?: JsonArray(emptyList()), paidAt = o.numOrNull("paidAt"), sentAt = o.numOrNull("sentAt"),
      entryIds = o.strings("entryIds"), posted = o.value("posted"), notes = o.strOrNull("notes"),
      schedule = InvoiceSchedule.from(o["schedule"].obj), contact = InvoiceContact.from(o["contact"].obj),
    )
  }
}

data class TrashRow(
  override val id: String,
  val kind: String = "project",
  val payload: JsonElement = JsonObject(emptyMap()),
  val removedAt: Double = 0.0,
) : Row {
  /* what the item holds, as the desk filed it: `rec` is the record itself */
  val rec: JsonElement get() = payload["rec"] ?: payload
  val name: String get() = rec["name"].string ?: rec["id"].string ?: "Untitled"

  override fun toJson() = jobj("id" to jstr(id), "kind" to jstr(kind), "payload" to payload, "removedAt" to jnum(removedAt))

  companion object {
    fun from(o: JsonObject) = TrashRow(o.str("id"), o.str("kind", "project"), o.value("payload") ?: JsonObject(emptyMap()), o.num("removedAt"))
  }
}

data class BusinessRow(
  val name: String = "",
  val ownerName: String = "",
  val occupation: String = "",
  val contactName: String = "",
  val contactTitle: String = "",
  val address: String = "",
  val email: String = "",
  val phone: String = "",
  val accent: String = "#4F5CB2",
  val currency: String = "$",
  val currencyCode: String? = null,
  val taxLabel: String = "VAT",
  val taxRate: Double = 0.0,
  val payment: String = "",
  val footer: String = "",
  val timeZone: String = "",
  val invoicePrefix: String = "INV-",
  val invoiceNext: Double = 1.0,
  val paymentTerms: String = "14 days",
  val website: String? = null,
  val taxId: String? = null,
  val regNumber: String? = null,
  val brand: JsonElement? = null,
  val payMethods: JsonElement? = null,
) {
  val code: String get() = currencyCode ?: "USD"

  fun toJson() = jobj(
    "name" to jstr(name), "ownerName" to jstr(ownerName), "occupation" to jstr(occupation), "contactName" to jstr(contactName),
    "contactTitle" to jstr(contactTitle), "address" to jstr(address), "email" to jstr(email), "phone" to jstr(phone),
    "accent" to jstr(accent), "currency" to jstr(currency), "currencyCode" to currencyCode?.let(::jstr),
    "taxLabel" to jstr(taxLabel), "taxRate" to jnum(taxRate), "payment" to jstr(payment), "footer" to jstr(footer),
    "timeZone" to jstr(timeZone), "invoicePrefix" to jstr(invoicePrefix), "invoiceNext" to jnum(invoiceNext),
    "paymentTerms" to jstr(paymentTerms), "website" to website?.let(::jstr), "taxId" to taxId?.let(::jstr),
    "regNumber" to regNumber?.let(::jstr), "brand" to brand, "payMethods" to payMethods,
  )

  companion object {
    fun from(o: JsonObject) = BusinessRow(
      name = o.str("name"), ownerName = o.str("ownerName"), occupation = o.str("occupation"), contactName = o.str("contactName"),
      contactTitle = o.str("contactTitle"), address = o.str("address"), email = o.str("email"), phone = o.str("phone"),
      accent = o.str("accent", "#4F5CB2"), currency = o.str("currency", "$"), currencyCode = present(o.strOrNull("currencyCode")),
      taxLabel = o.str("taxLabel", "VAT"), taxRate = o.num("taxRate"), payment = o.str("payment"), footer = o.str("footer"),
      timeZone = o.str("timeZone"), invoicePrefix = o.str("invoicePrefix", "INV-"), invoiceNext = maxOf(1.0, o.num("invoiceNext", 1.0)),
      paymentTerms = o.str("paymentTerms", "14 days"), website = present(o.strOrNull("website")), taxId = present(o.strOrNull("taxId")),
      regNumber = present(o.strOrNull("regNumber")), brand = o.value("brand"), payMethods = o.value("payMethods"),
    )
  }
}

/* The company a load was for. */
data class SpaceInfo(val id: String = "", val name: String = "Company", val mark: String? = null, val role: String = "member", val active: Boolean = true) {
  val canEdit: Boolean get() = role == "owner" || role == "admin"
  companion object {
    fun from(o: JsonObject?) = o?.let { SpaceInfo(it.str("id"), it.str("name", "Company"), it.strOrNull("mark"), it.str("role", "member"), it.flag("active", true)) }
  }
}

data class Person(
  val id: String = "", val name: String = "", val avatar: String? = null, val avatarPhoto: String? = null,
  val role: String = "member", val title: String = "", val email: String = "", val phone: String = "",
) {
  companion object {
    fun from(o: JsonObject) = Person(o.str("id"), o.str("name"), o.strOrNull("avatar"), o.strOrNull("avatarPhoto"),
      o.str("role", "member"), o.str("title"), o.str("email"), o.str("phone"))
  }
}

/* A recurring project's schedule, as desk:load reports it (convex/recurring.ts). */
data class ScheduleInfo(
  val projectId: String = "", val every: String = "month", val days: Double? = null, val amount: Double = 0.0,
  val start: String = "", val paused: Boolean = false, val done: Boolean = false, val next: String? = null,
  val made: Double = 0.0, val missed: List<String> = emptyList(), val line: String = "", val terms: Double? = null,
) {
  companion object {
    fun from(o: JsonObject): ScheduleInfo {
      val missed = o["missed"].let { m -> m.arr?.mapNotNull { it.string } ?: m.double?.let { n -> List(n.toInt()) { "" } } ?: emptyList() }
      return ScheduleInfo(
        projectId = o.strOrNull("projectId") ?: o.str("project"), every = o.str("every", "month"), days = o.numOrNull("days"),
        amount = o.num("amount"), start = o.str("start"), paused = o.flag("paused"), done = o.flag("done"),
        next = o.strOrNull("next"), made = o.num("made"), missed = missed, line = o.str("line"), terms = o.numOrNull("terms"),
      )
    }
  }
}

/* Everything desk:load answers with, for one space. */
data class DeskLoad(
  val clients: List<ClientRow> = emptyList(),
  val projects: List<ProjectRow> = emptyList(),
  val entries: List<EntryRow> = emptyList(),
  val invoices: List<InvoiceRow> = emptyList(),
  val trash: List<TrashRow> = emptyList(),
  val business: BusinessRow? = null,
  val team: SpaceInfo? = null,
  val people: List<Person> = emptyList(),
  val schedules: List<ScheduleInfo> = emptyList(),
  val mailRecurring: Boolean = true,
) {
  companion object {
    fun from(e: JsonElement?): DeskLoad? {
      val o = e.obj ?: return null
      return DeskLoad(
        clients = o.objects("clients").map(ClientRow::from),
        projects = o.objects("projects").map(ProjectRow::from),
        entries = o.objects("entries").map(EntryRow::from),
        invoices = o.objects("invoices").map(InvoiceRow::from),
        trash = o.objects("trash").map(TrashRow::from),
        business = o["business"].obj?.let(BusinessRow::from),
        team = SpaceInfo.from(o["team"].obj),
        people = o.objects("people").map(Person::from),
        schedules = o.objects("schedules").map(ScheduleInfo::from),
        mailRecurring = o["prefs"].obj?.flagOrNull("mailRecurring") ?: true,
      )
    }
  }
}

/* What users:me answers. */
data class Me(
  val id: String = "", val email: String = "", val name: String = "", val avatar: String? = null, val avatarPhoto: String? = null,
  val twofaOn: Boolean = false, val hasPassword: Boolean = true, val google: Boolean = false, val apple: Boolean = false,
  val plan: JsonElement? = null, val lastSpace: String? = null,
) {
  val first: String
    get() = name.split(" ").firstOrNull { it.isNotBlank() } ?: email.substringBefore("@").ifEmpty { "there" }

  companion object {
    fun from(e: JsonElement?) = e.obj?.let { o ->
      Me(o.str("id"), o.str("email"), o.str("name"), o.strOrNull("avatar"), o.strOrNull("avatarPhoto"), o.flag("twofaOn"),
        o.flag("hasPassword", true), o.flag("google"), o.flag("apple"), o.value("plan"), o.strOrNull("lastSpace"))
    }
  }
}

/* What teams:mine answers: the companies, and invitations waiting. */
data class Companies(val teams: List<Company> = emptyList(), val invites: List<Invite> = emptyList(), val canCreate: Boolean = false) {
  data class Company(val id: String, val name: String, val mark: String?, val role: String, val members: Int, val owner: String, val active: Boolean)
  data class Invite(val id: String, val team: String, val by: String)

  companion object {
    fun from(e: JsonElement?) = e.obj?.let { o ->
      Companies(
        o.objects("teams").map { Company(it.str("id"), it.str("name", "Company"), it.strOrNull("mark"), it.str("role", "member"),
          it.num("members", 1.0).toInt(), it.str("owner"), it.flag("active", true)) },
        o.objects("invites").map { Invite(it.str("id"), it.str("team"), it.str("by")) },
        o.flag("canCreate"),
      )
    }
  }
}
