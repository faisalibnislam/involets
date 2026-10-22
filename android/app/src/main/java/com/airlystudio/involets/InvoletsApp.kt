package com.airlystudio.involets

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.SyncWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.Dispatchers
import java.util.concurrent.TimeUnit

/* Involets for Android: the timer, and nothing the Chrome extension does not do. */
class InvoletsApp : Application() {
  override fun onCreate() {
    super.onCreate()
    Vault.init(this)
    isTablet = resources.configuration.smallestScreenWidthDp >= 600

    /* The running timer's notification: quiet, because it is a clock and not news. */
    getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(Live.CHANNEL, getString(R.string.channel_timer), NotificationManager.IMPORTANCE_LOW).apply {
        description = getString(R.string.channel_timer_description)
        setShowBadge(false)
      })

    /* Every quarter of an hour, with a connection, the notification and the
       widget are made to agree with the account again: a timer stopped on the
       desk stops here too, as the extension's badge does. */
    WorkManager.getInstance(this).enqueueUniquePeriodicWork("sync", ExistingPeriodicWorkPolicy.KEEP,
      PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
        .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
        .build())
  }

  companion object {
    var isTablet = false
      private set

    /* For work that must outlive the screen that asked for it: a Stop pressed
       in the notification, a widget being drawn. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  }
}
