package com.airlystudio.involets.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.hhmm
import com.airlystudio.involets.data.parseMinutes
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/* The desk's one timer editor (IVC.TimerSheet): one button, and the duration
 * decides what it does. Empty starts the clock; a length files it; an entry
 * being edited is saved. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddTimeSheet(model: AppModel, start: AppModel.Draft) {
  var draft by remember(start) { mutableStateOf(start) }
  var duration by rememberSaveable(start.entryID) { mutableStateOf(if (start.entryID != null) hhmm(start.minutes) else "") }
  var pickingProject by remember { mutableStateOf(false) }
  var pickingDay by remember { mutableStateOf(false) }
  var confirmDelete by remember { mutableStateOf(false) }
  val typed = parseMinutes(duration)
  val intent = AppModel.Intent.of(draft.entryID, typed, draft.day, model.today)
  val trackable = model.snapshot.trackable
  val chosen = model.snapshot.project(draft.project) ?: model.shown.project(draft.project)

  ModalBottomSheet(
    onDismissRequest = { model.sheet = null },
    sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    containerColor = Paper.raised,
    shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp),
  ) {
    Column(
      Modifier.fillMaxWidth().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp).padding(bottom = 28.dp),
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Text(intent.sheetTitle, style = figure(20, FontWeight.Medium))

      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("Project", style = sans(13, FontWeight.Medium))
        Box {
          Row(
            Modifier.fillMaxWidth().heightIn(min = 46.dp).clip(CircleShape).background(Paper.sunken)
              .clickable(role = Role.Button) { pickingProject = true }.padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(chosen?.let { if (it.client.isEmpty()) it.name else it.name + " · " + it.client } ?: "Choose a project",
              style = sans(16, color = if (chosen == null) Paper.muted else Paper.title), maxLines = 1, modifier = Modifier.weight(1f))
            Glyph(R.drawable.ic_chevron_down, 16.dp, Paper.secondary)
          }
          DropdownMenu(expanded = pickingProject, onDismissRequest = { pickingProject = false }, containerColor = Paper.raised,
            shape = RoundedCornerShape(14.dp), modifier = Modifier.widthIn(min = 260.dp)) {
            trackable.forEach { p ->
              DropdownMenuItem(
                text = {
                  Column {
                    Text(p.name, style = sans(15, if (p.id == draft.project) FontWeight.Medium else FontWeight.Normal))
                    if (p.client.isNotEmpty()) Text(p.client, style = sans(12, color = Paper.muted))
                  }
                },
                onClick = { draft = draft.copy(project = p.id); pickingProject = false },
              )
            }
          }
        }
      }

      Field("What are you working on?", draft.description, { draft = draft.copy(description = it) }, placeholder = "Homepage copy")

      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Field("Duration", duration, { duration = it },
          placeholder = if (intent == AppModel.Intent.Save) "1:30" else "Leave empty to start a timer",
          keyboard = KeyboardType.Text, imeAction = ImeAction.Done)
        Text("Type 1:30, 90 or 1.5. Empty starts the clock now.", style = sans(12, color = Paper.muted))
      }

      Row(verticalAlignment = Alignment.CenterVertically) {
        Text("Day", style = sans(15, FontWeight.Medium), modifier = Modifier.weight(1f))
        Text(Clock.text(draft.day, "d MMM yyyy"), style = sans(15),
          modifier = Modifier.clip(CircleShape).background(Paper.sunken).clickable(role = Role.Button) { pickingDay = true }
            .padding(horizontal = 14.dp, vertical = 8.dp))
      }

      Row(verticalAlignment = Alignment.CenterVertically) {
        Text("Billable", style = sans(15, FontWeight.Medium), modifier = Modifier.weight(1f))
        Switch(checked = draft.billable, onCheckedChange = { draft = draft.copy(billable = it) },
          colors = SwitchDefaults.colors(checkedTrackColor = Paper.title, checkedThumbColor = Paper.raised,
            uncheckedTrackColor = Paper.sunken, uncheckedBorderColor = Paper.border, uncheckedThumbColor = Paper.muted))
      }

      PillButton(intent.primary, icon = if (intent == AppModel.Intent.Start) R.drawable.ic_play else R.drawable.ic_check,
        full = true, enabled = draft.project != null) { model.save(draft, typed) }

      if (draft.entryID != null) {
        PillButton("Delete entry", icon = R.drawable.ic_trash_2, style = PillStyle.Danger, full = true) { confirmDelete = true }
      }
      Spacer(Modifier.heightIn(min = 4.dp))
    }
  }

  if (pickingDay) {
    val todayMillis = LocalDate.parse(model.today).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
    val state = rememberDatePickerState(
      initialSelectedDateMillis = Clock.date(draft.day)?.atStartOfDay(ZoneOffset.UTC)?.toInstant()?.toEpochMilli(),
      selectableDates = object : SelectableDates {
        override fun isSelectableDate(utcTimeMillis: Long) = utcTimeMillis <= todayMillis
      },
    )
    DatePickerDialog(
      onDismissRequest = { pickingDay = false },
      confirmButton = {
        TextButton(onClick = {
          state.selectedDateMillis?.let { draft = draft.copy(day = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString()) }
          pickingDay = false
        }) { Text("Done", style = sans(15, FontWeight.Medium)) }
      },
      dismissButton = { TextButton(onClick = { pickingDay = false }) { Text("Cancel", style = sans(15)) } },
      colors = DatePickerDefaults.colors(containerColor = Paper.raised),
    ) {
      DatePicker(state = state, showModeToggle = false,
        colors = DatePickerDefaults.colors(containerColor = Paper.raised, selectedDayContainerColor = Paper.title,
          selectedDayContentColor = Paper.raised, todayDateBorderColor = Paper.accent, todayContentColor = Paper.title))
    }
  }

  if (confirmDelete) {
    AlertDialog(
      onDismissRequest = { confirmDelete = false },
      title = { Text("Delete this entry?", style = figure(20, FontWeight.Medium)) },
      confirmButton = {
        TextButton(onClick = {
          confirmDelete = false
          val id = draft.entryID
          val entry = model.snapshot.entries.firstOrNull { it.id == id } ?: model.shown.entries.firstOrNull { it.id == id }
          model.sheet = null
          entry?.let { model.delete(it) }
        }) { Text("Delete entry", style = sans(15, FontWeight.Medium, Paper.coral)) }
      },
      dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("Cancel", style = sans(15)) } },
      containerColor = Paper.raised,
    )
  }
}
