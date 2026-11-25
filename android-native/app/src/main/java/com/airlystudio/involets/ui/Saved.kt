package com.airlystudio.involets.ui

import android.util.LruCache
import androidx.compose.runtime.saveable.Saver
import com.airlystudio.involets.data.BusinessRow
import com.airlystudio.involets.data.ClientRow
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.InvoiceLine
import com.airlystudio.involets.data.ProjectRow
import com.airlystudio.involets.data.TrashRow
import com.airlystudio.involets.data.num
import com.airlystudio.involets.data.numOrNull
import com.airlystudio.involets.data.str
import com.airlystudio.involets.data.strOrNull
import java.time.LocalDate
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject

/* What a screen is in the middle of (a form half filled, a dialog open on a
   record) kept through the activity being made again: a Chromebook window
   resized, a foldable opened, a tablet turned. Records go as the JSON they
   are saved as, so nothing new has to learn to be written down.

   The saved state is one Binder transaction, about 1 MB for everything the
   activity holds, and Android ends the app past it. So nothing large goes in:
   a client's logo (a data URL of up to 120 KB) waits in `held` for the life of
   the process and the bundle names it; the business row goes without its
   brand (an invoice logo of up to 950 KB) and payment methods, which no form
   here edits; a trash item goes as its id. A restore that cannot be read gives
   back the record as it stands, never a null where a value is expected. */
object Saved {
  private const val HELD = "held:"
  private val held = LruCache<String, String>(16)

  /* a picture too big for the bundle: kept here, named there */
  private fun hold(v: String?): String? {
    if (v == null || v.length < 2048) return v
    val k = HELD + v.hashCode() + ":" + v.length
    held.put(k, v)
    return k
  }

  /* back from its name; after Android ended the process it is gone, and the
     record's own copy stands in (a newly chosen one has to be chosen again) */
  private fun take(v: String?, fallback: () -> String?): String? =
    if (v != null && v.startsWith(HELD)) held.get(v) ?: fallback() else v

  private fun parse(s: String): JsonObject = Json.parseToJsonElement(s).jsonObject

  private fun ClientRow.out(): String = copy(logo = hold(logo)).toJson().toString()
  private fun clientIn(s: String, desk: DeskStore): ClientRow? =
    runCatching { ClientRow.from(parse(s)) }.getOrNull()?.let { c -> c.copy(logo = take(c.logo) { desk.client(c.id)?.logo }) }

  /* the client a dialog is open on */
  fun client(desk: DeskStore) = Saver<ClientRow?, String>(save = { it?.out() }, restore = { clientIn(it, desk) })

  /* the client being edited, as typed so far */
  fun clientDraft(desk: DeskStore, start: ClientRow) = Saver<ClientRow, String>(save = { it.out() }, restore = { clientIn(it, desk) ?: start })

  /* a settings page's form: everything but the brand and the payment methods,
     which come back from the business as it is now */
  fun business(desk: DeskStore) = Saver<BusinessRow, String>(
    save = { it.copy(brand = null, payMethods = null).toJson().toString() },
    restore = { s ->
      val now = desk.business
      runCatching { BusinessRow.from(parse(s)).copy(brand = now.brand, payMethods = now.payMethods) }.getOrDefault(now)
    },
  )

  /* a trash item asked about: its whole payload can be a project with its
     time and invoices, so only its id */
  fun trash(desk: DeskStore) = Saver<TrashRow?, String>(save = { it?.id }, restore = { id -> desk.trash.firstOrNull { it.id == id } })

  val project = Saver<ProjectRow?, String>(
    save = { v -> v?.toJson()?.toString() },
    restore = { s -> runCatching { ProjectRow.from(parse(s)) }.getOrNull() },
  )

  /* a line being edited on an invoice: where it is, and the line */
  val line = Saver<Pair<Int, InvoiceLine>?, String>(
    save = { v -> v?.let { (i, l) -> com.airlystudio.involets.data.jobj("at" to com.airlystudio.involets.data.jnum(i.toDouble()), "line" to l.toJson()).toString() } },
    restore = { s ->
      runCatching {
        val o = parse(s)
        val l = o["line"]!!.jsonObject
        o.num("at").toInt() to InvoiceLine(l.str("description"), l.str("detail"), l.strOrNull("quantity"),
          l.numOrNull("rate"), l.num("amount"))
      }.getOrNull()
    },
  )

  val date = Saver<LocalDate, String>(save = { it.toString() }, restore = { LocalDate.parse(it) })
  val ids = Saver<Set<String>, ArrayList<String>>(save = { ArrayList(it) }, restore = { it.toSet() })
}
