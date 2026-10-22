package com.airlystudio.involets.live

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import com.airlystudio.involets.InvoletsApp
import com.airlystudio.involets.MainActivity
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Snapshot
import com.airlystudio.involets.data.hhmm
import kotlinx.coroutines.launch

/* The home screen widget: today's total and one button, or, while a timer
 * runs, the project and its clock with Stop. The clock is a Chronometer the
 * launcher keeps counting itself, so the widget is redrawn only when the
 * timer changes (and every half hour, and by the quarter-hourly sync). */
class TimerWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val app = context.applicationContext
    updateAll(app, Client.cached())
    val done = goAsync()
    InvoletsApp.scope.launch {
      try {
        val snap = if (Client.signedIn) runCatching { Client.snapshot() }.getOrNull() else null
        if (snap != null) updateAll(app, snap)
      } finally {
        done.finish()
      }
    }
  }

  companion object {
    fun updateAll(context: Context, snap: Snapshot?) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, TimerWidget::class.java))
      if (ids.isEmpty()) return
      val views = render(context, snap)
      ids.forEach { manager.updateAppWidget(it, views) }
    }

    private fun render(context: Context, snap: Snapshot?): RemoteViews {
      val v = RemoteViews(context.packageName, R.layout.widget_timer)
      val open = PendingIntent.getActivity(context, 1, Intent(context, MainActivity::class.java),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      v.setOnClickPendingIntent(R.id.widget_root, open)

      if (!Client.signedIn) {
        v.setTextViewText(R.id.label, context.getString(R.string.widget_sign_in))
        listOf(R.id.total, R.id.chrono, R.id.project, R.id.action, R.id.dot).forEach { v.setViewVisibility(it, View.GONE) }
        return v
      }

      val clock = RunningClock.of(snap)
      if (clock != null) {
        v.setTextViewText(R.id.label, clock.client.ifEmpty { context.getString(R.string.tracking) }.uppercase())
        v.setViewVisibility(R.id.dot, View.VISIBLE)
        v.setViewVisibility(R.id.total, View.GONE)
        v.setViewVisibility(R.id.chrono, View.VISIBLE)
        v.setChronometer(R.id.chrono, SystemClock.elapsedRealtime() - (System.currentTimeMillis() - clock.anchor), null, true)
        v.setTextViewText(R.id.project, clock.project)
        v.setViewVisibility(R.id.project, View.VISIBLE)
        v.setTextViewText(R.id.action_text, context.getString(R.string.stop))
        v.setTextViewCompoundDrawablesRelative(R.id.action_text, R.drawable.ic_widget_stop, 0, 0, 0)
        v.setViewVisibility(R.id.action, View.VISIBLE)
        v.setOnClickPendingIntent(R.id.action, TimerReceiver.pending(context, TimerReceiver.STOP))
        return v
      }

      val today = snap?.week?.firstOrNull { it.day == snap.today }?.minutes ?: 0
      val latest = snap?.project(snap.latest?.project)?.takeIf { it.tracksTime } ?: snap?.trackable?.firstOrNull()
      v.setTextViewText(R.id.label, context.getString(R.string.today))
      v.setViewVisibility(R.id.dot, View.GONE)
      v.setChronometer(R.id.chrono, SystemClock.elapsedRealtime(), null, false)
      v.setViewVisibility(R.id.chrono, View.GONE)
      v.setTextViewText(R.id.total, hhmm(today))
      v.setViewVisibility(R.id.total, View.VISIBLE)
      if (latest != null) {
        v.setTextViewText(R.id.project, latest.name)
        v.setViewVisibility(R.id.project, View.VISIBLE)
        v.setTextViewText(R.id.action_text, context.getString(R.string.start))
        v.setTextViewCompoundDrawablesRelative(R.id.action_text, R.drawable.ic_widget_play, 0, 0, 0)
        v.setViewVisibility(R.id.action, View.VISIBLE)
        v.setOnClickPendingIntent(R.id.action, TimerReceiver.pending(context, TimerReceiver.START_LATEST))
      } else {
        v.setViewVisibility(R.id.project, View.GONE)
        v.setViewVisibility(R.id.action, View.GONE)
      }
      return v
    }
  }
}
