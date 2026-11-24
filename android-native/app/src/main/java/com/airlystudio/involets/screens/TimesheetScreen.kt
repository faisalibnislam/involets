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
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.EntryRow
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.LocalWide
import com.airlystudio.involets.shell.Page
import com.airlystudio.involets.timer.TimerCard
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.Tip
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Dot
import com.airlystudio.involets.ui.EmptyState
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.ListRow
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.Tag
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch

/* The Timesheet: a week, a day of it, and that day's time, with Start on each
 * entry (picking it up again) and the editor on a tap. Your own time: in a
 * company's space it is the timer's view, as on the iPhone. On a wide window
 * the week sits beside the day. */
@Composable
fun TimesheetScreen() {
  val app = LocalApp.current
  val desk = app.desk
  val wide = LocalWide.current
  var day by rememberSaveable { mutableStateOf(app.timer.today) }
  val monday = Clock.monday(day)
  val days = (0L..6L).map { Clock.shift(monday, it) }
  val mine = desk.myEntries
  val entries = mine.filter { it.date == day }.sortedBy { it.startTime }

  Page(
    title = "Timesheet",
    subtitle = "Week of " + Clock.long(monday),
    maxWidth = 1100.dp,
    actions = { PillButton("Add time", { app.entry = EntryDraft(day = day) }, icon = R.drawable.ic_plus, enabled = !desk.readOnly) },
  ) {
    if (wide) {
      item {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.Top) {
          Column(Modifier.weight(0.42f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            TimerCard()
            Week(days, day, mine, onPick = { day = it }, onShift = { day = Clock.shift(day, it * 7L) })
          }
          Column(Modifier.weight(0.58f)) { DayCard(day, entries) }
        }
      }
    } else {
      item { TimerCard() }
      item { Week(days, day, mine, onPick = { day = it }, onShift = { day = Clock.shift(day, it * 7L) }) }
      item { DayCard(day, entries) }
    }
  }
}

@Composable
private fun Week(days: List<String>, day: String, mine: List<EntryRow>, onPick: (String) -> Unit, onShift: (Int) -> Unit) {
  val p = paper
  val today = LocalApp.current.timer.today
  val total = days.sumOf { d -> mine.filter { it.date == d }.sumOf { it.mins } }
  CardBox(padding = PaddingValues(12.dp)) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      Tip("Previous week") { IconButton(onClick = { onShift(-1) }, modifier = Modifier.semantics { contentDescription = "Previous week" }) { Glyph(R.drawable.ic_chevron_left) } }
      Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(duration(total.toDouble()), style = Type.figureS, color = p.ink)
        Text("this week", style = Type.support, color = p.muted)
      }
      Tip("Next week") { IconButton(onClick = { onShift(1) }, modifier = Modifier.semantics { contentDescription = "Next week" }) { Glyph(R.drawable.ic_chevron_right) } }
    }
    Spacer(Modifier.height(8.dp))
    val most = maxOf(60, days.maxOf { d -> mine.filter { it.date == d }.sumOf { it.mins } })
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
      for (d in days) {
        val m = mine.filter { it.date == d }.sumOf { it.mins }
        val on = d == day
        Column(
          Modifier.weight(1f).clip(Corner.inner).background(if (on) p.blue else p.page).clickable { onPick(d) }
            .padding(vertical = 8.dp).semantics { selected = on; contentDescription = Clock.day(d) + ", " + duration(m.toDouble()) },
          horizontalAlignment = Alignment.CenterHorizontally,
        ) {
          Text(Clock.text(d, "EEE"), style = Type.micro, color = if (on) androidx.compose.ui.graphics.Color.Black else p.muted)
          Text(Clock.text(d, "d"), style = Type.item, color = if (on) androidx.compose.ui.graphics.Color.Black else p.ink)
          Spacer(Modifier.height(6.dp))
          Box(Modifier.width(6.dp).height(36.dp).clip(Corner.pill).background(p.sunk), contentAlignment = Alignment.BottomCenter) {
            Box(Modifier.width(6.dp).height((36f * m / most).dp).clip(Corner.pill).background(if (on) androidx.compose.ui.graphics.Color.Black else p.green))
          }
          Spacer(Modifier.height(4.dp))
          Text(if (m == 0) "–" else hhmm(m), style = Type.micro, color = if (on) androidx.compose.ui.graphics.Color.Black else p.muted)
          if (d == today) Dot(if (on) androidx.compose.ui.graphics.Color.Black else p.ink, 4.dp)
        }
      }
    }
  }
}

@Composable
private fun DayCard(day: String, entries: List<EntryRow>) {
  val app = LocalApp.current
  val desk = app.desk
  val timer = app.timer
  val p = paper
  val scope = rememberCoroutineScope()
  CardBox(padding = PaddingValues(8.dp)) {
    Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
      Text(Clock.day(day), style = Type.section, color = p.ink, modifier = Modifier.weight(1f))
      Text(hhmm(entries.sumOf { it.mins }), style = Type.item, color = p.ink)
    }
    if (entries.isEmpty()) {
      EmptyState(R.drawable.ic_clock, "No time on this day", "Start the timer, or add time you already worked.",
        if (desk.readOnly) null else "Add time") { app.entry = EntryDraft(day = day) }
    }
    entries.forEachIndexed { i, e ->
      if (i > 0) HorizontalDivider(color = p.line)
      val pr = desk.project(e.projectId)
      val runningHere = timer.running?.entryID == e.id
      val edit = { app.entry = EntryDraft(e.id, e.projectId, e.description, e.mins, e.billable, e.date) }
      ListRow(
        title = e.description.ifEmpty { pr?.name ?: "Untitled" },
        sub = listOfNotNull(pr?.name?.takeIf { e.description.isNotEmpty() }, desk.clientName(pr?.clientId).takeIf { it.isNotEmpty() },
          e.startTime.takeIf { it.isNotEmpty() }).joinToString(" · "),
        leading = { Dot(tintEdge(pr?.tint), 10.dp) },
        onClick = edit,
        menu = listOf(
          MenuItem("Edit", R.drawable.ic_pencil) { edit() },
          MenuItem(if (e.billable) "Mark not billable" else "Mark billable", R.drawable.ic_circle_dollar_sign, enabled = !e.billed && !desk.readOnly) {
            desk.setBillable(e.id, !e.billable)
          },
          MenuItem("Start again", R.drawable.ic_play, enabled = pr?.tracksTime == true && !runningHere && !desk.readOnly) {
            scope.launch { timer.start(e.projectId, e.description, if (e.date == timer.today) e.id else null); desk.load() }
          },
        ),
        trailing = {
          if (e.billed) Tag("Billed", p.greenSoft) else if (!e.billable) Tag("Not billable")
          Spacer(Modifier.width(8.dp))
          Text(if (runningHere) hhmm(timer.runningMinutes) else hhmm(e.mins), style = Type.item, color = p.ink)
          if (pr?.tracksTime == true && !desk.readOnly) {
            Tip(if (runningHere) "Stop" else "Start again") {
              IconButton(onClick = {
                scope.launch { if (runningHere) timer.stop() else timer.start(e.projectId, e.description, if (e.date == timer.today) e.id else null); desk.load() }
              }, modifier = Modifier.semantics { contentDescription = if (runningHere) "Stop" else "Start again" }) {
                Glyph(if (runningHere) R.drawable.ic_square else R.drawable.ic_play, size = 17.dp)
              }
            }
          }
        },
      )
    }
  }
}
