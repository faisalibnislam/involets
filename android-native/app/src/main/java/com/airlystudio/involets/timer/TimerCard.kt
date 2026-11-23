package com.airlystudio.involets.timer

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.clockText
import com.airlystudio.involets.ui.CardBox
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch

/* The timer: running (its project, its clock, Stop) or not (today's total,
   Start on a project, Add time). The same card on Overview and Timesheet. */
@Composable
fun TimerCard(modifier: Modifier = Modifier) {
  val app = LocalApp.current
  val timer = app.timer
  val desk = app.desk
  val p = paper
  val scope = rememberCoroutineScope()
  var choosing by remember { mutableStateOf(false) }
  val run = timer.running
  val snap = timer.snap
  CardBox(modifier) {
    if (run != null) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(10.dp).clip(CircleShape).background(p.blue))
        Spacer(Modifier.width(8.dp))
        Text("Tracking", style = Type.support, color = p.muted)
      }
      Spacer(Modifier.size(6.dp))
      Text(clockText(timer.runningSeconds), style = Type.timer, color = p.ink)
      Text(run.project + (run.client.takeIf { it.isNotEmpty() }?.let { " · $it" } ?: ""), style = Type.item, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
      if (run.description.isNotEmpty()) Text(run.description, style = Type.body, color = p.muted, maxLines = 2)
      Spacer(Modifier.size(12.dp))
      Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        PillButton("Stop", { scope.launch { timer.stop(); desk.load() } }, style = PillStyle.Primary, icon = R.drawable.ic_square, busy = timer.busy)
        PillButton("Add time", { app.entry = EntryDraft(day = timer.today) }, icon = R.drawable.ic_plus)
      }
    } else {
      Text("Today", style = Type.support, color = p.muted)
      Spacer(Modifier.size(4.dp))
      Text(hhmm(snap?.todayMinutes ?: desk.minutesOn(timer.today)), style = Type.timer, color = p.ink)
      snap?.elsewhere?.let { Text("Running in ${it.name}", style = Type.support, color = p.muted) }
      Spacer(Modifier.size(12.dp))
      Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        Box {
          PillButton("Start", { choosing = true }, style = PillStyle.Primary, icon = R.drawable.ic_play, busy = timer.busy,
            enabled = !desk.readOnly && desk.trackableProjects.isNotEmpty())
          val latest = snap?.latest
          PaperMenu(choosing, { choosing = false }, buildList {
            if (latest != null && snap.project(latest.project)?.tracksTime == true) {
              add(MenuItem("Again: " + (latest.description.ifEmpty { snap.project(latest.project)?.name ?: "" }), R.drawable.ic_rotate_ccw) {
                scope.launch { timer.startLatest(); desk.load() }
              })
            }
            for (pr in desk.trackableProjects) add(MenuItem(pr.name + desk.clientName(pr.clientId).let { if (it.isEmpty()) "" else " · $it" }, R.drawable.ic_folder) {
              scope.launch { timer.start(pr.id); desk.load() }
            })
          })
        }
        PillButton("Add time", { app.entry = EntryDraft(day = timer.today) }, icon = R.drawable.ic_plus, enabled = !desk.readOnly)
      }
      if (desk.loaded && desk.trackableProjects.isEmpty()) {
        Spacer(Modifier.size(8.dp))
        Text("Make an hourly project to start tracking time.", style = Type.support, color = p.muted)
      }
    }
    Note(timer.error)
    if ((snap?.pending ?: 0) > 0) Text("Waiting to send ${snap?.pending} timer change" + if (snap?.pending == 1) "" else "s", style = Type.support, color = p.muted)
  }
}

