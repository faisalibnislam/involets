package com.airlystudio.involets.shell

import android.content.Context
import android.net.Uri
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import com.airlystudio.involets.data.Client
import com.airlystudio.involets.data.DeskBackend
import com.airlystudio.involets.data.DeskStore
import com.airlystudio.involets.data.LiveBackend
import com.airlystudio.involets.data.Snapshot
import com.airlystudio.involets.data.Vault
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.live.Widgets
import com.airlystudio.involets.model.SessionModel
import com.airlystudio.involets.model.TimerModel
import com.airlystudio.involets.model.Wallpaper
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch

/* Everything the screens share, made once per process so a window resized, a
   phone unfolded or a Chromebook's window dragged wider keeps its place. */
class AppState(
  private val context: Context,
  backend: DeskBackend,
  phase: SessionModel.Phase,
  snapshot: Snapshot?,
  wallpaper: Wallpaper,
  /* false only in a preview (src/screenshotTest): nothing is fetched and no
     effect reaches the network, the Keystore or anything outside the app */
  val live: Boolean = true,
) {
  /* The app's own: the account through the Client, and what this device
     remembers (the sign-in, the last week fetched, the wallpaper). */
  constructor(context: Context) : this(context, LiveBackend, SessionModel.remembered(), Client.cached(), Wallpaper.remembered)

  val scope = MainScope()
  val session = SessionModel(phase)
  val desk = DeskStore(backend, scope)
  val timer = TimerModel(context, snapshot)
  val nav = Nav()

  var wallpaper by mutableStateOf(wallpaper); private set
  /* a line at the foot of the window: "Saved", "Moved to the trash" */
  var toast by mutableStateOf<Toast?>(null); private set
  /* the time editor, over whatever is open */
  var entry by mutableStateOf<EntryDraft?>(null)
  /* the space and account sheet on a phone */
  var spaceSheet by mutableStateOf(false)

  data class Toast(val text: String, val action: String? = null, val onAction: (() -> Unit)? = null, val at: Long = System.nanoTime())

  fun say(text: String, action: String? = null, onAction: (() -> Unit)? = null) { toast = Toast(text, action, onAction) }
  fun dismissToast() { toast = null }

  /* The window made again (a resize, a fold, a turn) asks for a look as well;
     one look every few seconds is enough. A refresh asked for is never held. */
  private var lastLook = 0L
  suspend fun look() {
    val now = System.currentTimeMillis()
    if (now - lastLook < 5_000) return
    refresh()
  }

  /* The desk's records and the timer, read again; then everything outside the
     app follows. */
  suspend fun refresh() {
    lastLook = System.currentTimeMillis()
    timer.refresh()
    desk.refresh()
    adoptWallpaper()
    if (desk.loaded) Widgets.keepFigures(context, desk)
    Live.refresh(context, timer.snap)
    session.lost()
  }

  fun adoptWallpaper() {
    desk.paper?.let { id -> val w = Wallpaper.named(id); wallpaper = w; Vault.wallpaper = w.id }
  }

  fun pickWallpaper(w: Wallpaper) {
    val was = wallpaper
    wallpaper = w
    Vault.wallpaper = w.id
    desk.pickWallpaper(w.id) { ok -> if (!ok) { wallpaper = was; Vault.wallpaper = was.id; say("We couldn't save that. Try again.") } }
  }

  suspend fun switchSpace(team: String) {
    desk.switchSpace(team)
    Client.setSpace(team)
    nav.open(Screen.Top.Overview)
    refresh()
  }

  suspend fun signOut() {
    desk.flushNow()
    session.signOut()
    desk.reset()
    nav.open(Screen.Top.Overview)
    Live.sync(context, null)
    Widgets.updateAll(context)
  }

  /* The desk, for what stays there (Brand, Support, the App Store, Settings
     this app does not have), in a Custom Tab. */
  fun openDesk(path: String = "/app") = openUrl(Client.site + path)

  fun openUrl(url: String) {
    runCatching {
      CustomTabsIntent.Builder().setShowTitle(true).build().apply { intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK) }
        .launchUrl(context, Uri.parse(url))
    }
  }

  fun launch(block: suspend () -> Unit) { scope.launch { block() } }
}

/* What the time editor is editing: a new entry (id null) or one of yours. */
data class EntryDraft(
  val id: String? = null,
  val project: String? = null,
  val description: String = "",
  val minutes: Int = 0,
  val billable: Boolean = true,
  val day: String,
)

val LocalApp = staticCompositionLocalOf<AppState> { error("AppState is provided by MainActivity") }

/* Where a screen runs work that changes the account (a save, a stop, a sign-in,
   a password): the app's own scope, which lives for the process. A resize, a
   fold or a turn makes the activity again, and a composable's own scope would
   be cancelled with it, cutting a save off halfway (a recurring project kept
   without its schedule). Work that needs the activity, like sharing a PDF,
   keeps rememberCoroutineScope. */
@Composable
fun rememberWorkScope(): CoroutineScope = LocalApp.current.scope
