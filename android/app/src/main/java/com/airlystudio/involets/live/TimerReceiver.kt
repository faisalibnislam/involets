package com.airlystudio.involets.live

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.airlystudio.involets.InvoletsApp
import com.airlystudio.involets.data.Client
import kotlinx.coroutines.launch

/* Stop from the notification or the widget, and Start from the widget, made
 * without opening the app: the act goes through the same client, with the
 * same sign-in, and the notification and the widget follow the account. */
class TimerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val app = context.applicationContext
    val done = goAsync()
    InvoletsApp.scope.launch {
      try {
        when (intent.action) {
          STOP -> {
            Live.sync(app, null)
            Client.stop()
          }
          START_LATEST -> startLatest()
        }
        Live.refresh(app)
      } finally {
        done.finish()
      }
    }
  }

  /* Start again on what you were last doing: today's own entry is picked up
     again, anything older starts fresh today (as the iPhone widget does). */
  private suspend fun startLatest() {
    val snap = runCatching { Client.snapshot() }.getOrNull() ?: Client.cached() ?: return
    val latest = snap.latest
    val project = if (snap.project(latest?.project)?.tracksTime == true) latest?.project else snap.trackable.firstOrNull()?.id
    project ?: return
    val resume = if (latest?.project == project && latest.day == snap.today) latest.id else null
    Client.start(project, latest?.description ?: "", resume)
  }

  companion object {
    const val STOP = "com.airlystudio.involets.STOP"
    const val START_LATEST = "com.airlystudio.involets.START_LATEST"

    fun pending(context: Context, action: String): PendingIntent =
      PendingIntent.getBroadcast(context, action.hashCode(),
        Intent(context, TimerReceiver::class.java).setAction(action),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }
}
