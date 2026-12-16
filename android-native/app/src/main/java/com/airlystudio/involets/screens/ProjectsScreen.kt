package com.airlystudio.involets.screens

import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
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
import com.airlystudio.involets.shell.rememberWorkScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation3.ui.LocalNavAnimatedContentScope
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.Money
import com.airlystudio.involets.data.ProjectRow
import com.airlystudio.involets.data.Tint
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.data.jnum
import com.airlystudio.involets.data.jobj
import com.airlystudio.involets.data.jstr
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalShared
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.NewThing
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.Avatar
import com.airlystudio.involets.ui.Saved
import com.airlystudio.involets.ui.saveKeys
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.ChipRow
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.EmptyState
import com.airlystudio.involets.ui.Figure
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Loading
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.MenuLine
import com.airlystudio.involets.ui.MoreButton
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.StatusBadge
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch
import java.time.ZoneId

/* A project's name, carried from its card to its page (a shared element). */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun Modifier.sharedKey(key: String): Modifier {
  val shared = LocalShared.current ?: return this
  val anim = LocalNavAnimatedContentScope.current
  return with(shared) { this@sharedKey.sharedBounds(rememberSharedContentState(key), animatedVisibilityScope = anim) }
}

/* Projects: cards in the project's folder colour, active or archived, with
 * the member picker in a company's space; a project's page beside the list on
 * a wide window. */
@Composable
fun ProjectsScreen() {
  val app = LocalApp.current
  val desk = app.desk
  var archived by rememberSaveable { mutableStateOf(false) }
  var editing by rememberSaveable(stateSaver = Saved.project) { mutableStateOf<ProjectRow?>(null) }
  LaunchedEffect(NewThing.asked) { if (NewThing.asked == Screen.Top.Projects) { NewThing.asked = null; if (!desk.readOnly) editing = desk.newProject() } }
  val all = desk.liveProjects.filter { desk.isArchived(it) == archived }
  val shown = all.filter { desk.inScope(it) }.sortedBy { it.name.lowercase() }
  val open = (app.nav.page as? Screen.Project)?.id

  /* the cards flow into as many columns as this pane (not the window) holds */
  Page(
    title = "Projects",
    subtitle = if (desk.loaded) "${shown.size} " + (if (archived) "archived" else "active") else null,
    actions = { PillButton("New", { editing = desk.newProject() }, icon = R.drawable.ic_plus, style = PillStyle.Primary, enabled = !desk.readOnly) },
  ) {
    item {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ChipRow(listOf(false to "Active", true to "Archived"), archived, { archived = it }, Modifier.weight(1f))
        MemberPicker()
      }
    }
    if (!desk.loaded) { item { Loading() }; return@Page }
    if (shown.isEmpty()) {
      item {
        if (desk.scoped && all.isNotEmpty()) MemberEmpty("projects")
        else EmptyState(R.drawable.ic_folder, if (archived) "Nothing archived" else "No projects yet",
          if (archived) "Projects you archive wait here, out of your lists and figures." else "A project holds your time and what you bill for it: by the hour, at a fixed price, or on a schedule.",
          if (archived || desk.readOnly) null else "New project") { editing = desk.newProject() }
      }
    }
    cards(shown.size, key = { shown[it].id }) { i -> val pr = shown[i]; ProjectCard(pr, pr.id == open, Modifier.fillMaxWidth()) { editing = it } }
  }
  editing?.let { ProjectEditor(it) { editing = null } }
}

@Composable
private fun ProjectCard(pr: ProjectRow, selected: Boolean, modifier: Modifier, edit: (ProjectRow) -> Unit) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  CardBox(modifier, onClick = { app.nav.push(Screen.Project(pr.id)) }, color = tintPaper(pr.tint), border = if (selected) p.ink else tintEdge(pr.tint),
    menu = projectMenu(pr, edit)) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      Column(Modifier.weight(1f)) {
        Text(pr.name, style = Type.item.copy(color = androidx.compose.ui.graphics.Color.Black), maxLines = 1, overflow = TextOverflow.Ellipsis,
          modifier = Modifier.sharedKey("project-${pr.id}"))
        Text(desk.clientName(pr.clientId).ifEmpty { "No client" } + " · " + modelLabel(pr.model), style = Type.support,
          color = androidx.compose.ui.graphics.Color.Black.copy(alpha = .72f), maxLines = 1)
      }
      if (desk.inCompany) desk.person(pr.owner)?.let { Avatar(it.avatar, it.avatarPhoto, it.name, 26.dp) }
    }
    Spacer(Modifier.height(12.dp))
    Row(verticalAlignment = Alignment.Bottom) {
      Column(Modifier.weight(1f)) {
        val figure = when (pr.model) {
          "recurring" -> desk.schedule(pr.id)?.let { desk.money(it.amount) + " a " + everyWord(it.every, it.days) } ?: "No schedule yet"
          "fixed" -> desk.money(desk.unbilledValue(pr)) + " to bill"
          else -> desk.money(desk.unbilledValue(pr)) + " unbilled"
        }
        Text(figure, style = Type.figureS.copy(fontSize = androidx.compose.ui.unit.TextUnit(18f, androidx.compose.ui.unit.TextUnitType.Sp)), color = androidx.compose.ui.graphics.Color.Black)
        if (pr.model == "hourly") Text(duration(desk.trackedMinutes(pr)) + " tracked", style = Type.support, color = androidx.compose.ui.graphics.Color.Black.copy(alpha = .72f))
      }
      BillingTag(desk, pr)
    }
  }
}

fun everyWord(every: String, days: Double?) = when (every) { "week" -> "week"; "days" -> "${days?.toInt() ?: 30} days"; else -> "month" }

@Composable
private fun projectMenu(pr: ProjectRow, edit: (ProjectRow) -> Unit): List<MenuItem> {
  val app = LocalApp.current
  val desk = app.desk
  var asking by rememberSaveable { mutableStateOf(false) }
  if (asking) ConfirmDialog("Move ${pr.name} to the trash?", "It leaves your lists and figures with its time and invoices. You can put it back from the Trash.",
    "Move to trash", onConfirm = {
      desk.deleteProject(pr); app.nav.back(); app.say("Moved to the trash", "Undo") { desk.trash.firstOrNull()?.let(desk::restore) }
    }, onDismiss = { asking = false })
  if (desk.readOnly) return listOf(MenuItem("Open", R.drawable.ic_arrow_right) { app.nav.push(Screen.Project(pr.id)) })
  return listOf(
    MenuItem("Open", R.drawable.ic_arrow_right) { app.nav.push(Screen.Project(pr.id)) },
    MenuItem("Edit", R.drawable.ic_pencil) { edit(pr) },
    MenuItem("New invoice", R.drawable.ic_receipt_text, enabled = pr.model != "recurring") { app.nav.push(Screen.NewInvoice(pr.id), Screen.Top.Invoices) },
    MenuItem(if (desk.isArchived(pr)) "Put back from archive" else "Archive", R.drawable.ic_archive) {
      desk.setArchived(pr, !desk.isArchived(pr)); app.say(if (desk.isArchived(pr)) "Archived" else "Back in your projects")
    },
    MenuLine,
    MenuItem("Move to trash", R.drawable.ic_trash_2, danger = true) { asking = true },
  )
}

/* A project's page: its figures, its time, its invoices, and its schedule. */
@Composable
fun ProjectScreen(id: String) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val wide = LocalWide.current
  val pr = desk.project(id)
  var editing by rememberSaveable(stateSaver = Saved.project) { mutableStateOf<ProjectRow?>(null) }
  if (pr == null) {
    Page("Project", back = true) { item { if (desk.loaded) EmptyState(R.drawable.ic_folder, "This project is gone", "It may have been moved to the trash on another device.") else Loading() } }
    return
  }
  val entries = desk.liveEntries.filter { it.projectId == pr.id }.sortedByDescending { it.date }
  val invoices = desk.liveInvoices.filter { it.projectId == pr.id || it.schedule?.project == pr.id }
  Page(
    title = pr.name,
    subtitle = desk.clientName(pr.clientId).ifEmpty { "No client" } + " · " + modelLabel(pr.model) +
      (if (pr.model == "hourly") " · " + desk.money(pr.rate) + " an hour" else ""),
    back = true,
    actions = { MoreButton(projectMenu(pr) { editing = it }) },
  ) {
    item {
      Box(Modifier.fillMaxWidth().height(6.dp).clip(Corner.pill).background(tintEdge(pr.tint)).sharedKey("project-${pr.id}"))
    }
    if (desk.isArchived(pr)) item { com.airlystudio.involets.ui.Banner("This project is archived. It's out of your lists and figures but still counts in Reports.", icon = R.drawable.ic_archive, tone = p.sunk) }
    item {
      FigureGrid(wide && app.nav.page == null, buildList {
        if (pr.model == "hourly") add { m -> Figure("Tracked", duration(desk.trackedMinutes(pr)), m) }
        if (pr.model == "fixed") add { m -> Figure("Price", desk.money(pr.price), m) }
        if (pr.model != "recurring") add { m -> Figure("Unbilled", desk.money(desk.unbilledValue(pr)), m, dot = p.yellow) }
        add { m -> Figure("Billed", desk.money(desk.billedValue(pr)), m, dot = p.green) }
        if (pr.model == "recurring") add { m -> Figure("Invoices", invoices.size.toString(), m) }
      })
    }
    if (pr.model != "recurring" && desk.unbilledValue(pr) > 0 && !desk.readOnly) item {
      PillButton("Invoice " + desk.money(desk.unbilledValue(pr)), { app.nav.push(Screen.NewInvoice(pr.id), Screen.Top.Invoices) },
        style = PillStyle.Primary, icon = R.drawable.ic_receipt_text)
    }
    if (pr.model == "recurring") item { ScheduleCard(pr) }
    if (pr.model == "hourly") item {
      CardBox(padding = PaddingValues(8.dp)) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
          Text("Time", style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
          if (!desk.readOnly) PillButton("Add time", { app.entry = EntryDraft(project = pr.id, day = app.timer.today) }, icon = R.drawable.ic_plus, style = PillStyle.Quiet)
        }
        if (entries.isEmpty()) Text("No time on this project yet.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        entries.take(30).forEachIndexed { i, e ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(e.description.ifEmpty { "Untitled" }, sub = Clock.short(e.date) + if (e.billed) " · Billed" else if (!e.billable) " · Not billable" else "",
            trailing = { Text(hhmm(e.mins), style = Type.item, color = p.ink) },
            onClick = { app.entry = EntryDraft(e.id, e.projectId, e.description, e.mins, e.billable, e.date) })
        }
        if (entries.size > 30) Text("And ${entries.size - 30} more on the Timesheet.", style = Type.support, color = p.muted, modifier = Modifier.padding(8.dp))
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Text("Invoices", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        if (invoices.isEmpty()) Text("No invoices for this project yet.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        invoices.forEachIndexed { i, inv ->
          if (i > 0) HorizontalDivider(color = p.line)
          ListRow(inv.id, sub = Clock.short(inv.issued), onClick = { app.nav.push(Screen.Invoice(inv.id), Screen.Top.Invoices) },
            trailing = { StatusBadge(desk.status(inv)); Spacer(Modifier.width(10.dp)); Text(desk.money(inv.total, inv.currency), style = Type.item, color = p.ink) })
        }
      }
    }
  }
  editing?.let { ProjectEditor(it) { editing = null } }
}

/* A recurring project's schedule (convex/recurring.ts): changed only through
   recurring:*, never by desk:save. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ScheduleCard(pr: ProjectRow) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val scope = rememberWorkScope()
  val s = desk.schedule(pr.id)
  var busy by remember { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  fun run(path: String, done: String) {
    scope.launch { busy = true; error = desk.mutate(path, jobj("project" to jstr(pr.id))); busy = false; if (error == null) app.say(done) }
  }
  CardBox {
    Text("Schedule", style = Type.section, color = p.ink)
    Spacer(Modifier.height(6.dp))
    if (s == null) {
      Text("No schedule yet. Edit the project to set the amount and how often it is invoiced.", style = Type.body, color = p.muted)
      return@CardBox
    }
    Text(desk.money(s.amount) + " every " + everyWord(s.every, s.days) + ", from " + Clock.long(s.start), style = Type.body, color = p.ink)
    Text(when {
      s.done -> "Finished. ${s.made.toInt()} invoices drafted."
      s.paused -> "Paused. We won't draft anything until you resume it."
      else -> "Next draft: " + (Clock.long(s.next).ifEmpty { "soon" }) + ". Each one is a draft you check; nothing is sent to a client."
    }, style = Type.support, color = p.muted)
    if (s.missed.isNotEmpty()) {
      Spacer(Modifier.height(8.dp))
      com.airlystudio.involets.ui.Banner("${s.missed.size} period" + (if (s.missed.size == 1) " was" else "s were") + " passed over while it was paused.",
        icon = R.drawable.ic_repeat, action = if (desk.readOnly) null else "Create the ones I missed", onAction = { run("recurring:createMissed", "Drafted") })
    }
    Note(error)
    if (!desk.readOnly && !s.done) {
      Spacer(Modifier.height(10.dp))
      FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (s.paused) PillButton("Resume", { run("recurring:resume", "Resumed") }, icon = R.drawable.ic_play, busy = busy)
        else PillButton("Pause", { run("recurring:pause", "Paused") }, busy = busy)
        PillButton("Draft the next one now", { run("recurring:createNow", "Drafted") }, icon = R.drawable.ic_receipt_text, enabled = !busy)
        PillButton("Skip the next one", { run("recurring:skip", "Skipped") }, style = PillStyle.Quiet, enabled = !busy)
      }
    }
  }
}

/* New or edit: name, client, colour, how it bills. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProjectEditor(start: ProjectRow, close: () -> Unit) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val scope = rememberWorkScope()
  val isNew = desk.project(start.id) == null
  var name by rememberSaveable { mutableStateOf(start.name) }
  var client by rememberSaveable { mutableStateOf(start.clientId) }
  var tint by rememberSaveable { mutableStateOf(Tint.of(start.tint).id) }
  var model by rememberSaveable { mutableStateOf(start.model) }
  var rate by rememberSaveable { mutableStateOf(if (start.rate > 0) Money.plain(start.rate) else "") }
  var price by rememberSaveable { mutableStateOf(if (start.price > 0) Money.plain(start.price) else "") }
  var owner by rememberSaveable { mutableStateOf(start.owner) }
  val sched = desk.schedule(start.id)
  var amount by rememberSaveable { mutableStateOf(sched?.amount?.let { Money.plain(it) } ?: "") }
  var every by rememberSaveable { mutableStateOf(sched?.every ?: "month") }
  var days by rememberSaveable { mutableStateOf(sched?.days?.toInt()?.toString() ?: "30") }
  var from by rememberSaveable { mutableStateOf(sched?.start ?: app.timer.today) }
  var line by rememberSaveable { mutableStateOf(sched?.line ?: "") }
  var choosingClient by remember { mutableStateOf(false) }
  var choosingOwner by remember { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  var busy by remember { mutableStateOf(false) }

  AlertDialog(
    onDismissRequest = close,
    shape = Corner.sheet,
    containerColor = p.card,
    title = { Text(if (isNew) "New project" else "Edit project", style = Type.section, color = p.ink) },
    text = {
      Column(Modifier.saveKeys().verticalScroll(rememberScrollState()).widthIn(max = 520.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        PaperField(name, { name = it }, "Name", placeholder = "Website refresh")
        Box {
          PillButton(desk.client(client)?.name ?: "No client", { choosingClient = true }, Modifier.fillMaxWidth(), icon = R.drawable.ic_users)
          PaperMenu(choosingClient, { choosingClient = false }, listOf(MenuItem("No client", checked = client == null) { client = null }) +
            desk.activeClients.sortedBy { it.name.lowercase() }.map { c -> MenuItem(c.name, checked = c.id == client) { client = c.id } })
        }
        if (desk.inCompany && desk.people.size > 1) Box {
          PillButton("Owner: " + (desk.person(owner)?.name ?: "Nobody"), { choosingOwner = true }, Modifier.fillMaxWidth(), icon = R.drawable.ic_user)
          PaperMenu(choosingOwner, { choosingOwner = false }, desk.people.map { m -> MenuItem(m.name, checked = m.id == owner) { owner = m.id } })
        }
        Text("Colour", style = Type.support, color = p.muted)
          FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          for (t in Tint.all) {
            Box(Modifier.size(32.dp).clip(CircleShape).background(androidx.compose.ui.graphics.Color(t.paper))
              .border(if (t.id == tint) 2.dp else 1.dp, if (t.id == tint) p.ink else androidx.compose.ui.graphics.Color(t.edge), CircleShape)
              .clickable { tint = t.id }.semantics { contentDescription = t.label })
          }
        }
        Text("How it bills", style = Type.support, color = p.muted)
        ChipRow(listOf("hourly" to "Hourly", "fixed" to "Fixed price", "recurring" to "Recurring"), model, { model = it })
        when (model) {
          "hourly" -> PaperField(rate, { rate = it }, "Rate an hour", keyboard = KeyboardType.Decimal, prefix = Money.symbol(desk.business.code))
          "fixed" -> PaperField(price, { price = it }, "Price", keyboard = KeyboardType.Decimal, prefix = Money.symbol(desk.business.code))
          else -> {
            PaperField(amount, { amount = it }, "Amount each time", keyboard = KeyboardType.Decimal, prefix = Money.symbol(desk.business.code))
            ChipRow(listOf("week" to "Every week", "month" to "Every month", "days" to "Every so many days"), every, { every = it })
            if (every == "days") PaperField(days, { days = it.filter(Char::isDigit) }, "Days", keyboard = KeyboardType.Number)
            PaperField(from, { from = it }, "First invoice (yyyy-mm-dd)", placeholder = app.timer.today)
            PaperField(line, { line = it }, "Line on each invoice", placeholder = "Monthly retainer")
            Text("Each invoice is a draft dated the first day of its period, for you to check. We never send anything to a client.", style = Type.support, color = p.muted)
          }
        }
        Note(error)
      }
    },
    confirmButton = {
      PillButton(if (isNew) "Create" else "Save", {
        scope.launch {
          error = null
          val row = desk.saveProject(start.copy(name = name.trim(), clientId = client, tint = tint, model = model, owner = owner,
            rate = if (model == "hourly") Money.parse(rate) else start.rate, price = if (model == "fixed") Money.parse(price) else start.price))
          if (model == "recurring") {
            busy = true
            desk.flushNow()
            error = desk.mutate("recurring:save", jobj(
              "project" to jstr(row.id), "every" to jstr(every), "days" to if (every == "days") jnum(days.toDoubleOrNull() ?: 30.0) else null,
              "amount" to jnum(Money.parse(amount)), "start" to jstr(from.trim()), "line" to jstr(line.trim().ifEmpty { row.name }),
              "zone" to jstr(ZoneId.systemDefault().id)))
            busy = false
            if (error != null) return@launch
          }
          app.say(if (isNew) "Project created" else "Saved")
          close()
          if (isNew) app.nav.push(Screen.Project(row.id), Screen.Top.Projects)
        }
      }, style = PillStyle.Primary, busy = busy, enabled = name.isNotBlank() && !desk.readOnly && (model != "recurring" || Money.parse(amount) > 0), saveKey = true)
    },
    dismissButton = { PillButton("Cancel", close, style = PillStyle.Quiet) },
  )
}

