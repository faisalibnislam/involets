package com.airlystudio.involets.live

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.airlystudio.involets.MainActivity
import com.airlystudio.involets.R
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.LiveBackend
import com.airlystudio.involets.data.Vault

/* Every quarter of an hour, with a connection: the notification, the widgets
 * and the tile are made to agree with the account again (a timer stopped on
 * the desk stops here too, as the extension's badge does), the money widget's
 * figures are read again, and a recurring project's new draft is told once. */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    if (!Client.signedIn) return Result.success()
    Live.refresh(applicationContext)
    val desk = DeskStore(LiveBackend, kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Default))
    desk.loadAccount()
    desk.load(force = true)
    if (!desk.loaded) return Result.success()
    Widgets.keepFigures(applicationContext, desk)
    Widgets.updateAll(applicationContext)
    tellDrafts(applicationContext, desk)
    return Result.success()
  }

  companion object {
    /* A draft a schedule made that this device has not told about yet. The
       first look after signing in only learns what is there. */
    fun tellDrafts(context: Context, desk: DeskStore) {
      val drafts = desk.waitingDrafts.map { it.id }
      val told = Vault.toldDrafts
      Vault.toldDrafts = told + drafts
      if (!Vault.toldOnce) { Vault.toldOnce = true; return }
      val fresh = desk.invoices.filter { it.id in drafts && it.id !in told }
      if (fresh.isEmpty()) return
      if (!Live.canNotify(context)) return
      val open = PendingIntent.getActivity(context, 2,
        Intent(context, MainActivity::class.java).setAction(MainActivity.OPEN_INVOICES), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      val title = if (fresh.size == 1) "A recurring invoice is ready to check" else "${fresh.size} recurring invoices are ready to check"
      val text = fresh.joinToString(", ") { "${it.id} · ${it.project}" }
      val n = NotificationCompat.Builder(context, Live.CHANNEL_RECURRING)
        .setSmallIcon(R.drawable.ic_stat_involets)
        .setContentTitle(title)
        .setContentText(text)
        .setStyle(NotificationCompat.BigTextStyle().bigText(text + ". They are drafts: nothing has been sent to a client."))
        .setContentIntent(open)
        .setAutoCancel(true)
        .setCategory(NotificationCompat.CATEGORY_REMINDER)
        .build()
      try { NotificationManagerCompat.from(context).notify(2, n) } catch (e: SecurityException) { }
    }
  }
}
