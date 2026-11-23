package com.airlystudio.involets.screens

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.timer.TimerCard
import com.airlystudio.involets.ui.Banner
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Dot
import com.airlystudio.involets.ui.Figure
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.Loading
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import java.time.LocalTime

/* Overview, on the wallpaper: today and the timer, what needs you (overdue
 * money, recurring drafts to check), the week and the money, and what you
 * did last. The whole space's figures, deliberately, as on the desk. */
@Composable
fun OverviewScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val wide = LocalWide.current
  val today = app.timer.today
  val monday = Clock.monday(today)
  val week = (0L..6L).map { Clock.shift(monday, it) }
  val weekMinutes = app.timer.snap?.week?.sumOf { it.minutes } ?: week.sumOf { desk.minutesOn(it) }
  val month = today.take(7)
  val paidThisMonth = desk.openInvoices.filter { it.status == "paid" && it.paidAt?.let { at -> Clock.localDay(at).take(7) == month } == true }.sumOf { it.total }
  val hour = LocalTime.now().hour
  val hello = when { hour < 12 -> "Good morning"; hour < 18 -> "Good afternoon"; else -> "Good evening" }

  Page(
    title = hello + (desk.me?.first?.let { ", $it" } ?: ""),
    subtitle = Clock.day(today),
    onWall = true,
    maxWidth = 1100.dp,
  ) {
    item { TimerCard() }
    if (!desk.loaded) { item { Loading() }; return@Page }
    val overdue = desk.overdue
    if (overdue.isNotEmpty()) item {
      Banner(
        if (overdue.size == 1) "${overdue[0].id} is ${desk.daysOverdue(overdue[0])} days overdue: ${desk.money(overdue[0].total, overdue[0].currency)}"
        else "${overdue.size} invoices are overdue: ${desk.money(overdue.sumOf { it.total })}",
        tone = p.redSoft, ink = p.redInk, action = "See", onAction = { app.nav.open(Screen.Top.Invoices) },
      )
    }
    val drafts = desk.waitingDrafts
    if (drafts.isNotEmpty()) item {
      Banner(if (drafts.size == 1) "A recurring invoice is waiting for you to check: ${drafts[0].id}" else "${drafts.size} recurring invoices are waiting for you to check",
        icon = R.drawable.ic_repeat, action = "Check", onAction = { app.nav.open(Screen.Top.Invoices) })
    }
    item {
      FigureGrid(wide, listOf(
        { m -> Figure("This week", duration(weekMinutes.toDouble()), m, sub = "${hhmm(desk.minutesOn(today))} today", onClick = { app.nav.open(Screen.Top.Timesheet) }) },
        { m -> Figure("Paid this month", desk.money(paidThisMonth), m, dot = p.green, onClick = { app.nav.open(Screen.Top.Invoices) }) },
        { m -> Figure("Ready to invoice", desk.money(desk.unbilledTotal), m, dot = p.yellow,
          sub = desk.unbilledProjects.let { if (it == 1) "1 project" else "$it projects" }, onClick = { app.nav.open(Screen.Top.Projects) }) },
        { m -> Figure("Outstanding", desk.money(desk.outstanding), m, dot = if (overdue.isNotEmpty()) p.red else p.blue,
          sub = if (overdue.isNotEmpty()) "${overdue.size} overdue" else null, onClick = { app.nav.open(Screen.Top.Invoices) }) },
      ))
    }
    item {
      val recent = desk.myEntries.filter { it.date.isNotEmpty() }.sortedWith(compareByDescending<com.airlystudio.involets.data.EntryRow> { it.date }.thenByDescending { it.startTime }).take(6)
      CardBox(padding = PaddingValues(8.dp)) {
        Text("Recent time", style = Type.section, color = p.ink, modifier = Modifier.padding(8.dp))
        if (recent.isEmpty()) Text("Time you track shows here.", style = Type.body, color = p.muted, modifier = Modifier.padding(8.dp))
        recent.forEachIndexed { i, e ->
          if (i > 0) HorizontalDivider(color = p.line)
          val pr = desk.project(e.projectId)
          ListRow(
            title = e.description.ifEmpty { pr?.name ?: "Untitled" },
            sub = listOfNotNull(pr?.name?.takeIf { e.description.isNotEmpty() }, Clock.short(e.date)).joinToString(" · "),
            leading = { Dot(tintEdge(pr?.tint), 10.dp) },
            trailing = { Text(if (app.timer.running?.entryID == e.id) hhmm(app.timer.runningMinutes) else hhmm(e.mins), style = Type.item, color = p.ink) },
            onClick = { app.entry = EntryDraft(e.id, e.projectId, e.description, e.mins, e.billable, e.date) },
          )
        }
      }
    }
  }
}

