package com.airlystudio.involets.model

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.airlystudio.involets.data.ApiError
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.Snapshot
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.RunningClock

/* The timer as the app draws it: the snapshot /api/extension answers with
 * (the same one the extension's popup, the Mac panel and the widgets read),
 * and the acts, through the Client, which keeps them in order with no
 * connection. After every act the notification, the widgets and the tile
 * follow the account (Live.refresh). */
class TimerModel(private val context: Context, snapshot: Snapshot? = Client.cached()) {
  var snap by mutableStateOf(snapshot); private set
  var busy by mutableStateOf(false); private set
  var error by mutableStateOf<String?>(null)
  /* ticks once a second while something runs, so the clock moves */
  var now by mutableLongStateOf(System.currentTimeMillis()); private set

  val running: RunningClock? get() = RunningClock.of(snap)
  val runningMinutes: Int get() = running?.let { ((now - it.anchor) / 60_000L).toInt() } ?: 0
  val runningSeconds: Long get() = running?.let { (now - it.anchor) / 1000L } ?: 0

  fun tick() { now = System.currentTimeMillis() }

  suspend fun refresh(): Boolean {
    return try {
      val s = Client.snapshot()
      snap = s
      Live.sync(context, RunningClock.of(s))
      true
    } catch (e: ApiError) {
      if (e.status == 401) error = "Sign in again."
      false
    }
  }

  private suspend fun act(block: suspend () -> String?) {
    busy = true; error = null
    try {
      block()?.let { error = it }
      refresh()
      Live.refresh(context, snap)
    } finally { busy = false }
  }

  suspend fun start(project: String?, description: String = "", entry: String? = null) = act { Client.start(project, description, entry) }
  suspend fun stop() = act { Live.sync(context, null); Client.stop() }
  suspend fun saveEntry(id: String?, project: String?, description: String, minutes: Int, billable: Boolean, day: String) =
    act { Client.saveEntry(id, project, description, minutes, billable, day) }
  suspend fun deleteEntry(id: String) = act { Client.deleteEntry(id) }

  /* Start again on what you were last doing: today's own entry picked up
     again, anything older started fresh today. */
  suspend fun startLatest() {
    val s = snap ?: return
    val latest = s.latest
    val project = if (s.project(latest?.project)?.tracksTime == true) latest?.project else s.trackable.firstOrNull()?.id
    val resume = if (latest?.project == project && latest?.day == s.today) latest?.id else null
    start(project, latest?.description ?: "", resume)
  }

  val today: String get() = snap?.today ?: Clock.localDay
}
