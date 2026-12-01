package com.airlystudio.involets

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.SyncWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import java.util.concurrent.TimeUnit

/* Involets for Android: the desk's core, native, on phones, tablets,
   foldables and Chromebooks. */
class InvoletsApp : Application() {
  override fun onCreate() {
    super.onCreate()
    /* crash reports first, so a crash while the app starts is caught too */
    CrashReports.start(this)
    Vault.init(this)
    CrashReports.signedIn(Vault.session()?.accessToken)
    val c = resources.configuration
    Client.deviceKind = when {
      packageManager.hasSystemFeature("org.chromium.arc") || packageManager.hasSystemFeature("android.hardware.type.pc") -> "desktop"
      c.smallestScreenWidthDp >= 600 -> "tablet"
      else -> "phone"
    }

    val nm = getSystemService(NotificationManager::class.java)
    /* The running timer's notification: quiet, because it is a clock and not news. */
    nm.createNotificationChannel(NotificationChannel(Live.CHANNEL, getString(R.string.channel_timer), NotificationManager.IMPORTANCE_LOW).apply {
      description = getString(R.string.channel_timer_description)
      setShowBadge(false)
    })
    nm.createNotificationChannel(NotificationChannel(Live.CHANNEL_RECURRING, getString(R.string.channel_recurring), NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = getString(R.string.channel_recurring_description)
    })

    /* Every quarter of an hour, with a connection, everything outside the app
       is made to agree with the account again. */
    WorkManager.getInstance(this).enqueueUniquePeriodicWork("sync", ExistingPeriodicWorkPolicy.KEEP,
      PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES)
        .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
        .build())
  }

  companion object {
    /* For work that must outlive the screen that asked for it: a Stop pressed
       in the notification, a widget being drawn, the tile. */
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  }
}
