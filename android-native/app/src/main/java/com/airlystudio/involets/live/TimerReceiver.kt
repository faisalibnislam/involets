package com.airlystudio.involets.live

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.airlystudio.involets.InvoletsApp
import com.airlystudio.involets.data.Client
import kotlinx.coroutines.launch

/* Stop from the notification, and Start or Stop from a widget or the tile,
 * made without opening the app: the act goes through the same client, with
 * the same sign-in, and everything outside the app follows the account. */
class TimerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val app = context.applicationContext
    val done = goAsync()
    InvoletsApp.scope.launch {
      try {
        when (intent.action) {
          STOP -> { Live.sync(app, null); Client.stop() }
          START_LATEST -> startLatest()
        }
        Live.refresh(app)
      } finally {
        done.finish()
      }
    }
  }

  companion object {
    const val STOP = "com.airlystudio.involets.STOP"
    const val START_LATEST = "com.airlystudio.involets.START_LATEST"

    fun pendingIntentFor(context: Context, action: String): Intent = Intent(context, TimerReceiver::class.java).setAction(action)

    fun pending(context: Context, action: String): PendingIntent =
      PendingIntent.getBroadcast(context, action.hashCode(),
        Intent(context, TimerReceiver::class.java).setAction(action),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /* Start again on what you were last doing: today's own entry is picked
       up again, anything older starts fresh today. */
    suspend fun startLatest(): String? {
      val snap = runCatching { Client.snapshot() }.getOrNull() ?: Client.cached() ?: return "Open Involets to pick a project."
      val latest = snap.latest
      val project = if (snap.project(latest?.project)?.tracksTime == true) latest?.project else snap.trackable.firstOrNull()?.id
      project ?: return "Make a project on your desk first."
      val resume = if (latest?.project == project && latest.day == snap.today) latest.id else null
      return Client.start(project, latest?.description ?: "", resume)
    }
  }
}
