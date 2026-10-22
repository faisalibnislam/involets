package com.airlystudio.involets.ui

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.airlystudio.involets.data.ApiError
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.SignInResult
import com.airlystudio.involets.data.Snapshot
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.RunningClock
import com.airlystudio.involets.live.TimerWidget
import kotlinx.coroutines.launch
import java.time.Instant

/* The app's state, and the only thing in it that asks the client questions:
 * the Android version of the iPhone's AppModel (ios/App/AppModel.swift) and
 * the Mac panel's PanelModel, with the same rules. What is on screen after a
 * press is the press; a refresh asked before the press is not believed over it. */
class AppModel(app: Application) : AndroidViewModel(app) {
  enum class Phase { Loading, SignedOut, NeedsCode, Ready }

  /* An entry being written or edited; `entryID` null is a new one. */
  data class Draft(
    val entryID: String?,
    val project: String?,
    val description: String = "",
    val minutes: Int = 0,
    val billable: Boolean = true,
    val day: String,
  )

  /* What the sheet's one button does, read off the duration (the desk's
     sheetIntent). Empty starts the clock; a length files it; an entry being
     edited is saved. */
  enum class Intent(val primary: String, val sheetTitle: String) {
    Start("Start", "Start a timer"), Add("Add entry", "Add time"), Save("Save", "Edit entry");

    companion object {
      fun of(entryID: String?, typedMinutes: Int, day: String, today: String): Intent = when {
        entryID != null -> Save
        typedMinutes > 0 -> Add
        day == today -> Start
        else -> Add
      }
    }
  }

  var phase by mutableStateOf(Phase.Loading); private set
  var snapshot by mutableStateOf(Snapshot()); private set
  var selectedDay by mutableStateOf<String?>(null); private set
  var otherWeek by mutableStateOf<Snapshot?>(null); private set
  var sheet by mutableStateOf<Draft?>(null)
  var trouble by mutableStateOf<String?>(null)
  var codeReason by mutableStateOf<String?>(null); private set
  var busy by mutableStateOf(false); private set
  var refreshing by mutableStateOf(false); private set
  /* asked for once, on the first Start, so the clock can sit in the notification */
  var wantsNotifications by mutableStateOf(false)

  private var generation = 0
  private var inFlight = 0

  private val context get() = getApplication<Application>()

  val today: String get() = snapshot.today ?: Clock.localDay
  val day: String get() = selectedDay ?: today
  /* the week on screen: this one, or the one the arrows walked to */
  val shown: Snapshot get() = otherWeek ?: snapshot
  val isRunning: Boolean get() = snapshot.running != null || snapshot.liveEntry != null
  val clock: RunningClock? get() = RunningClock.of(snapshot)
  val rows: List<Snapshot.Entry> get() = shown.entries.filter { it.day == day }
  val isOnToday: Boolean get() = day == today
  val canStepForward: Boolean get() = day < today

  init {
    viewModelScope.launch { load() }
    /* a Stop in the notification or the widget, while the app is open */
    viewModelScope.launch { Live.changes.collect { if (phase == Phase.Ready && inFlight == 0) refresh() } }
  }

  // MARK: starting up

  suspend fun load() {
    if (!Client.signedIn) { phase = Phase.SignedOut; return }
    if (phase != Phase.Ready) Client.cached()?.let { snapshot = it; phase = Phase.Ready }
    val gate = Client.register()
    if (gate != null && gate.needs2fa) {
      codeReason = gate.reason
      phase = Phase.NeedsCode
      return
    }
    refresh()
  }

  suspend fun refresh() {
    val asked = generation
    val clean = inFlight == 0
    try {
      val snap = Client.snapshot()
      if (!clean || asked != generation || inFlight != 0) return
      snapshot = snap
      phase = Phase.Ready
      otherWeek?.let { week -> if (week.week.none { it.day == day }) otherWeek = null }
      Live.sync(context, RunningClock.of(snap))
      TimerWidget.updateAll(context, snap)
    } catch (e: ApiError) {
      if (e.status == 401) {
        if (!Client.signedIn) signedOut()
        return
      }
      /* offline: the last week stays, marked */
      if (phase != Phase.Ready) {
        val cached = Client.cached()
        if (cached != null) { snapshot = cached; phase = Phase.Ready } else { phase = Phase.SignedOut; return }
      }
      snapshot = snapshot.copy(offline = true, pending = Vault.pending.size)
    }
  }

  fun pullToRefresh() {
    viewModelScope.launch {
      refreshing = true
      refresh()
      refreshing = false
    }
  }

  private fun signedOut() {
    snapshot = Snapshot()
    otherWeek = null
    selectedDay = null
    sheet = null
    trouble = null
    phase = Phase.SignedOut
    Live.sync(context, null)
    TimerWidget.updateAll(context, null)
  }

  // MARK: signing in

  /* The desk loads in the model's own scope: the sign-in screen that asked
     leaves the composition the moment the phase changes, and its scope (and
     a load running in it) is cancelled with it. */
  private fun loadAfterSignIn() {
    phase = Phase.Loading
    viewModelScope.launch { load() }
  }

  private suspend fun handle(result: SignInResult): String? = when (result) {
    is SignInResult.SignedIn -> { loadAfterSignIn(); null }
    is SignInResult.NeedsCode -> { codeReason = result.reason; phase = Phase.NeedsCode; null }
    is SignInResult.Failed -> result.message
  }

  private suspend fun busyWhile(block: suspend () -> String?): String? {
    busy = true
    return try { block() } finally { busy = false }
  }

  suspend fun signIn(email: String, password: String) = busyWhile { handle(Client.signIn(email, password)) }
  suspend fun connect(code: String) = busyWhile { handle(Client.connect(code)) }
  suspend fun googleFinish(code: String) = busyWhile { handle(Client.googleFinish(code)) }

  suspend fun verify(code: String): String? = busyWhile {
    Client.verify2fa(code) ?: run { loadAfterSignIn(); null }
  }

  fun signOut() {
    viewModelScope.launch {
      Client.signOut()
      signedOut()
    }
  }

  /* An involets:// link: a QR from the desk (connect) or Google's answer (auth). */
  fun open(uri: Uri) {
    if (uri.scheme != "involets") return
    val code = uri.getQueryParameter("code").orEmpty()
    if (code.isEmpty()) return
    viewModelScope.launch {
      val error = when (uri.host) {
        "connect" -> connect(code)
        "auth" -> googleFinish(code)
        else -> null
      }
      if (error != null) trouble = error
    }
  }

  // MARK: acts

  private fun begin() { generation++; inFlight++ }
  private suspend fun done() { inFlight = maxOf(0, inFlight - 1); refresh() }

  fun start(project: String?, description: String = "", entry: String? = null) {
    begin()
    if (!Live.canNotify(context)) wantsNotifications = true
    /* the press, drawn at once */
    snapshot = snapshot.copy(
      running = Snapshot.Running(entry ?: "pending", project, description, 0, Instant.now().toString(), null),
      entries = snapshot.entries.map { it.copy(running = it.id == entry) },
    )
    Live.sync(context, RunningClock.of(snapshot))
    viewModelScope.launch {
      Client.start(project, description, entry)?.let { trouble = it }
      done()
    }
  }

  fun stop() {
    begin()
    snapshot = snapshot.copy(running = null, entries = snapshot.entries.map { it.copy(running = false) })
    Live.sync(context, null)
    viewModelScope.launch {
      Client.stop()?.let { trouble = it }
      done()
    }
  }

  fun save(draft: Draft, minutes: Int) {
    val intent = Intent.of(draft.entryID, minutes, draft.day, today)
    sheet = null
    if (intent == Intent.Start) { start(draft.project, draft.description); return }
    begin()
    viewModelScope.launch {
      Client.saveEntry(draft.entryID, draft.project, draft.description, minutes, draft.billable, draft.day)?.let { trouble = it }
      done()
    }
  }

  fun delete(entry: Snapshot.Entry) {
    begin()
    snapshot = snapshot.copy(entries = snapshot.entries.filter { it.id != entry.id })
    otherWeek = otherWeek?.let { w -> w.copy(entries = w.entries.filter { it.id != entry.id }) }
    viewModelScope.launch {
      Client.deleteEntry(entry.id)?.let { trouble = it }
      done()
    }
  }

  fun setSpace(team: String) {
    viewModelScope.launch {
      Client.setSpace(team)
      otherWeek = null
      selectedDay = null
      refresh()
    }
  }

  // MARK: days

  fun select(d: String) { selectedDay = if (d == today) null else d }

  fun goToday() { selectedDay = null; otherWeek = null }

  fun stepDay(by: Long) {
    val next = Clock.shift(day, by)
    if (next > today) return
    selectedDay = if (next == today) null else next
    if (shown.week.any { it.day == next }) return
    if (snapshot.week.any { it.day == next }) { otherWeek = null; return }
    viewModelScope.launch { runCatching { Client.snapshot(next) }.getOrNull()?.let { otherWeek = it } }
  }

  /* The figures counted on from the moment the answer came: the running
     entry, and the day it is on. */
  fun minutes(entry: Snapshot.Entry, now: Long): Int {
    val c = clock
    if (!entry.running || c == null) return entry.minutes
    return maxOf(entry.minutes, ((now - c.anchor) / 60_000L).toInt())
  }

  fun total(d: Snapshot.WeekDay, now: Long): Int {
    val live = shown.entries.firstOrNull { it.running && it.day == d.day } ?: return d.minutes
    return d.minutes + maxOf(0, minutes(live, now) - live.minutes)
  }

  fun newDraft(): Draft {
    val recent = snapshot.latest?.project
    val seed = if (snapshot.project(recent)?.tracksTime == true) recent else snapshot.trackable.firstOrNull()?.id
    return Draft(entryID = null, project = seed, day = day)
  }

  fun edit(entry: Snapshot.Entry) {
    sheet = Draft(entry.id, entry.project, entry.description, entry.minutes, entry.billable, entry.day)
  }

  val siteUrl: String get() = Client.site + "/app"
  fun appUrl(app: String) = Client.site + "/app?app=" + app
  /* Settings → Account on the desk, where an account is deleted: Google Play
     asks that an app which can open an account can also close one */
  val deleteAccountUrl: String get() = Client.site + "/app?app=settings&tab=account"
}
