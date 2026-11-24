package com.airlystudio.involets.timer

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.duration
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.data.parseMinutes
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.ui.ConfirmDialog
import com.airlystudio.involets.ui.saveKeys
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.Note
import com.airlystudio.involets.ui.PaperField
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.PillButton
import com.airlystudio.involets.ui.PillStyle
import com.airlystudio.involets.ui.SwitchRow
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.ZoneOffset

/* Time written or changed by hand, as the extension's popup and the desk's
 * timesheet do it: a project (only those that take hours), what it was, how
 * long, which day, and whether it is billable. It goes through /api/entries,
 * the timer's own way, so the Mac, the extension and the widgets see it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EntrySheet(draft: EntryDraft, close: () -> Unit) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  val scope = rememberCoroutineScope()
  val projects = desk.trackableProjects.filter { !desk.readOnly }
  var project by rememberSaveable { mutableStateOf(draft.project ?: projects.firstOrNull()?.id) }
  var description by rememberSaveable { mutableStateOf(draft.description) }
  var length by rememberSaveable { mutableStateOf(if (draft.minutes > 0) hhmm(draft.minutes) else "") }
  var day by rememberSaveable { mutableStateOf(draft.day) }
  var billable by rememberSaveable { mutableStateOf(draft.billable) }
  var picking by rememberSaveable { mutableStateOf(false) }
  var choosing by remember { mutableStateOf(false) }
  var confirmDelete by rememberSaveable { mutableStateOf(false) }
  var error by rememberSaveable { mutableStateOf<String?>(null) }
  val minutes = parseMinutes(length)

  Column(
    Modifier.fillMaxWidth().saveKeys().verticalScroll(rememberScrollState()).imePadding().navigationBarsPadding().padding(horizontal = 20.dp).padding(bottom = 20.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Text(if (draft.id == null) "Add time" else "Edit time", style = Type.section, color = p.ink)
    Box {
      PillButton(desk.project(project)?.let { it.name + (desk.clientName(it.clientId).takeIf { c -> c.isNotEmpty() }?.let { c -> " · $c" } ?: "") }
        ?: "Choose a project", { choosing = true }, Modifier.fillMaxWidth(), icon = R.drawable.ic_folder)
      PaperMenu(choosing, { choosing = false }, projects.map { pr ->
        MenuItem(pr.name + desk.clientName(pr.clientId).let { if (it.isEmpty()) "" else " · $it" }, checked = pr.id == project) { project = pr.id }
      })
    }
    PaperField(description, { description = it }, "What you did", placeholder = "Design review")
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Top) {
      PaperField(length, { length = it }, "Duration", Modifier.weight(1f), placeholder = "1:30", keyboard = KeyboardType.Text,
        error = if (length.isNotEmpty() && minutes == 0) "Write it as 1:30, 1.5 or 90" else null)
      PillButton(Clock.short(day).ifEmpty { "Day" }, { picking = true }, Modifier.weight(1f).padding(top = 6.dp), icon = R.drawable.ic_calendar)
    }
    if (minutes > 0) Text(duration(minutes.toDouble()), style = Type.support, color = p.muted)
    SwitchRow("Billable", billable, { billable = it }, sub = "Billable time is offered when you make an invoice.")
    Note(error ?: app.timer.error)
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
      if (draft.id != null) PillButton("Delete", { confirmDelete = true }, style = PillStyle.Quiet, icon = R.drawable.ic_trash_2)
      Box(Modifier.weight(1f))
      PillButton("Cancel", close, style = PillStyle.Quiet)
      PillButton("Save", {
        scope.launch {
          error = null
          app.timer.saveEntry(draft.id, project, description.trim(), minutes, billable, day)
          if (app.timer.error == null) { app.desk.load(); app.say(if (draft.id == null) "Time added" else "Time saved"); close() }
        }
      }, style = PillStyle.Primary, busy = app.timer.busy, enabled = project != null && minutes > 0 && !desk.readOnly, saveKey = true)
    }
  }

  if (picking) {
    val state = rememberDatePickerState(initialSelectedDateMillis = Clock.date(day)?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli())
    DatePickerDialog(onDismissRequest = { picking = false }, confirmButton = {
      PillButton("Done", {
        state.selectedDateMillis?.let { day = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString() }
        picking = false
      }, style = PillStyle.Primary)
    }) { DatePicker(state, Modifier.widthIn(max = 420.dp)) }
  }
  if (confirmDelete) ConfirmDialog("Delete this time?", "It leaves your timesheet and every figure. An invoice that already bills it keeps its lines.",
    "Delete", onConfirm = {
      scope.launch {
        draft.id?.let { app.timer.deleteEntry(it) }
        app.desk.load(); app.say("Time deleted"); close()
      }
    }, onDismiss = { confirmDelete = false })
}

