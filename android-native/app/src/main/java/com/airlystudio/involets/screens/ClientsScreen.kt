package com.airlystudio.involets.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.ClientRow
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.ProjectRow
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.NewThing
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Saved
import com.airlystudio.involets.ui.saveKeys
import com.airlystudio.involets.ui.ChipRow
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Dot
import com.airlystudio.involets.ui.EmptyState
import com.airlystudio.involets.ui.Figure
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Loading
import com.airlystudio.involets.ui.Mark
import com.airlystudio.involets.ui.Pictures
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.MoreButton
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.StatusBadge
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import com.airlystudio.involets.data.CurrencyCodes
import kotlinx.coroutines.launch

/* A client's money, for its card and its page. */
private data class ClientMoney(val unbilled: Double, val outstanding: Double, val paid: Double, val projects: Int)

private fun DeskStore.moneyOf(clientId: String?): ClientMoney {
  val own = liveProjects.filter { it.clientId == clientId && inScope(it) }
  val inv = liveInvoices.filter { it.clientId == clientId && inScope(it) }
  return ClientMoney(
    own.filter { !isArchived(it) }.sumOf { unbilledValue(it) },
    inv.filter { status(it) in setOf("sent", "overdue") }.sumOf { it.total },
    inv.filter { it.status == "paid" }.sumOf { it.total },
    own.size,
  )
}

/* Clients: the four figures, a card each (logo, contact, what they owe and
 * what is ready to bill), and always a last card, No client, for projects
 * without one. Archived clients on their own tab. */
@Composable
fun ClientsScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val wide = LocalWide.current
  var archived by rememberSaveable { mutableStateOf(false) }
  var editing by rememberSaveable(stateSaver = Saved.client(desk)) { mutableStateOf<ClientRow?>(null) }
  LaunchedEffect(NewThing.asked) { if (NewThing.asked == Screen.Top.Clients) { NewThing.asked = null; if (!desk.readOnly) editing = desk.newClient() } }
  val all = desk.clients.filter { it.isArchived == archived }
  val shown = all.filter { desk.inScope(it) }.sortedBy { it.name.lowercase() }
  val open = (app.nav.page as? Screen.Client)?.id

  Page(
    title = "Clients",
    actions = { PillButton("New", { editing = desk.newClient() }, icon = R.drawable.ic_plus, style = PillStyle.Primary, enabled = !desk.readOnly) },
  ) {
    item {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ChipRow(listOf(false to "Active", true to "Archived"), archived, { archived = it }, Modifier.weight(1f))
        MemberPicker()
      }
    }
    if (!desk.loaded) { item { Loading() }; return@Page }
    if (!archived) item {
      val inv = desk.openInvoices.filter { desk.inScope(it) }
      FigureGrid(wide && app.nav.page == null, listOf(
        { m -> Figure("Clients", desk.activeClients.count { desk.inScope(it) }.toString(), m) },
        { m -> Figure("Ready to invoice", desk.money(desk.activeProjects.filter { desk.inScope(it) }.sumOf { desk.unbilledValue(it) }), m, dot = p.yellow) },
        { m -> Figure("Outstanding", desk.money(inv.filter { desk.status(it) in setOf("sent", "overdue") }.sumOf { it.total }), m, dot = p.blue) },
        { m -> Figure("Paid", desk.money(inv.filter { it.status == "paid" }.sumOf { it.total }), m, dot = p.green) },
      ))
    }
    if (shown.isEmpty() && archived) item { EmptyState(R.drawable.ic_archive, "Nothing archived", "Clients you archive wait here with their projects and invoices.") }
    if (shown.isEmpty() && !archived && desk.scoped && all.isNotEmpty()) item { MemberEmpty("clients") }
    else if (shown.isEmpty() && !archived) item {
      EmptyState(R.drawable.ic_users, "No clients yet", "A client is who you bill: their name, contact and address go on every invoice.",
        if (desk.readOnly) null else "New client") { editing = desk.newClient() }
    }
    cards(shown.size, key = { shown[it].id }) { i -> ClientCard(shown[i], shown[i].id == open) { editing = it } }
    if (!archived) cards(1, key = { NO_CLIENT }) { NoClientCard(open == NO_CLIENT) }
  }
  editing?.let { ClientEditor(it) { editing = null } }
}

const val NO_CLIENT = "__none"

@Composable
private fun ClientCard(c: ClientRow, selected: Boolean, edit: (ClientRow) -> Unit) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val m = desk.moneyOf(c.id)
  CardBox(onClick = { app.nav.push(Screen.Client(c.id)) }, border = if (selected) p.ink else p.line, menu = clientMenu(c, edit)) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      Mark(c.name, c.logo, 40.dp)
      Spacer(Modifier.width(12.dp))
      Column(Modifier.weight(1f)) {
        Text(c.name, style = Type.item, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(listOf(c.contact, c.email).filter { it.isNotEmpty() }.joinToString(" · ").ifEmpty { "${m.projects} " + if (m.projects == 1) "project" else "projects" },
          style = Type.support, color = p.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
      }
    }
    Spacer(Modifier.height(12.dp))
    MoneyBar(m.unbilled, m.outstanding, m.paid)
    Spacer(Modifier.height(8.dp))
    Row {
      Text("Unbilled " + desk.money(m.unbilled), style = Type.support, color = p.muted, modifier = Modifier.weight(1f))
      Text("Owed " + desk.money(m.outstanding), style = Type.support, color = p.muted)
    }
  }
}

/* Unbilled, outstanding and paid, as one bar of three fills. */
@Composable
private fun MoneyBar(unbilled: Double, outstanding: Double, paid: Double) {
  val p = paper
  val total = unbilled + outstanding + paid
  Row(Modifier.fillMaxWidth().height(8.dp).clip(Corner.pill).background(p.sunk)) {
    if (total > 0) {
      if (paid > 0) Box(Modifier.weight((paid / total).toFloat()).height(8.dp).background(p.green))
      if (outstanding > 0) Box(Modifier.weight((outstanding / total).toFloat()).height(8.dp).background(p.blue))
      if (unbilled > 0) Box(Modifier.weight((unbilled / total).toFloat()).height(8.dp).background(p.yellow))
    }
  }
}

@Composable
private fun NoClientCard(selected: Boolean) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val n = desk.liveProjects.count { it.clientId == null && desk.inScope(it) }
  CardBox(onClick = { app.nav.push(Screen.Client(NO_CLIENT)) }, color = p.page, border = if (selected) p.ink else p.line) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      Mark("–", null, 40.dp)
      Spacer(Modifier.width(12.dp))
      Column(Modifier.weight(1f)) {
        Text("No client", style = Type.item, color = p.ink)
        Text(if (n == 1) "1 project without a client" else "$n projects without a client", style = Type.support, color = p.muted)
      }
    }
  }
}

@Composable
private fun clientMenu(c: ClientRow, edit: (ClientRow) -> Unit): List<MenuItem> {
  val app = LocalApp.current
  val desk = app.desk
  if (desk.readOnly) return listOf(MenuItem("Open", R.drawable.ic_arrow_right) { app.nav.push(Screen.Client(c.id)) })
  return listOf(
    MenuItem("Open", R.drawable.ic_arrow_right) { app.nav.push(Screen.Client(c.id)) },
    MenuItem("Edit", R.drawable.ic_pencil) { edit(c) },
    MenuItem(if (c.isArchived) "Put back from archive" else "Archive", R.drawable.ic_archive) {
      desk.setClientArchived(c.id, !c.isArchived)
      app.say(if (c.isArchived) "Back in your clients" else "Archived, with its projects and invoices")
    },
  )
}

/* A client's page: their details, figures, projects and invoices. */
@Composable
fun ClientScreen(id: String) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val wide = LocalWide.current
  var editing by rememberSaveable(stateSaver = Saved.client(desk)) { mutableStateOf<ClientRow?>(null) }
  val none = id == NO_CLIENT
  val c = if (none) null else desk.client(id)
  if (!none && c == null) {
    Page("Client", back = true) { item { if (desk.loaded) EmptyState(R.drawable.ic_users, "This client is gone", "It may have been moved to the trash on another device.") else Loading() } }
    return
  }
  val cid = c?.id
  val projects: List<ProjectRow> = desk.liveProjects.filter { it.clientId == cid && desk.inScope(it) }.sortedBy { it.name.lowercase() }
  val invoices = desk.liveInvoices.filter { it.clientId == cid && desk.inScope(it) }
  val m = desk.moneyOf(cid)
  Page(
    title = c?.name ?: "No client",
    subtitle = if (none) "Projects without a client" else listOf(c!!.contact, c.email).filter { it.isNotEmpty() }.joinToString(" · ").ifEmpty { null },
    back = true,
    actions = { if (c != null) MoreButton(clientMenu(c) { editing = it }) },
  ) {
    if (c?.isArchived == true) item { com.airlystudio.involets.ui.Banner("This client is archived, with its projects and invoices. They still count in Reports.", icon = R.drawable.ic_archive, tone = p.sunk) }
    if (c != null && listOf(c.address, c.phone, c.website).any { !it.isNullOrEmpty() }) item {
      CardBox {
        Row(verticalAlignment = Alignment.Top) {
          Mark(c.name, c.logo, 48.dp, shape = Corner.inner)
          Spacer(Modifier.width(14.dp))
          Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (c.address.isNotEmpty()) Text(c.address, style = Type.body, color = p.ink)
            c.phone?.let { Text(it, style = Type.body, color = p.muted) }
            c.website?.let { Text(it, style = Type.body, color = p.muted) }
            c.currency?.let { Text("Bills in $it", style = Type.support, color = p.muted) }
          }
        }
      }
    }
    item {
      FigureGrid(wide && app.nav.page == null, listOf(
        { mod -> Figure("Ready to invoice", desk.money(m.unbilled), mod, dot = p.yellow) },
        { mod -> Figure("Outstanding", desk.money(m.outstanding), mod, dot = p.blue) },
        { mod -> Figure("Paid", desk.money(m.paid), mod, dot = p.green) },
        { mod -> Figure("Projects", m.projects.toString(), mod) },
      ))
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Text("Projects", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        if (projects.isEmpty()) Text("No projects.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        projects.forEachIndexed { i, pr ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(pr.name, sub = modelLabel(pr.model) + if (desk.isArchived(pr)) " · Archived" else "",
            leading = { Dot(tintEdge(pr.tint), 12.dp) },
            trailing = { BillingTag(desk, pr) },
            onClick = { app.nav.push(Screen.Project(pr.id), Screen.Top.Projects) })
        }
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Text("Invoices", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        if (invoices.isEmpty()) Text("No invoices.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        invoices.forEachIndexed { i, inv ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(inv.id, sub = inv.project + " · " + Clock.short(inv.issued), onClick = { app.nav.push(Screen.Invoice(inv.id), Screen.Top.Invoices) },
            trailing = { StatusBadge(desk.status(inv)); Spacer(Modifier.width(10.dp)); Text(desk.money(inv.total, inv.currency), style = Type.item, color = p.ink) })
        }
      }
    }
  }
  editing?.let { ClientEditor(it) { editing = null } }
}

/* New or edit: name, contact, address, phone, website, currency, logo; and
   Delete, for a client that exists, behind a question. */
@Composable
fun ClientEditor(start: ClientRow, close: () -> Unit) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val isNew = desk.client(start.id) == null
  var c by rememberSaveable(stateSaver = Saved.clientDraft(desk, start)) { mutableStateOf(start) }
  var asking by rememberSaveable { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
    uri ?: return@rememberLauncherForActivityResult
    scope.launch { Pictures.square(context, uri)?.let { c = c.copy(logo = it) } ?: run { error = "That picture would not open. Choose another." } }
  }
  AlertDialog(
    onDismissRequest = close,
    shape = Corner.sheet,
    containerColor = p.card,
    title = { Text(if (isNew) "New client" else "Edit client", style = Type.section, color = p.ink) },
    text = {
      Column(Modifier.saveKeys().verticalScroll(rememberScrollState()).widthIn(max = 520.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
          Mark(c.name.ifEmpty { "?" }, c.logo, 56.dp, shape = Corner.inner)
          Spacer(Modifier.width(12.dp))
          PillButton(if (c.logo == null) "Add a logo" else "Change logo", { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, icon = R.drawable.ic_image)
          if (c.logo != null) PillButton("Remove", { c = c.copy(logo = null) }, style = PillStyle.Quiet)
        }
        PaperField(c.name, { c = c.copy(name = it) }, "Name", placeholder = "Northgate Labs")
        PaperField(c.contact, { c = c.copy(contact = it) }, "Contact person")
        PaperField(c.email, { c = c.copy(email = it) }, "Email", keyboard = KeyboardType.Email)
        PaperField(c.phone ?: "", { c = c.copy(phone = it) }, "Phone", keyboard = KeyboardType.Phone)
        PaperField(c.website ?: "", { c = c.copy(website = it) }, "Website", keyboard = KeyboardType.Uri)
        PaperField(c.address, { c = c.copy(address = it) }, "Address", singleLine = false, minLines = 3)
        CurrencyField(c.currency ?: desk.business.code) { c = c.copy(currency = it) }
        Note(error)
        if (!isNew) PillButton("Delete client", { asking = true }, style = PillStyle.Quiet, icon = R.drawable.ic_trash_2)
      }
    },
    confirmButton = {
      PillButton(if (isNew) "Create" else "Save", {
        val row = desk.saveClient(c.copy(name = c.name.trim()))
        app.say(if (isNew) "Client created" else "Saved")
        close()
        if (isNew) app.nav.push(Screen.Client(row.id), Screen.Top.Clients)
      }, style = PillStyle.Primary, enabled = c.name.isNotBlank() && !desk.readOnly, saveKey = true)
    },
    dismissButton = { PillButton("Cancel", close, style = PillStyle.Quiet) },
  )
  if (asking) ConfirmDialog("Move ${start.name} to the trash?", "Their projects go with them, with their time and invoices. You can put them back from the Trash.",
    "Move to trash", onConfirm = {
      desk.deleteClient(start); close(); app.nav.open(Screen.Top.Clients)
      app.say("Moved to the trash", "Undo") { desk.trash.firstOrNull()?.let(desk::restore) }
    }, onDismiss = { asking = false })
}

/* A currency, by its ISO 4217 code, from the list the desk offers. */
@Composable
fun CurrencyField(code: String, onPick: (String) -> Unit) {
  var open by remember { mutableStateOf(false) }
  Box {
    PillButton("Currency: $code", { open = true }, Modifier.fillMaxWidth(), icon = R.drawable.ic_circle_dollar_sign)
    androidx.compose.material3.DropdownMenu(open, { open = false }, Modifier.height(360.dp)) {
      for (k in CurrencyCodes.common) androidx.compose.material3.DropdownMenuItem(text = { Text(k, style = Type.body) }, onClick = { onPick(k); open = false })
    }
  }
}

