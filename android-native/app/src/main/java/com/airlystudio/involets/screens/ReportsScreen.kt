package com.airlystudio.involets.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.TrashRow
import com.airlystudio.involets.data.bool
import com.airlystudio.involets.data.get
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.AppIcon
import com.airlystudio.involets.ui.AppTile
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.ChipRow
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Dot
import com.airlystudio.involets.ui.EmptyState
import com.airlystudio.involets.ui.Figure
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Loading
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import java.time.LocalDate
import java.time.temporal.IsoFields

/* Reports: a week, a month, a quarter or a year; tracked time and what it is
 * worth, what was invoiced and what was paid, bars across the period, and the
 * split by project or by client. Archived work still counts here, as on the
 * desk. In a company with a member picked, invoices are the company's and are
 * left out; the screen says so. */
@Composable
fun ReportsScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val wide = LocalWide.current
  var period by remember { mutableStateOf("month") }
  var anchor by remember { mutableStateOf(LocalDate.parse(app.timer.today)) }
  var split by remember { mutableStateOf("project") }
  val (from, to) = when (period) {
    "week" -> anchor.with(java.time.DayOfWeek.MONDAY).let { it to it.plusDays(6) }
    "quarter" -> anchor.withMonth(((anchor.monthValue - 1) / 3) * 3 + 1).withDayOfMonth(1).let { it to it.plusMonths(3).minusDays(1) }
    "year" -> anchor.withDayOfYear(1).let { it to it.plusYears(1).minusDays(1) }
    else -> anchor.withDayOfMonth(1).let { it to it.plusMonths(1).minusDays(1) }
  }
  fun inPeriod(iso: String?) = Clock.date(iso)?.let { !it.isBefore(from) && !it.isAfter(to) } ?: false
  val title = when (period) {
    "week" -> "Week of " + Clock.long(from.toString())
    "quarter" -> "Q${from.get(IsoFields.QUARTER_OF_YEAR)} ${from.year}"
    "year" -> from.year.toString()
    else -> Clock.text(from.toString(), "MMMM yyyy")
  }
  val entries = desk.scopedEntries().filter { inPeriod(it.date) }
  val minutes = entries.sumOf { it.minutes }
  val worth = entries.sumOf { e -> desk.project(e.projectId)?.takeIf { it.model == "hourly" && e.billable }?.let { e.minutes / 60 * it.rate } ?: 0.0 }
  val showMoney = !desk.scoped
  val invoiced = desk.liveInvoices.filter { inPeriod(it.issued) }.sumOf { it.subtotal }
  val paid = desk.liveInvoices.filter { it.status == "paid" && it.paidAt?.let { at -> inPeriod(Clock.localDay(at)) } == true }.sumOf { it.total }

  /* the bars: days for a week or a month, weeks for a quarter, months for a year */
  val buckets: List<Pair<String, (String) -> Boolean>> = when (period) {
    "week", "month" -> generateSequence(from) { it.plusDays(1) }.takeWhile { !it.isAfter(to) }.map { d ->
      (if (period == "week") Clock.text(d.toString(), "EEE") else d.dayOfMonth.toString()) to { s: String -> s == d.toString() }
    }.toList()
    "quarter" -> generateSequence(from.with(java.time.DayOfWeek.MONDAY)) { it.plusWeeks(1) }.takeWhile { !it.isAfter(to) }.map { w ->
      Clock.text(w.toString(), "d MMM") to { s: String -> Clock.date(s)?.let { !it.isBefore(w) && it.isBefore(w.plusWeeks(1)) } ?: false }
    }.toList()
    else -> (1..12).map { m -> Clock.text(from.withMonth(m).toString(), "MMM") to { s: String -> Clock.date(s)?.monthValue == m } }
  }
  val bars = buckets.map { (label, hit) -> label to entries.filter { hit(it.date) }.sumOf { it.minutes } }
  val most = maxOf(60.0, bars.maxOfOrNull { it.second } ?: 0.0)

  val groups = entries.groupBy { e -> if (split == "project") e.projectId ?: "" else desk.project(e.projectId)?.clientId ?: "" }
    .map { (k, list) -> k to list.sumOf { it.minutes } }.sortedByDescending { it.second }

  Page("Reports", subtitle = title, actions = { MemberPicker() }) {
    item {
      Row(verticalAlignment = Alignment.CenterVertically) {
        ChipRow(listOf("week" to "Week", "month" to "Month", "quarter" to "Quarter", "year" to "Year"), period, { period = it }, Modifier.weight(1f))
        IconButton(onClick = { anchor = shift(anchor, period, -1) }, modifier = Modifier.semantics { contentDescription = "Earlier" }) { Glyph(R.drawable.ic_chevron_left) }
        IconButton(onClick = { anchor = shift(anchor, period, 1) }, modifier = Modifier.semantics { contentDescription = "Later" }) { Glyph(R.drawable.ic_chevron_right) }
      }
    }
    if (!desk.loaded) { item { Loading() }; return@Page }
    item {
      FigureGrid(wide, buildList {
        add { m -> Figure("Tracked", duration(minutes), m, sub = "${entries.size} entries") }
        add { m -> Figure("Worth", desk.money(worth), m, dot = p.yellow, sub = "billable hours at their rates") }
        if (showMoney) {
          add { m -> Figure("Invoiced", desk.money(invoiced), m, dot = p.blue) }
          add { m -> Figure("Paid", desk.money(paid), m, dot = p.green) }
        }
      })
    }
    if (!showMoney) item { com.airlystudio.involets.ui.Banner("Invoices belong to the company, so they are left out while one member is picked.", icon = R.drawable.ic_users, tone = p.sunk) }
    item {
      CardBox {
        Text("Time", style = Type.section, color = p.ink)
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth().height(140.dp), horizontalArrangement = Arrangement.spacedBy(if (bars.size > 20) 2.dp else 6.dp), verticalAlignment = Alignment.Bottom) {
          for ((label, m) in bars) {
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
              Box(Modifier.fillMaxWidth().height((110 * (m / most)).dp.coerceAtLeast(2.dp)).clip(Corner.small).background(if (m > 0) p.green else p.sunk)
                .semantics { contentDescription = "$label: " + duration(m) })
              Spacer(Modifier.height(4.dp))
              if (bars.size <= 14 || bars.indexOfFirst { it.first == label } % 5 == 0) Text(label, style = Type.micro, color = p.muted, maxLines = 1)
            }
          }
        }
      }
    }
    item {
      CardBox(padding = PaddingValues(8.dp)) {
        Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
          Text("By " + split, style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
          ChipRow(listOf("project" to "Project", "client" to "Client"), split, { split = it })
        }
        if (groups.isEmpty()) Text("No time in this period.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        groups.forEachIndexed { i, (key, m) ->
          if (i > 0) HorizontalDivider(color = p.line)
          val pr = desk.project(key)
          val name = if (split == "project") pr?.name ?: "No project" else desk.clientName(key).ifEmpty { "No client" }
          Column(Modifier.padding(horizontal = 8.dp, vertical = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
              if (split == "project") { Dot(tintEdge(pr?.tint), 10.dp); Spacer(Modifier.width(8.dp)) }
              Text(name, style = Type.item, color = p.ink, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
              Text(duration(m) + "  ·  " + (if (minutes > 0) "${Math.round(100 * m / minutes)}%" else ""), style = Type.body, color = p.muted)
            }
            Spacer(Modifier.height(6.dp))
            Box(Modifier.fillMaxWidth().height(6.dp).clip(Corner.pill).background(p.sunk)) {
              Box(Modifier.fillMaxWidth((m / minutes.coerceAtLeast(1.0)).toFloat()).height(6.dp).clip(Corner.pill).background(if (split == "project") tintEdge(pr?.tint) else p.blue))
            }
          }
        }
      }
    }
  }
}

private fun shift(d: LocalDate, period: String, n: Long): LocalDate = when (period) {
  "week" -> d.plusWeeks(n); "quarter" -> d.plusMonths(3 * n); "year" -> d.plusYears(n); else -> d.plusMonths(n)
}

/* The trash: what was deleted, newest first; put back, or deleted for good. */
@Composable
fun TrashScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  var purging by remember { mutableStateOf<TrashRow?>(null) }
  var emptying by remember { mutableStateOf(false) }
  val items = desk.trash.sortedByDescending { it.removedAt }
  Page("Trash", subtitle = if (desk.loaded) "${items.size} " + if (items.size == 1) "item" else "items" else null,
    actions = { if (items.isNotEmpty() && !desk.readOnly) PillButton("Empty", { emptying = true }, style = PillStyle.Quiet, icon = R.drawable.ic_trash_2) }) {
    if (!desk.loaded) { item { Loading() }; return@Page }
    if (items.isEmpty()) item { EmptyState(R.drawable.ic_trash_2, "The trash is empty", "Projects, clients and invoices you delete wait here until you put them back or empty it.") }
    item {
      if (items.isNotEmpty()) CardBox(padding = PaddingValues(6.dp)) {
        items.forEachIndexed { i, t ->
          if (i > 0) HorizontalDivider(color = p.line)
          val kind = when (t.kind) { "client" -> "Client"; "invoice" -> if (t.payload["rolledBack"].bool == true) "Invoice, rolled back" else "Invoice"; else -> "Project" }
          ListRow(
            title = t.name,
            sub = kind + " · deleted " + Clock.short(Clock.localDay(t.removedAt)),
            leading = { Glyph(when (t.kind) { "client" -> R.drawable.ic_users; "invoice" -> R.drawable.ic_receipt_text; else -> R.drawable.ic_folder }, tint = p.muted) },
            menu = if (desk.readOnly) emptyList() else listOf(
              MenuItem("Put back", R.drawable.ic_archive_restore) { desk.restore(t); app.say("Put back") },
              MenuItem("Delete for good", R.drawable.ic_trash_2, danger = true) { purging = t },
            ),
            trailing = { if (!desk.readOnly) PillButton("Put back", { desk.restore(t); app.say("Put back") }, style = PillStyle.Quiet) },
          )
        }
      }
    }
  }
  purging?.let { t -> ConfirmDialog("Delete ${t.name} for good?", "This cannot be undone from here." + if (t.kind != "invoice") " Its time goes with it." else "",
    "Delete for good", onConfirm = { desk.purge(t) }, onDismiss = { purging = null }) }
  if (emptying) ConfirmDialog("Empty the trash?", "Everything in it is deleted for good, with the time of the projects in it. This cannot be undone from here.",
    "Empty the trash", onConfirm = { desk.emptyTrash(); app.say("Trash emptied") }, onDismiss = { emptying = false })
}

/* More, on a phone: the apps the bar has no room for, as the desk's tiles, and
   what stays on the desk. */
@Composable
fun MoreScreen() {
  val app = LocalApp.current
  val p = paper
  val apps = listOf(Screen.Top.Clients, Screen.Top.Reports, Screen.Top.Trash, Screen.Top.Account, Screen.Top.Settings)
  val desk = listOf(Triple(AppIcon.Brand, "Brand", "/app?app=brand"), Triple(AppIcon.Support, "Support", "/app?app=support"),
    Triple(AppIcon.Store, "App Store", "/app?store"), Triple(AppIcon.Search, "Search", "/app?app=search"))
  Page("More") {
    item {
      LazyVerticalGrid(GridCells.Adaptive(96.dp), Modifier.fillMaxWidth().height(250.dp), userScrollEnabled = false,
        verticalArrangement = Arrangement.spacedBy(16.dp)) {
        items(apps.size) { i ->
          val t = apps[i]
          Tile(t.icon, t.label) { app.nav.open(t) }
        }
      }
    }
    item { Text("On the desk", style = Type.section, color = p.ink) }
    item { Text("Brand, Support, the App Store and Search open the desk in your browser.", style = Type.body, color = p.muted) }
    item {
      LazyVerticalGrid(GridCells.Adaptive(96.dp), Modifier.fillMaxWidth().height(130.dp), userScrollEnabled = false) {
        items(desk.size) { i -> val (icon, label, path) = desk[i]; Tile(icon, label) { app.openDesk(path) } }
      }
    }
  }
}

@Composable
private fun Tile(icon: AppIcon, label: String, onClick: () -> Unit) {
  val p = paper
  Column(Modifier.clip(Corner.card).clickable(onClick = onClick).padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
    AppTile(icon, 56.dp)
    Spacer(Modifier.height(8.dp))
    Text(label, style = Type.micro, color = p.ink, maxLines = 1)
  }
}

