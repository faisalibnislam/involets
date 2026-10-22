package com.airlystudio.involets.live

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.airlystudio.involets.data.Client

/* The quarter-hourly look at the account (InvoletsApp schedules it): a timer
   started or stopped on the desk or in Chrome shows here without the app
   being opened. Nothing to do when signed out. */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    if (!Client.signedIn) {
      Live.sync(applicationContext, null)
      TimerWidget.updateAll(applicationContext, null)
      return Result.success()
    }
    Live.refresh(applicationContext)
    return Result.success()
  }
}
