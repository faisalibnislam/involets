package com.airlystudio.involets.preview

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.navigationevent.compose.LocalNavigationEventDispatcherOwner
import androidx.navigationevent.compose.rememberNavigationEventDispatcherOwner
import com.airlystudio.involets.data.Clock
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.model.SessionModel
import com.airlystudio.involets.model.Wallpaper
import com.airlystudio.involets.shell.AppState
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.Root
import com.airlystudio.involets.ui.InvoletsTheme
import kotlinx.coroutines.runBlocking
import java.time.ZoneOffset

/* An AppState for a preview: the seeded account behind its DeskStore, read
   once before the first frame; no sign-in in the Keystore, no network, no
   effects (AppState.live is false); the clock held at Seed.now. `arrange`
   opens whatever the preview shows. */
@Composable
fun rememberPreviewApp(
  phase: SessionModel.Phase = SessionModel.Phase.Ready,
  space: String = "",
  arrange: AppState.() -> Unit = {},
): AppState {
  val context = LocalContext.current
  return remember(phase, space) {
    Clock.fixed = Seed.now
    Clock.zone = ZoneOffset.UTC
    /* preferences only (the invoice client filter reads them); never the Keystore */
    Vault.init(context)
    AppState(context, SeededAccount(space), phase, snapshot = null, wallpaper = Wallpaper.standard, live = false).apply {
      if (phase == SessionModel.Phase.Ready) runBlocking { desk.refresh() }
      arrange()
    }
  }
}

/* The whole app as MainActivity draws it, around a preview's AppState. The
   activity gives Navigation 3 its back events; a preview has no activity, so
   it gets a dispatcher of its own. */
@Composable
fun InvoletsPreview(app: AppState) {
  val back = rememberNavigationEventDispatcherOwner(parent = null)
  CompositionLocalProvider(LocalApp provides app, LocalNavigationEventDispatcherOwner provides back) {
    InvoletsTheme { Root() }
  }
}
