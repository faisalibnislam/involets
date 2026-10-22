package com.airlystudio.involets.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.Snapshot
import com.airlystudio.involets.data.hhmm
import kotlinx.coroutines.delay

/* The timer, on a phone: the extension's popup, the Mac panel and the iPhone
 * app, laid out for a hand. The head (wordmark and whose desk this is), the
 * day and its week, the day's entries with Start and Stop on each, and Add
 * time and Open Timesheet at the foot. Nothing the extension does not do. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PanelScreen(model: AppModel) {
  val snap = model.snapshot
  /* the running figures count on every twenty seconds, as the popup's do */
  var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
  LaunchedEffect(Unit) { while (true) { now = System.currentTimeMillis(); delay(20_000) } }

  Column(Modifier.fillMaxSize().background(Paper.raised).statusBarsPadding().navigationBarsPadding()) {
    Head(model)
    if (snap.offline) {
      Strip(R.drawable.ic_cloud_off, when {
        model.isRunning -> "The clock keeps running. It syncs when you are back."
        snap.pending > 0 -> "${snap.pending} waiting, and sent the moment you are back."
        else -> "Start and stop are kept here and sent when you are back."
      })
    }
    model.trouble?.let { Strip(R.drawable.ic_circle_alert, it) { model.trouble = null } }
    snap.elsewhere?.let { Strip(R.drawable.ic_timer, "A timer is running in ${it.name}. Stop it from there or here.") }

    PullToRefreshBox(isRefreshing = model.refreshing, onRefresh = { model.pullToRefresh() }, modifier = Modifier.weight(1f)) {
      Box(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = 16.dp).padding(top = 8.dp)) {
          DayRow(model)
          WeekStrip(model, now)
          Rows(model, now)
        }
      }
    }
    Footer(model)
  }

  model.sheet?.let { draft -> AddTimeSheet(model, draft) }
}

/* The wordmark, and whose desk this is. Behind the account: the spaces there
   are, Open Involets, and Sign out. */
@Composable
private fun Head(model: AppModel) {
  val context = LocalContext.current
  val snap = model.snapshot
  var open by remember { mutableStateOf(false) }
  var confirmDelete by remember { mutableStateOf(false) }
  val first = snap.who?.name?.trim()?.split(" ")?.firstOrNull()?.takeIf { it.isNotEmpty() }
    ?: (snap.who?.email ?: snap.email)?.substringBefore('@') ?: "Account"
  val spaceName = if (snap.space.isEmpty()) "Personal" else snap.teams.firstOrNull { it.id == snap.space }?.name ?: "Company"

  Column(Modifier.fillMaxWidth()) {
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
      Row(
        Modifier.widthIn(max = 640.dp).fillMaxWidth().heightIn(min = 56.dp).padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Wordmark(20.dp)
        Spacer(Modifier.weight(1f))
        if (snap.offline) {
          Row(
            Modifier.height(24.dp).background(Paper.butter, CircleShape).border(1.dp, Paper.butterEdge, CircleShape).padding(horizontal = 9.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Glyph(R.drawable.ic_cloud_off, 12.dp)
            Text("Offline", style = sans(12, FontWeight.Medium))
          }
        }
        Box {
          Row(
            Modifier.clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button) { open = true }
              .semantics { contentDescription = "Account and spaces" }.padding(4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp),
          ) {
            Column(horizontalAlignment = Alignment.End) {
              Text(first, style = sans(14, FontWeight.Medium), maxLines = 1)
              Text(spaceName, style = sans(12, color = Paper.muted), maxLines = 1)
            }
            AvatarView(snap.who, 32.dp)
          }
          DropdownMenu(expanded = open, onDismissRequest = { open = false }, containerColor = Paper.raised, shape = RoundedCornerShape(14.dp)) {
            if (snap.teams.isNotEmpty()) {
              Text("Space", style = sans(12, color = Paper.muted), modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp))
              SpaceItem("Personal", snap.space.isEmpty()) { open = false; model.setSpace("") }
              snap.teams.forEach { team -> SpaceItem(team.name, snap.space == team.id) { open = false; model.setSpace(team.id) } }
              HorizontalDivider(color = Paper.hairline, modifier = Modifier.padding(vertical = 4.dp))
            }
            DropdownMenuItem(
              text = { Text("Open Involets", style = sans(15)) },
              leadingIcon = { Glyph(R.drawable.ic_compass, 18.dp) },
              onClick = { open = false; openTab(context, model.siteUrl) },
            )
            DropdownMenuItem(
              text = { Text("Sign out", style = sans(15, color = Paper.coral)) },
              leadingIcon = { Glyph(R.drawable.ic_log_out, 18.dp, Paper.coral) },
              onClick = { open = false; model.signOut() },
            )
            HorizontalDivider(color = Paper.hairline, modifier = Modifier.padding(vertical = 4.dp))
            DropdownMenuItem(
              text = { Text("Delete account…", style = sans(15, color = Paper.coral)) },
              leadingIcon = { Glyph(R.drawable.ic_trash_2, 18.dp, Paper.coral) },
              onClick = { open = false; confirmDelete = true },
            )
            /* the one version every platform shares (version.json) */
            Text("Version " + com.airlystudio.involets.BuildConfig.VERSION_NAME, style = sans(12, color = Paper.muted),
              modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
          }
        }
      }
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Paper.hairline))
  }

  if (confirmDelete) {
    AlertDialog(
      onDismissRequest = { confirmDelete = false },
      title = { Text("Delete your account?", style = figure(20, FontWeight.Medium)) },
      text = {
        Text("Your account is deleted in Settings → Account on your desk, which opens next. It removes everything in it: projects, clients, time, invoices and settings.",
          style = sans(15, color = Paper.secondary))
      },
      confirmButton = {
        TextButton(onClick = { confirmDelete = false; openTab(context, model.deleteAccountUrl) }) {
          Text("Continue on the site", style = sans(15, FontWeight.Medium, Paper.coral))
        }
      },
      dismissButton = { TextButton(onClick = { confirmDelete = false }) { Text("Cancel", style = sans(15)) } },
      containerColor = Paper.raised,
    )
  }
}

@Composable
private fun SpaceItem(name: String, on: Boolean, onClick: () -> Unit) {
  DropdownMenuItem(
    text = { Text(name, style = sans(15, if (on) FontWeight.Medium else FontWeight.Normal)) },
    leadingIcon = { if (on) Glyph(R.drawable.ic_check, 18.dp) else Spacer(Modifier.size(18.dp)) },
    onClick = onClick,
  )
}

/* "Today • 21 Sep", with the arrows either side. */
@Composable
private fun DayRow(model: AppModel) {
  val date = Clock.text(model.day, "d MMM")
  val title = when {
    date.isEmpty() -> "Today"
    model.isOnToday -> "Today • $date"
    else -> Clock.text(model.day, "EEE") + " • " + date
  }
  Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
    IconButtonPill(R.drawable.ic_chevron_left, "Previous day") { model.stepDay(-1) }
    Text(title.uppercase(), style = sans(12, FontWeight.Medium, Paper.muted, 0.7.sp), textAlign = TextAlign.Center, modifier = Modifier.weight(1f))
    IconButtonPill(R.drawable.ic_chevron_right, "Next day", enabled = model.canStepForward) { model.stepDay(1) }
    if (!model.isOnToday) PillButton("Today", style = PillStyle.Ghost) { model.goToday() }
  }
}

/* The seven days and their totals. The chosen day is the one blue; today,
   when it is not chosen, is ringed in it. */
@Composable
private fun WeekStrip(model: AppModel, now: Long) {
  Column {
    Row(Modifier.fillMaxWidth().padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
      model.shown.week.forEach { d ->
        val on = d.day == model.day
        val isToday = d.day == model.today
        val future = d.day > model.today
        Column(
          Modifier.weight(1f).clip(RoundedCornerShape(12.dp))
            .clickable(enabled = !future, role = Role.Button) { model.select(d.day) }
            .semantics { contentDescription = Clock.text(d.day, "EEEE d MMMM") + ", " + hhmm(d.minutes) }
            .padding(vertical = 6.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
          Box(
            Modifier.size(30.dp).background(if (on) Paper.accent else Paper.raised, CircleShape)
              .then(if (!on && isToday) Modifier.border(1.5.dp, Paper.accent, CircleShape) else Modifier),
            contentAlignment = Alignment.Center,
          ) {
            Text(Clock.text(d.day, "EEEEE"), style = sans(13, FontWeight.Medium, if (on || isToday) Paper.title else Paper.muted))
          }
          Text(hhmm(model.total(d, now)), style = sans(12, color = if (on) Paper.title else if (d.minutes > 0) Paper.secondary else Paper.muted))
        }
      }
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(Paper.hairline))
  }
}

@Composable
private fun Rows(model: AppModel, now: Long) {
  val rows = model.rows
  if (rows.isEmpty()) { Empty(model); return }
  Column(Modifier.padding(top = 10.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
    rows.forEach { EntryRow(model, it, now) }
  }
}

@Composable
private fun EntryRow(model: AppModel, entry: Snapshot.Entry, now: Long) {
  val project = model.shown.project(entry.project)
  val live = entry.running
  var menu by remember { mutableStateOf(false) }
  Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(if (live) Paper.accentSurface else Paper.raised)
      .clickable { model.edit(entry) }.padding(horizontal = 12.dp, vertical = 10.dp),
    verticalAlignment = Alignment.Top,
    horizontalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
      project?.client?.takeIf { it.isNotEmpty() }?.let {
        Text(it.uppercase(), style = sans(11, FontWeight.Medium, Paper.muted, 0.66.sp), maxLines = 1)
      }
      Text(project?.name ?: "Untitled project", style = sans(16, FontWeight.Medium), maxLines = 2)
      Text(hhmm(model.minutes(entry, now)), style = figure(18))
      if (entry.description.isNotEmpty()) Text(entry.description, style = sans(14, color = Paper.secondary), maxLines = 2)
    }
    Box(
      Modifier.size(44.dp).clip(CircleShape).background(Paper.raised, CircleShape)
        .border(if (live) 2.dp else 1.dp, if (live) Paper.accent else Paper.border, CircleShape)
        .clickable(enabled = project?.tracksTime != false, role = Role.Button) {
          if (live) model.stop() else model.start(entry.project, entry.description, if (entry.day == model.today) entry.id else null)
        }
        .semantics { contentDescription = if (live) "Stop the timer" else "Start " + (project?.name ?: "this entry") + " again" },
      contentAlignment = Alignment.Center,
    ) {
      Glyph(if (live) R.drawable.ic_square else R.drawable.ic_play, 15.dp, if (live) Paper.title else Paper.secondary)
    }
    Box {
      Box(
        Modifier.size(width = 36.dp, height = 44.dp).clip(RoundedCornerShape(10.dp)).clickable(role = Role.Button) { menu = true }
          .semantics { contentDescription = "Actions for " + (project?.name ?: "this entry") },
        contentAlignment = Alignment.Center,
      ) { Glyph(R.drawable.ic_ellipsis, 18.dp, Paper.secondary) }
      DropdownMenu(expanded = menu, onDismissRequest = { menu = false }, containerColor = Paper.raised, shape = RoundedCornerShape(14.dp)) {
        DropdownMenuItem(text = { Text("Edit entry", style = sans(15)) }, leadingIcon = { Glyph(R.drawable.ic_pencil, 18.dp) },
          onClick = { menu = false; model.edit(entry) })
        DropdownMenuItem(text = { Text("Delete entry", style = sans(15, color = Paper.coral)) },
          leadingIcon = { Glyph(R.drawable.ic_trash_2, 18.dp, Paper.coral) },
          onClick = { menu = false; model.delete(entry) })
      }
    }
  }
}

/* Nothing on the day: a small tilted tile, a line, and the next act. */
@Composable
private fun Empty(model: AppModel) {
  val context = LocalContext.current
  val none = model.snapshot.trackable.isEmpty()
  Column(Modifier.fillMaxWidth().padding(vertical = 36.dp), horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.spacedBy(10.dp)) {
    Box(Modifier.size(44.dp).rotate(-4f).background(if (none) Paper.lavender else Paper.cream, RoundedCornerShape(12.dp)),
      contentAlignment = Alignment.Center) {
      Glyph(if (none) R.drawable.ic_folder_plus else if (model.isOnToday) R.drawable.ic_timer else R.drawable.ic_calendar, 20.dp)
    }
    Text(when {
      none -> "No projects yet"
      model.isOnToday -> "Nothing tracked today"
      else -> "Nothing tracked on " + Clock.text(model.day, "d MMM")
    }, style = sans(16, FontWeight.Medium))
    Text(when {
      none -> "Time is tracked against a project. Make one on your desk."
      model.isOnToday -> "Start a timer, or add the time you already worked."
      else -> "A quiet day. You can still add the time you worked."
    }, style = sans(14, color = Paper.muted), textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 280.dp))
    if (none) PillButton("New project", icon = R.drawable.ic_plus, style = PillStyle.Secondary) { openTab(context, model.appUrl("projects")) }
    else if (model.isOnToday) PillButton("Start a timer", icon = R.drawable.ic_play, style = PillStyle.Secondary) { model.sheet = model.newDraft() }
  }
}

@Composable
private fun Footer(model: AppModel) {
  val context = LocalContext.current
  Column(Modifier.fillMaxWidth()) {
    Box(Modifier.fillMaxWidth().height(1.dp).background(Paper.hairline))
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
      Row(Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = 10.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        if (model.snapshot.trackable.isNotEmpty()) {
          PillButton("Add time", icon = R.drawable.ic_plus, style = PillStyle.Ghost) { model.sheet = model.newDraft() }
        }
        Spacer(Modifier.weight(1f))
        PillButton("Open Timesheet", icon = R.drawable.ic_clock, style = PillStyle.Ghost) { openTab(context, model.appUrl("time")) }
      }
    }
  }
}
