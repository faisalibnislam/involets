package com.airlystudio.involets

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.RunningClock
import com.airlystudio.involets.ui.AppModel
import com.airlystudio.involets.ui.CodeScreen
import com.airlystudio.involets.ui.InvoletsTheme
import com.airlystudio.involets.ui.PanelScreen
import com.airlystudio.involets.ui.Paper
import com.airlystudio.involets.ui.SignInScreen
import com.airlystudio.involets.ui.Wordmark
import kotlinx.coroutines.launch

/* The one screen: signing in, the code, or the timer. */
class MainActivity : ComponentActivity() {
  private val model: AppModel by viewModels()

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null) intent?.data?.let { model.open(it) }

    /* back on screen: the account is asked again */
    lifecycleScope.launch {
      repeatOnLifecycle(Lifecycle.State.STARTED) {
        if (model.phase == AppModel.Phase.Ready) model.refresh()
      }
    }

    setContent {
      InvoletsTheme {
        /* The clock sits in the notification, so the first Start asks once
           whether it may (Android 13 and later). Asked or not, the timer runs. */
        val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
          if (granted) Live.sync(this, RunningClock.of(model.snapshot))
        }
        LaunchedEffect(model.wantsNotifications) {
          if (model.wantsNotifications && Build.VERSION.SDK_INT >= 33) ask.launch(Manifest.permission.POST_NOTIFICATIONS)
          model.wantsNotifications = false
        }

        when (model.phase) {
          AppModel.Phase.Loading -> Column(
            Modifier.fillMaxSize().background(Paper.raised),
            verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically),
            horizontalAlignment = Alignment.CenterHorizontally,
          ) {
            Wordmark(26.dp)
            CircularProgressIndicator(Modifier.size(20.dp), color = Paper.title, strokeWidth = 2.dp)
          }
          AppModel.Phase.SignedOut -> SignInScreen(model)
          AppModel.Phase.NeedsCode -> CodeScreen(model)
          AppModel.Phase.Ready -> PanelScreen(model)
        }
      }
    }
  }

  /* involets://connect and involets://auth, while the app is already open
     (singleTask): a scanned QR from the Camera, or Google sending you back. */
  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    intent.data?.let { model.open(it) }
  }
}
