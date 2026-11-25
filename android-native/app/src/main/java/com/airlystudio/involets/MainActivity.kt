package com.airlystudio.involets

import android.content.Intent
import android.os.Bundle
import android.view.KeyEvent
import android.view.KeyboardShortcutGroup
import android.view.KeyboardShortcutInfo
import android.view.Menu
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import com.airlystudio.involets.shell.AppState
import com.airlystudio.involets.shell.EntryDraft
import com.airlystudio.involets.shell.LocalApp
import com.airlystudio.involets.shell.Root
import com.airlystudio.involets.shell.Screen
import com.airlystudio.involets.ui.InvoletsTheme
import kotlinx.coroutines.launch

/* The one activity. Edge to edge, resizable (a Chromebook window, a tablet's
   split screen, a foldable opened and closed), and the place links and
   shortcuts arrive: involets://connect?code=… from the desk's QR,
   involets://auth?code=… from Google, and the launcher's shortcuts. */
class MainActivity : ComponentActivity() {
  private val app: AppState get() = state ?: AppState(applicationContext).also { state = it }

  override fun onCreate(savedInstanceState: Bundle?) {
    installSplashScreen()
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null) handle(intent)
    /* a process Android ended while the app was away: back where it was */
    else if (fresh) savedInstanceState.getStringArrayList(NAV)?.let { app.nav.restore(it) }
    fresh = false
    setContent {
      CompositionLocalProvider(LocalApp provides app) {
        InvoletsTheme { Root() }
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    handle(intent)
  }

  override fun onResume() {
    super.onResume()
    if (app.session.phase == com.airlystudio.involets.model.SessionModel.Phase.Ready) lifecycleScope.launch { app.look() }
  }

  override fun onStop() {
    super.onStop()
    app.launch { app.desk.flushNow() }
  }

  /* The app's keyboard shortcuts: Ctrl or Meta with a key that nothing on the
     screen wanted (Android asks the activity last), and Escape for back. */
  override fun onKeyShortcut(keyCode: Int, event: KeyEvent): Boolean =
    com.airlystudio.involets.shell.shortcut(app, event) || super.onKeyShortcut(keyCode, event)

  /* Alt+Left goes back (a browser's and ChromeOS's own), F5 refreshes. */
  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
    if (event.repeatCount == 0 && app.session.phase == com.airlystudio.involets.model.SessionModel.Phase.Ready) {
      if (keyCode == KeyEvent.KEYCODE_DPAD_LEFT && event.isAltPressed && !event.isCtrlPressed && app.nav.back()) return true
      if (keyCode == KeyEvent.KEYCODE_F5) { app.launch { app.refresh() }; return true }
    }
    return super.onKeyDown(keyCode, event)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    outState.putStringArrayList(NAV, ArrayList(app.nav.save()))
  }

  private fun handle(intent: Intent?) {
    intent ?: return
    val data = intent.data
    if (data?.scheme == "involets") {
      val code = data.getQueryParameter("code") ?: return
      when (data.host) {
        "connect" -> app.session.connectCode = code
        "auth" -> app.launch { app.session.googleFinish(code) }
      }
      return
    }
    when (intent.action) {
      START -> app.launch { app.timer.refresh(); app.timer.startLatest() }
      ADD_TIME -> app.entry = EntryDraft(day = app.timer.today)
      NEW_INVOICE -> app.nav.push(Screen.NewInvoice(null), Screen.Top.Invoices)
      OPEN_TIMESHEET -> app.nav.open(Screen.Top.Timesheet)
      OPEN_INVOICES -> app.nav.open(Screen.Top.Invoices)
    }
  }

  /* Meta and / on a Chromebook or a keyboard: the shortcuts this app answers. */
  override fun onProvideKeyboardShortcuts(data: MutableList<KeyboardShortcutGroup>, menu: Menu?, deviceId: Int) {
    val ctrl = KeyEvent.META_CTRL_ON
    data += KeyboardShortcutGroup("Involets", listOf(
      KeyboardShortcutInfo("Overview", KeyEvent.KEYCODE_1, ctrl),
      KeyboardShortcutInfo("Timesheet", KeyEvent.KEYCODE_2, ctrl),
      KeyboardShortcutInfo("Projects", KeyEvent.KEYCODE_3, ctrl),
      KeyboardShortcutInfo("Clients", KeyEvent.KEYCODE_4, ctrl),
      KeyboardShortcutInfo("Invoices", KeyEvent.KEYCODE_5, ctrl),
      KeyboardShortcutInfo("Reports", KeyEvent.KEYCODE_6, ctrl),
      KeyboardShortcutInfo("Trash", KeyEvent.KEYCODE_7, ctrl),
      KeyboardShortcutInfo("Account", KeyEvent.KEYCODE_8, ctrl),
      KeyboardShortcutInfo("Settings", KeyEvent.KEYCODE_COMMA, ctrl),
      KeyboardShortcutInfo("Start or stop the timer", KeyEvent.KEYCODE_SPACE, ctrl or KeyEvent.META_SHIFT_ON),
      KeyboardShortcutInfo("Add time", KeyEvent.KEYCODE_T, ctrl),
      KeyboardShortcutInfo("New in this app", KeyEvent.KEYCODE_N, ctrl),
      KeyboardShortcutInfo("Refresh", KeyEvent.KEYCODE_R, ctrl),
      KeyboardShortcutInfo("Refresh", KeyEvent.KEYCODE_F5, 0),
      KeyboardShortcutInfo("Back", KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.META_ALT_ON),
    ))
    data += KeyboardShortcutGroup("Forms", listOf(
      KeyboardShortcutInfo("Save", KeyEvent.KEYCODE_S, ctrl),
      KeyboardShortcutInfo("Close a menu, dialog or the time editor", KeyEvent.KEYCODE_ESCAPE, 0),
    ))
  }

  companion object {
    const val START = "com.airlystudio.involets.action.START"
    const val ADD_TIME = "com.airlystudio.involets.action.ADD_TIME"
    const val NEW_INVOICE = "com.airlystudio.involets.action.NEW_INVOICE"
    const val OPEN_TIMESHEET = "com.airlystudio.involets.action.TIMESHEET"
    const val OPEN_INVOICES = "com.airlystudio.involets.action.INVOICES"

    /* one per process: see AppState */
    private var state: AppState? = null
    /* true until the first activity of this process has been made */
    private var fresh = true
    private const val NAV = "involets.nav"
  }
}
