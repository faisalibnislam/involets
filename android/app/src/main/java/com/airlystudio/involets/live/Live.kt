package com.airlystudio.involets.live

import android.Manifest
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.airlystudio.involets.MainActivity
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.Snapshot
import kotlinx.coroutines.flow.MutableSharedFlow

/* What a snapshot says is running, for the notification and the widget. The
   clock is drawn by the system from the moment the sitting's clock read zero
   (`anchor`), so it counts on with the app closed and needs no updates. */
data class RunningClock(val entryID: String, val anchor: Long, val project: String, val client: String) {
  companion object {
    fun of(snap: Snapshot?): RunningClock? {
      val run = snap?.running ?: return null
      val p = snap.project(run.project)
      val started = Clock.instant(run.startedAt)?.toEpochMilli()
      val anchor = if (started != null) started - (run.banked ?: 0) * 60_000L else snap.fetchedAt - run.minutes * 60_000L
      return RunningClock(run.id, anchor, p?.name ?: "Untitled project", p?.client ?: "")
    }
  }
}

/* The running timer outside the app: an ongoing notification with the clock
 * in it and Stop beside it (on Android 16, promoted to the status bar and the
 * lock screen as a Live Update), and the home screen widget. The phone's
 * equivalent of the extension's toolbar badge. */
object Live {
  const val CHANNEL = "timer"
  private const val NOTIFICATION = 1

  /* Told whenever something outside the app changed the timer, so an open
     screen asks the account again rather than showing the old answer. */
  val changes = MutableSharedFlow<Unit>(extraBufferCapacity = 1)

  fun canNotify(context: Context): Boolean =
    Build.VERSION.SDK_INT < 33 ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

  /* Make the notification agree with the account: one while something runs,
     none when nothing does. */
  fun sync(context: Context, clock: RunningClock?) {
    val manager = NotificationManagerCompat.from(context)
    if (clock == null) { manager.cancel(NOTIFICATION); return }
    if (!canNotify(context)) return
    val open = PendingIntent.getActivity(context, 0,
      Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(R.drawable.ic_stat_involets)
      .setContentTitle(clock.project)
      .setContentText(clock.client.ifEmpty { context.getString(R.string.tracking) })
      .setWhen(clock.anchor)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(open)
      .addAction(R.drawable.ic_square, context.getString(R.string.stop), TimerReceiver.pending(context, TimerReceiver.STOP))
      .setRequestPromotedOngoing(true)
      .build()
    try { manager.notify(NOTIFICATION, notification) } catch (e: SecurityException) { /* permission taken back meanwhile */ }
  }

  /* After any act: the account is asked again, and the notification, the
     widget and an open screen follow it. */
  suspend fun refresh(context: Context) {
    val snap = runCatching { Client.snapshot() }.getOrNull()
    if (snap != null) sync(context, RunningClock.of(snap))
    else if (!Client.signedIn || Client.cached() == null) sync(context, null)
    TimerWidget.updateAll(context, snap ?: Client.cached())
    changes.tryEmit(Unit)
  }
}
