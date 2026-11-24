package com.airlystudio.involets.preview

import com.airlystudio.involets.data.DeskBackend
import com.airlystudio.involets.data.parseJson
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneOffset

/* The account the previews draw: the same people, clients, projects, time and
 * invoices as android-native/scripts/seed-local.mjs makes on a local backend
 * (its personal space, and the company it joins), written the way desk:load
 * answers. Days count from a moment held still (Clock.fixed), so a reference
 * image recorded today still matches next month. */
object Seed {
  /* a Tuesday morning */
  val now: LocalDateTime = LocalDateTime.of(2026, 11, 24, 10, 0)
  val today: LocalDate = now.toLocalDate()

  private fun day(n: Int) = today.plusDays(n.toLong()).toString()
  private fun at(n: Int) = today.plusDays(n.toLong()).atTime(10, 0).toInstant(ZoneOffset.UTC).toEpochMilli()

  private fun client(id: String, name: String, extra: String = "") =
    """{"id":"$id","name":"$name","contact":"","email":"","address":""$extra}"""

  private fun project(id: String, name: String, clientId: String?, tint: String, model: String, extra: String = "") =
    """{"id":"$id","name":"$name",${clientId?.let { "\"clientId\":\"$it\"," } ?: ""}"tint":"$tint","model":"$model",""" +
      """"rate":0,"price":0,"billed":0,"billedMinutes":0,"historyMinutes":0,"archived":false$extra}"""

  private fun entry(id: String, projectId: String, description: String, n: Int, minutes: Int, start: String, extra: String = "") =
    """{"id":"$id","projectId":"$projectId","description":"$description","day":"${day(n)}","entryDate":"${day(n)}",""" +
      """"startTime":"$start","minutes":$minutes,"billable":true,"billed":false,"running":false,"share":false$extra}"""

  private fun line(description: String, hours: Double, rate: Int) =
    """{"description":"$description","quantity":"${"%.2f".format(hours)}","rate":$rate,"amount":${hours * rate}}"""

  private fun invoice(id: String, clientId: String, projectId: String, projectName: String, status: String, issued: Int, due: Int,
                      subtotal: Double, lines: String, extra: String = "") =
    """{"id":"$id","clientId":"$clientId","projectId":"$projectId","project":"$projectName","status":"$status","currency":"USD",""" +
      """"issued":"${day(issued)}","due":"${day(due)}","amount":0,"subtotal":$subtotal,"tax":${subtotal * 0.1},"total":${subtotal * 1.1},""" +
      """"lines":[$lines],"pay":[],"entryIds":[]$extra}"""

  private fun business(name: String, owner: String, email: String) = """{
    "name":"$name","ownerName":"$owner","occupation":"Designer","contactName":"$owner","contactTitle":"Founder",
    "address":"14 Harbour Lane\nBristol BS1 4QA","email":"$email","phone":"+44 117 496 0000","accent":"#4F5CB2",
    "currency":"$","currencyCode":"USD","taxLabel":"VAT","taxRate":10,"payment":"Bank transfer within 14 days.",
    "footer":"Thank you for your business.","timeZone":"Europe/London","invoicePrefix":"INV-","invoiceNext":4,"paymentTerms":"14 days"}"""

  const val SAM = "u-sam"
  const val LEE = "u-lee"
  const val COMPANY = "team-northwind"

  /* desk:load for the personal space */
  val personal: JsonObject get() = parseJson("""{
    "clients":[
      ${client("c1", "Northgate Labs", ""","contact":"Priya Shah","email":"priya@northgate.example","phone":"+1 415 555 0100","website":"northgate.example","currency":"USD"""")},
      ${client("c2", "Lumen Studio", ""","contact":"Tom Hale","email":"tom@lumen.example"""")},
      ${client("c3", "Orbit Coffee", ""","contact":"Ana Ruiz","email":"ana@orbit.example"""")},
      ${client("c4", "Old Harbour", ""","archived":true""")}
    ],
    "projects":[
      ${project("p1", "Website refresh", "c1", "sky", "hourly", ""","rate":120,"billedMinutes":300""")},
      ${project("p2", "Brand guidelines", "c2", "butter", "fixed", ""","price":4800,"billed":1600""")},
      ${project("p3", "Design retainer", "c3", "sage", "recurring")},
      ${project("p4", "App prototype", "c1", "lilac", "hourly", ""","rate":95""")},
      ${project("p5", "Menu boards", "c3", "apricot", "hourly", ""","rate":80""")},
      ${project("p6", "Signage", "c4", "cream", "hourly", ""","rate":70,"archived":true""")}
    ],
    "entries":[
      ${entry("e1", "p1", "Homepage layout", -9, 150, "09:00", ""","billed":true""")},
      ${entry("e2", "p1", "Navigation", -8, 150, "10:00", ""","billed":true""")},
      ${entry("e3", "p1", "Pricing page", -6, 120, "09:30")},
      ${entry("e4", "p4", "Onboarding flow", -6, 90, "14:00")},
      ${entry("e5", "p1", "Content review", -5, 60, "11:00")},
      ${entry("e6", "p5", "First sketches", -5, 75, "15:00")},
      ${entry("e7", "p4", "Prototype in Figma", -3, 180, "09:00")},
      ${entry("e8", "p1", "Responsive fixes", -2, 105, "10:15")},
      ${entry("e9", "p5", "Print files", -2, 45, "16:00", ""","billable":false""")},
      ${entry("e10", "p4", "Usability notes", -1, 70, "09:45")},
      ${entry("e11", "p1", "Client call", 0, 30, "09:00")},
      ${entry("e12", "p4", "Prototype polish", 0, 95, "10:00")}
    ],
    "invoices":[
      ${invoice("INV-0001", "c1", "p1", "Website refresh", "paid", -20, -6, 600.0, line("Discovery and layout", 5.0, 120),
        ""","entryIds":["e1","e2"],"sentAt":${at(-20)},"paidAt":${at(-4)},"posted":{"minutes":300,"amount":600}""")},
      ${invoice("INV-0002", "c2", "p2", "Brand guidelines", "sent", -24, -10, 1600.0,
        """{"description":"Brand guidelines: part payment","detail":"Fixed-price project","amount":1600}""",
        ""","sentAt":${at(-24)},"posted":{"minutes":0,"amount":1600}""")},
      ${invoice("INV-0003", "c3", "p5", "Menu boards", "draft", 0, 14, 160.0, line("Menu board concepts", 2.0, 80))}
    ],
    "trash":[],
    "business":${business("Rivera Design", "Sam Rivera", "android.tester@example.com")},
    "schedules":[{"projectId":"p3","every":"month","amount":1200,"start":"${day(-40)}","paused":false,"done":false,
      "next":"${today.plusMonths(1).withDayOfMonth(today.minusDays(40).dayOfMonth)}","made":2,"missed":[],"line":"Design retainer","terms":14}],
    "prefs":{"mailRecurring":true}
  }""")!! as JsonObject

  /* desk:load for the company, Northwind Studio, with its second member */
  val company: JsonObject get() = parseJson("""{
    "clients":[${client("k1", "Halcyon Hotels", ""","contact":"Mira Chen"""")},${client("k2", "Fernway Books")}],
    "projects":[
      ${project("q1", "Hotel website", "k1", "lagoon", "hourly", ""","rate":140,"owner":"$SAM"""")},
      ${project("q2", "Catalogue design", "k2", "blush", "hourly", ""","rate":110,"owner":"$LEE"""")}
    ],
    "entries":[
      ${entry("f1", "q1", "Wireframes", -3, 120, "09:00", ""","by":"$SAM"""")},
      ${entry("f2", "q1", "Booking flow", -1, 90, "13:00", ""","by":"$SAM"""")},
      ${entry("f3", "q2", "Cover options", -2, 150, "10:00", ""","by":"$LEE"""")}
    ],
    "invoices":[],"trash":[],
    "business":${business("Northwind Studio", "Sam Rivera", "hello@northwind.example")},
    "team":{"id":"$COMPANY","name":"Northwind Studio","role":"owner","active":true},
    "people":[
      {"id":"$SAM","name":"Sam Rivera","avatar":"av-05","role":"owner","email":"android.tester@example.com"},
      {"id":"$LEE","name":"Lee Parker","avatar":"av-11","role":"member","email":"android.member@example.com"}
    ],
    "schedules":[],"prefs":{"mailRecurring":true}
  }""")!! as JsonObject

  val me: JsonElement get() = parseJson("""{"id":"$SAM","email":"android.tester@example.com","name":"Sam Rivera","avatar":"av-05",
    "twofaOn":false,"hasPassword":true,"plan":{"kind":"team","source":"stripe"}}""")!!

  val companies: JsonElement get() = parseJson("""{"teams":[{"id":"$COMPANY","name":"Northwind Studio","role":"owner","members":2,
    "owner":"$SAM","active":true}],"invites":[],"canCreate":true}""")!!

  val deskState: JsonElement get() = parseJson("""{"desk":{"state":{"paper":"bliss-mls-1","payMethods":[]}}}""")!!
}

/* The pretend account behind a preview's DeskStore: it answers the reads the
   shell makes from the seed and keeps nothing (a preview never writes). */
class SeededAccount(override var space: String = "") : DeskBackend {
  override var memberPicks: Map<String, String> = emptyMap()

  override suspend fun call(kind: String, path: String, args: JsonObject): JsonElement? = when (path) {
    "desk:load" -> if (args["team"] != null) Seed.company else Seed.personal
    "users:me" -> Seed.me
    "teams:mine" -> Seed.companies
    "desk:state" -> Seed.deskState
    else -> null
  }
}
