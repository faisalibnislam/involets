package com.airlystudio.involets.screens

import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.InvoiceLine
import com.airlystudio.involets.data.InvoicePdf
import com.airlystudio.involets.data.InvoiceRow
import com.airlystudio.involets.data.Money
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.Banner
import com.airlystudio.involets.ui.Saved
import com.airlystudio.involets.ui.saveKeys
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.ChipRow
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.EmptyState
import com.airlystudio.involets.ui.Eyebrow
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Loading
import com.airlystudio.involets.ui.Mark
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.MenuLine
import com.airlystudio.involets.ui.MoreButton
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.StatusBadge
import com.airlystudio.involets.ui.SwitchRow
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.ZoneOffset

private const val ALL = "*"
private const val NONE = "-"

/* Invoices: by status, by client (remembered per space, as the desk does in
 * involet.invclient.v1), and archived clients' on their own tab; the open
 * invoice beside the list on a wide window. */
@Composable
fun InvoicesScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  var status by rememberSaveable { mutableStateOf("all") }
  var clientPick by rememberSaveable(desk.space) { mutableStateOf(Vault.invoiceClient[desk.space] ?: ALL) }
  var choosing by remember { mutableStateOf(false) }
  val open = (app.nav.page as? Screen.Invoice)?.id
  val archivedTab = status == "archived"
  val pool = desk.liveInvoices.filter { desk.inScope(it) && desk.invoiceArchived(it) == archivedTab }
  val shown = pool
    .filter { archivedTab || status == "all" || desk.status(it) == status }
    .filter { clientPick == ALL || (clientPick == NONE && it.clientId == null) || it.clientId == clientPick }
    .sortedWith(compareByDescending<InvoiceRow> { it.issued ?: "" }.thenByDescending { it.id })
  fun pickClient(id: String) { clientPick = id; Vault.invoiceClient = Vault.invoiceClient + (desk.space to id) }

  Page(
    title = "Invoices",
    subtitle = if (desk.loaded) "Outstanding " + desk.money(desk.outstanding) else null,
    actions = { PillButton("New", { app.nav.push(Screen.NewInvoice(null)) }, icon = R.drawable.ic_plus, style = PillStyle.Primary, enabled = !desk.readOnly) },
  ) {
    item {
      ChipRow(listOf("all" to "All", "draft" to "Drafts", "sent" to "Sent", "overdue" to "Overdue", "paid" to "Paid", "archived" to "Archived"), status, { status = it })
    }
    item {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(Modifier.weight(1f)) {
          PillButton(when (clientPick) { ALL -> "All clients"; NONE -> "No client"; else -> desk.clientName(clientPick).ifEmpty { "All clients" } },
            { choosing = true }, icon = R.drawable.ic_list_filter)
          val clients = desk.clients.filter { it.isArchived == archivedTab }.sortedBy { it.name.lowercase() }
          PaperMenu(choosing, { choosing = false },
            listOf(MenuItem("All clients", checked = clientPick == ALL) { pickClient(ALL) }, MenuLine) +
              clients.map { c -> MenuItem(c.name, checked = clientPick == c.id) { pickClient(c.id) } } +
              listOf(MenuItem("No client", checked = clientPick == NONE) { pickClient(NONE) }))
        }
        MemberPicker()
      }
    }
    if (!desk.loaded) { item { Loading() }; return@Page }
    if (shown.isEmpty()) item {
      if (desk.scoped && desk.liveInvoices.isNotEmpty() && pool.isEmpty()) MemberEmpty("invoices")
      else EmptyState(R.drawable.ic_receipt_text, if (desk.liveInvoices.isEmpty()) "No invoices yet" else "Nothing here",
        if (desk.liveInvoices.isEmpty()) "Make one from the time you have tracked, or from a fixed-price project." else "No invoices match these filters.",
        if (desk.readOnly || desk.liveInvoices.isNotEmpty()) null else "New invoice") { app.nav.push(Screen.NewInvoice(null)) }
    }
    item {
      if (shown.isNotEmpty()) CardBox(padding = PaddingValues(6.dp)) {
        shown.forEachIndexed { i, inv ->
          if (i > 0) HorizontalDivider(color = p.line)
          val c = desk.client(inv.clientId)
          ListRow(
            title = inv.id,
            sub = listOf(c?.name ?: "No client", inv.project, Clock.short(inv.issued)).filter { it.isNotEmpty() }.joinToString(" · "),
            selected = inv.id == open,
            leading = { Mark(c?.name ?: "–", c?.logo, 34.dp) },
            onClick = { app.nav.push(Screen.Invoice(inv.id)) },
            menu = invoiceMenu(inv),
            trailing = {
              Column(horizontalAlignment = Alignment.End) {
                Text(desk.money(inv.total, inv.currency), style = Type.item, color = p.ink)
                Spacer(Modifier.height(4.dp))
                StatusBadge(desk.status(inv))
              }
            },
          )
        }
      }
    }
  }
}

/* The acts on an invoice, the same on its row's menu and its page's "⋯". */
@Composable
private fun invoiceMenu(inv: InvoiceRow): List<MenuItem> {
  val app = LocalApp.current
  val desk = app.desk
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  var asking by rememberSaveable { mutableStateOf<String?>(null) }
  asking?.let { what ->
    if (what == "rollback") ConfirmDialog("Roll back ${inv.id}?", "The invoice goes to the trash. The time it bills goes back to unbilled, and the project gets its value back.",
      "Roll back", onConfirm = { desk.rollback(inv.id); app.nav.open(Screen.Top.Invoices); app.say("Rolled back", "Undo") { desk.trash.firstOrNull()?.let(desk::restore) } },
      onDismiss = { asking = null })
    else ConfirmDialog("Delete ${inv.id}?", "The invoice goes to the trash, and the time it billed stays billed. To give the work back to the project, roll it back instead.",
      "Delete", onConfirm = { desk.deleteInvoice(inv.id); app.nav.open(Screen.Top.Invoices); app.say("Moved to the trash", "Undo") { desk.trash.firstOrNull()?.let(desk::restore) } },
      onDismiss = { asking = null })
  }
  val st = desk.status(inv)
  val share = MenuItem("Share PDF", R.drawable.ic_share) { scope.launch { sharePdf(context, desk, inv) } }
  if (desk.readOnly) return listOf(share)
  return buildList {
    if (inv.status == "draft") add(MenuItem("Mark as sent", R.drawable.ic_send) { desk.markSent(inv.id); app.say("Marked as sent") })
    if (st == "sent" || st == "overdue") {
      add(MenuItem("Mark as paid", R.drawable.ic_circle_check) { desk.markPaid(inv.id); app.say("Marked as paid") })
      add(MenuItem("Not sent after all", R.drawable.ic_undo_2) { desk.unmarkSent(inv.id) })
    }
    if (inv.status == "paid") add(MenuItem("Not paid after all", R.drawable.ic_undo_2) { desk.unmarkPaid(inv.id) })
    add(share)
    add(MenuLine)
    add(MenuItem("Roll back", R.drawable.ic_rotate_ccw, danger = true) { asking = "rollback" })
    add(MenuItem("Delete", R.drawable.ic_trash_2, danger = true) { asking = "delete" })
  }
}

suspend fun sharePdf(context: android.content.Context, desk: DeskStore, inv: InvoiceRow) {
  val file = withContext(Dispatchers.IO) { InvoicePdf.write(context, desk, inv) }
  val uri = FileProvider.getUriForFile(context, context.packageName + ".files", file)
  val send = Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri)
    .putExtra(Intent.EXTRA_SUBJECT, "Invoice ${inv.id}").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
  context.startActivity(Intent.createChooser(send, "Share ${inv.id}").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

/* An invoice's page: what it says, and what can be done to it. A draft can
   still be changed: its dates, its lines, its tax, its notes and, in a
   company, who it names as the contact. */
@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun InvoiceScreen(id: String) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val inv = desk.invoice(id)
  var dateFor by rememberSaveable { mutableStateOf<String?>(null) }
  var line by rememberSaveable(stateSaver = Saved.line) { mutableStateOf<Pair<Int, InvoiceLine>?>(null) }
  var notes by rememberSaveable(id) { mutableStateOf(inv?.notes ?: "") }
  var choosingContact by remember { mutableStateOf(false) }
  if (inv == null) {
    Page("Invoice", back = true) { item { if (desk.loaded) EmptyState(R.drawable.ic_receipt_text, "This invoice is gone", "It may have been deleted or rolled back on another device.") else Loading() } }
    return
  }
  val draft = inv.status == "draft" && !desk.readOnly
  val st = desk.status(inv)
  val c = desk.client(inv.clientId)
  Page(title = inv.id, subtitle = (c?.name ?: "No client") + " · " + inv.project, back = true, actions = { MoreButton(invoiceMenu(inv)) }) {
    if (st == "overdue") item { Banner("${desk.daysOverdue(inv)} days overdue. It was due ${Clock.long(inv.due)}.", tone = p.redSoft, ink = p.redInk) }
    if (inv.schedule != null && inv.status == "draft") item { Banner("The project's schedule drafted this for the period from ${Clock.long(inv.schedule.period)}. Check it, then mark it sent.", icon = R.drawable.ic_repeat) }
    item {
      CardBox {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Column(Modifier.weight(1f)) {
            Eyebrow("Total")
            Text(desk.money(inv.total, inv.currency), style = Type.figureL, color = p.ink)
          }
          StatusBadge(st)
        }
        Spacer(Modifier.height(12.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          if (draft) PillButton("Mark as sent", { desk.markSent(inv.id); app.say("Marked as sent") }, style = PillStyle.Primary, icon = R.drawable.ic_send)
          if ((st == "sent" || st == "overdue") && !desk.readOnly) PillButton("Mark as paid", { desk.markPaid(inv.id); app.say("Marked as paid") }, style = PillStyle.Primary, icon = R.drawable.ic_circle_check)
          PillButton("Share PDF", { scope.launch { sharePdf(context, desk, inv) } }, icon = R.drawable.ic_share)
        }
      }
    }
    item {
      CardBox {
        Row {
          Column(Modifier.weight(1f)) {
            Eyebrow("Issued")
            Text(Clock.long(inv.issued).ifEmpty { "–" }, style = Type.body, color = p.ink, modifier = if (draft) Modifier else Modifier)
            if (draft) PillButton("Change", { dateFor = "issued" }, style = PillStyle.Quiet)
          }
          Column(Modifier.weight(1f)) {
            Eyebrow("Due")
            Text(Clock.long(inv.due).ifEmpty { "–" }, style = Type.body, color = p.ink)
            if (draft) PillButton("Change", { dateFor = "due" }, style = PillStyle.Quiet)
          }
        }
        Spacer(Modifier.height(10.dp))
        Eyebrow("Bill to")
        Text(listOfNotNull(c?.name, c?.contact, c?.address, c?.email).filter { it.isNotBlank() }.joinToString("\n").ifEmpty { "No client" }, style = Type.body, color = p.ink)
        if (desk.inCompany) {
          Spacer(Modifier.height(10.dp))
          Eyebrow("Contact person")
          val k = inv.contact
          Text(k?.let { listOf(it.name, it.title, it.email).filter { s -> s.isNotBlank() }.joinToString(" · ") } ?: "None", style = Type.body, color = p.ink)
          if (draft) Box {
            PillButton("Change", { choosingContact = true }, style = PillStyle.Quiet)
            PaperMenu(choosingContact, { choosingContact = false }, desk.people.map { who ->
              MenuItem(who.name, checked = who.id == k?.id) {
                desk.saveInvoice(inv.copy(contact = com.airlystudio.involets.data.InvoiceContact(who.id, who.name, who.title, who.email, who.phone)))
              }
            })
          }
        }
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
          Text("Lines", style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
          if (draft) PillButton("Add a line", { line = -1 to InvoiceLine() }, style = PillStyle.Quiet, icon = R.drawable.ic_plus)
        }
        inv.lineItems.forEachIndexed { i, l ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(l.description.ifEmpty { "Line" }, sub = listOfNotNull(l.detail.takeIf { it.isNotEmpty() },
            l.quantity?.let { q -> "$q h" + (l.rate?.let { r -> " × " + Money.text(r, inv.currency) } ?: "") }).joinToString(" · "),
            trailing = { Text(Money.text(l.amount, inv.currency), style = Type.item, color = p.ink) },
            onClick = if (draft) ({ line = i to l }) else null)
        }
        HorizontalDivider(color = p.line)
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
          SumRow("Subtotal", Money.text(inv.subtotal, inv.currency))
          SumRow(desk.business.taxLabel + " " + Money.plain(desk.business.taxRate) + "%", Money.text(inv.tax, inv.currency))
          SumRow("Total", Money.text(inv.total, inv.currency), strong = true)
          if (draft && desk.business.taxRate > 0) SwitchRow("Add ${desk.business.taxLabel}", inv.tax > 0, { on -> desk.setLines(inv.id, inv.lineItems, on) })
        }
      }
    }
    item {
      CardBox {
        Text("Notes", style = Type.section, color = p.ink)
        Spacer(Modifier.height(8.dp))
        if (draft) {
          PaperField(notes, { notes = it }, "Notes on the invoice", singleLine = false, minLines = 3)
          if (notes.trim() != (inv.notes ?: "")) PillButton("Save notes", { desk.saveInvoice(inv.copy(notes = notes.trim().ifEmpty { null })); app.say("Saved") }, style = PillStyle.Quiet)
        } else Text(inv.notes ?: "None.", style = Type.body, color = if (inv.notes == null) p.muted else p.ink)
      }
    }
  }

  dateFor?.let { which ->
    val state = rememberDatePickerState(initialSelectedDateMillis = Clock.date(if (which == "issued") inv.issued else inv.due)
      ?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli())
    DatePickerDialog(onDismissRequest = { dateFor = null }, confirmButton = {
      PillButton("Done", {
        state.selectedDateMillis?.let { ms ->
          val d = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate().toString()
          desk.saveInvoice(if (which == "issued") inv.copy(issued = d) else inv.copy(due = d))
        }
        dateFor = null
      }, style = PillStyle.Primary)
    }) { DatePicker(state, Modifier.widthIn(max = 420.dp)) }
  }
  line?.let { (at, l) -> LineEditor(l, isNew = at < 0, onDelete = { desk.setLines(inv.id, inv.lineItems.filterIndexed { i, _ -> i != at }); line = null },
    onSave = { next -> desk.setLines(inv.id, if (at < 0) inv.lineItems + next else inv.lineItems.mapIndexed { i, o -> if (i == at) next else o }); line = null },
    onClose = { line = null }) }
}

@Composable
private fun SumRow(label: String, value: String, strong: Boolean = false) {
  val p = paper
  Row {
    Text(label, style = if (strong) Type.item else Type.body, color = if (strong) p.ink else p.muted, modifier = Modifier.weight(1f))
    Text(value, style = if (strong) Type.figureS else Type.body, color = p.ink)
  }
}

@Composable
private fun LineEditor(l: InvoiceLine, isNew: Boolean, onDelete: () -> Unit, onSave: (InvoiceLine) -> Unit, onClose: () -> Unit) {
  val p = paper
  var description by rememberSaveable { mutableStateOf(l.description) }
  var detail by rememberSaveable { mutableStateOf(l.detail) }
  var hours by rememberSaveable { mutableStateOf(l.quantity ?: "") }
  var rate by rememberSaveable { mutableStateOf(l.rate?.let { Money.plain(it) } ?: "") }
  var amount by rememberSaveable { mutableStateOf(if (l.amount != 0.0) Money.plain(l.amount) else "") }
  val byHours = hours.toDoubleOrNull() != null && rate.isNotEmpty()
  val total = if (byHours) (hours.toDoubleOrNull() ?: 0.0) * Money.parse(rate) else Money.parse(amount)
  AlertDialog(
    onDismissRequest = onClose, shape = Corner.sheet, containerColor = p.card,
    title = { Text(if (isNew) "Add a line" else "Edit line", style = Type.section, color = p.ink) },
    text = {
      Column(Modifier.saveKeys(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        PaperField(description, { description = it }, "Description")
        PaperField(detail, { detail = it }, "Detail")
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          PaperField(hours, { hours = it }, "Hours", Modifier.weight(1f), keyboard = KeyboardType.Decimal)
          PaperField(rate, { rate = it }, "Rate", Modifier.weight(1f), keyboard = KeyboardType.Decimal)
        }
        if (!byHours) PaperField(amount, { amount = it }, "Amount", keyboard = KeyboardType.Decimal)
        Text("Line total " + Money.plain(total), style = Type.support, color = p.muted)
        if (!isNew) PillButton("Remove this line", onDelete, style = PillStyle.Quiet, icon = R.drawable.ic_trash_2)
      }
    },
    confirmButton = {
      PillButton("Save", {
        onSave(InvoiceLine(description.trim(), detail.trim(), if (byHours) "%.2f".format(java.util.Locale.US, hours.toDouble()) else null,
          if (byHours) Money.parse(rate) else null, total))
      }, style = PillStyle.Primary, enabled = description.isNotBlank(), saveKey = true)
    },
    dismissButton = { PillButton("Cancel", onClose, style = PillStyle.Quiet) },
  )
}

/* A new invoice, as CreateInvoiceScreen makes one: a project with something
 * to bill; for an hourly one its unbilled time, ticked, as a line each or one
 * line; for a fixed price a part payment; the number, the dates, the tax, the
 * notes and, in a company, the contact person. It is a draft until marked
 * sent: nothing is sent from here. */
@Composable
fun NewInvoiceScreen(project: String?) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val candidates = desk.activeProjects.filter { it.model != "recurring" && desk.unbilledValue(it) > 0 && desk.inScope(it) }
  var pid by rememberSaveable { mutableStateOf(project?.takeIf { id -> candidates.any { it.id == id } } ?: candidates.firstOrNull()?.id) }
  val pr = desk.project(pid)
  var choosing by remember { mutableStateOf(false) }
  val entries = pr?.let { desk.unbilledEntries(it) } ?: emptyList()
  var picked by rememberSaveable(pid, stateSaver = Saved.ids) { mutableStateOf(entries.map { it.id }.toSet()) }
  var detail by rememberSaveable { mutableStateOf(true) }
  var tax by rememberSaveable { mutableStateOf(desk.business.taxRate > 0) }
  var amount by rememberSaveable(pid) { mutableStateOf(pr?.let { Money.plain(desk.unbilledValue(it)) } ?: "") }
  var number by rememberSaveable { mutableStateOf(desk.nextNumber()) }
  val today = app.timer.today
  var notes by rememberSaveable { mutableStateOf("") }
  val due = Clock.shift(today, DeskStore.days(desk.business.paymentTerms).toLong())
  val code = desk.client(pr?.clientId)?.currency ?: desk.business.code
  val taken = desk.invoices.any { it.id == number.trim() }

  Page("New invoice", back = true) {
    if (desk.readOnly) { item { Banner(DeskStore.READ_ONLY, icon = R.drawable.ic_lock) }; return@Page }
    if (candidates.isEmpty()) {
      item { EmptyState(R.drawable.ic_receipt_text, "Nothing to invoice", "Track time on an hourly project or set a price on a fixed one, and you can invoice it here.") }
      return@Page
    }
    item {
      CardBox {
        Eyebrow("Project")
        Spacer(Modifier.height(6.dp))
        Box {
          PillButton(pr?.let { it.name + " · " + desk.money(desk.unbilledValue(it)) } ?: "Choose a project", { choosing = true }, Modifier.fillMaxWidth(), icon = R.drawable.ic_folder)
          PaperMenu(choosing, { choosing = false }, candidates.map { c ->
            MenuItem(c.name + " · " + desk.clientName(c.clientId).ifEmpty { "No client" } + " · " + desk.money(desk.unbilledValue(c)), checked = c.id == pid) { pid = c.id }
          })
        }
      }
    }
    if (pr == null) return@Page
    if (pr.model == "hourly") item {
      CardBox(padding = PaddingValues(8.dp)) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
          Text("Time to bill", style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
          PillButton(if (picked.size == entries.size) "None" else "All", { picked = if (picked.size == entries.size) emptySet() else entries.map { it.id }.toSet() }, style = PillStyle.Quiet)
        }
        entries.forEachIndexed { i, e ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(e.description.ifEmpty { pr.name }, sub = Clock.short(e.date) + " · " + duration(e.minutes),
            leading = { Checkbox(e.id in picked, { on -> picked = if (on) picked + e.id else picked - e.id },
              colors = CheckboxDefaults.colors(checkedColor = p.primary, checkmarkColor = p.onPrimary)) },
            trailing = { Text(desk.money(e.minutes / 60 * pr.rate, code), style = Type.item, color = p.ink) },
            onClick = { picked = if (e.id in picked) picked - e.id else picked + e.id })
        }
        SwitchRow("A line for each entry", detail, { detail = it }, sub = if (detail) "Each piece of work on its own line." else "One line for all of it.")
      }
    } else item {
      CardBox {
        PaperField(amount, { amount = it }, "Amount to invoice now", keyboard = KeyboardType.Decimal, prefix = Money.symbol(code))
        Text("${desk.money(desk.unbilledValue(pr), code)} of ${desk.money(pr.price, code)} is left to bill.", style = Type.support, color = p.muted, modifier = Modifier.padding(top = 6.dp))
      }
    }
    val spec = DeskStore.NewInvoice(pr, number.trim(), today, due, picked.toList(), Money.parse(amount), detail, tax, notes,
      desk.contactFor(pr), code)
    val sums = desk.draft(spec)
    item {
      CardBox {
        PaperField(number, { number = it }, "Number", error = if (taken) "That number is already used." else null)
        Spacer(Modifier.height(8.dp))
        Text("Issued today, due ${Clock.long(due)} (${desk.business.paymentTerms}).", style = Type.support, color = p.muted)
        if (desk.business.taxRate > 0) SwitchRow("Add ${desk.business.taxLabel} at ${Money.plain(desk.business.taxRate)}%", tax, { tax = it })
        PaperField(notes, { notes = it }, "Notes", singleLine = false, minLines = 2)
        if (desk.inCompany) desk.contactFor(pr)?.let { Text("Contact person: ${it.name}. You can change it on the invoice while it's a draft.", style = Type.support, color = p.muted, modifier = Modifier.padding(top = 6.dp)) }
        HorizontalDivider(color = p.line, modifier = Modifier.padding(vertical = 10.dp))
        SumRow("Subtotal", Money.text(sums.subtotal, code))
        SumRow("Tax", Money.text(sums.tax, code))
        SumRow("Total", Money.text(sums.total, code), strong = true)
        Spacer(Modifier.height(12.dp))
        PillButton("Create the draft", {
          val inv = desk.createInvoice(spec)
          app.say("Draft ${inv.id} created")
          app.nav.push(Screen.Invoice(inv.id), Screen.Top.Invoices)
        }, Modifier.fillMaxWidth(), style = PillStyle.Primary, icon = R.drawable.ic_receipt_text,
          enabled = sums.subtotal > 0 && number.isNotBlank() && !taken)
        Note(if (pr.model == "hourly" && picked.isEmpty()) "Tick the time to bill." else null, p.muted)
      }
    }
  }
}

