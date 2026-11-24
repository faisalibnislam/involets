package com.airlystudio.involets.ui

import androidx.compose.runtime.saveable.Saver
import com.airlystudio.involets.data.BusinessRow
import com.airlystudio.involets.data.ClientRow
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
   are saved as, so nothing new has to learn to be written down. */
object Saved {
  private fun <T : Any> json(to: (T) -> JsonObject, from: (JsonObject) -> T) = Saver<T?, String>(
    save = { v -> v?.let { to(it).toString() } },
    restore = { s -> runCatching { from(Json.parseToJsonElement(s).jsonObject) }.getOrNull() },
  )

  val client = json<ClientRow>({ it.toJson() }, ClientRow::from)
  val project = json<ProjectRow>({ it.toJson() }, ProjectRow::from)
  val trash = json<TrashRow>({ it.toJson() }, TrashRow::from)

  @Suppress("UNCHECKED_CAST")
  val business = json<BusinessRow>({ it.toJson() }, BusinessRow::from) as Saver<BusinessRow, String>
  @Suppress("UNCHECKED_CAST")
  val clientDraft = client as Saver<ClientRow, String>

  /* a line being edited on an invoice: where it is, and the line */
  val line = Saver<Pair<Int, InvoiceLine>?, String>(
    save = { v -> v?.let { (i, l) -> com.airlystudio.involets.data.jobj("at" to com.airlystudio.involets.data.jnum(i.toDouble()), "line" to l.toJson()).toString() } },
    restore = { s ->
      runCatching {
        val o = Json.parseToJsonElement(s).jsonObject
        val l = o["line"]!!.jsonObject
        o.num("at").toInt() to InvoiceLine(l.str("description"), l.str("detail"), l.strOrNull("quantity"),
          l.numOrNull("rate"), l.num("amount"))
      }.getOrNull()
    },
  )

  val date = Saver<LocalDate, String>(save = { it.toString() }, restore = { LocalDate.parse(it) })
  val ids = Saver<Set<String>, ArrayList<String>>(save = { ArrayList(it) }, restore = { it.toSet() })
}
