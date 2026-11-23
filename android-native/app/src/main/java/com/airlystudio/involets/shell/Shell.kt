package com.airlystudio.involets.shell

import android.Manifest
import android.os.Build
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.adaptive.ExperimentalMaterial3AdaptiveApi
import androidx.compose.material3.adaptive.navigation3.ListDetailSceneStrategy
import androidx.compose.material3.adaptive.navigation3.rememberListDetailSceneStrategy
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteDefaults
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteScaffold
import androidx.compose.material3.adaptive.navigationsuite.NavigationSuiteType
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import com.airlystudio.involets.R
import com.airlystudio.involets.live.Live
import com.airlystudio.involets.model.SessionModel
import com.airlystudio.involets.screens.AccountScreen
import com.airlystudio.involets.screens.ClientScreen
import com.airlystudio.involets.screens.ClientsScreen
import com.airlystudio.involets.screens.InvoiceScreen
import com.airlystudio.involets.screens.InvoicesScreen
import com.airlystudio.involets.screens.MoreScreen
import com.airlystudio.involets.screens.NewInvoiceScreen
import com.airlystudio.involets.screens.OverviewScreen
import com.airlystudio.involets.screens.ProjectScreen
import com.airlystudio.involets.screens.ProjectsScreen
import com.airlystudio.involets.screens.ReportsScreen
import com.airlystudio.involets.screens.SettingsPageScreen
import com.airlystudio.involets.screens.SettingsScreen
import com.airlystudio.involets.screens.TimesheetScreen
import com.airlystudio.involets.screens.TrashScreen
import com.airlystudio.involets.session.CodeScreen
import com.airlystudio.involets.session.ConnectQuestion
import com.airlystudio.involets.session.SignInScreen
import com.airlystudio.involets.timer.EntrySheet
import com.airlystudio.involets.ui.AssetImage
import com.airlystudio.involets.ui.Avatar
import com.airlystudio.involets.ui.Banner
import com.airlystudio.involets.ui.Corner
import com.airlystudio.involets.ui.Glyph
import com.airlystudio.involets.ui.Mark
import com.airlystudio.involets.ui.MenuItem
import com.airlystudio.involets.ui.MenuLine
import com.airlystudio.involets.ui.PaperMenu
import com.airlystudio.involets.ui.Type
import com.airlystudio.involets.ui.paper
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* The width the window gives, for every screen's choices (one column or two,
   cards in a row or a grid). A Chromebook window or a foldable changes it
   while the app runs. */
val LocalWide = compositionLocalOf { false }
@OptIn(ExperimentalSharedTransitionApi::class)
val LocalShared = compositionLocalOf<SharedTransitionScope?> { null }

@Composable
fun Root() {
  val app = LocalApp.current
  ConnectQuestion()
  when (app.session.phase) {
    SessionModel.Phase.SignedOut -> SignInScreen()
    SessionModel.Phase.Code -> CodeScreen()
    SessionModel.Phase.Ready -> Main()
  }
}

@OptIn(ExperimentalMaterial3AdaptiveApi::class, ExperimentalSharedTransitionApi::class, ExperimentalMaterial3Api::class)
@Composable
private fun Main() {
  val app = LocalApp.current
  val nav = app.nav
  val p = paper
  val width = LocalConfiguration.current.screenWidthDp
  val layout = when {
    width < 600 -> NavigationSuiteType.NavigationBar
    width < 1240 -> NavigationSuiteType.NavigationRail
    else -> NavigationSuiteType.NavigationDrawer
  }
  val compact = layout == NavigationSuiteType.NavigationBar
  val bar = listOf(Screen.Top.Overview, Screen.Top.Timesheet, Screen.Top.Projects, Screen.Top.Invoices, Screen.Top.More)
  val tops = if (compact) bar else Screen.Top.entries.filter { it != Screen.Top.More }

  /* the first look, and whenever something outside the app changed the timer */
  LaunchedEffect(Unit) {
    app.refresh()
    Live.changes.collect { app.timer.refresh(); app.desk.load() }
  }
  /* the running clock moves once a second while it is on screen */
  val running = app.timer.running
  LaunchedEffect(running?.entryID) {
    while (running != null) { app.timer.tick(); delay(1000) }
  }
  AskForNotifications()

  BackHandler(enabled = nav.stack.size == 1 && nav.top != Screen.Top.Overview) { nav.open(Screen.Top.Overview) }

  val itemColors = NavigationSuiteDefaults.itemColors(
    navigationBarItemColors = NavigationBarItemDefaults.colors(indicatorColor = p.blue, selectedIconColor = Color.Black,
      selectedTextColor = p.ink, unselectedIconColor = p.muted, unselectedTextColor = p.muted),
    navigationRailItemColors = NavigationRailItemDefaults.colors(indicatorColor = p.blue, selectedIconColor = Color.Black,
      selectedTextColor = p.ink, unselectedIconColor = p.muted, unselectedTextColor = p.muted),
    navigationDrawerItemColors = NavigationDrawerItemDefaults.colors(selectedContainerColor = p.blue, selectedIconColor = Color.Black,
      selectedTextColor = Color.Black, unselectedIconColor = p.muted, unselectedTextColor = p.ink, unselectedContainerColor = Color.Transparent),
  )

  Box(Modifier.fillMaxSize().background(p.page)) {
    NavigationSuiteScaffold(
      layoutType = layout,
      containerColor = p.page,
      navigationSuiteColors = NavigationSuiteDefaults.colors(
        navigationBarContainerColor = p.card, navigationRailContainerColor = p.page, navigationDrawerContainerColor = p.page,
        navigationBarContentColor = p.ink, navigationRailContentColor = p.ink, navigationDrawerContentColor = p.ink),
      navigationSuiteItems = {
        for (t in tops) {
          val selected = nav.top == t || (t == Screen.Top.More && compact && nav.top !in bar)
          item(
            selected = selected,
            onClick = { nav.open(t) },
            icon = { Glyph(t.glyph, size = 22.dp, tint = if (selected) Color.Black else p.muted) },
            label = { Text(t.label, style = Type.micro, maxLines = 1) },
            colors = itemColors,
          )
        }
      },
    ) {
      CompositionLocalProvider(LocalWide provides (width >= 840)) {
        Box(Modifier.fillMaxSize()) {
          /* the chosen wallpaper, behind Overview only */
          if (nav.top == Screen.Top.Overview && nav.stack.size == 1) {
            AssetImage(app.wallpaper.path, Modifier.fillMaxSize(), width = 1600)
          }
          Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))) {
            TopStrip(compact)
            Notices()
            SharedTransitionLayout(Modifier.weight(1f)) {
              CompositionLocalProvider(LocalShared provides this) {
                val strategy = rememberListDetailSceneStrategy<Screen>()
                NavDisplay(
                  backStack = nav.stack,
                  onBack = { nav.back() },
                  sceneStrategies = listOf(strategy),
                  sharedTransitionScope = this,
                  entryProvider = { key -> entry(key) },
                )
              }
            }
          }
          ToastHost(Modifier.align(Alignment.BottomCenter))
        }
      }
    }
  }

  app.entry?.let { draft ->
    val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = { app.entry = null }, sheetState = sheet, containerColor = p.card, shape = Corner.sheet) {
      EntrySheet(draft) { app.entry = null }
    }
  }
}

@OptIn(ExperimentalMaterial3AdaptiveApi::class)
private fun entry(key: Screen): NavEntry<Screen> {
  val list = ListDetailSceneStrategy.listPane(detailPlaceholder = { Placeholder(key) })
  val detail = ListDetailSceneStrategy.detailPane()
  return when (key) {
    Screen.Top.Overview -> NavEntry(key) { OverviewScreen() }
    Screen.Top.Timesheet -> NavEntry(key) { TimesheetScreen() }
    Screen.Top.Projects -> NavEntry(key, metadata = list) { ProjectsScreen() }
    Screen.Top.Clients -> NavEntry(key, metadata = list) { ClientsScreen() }
    Screen.Top.Invoices -> NavEntry(key, metadata = list) { InvoicesScreen() }
    Screen.Top.Reports -> NavEntry(key) { ReportsScreen() }
    Screen.Top.Trash -> NavEntry(key) { TrashScreen() }
    Screen.Top.Account -> NavEntry(key) { AccountScreen() }
    Screen.Top.Settings -> NavEntry(key, metadata = list) { SettingsScreen() }
    Screen.Top.More -> NavEntry(key) { MoreScreen() }
    is Screen.Project -> NavEntry(key, metadata = detail) { ProjectScreen(key.id) }
    is Screen.Client -> NavEntry(key, metadata = detail) { ClientScreen(key.id) }
    is Screen.Invoice -> NavEntry(key, metadata = detail) { InvoiceScreen(key.id) }
    is Screen.NewInvoice -> NavEntry(key, metadata = detail) { NewInvoiceScreen(key.project) }
    is Screen.SettingsPage -> NavEntry(key, metadata = detail) { SettingsPageScreen(key.page) }
  }
}

/* The empty side of a list-detail pair, before anything is picked. */
@Composable
private fun Placeholder(key: Screen) {
  val p = paper
  val (icon, text) = when (key) {
    Screen.Top.Projects -> R.drawable.ic_folder to "Pick a project to see its time, its invoices and its money."
    Screen.Top.Clients -> R.drawable.ic_users to "Pick a client to see their projects and invoices."
    Screen.Top.Invoices -> R.drawable.ic_receipt_text to "Pick an invoice to see it, mark it sent or paid, or share its PDF."
    else -> R.drawable.ic_settings to "Pick a section to change it."
  }
  Box(Modifier.fillMaxSize().padding(16.dp).clip(Corner.sheet).background(p.card).border(1.dp, p.line, Corner.sheet), contentAlignment = Alignment.Center) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.widthIn(max = 320.dp).padding(24.dp)) {
      Glyph(icon, size = 28.dp, tint = p.faint)
      Spacer(Modifier.height(12.dp))
      Text(text, style = Type.body, color = p.muted, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    }
  }
}

/* The keyboard, on a Chromebook or a tablet's: the apps by number, the timer,
   new things, refresh and back. Called by MainActivity before anything else
   sees the key, so it works whether or not something has focus. */
fun shortcut(app: AppState, e: android.view.KeyEvent): Boolean {
  if (e.action != android.view.KeyEvent.ACTION_DOWN || e.repeatCount > 0) return false
  if (app.session.phase != com.airlystudio.involets.model.SessionModel.Phase.Ready) return false
  val mod = e.isCtrlPressed || e.isMetaPressed
  if (!mod) return false
  val tops = mapOf(android.view.KeyEvent.KEYCODE_1 to Screen.Top.Overview, android.view.KeyEvent.KEYCODE_2 to Screen.Top.Timesheet,
    android.view.KeyEvent.KEYCODE_3 to Screen.Top.Projects, android.view.KeyEvent.KEYCODE_4 to Screen.Top.Clients,
    android.view.KeyEvent.KEYCODE_5 to Screen.Top.Invoices, android.view.KeyEvent.KEYCODE_6 to Screen.Top.Reports,
    android.view.KeyEvent.KEYCODE_7 to Screen.Top.Trash, android.view.KeyEvent.KEYCODE_8 to Screen.Top.Account,
    android.view.KeyEvent.KEYCODE_COMMA to Screen.Top.Settings)
  tops[e.keyCode]?.let { app.nav.open(it); return true }
  when (e.keyCode) {
    android.view.KeyEvent.KEYCODE_SPACE -> if (e.isShiftPressed) {
      app.launch { if (app.timer.running != null) app.timer.stop() else app.timer.startLatest() }
      return true
    }
    android.view.KeyEvent.KEYCODE_T -> { app.entry = EntryDraft(day = app.timer.today); return true }
    android.view.KeyEvent.KEYCODE_R -> { app.launch { app.refresh() }; return true }
    android.view.KeyEvent.KEYCODE_N -> {
      when (app.nav.top) {
        Screen.Top.Invoices -> app.nav.push(Screen.NewInvoice(null))
        Screen.Top.Timesheet, Screen.Top.Overview -> app.entry = EntryDraft(day = app.timer.today)
        else -> NewThing.ask(app.nav.top)
      }
      return true
    }
  }
  return false
}

/* A "new" asked for from the keyboard, answered by the screen that owns it. */
object NewThing {
  var asked by mutableStateOf<Screen.Top?>(null)
  fun ask(top: Screen.Top) { asked = top }
}

/* The space you are in, the timer while it runs, and you. */
@Composable
private fun TopStrip(compact: Boolean) {
  val app = LocalApp.current
  val p = paper
  val scope = rememberCoroutineScope()
  val onWall = app.nav.top == Screen.Top.Overview && app.nav.stack.size == 1
  Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    SpaceSwitcher(Modifier.weight(1f, fill = false))
    Spacer(Modifier.weight(1f))
    app.timer.running?.let { run ->
      Row(
        Modifier.clip(Corner.pill).background(p.primary).clickable { app.nav.open(Screen.Top.Timesheet) }
          .padding(start = 12.dp, end = 4.dp).heightIn(min = 40.dp),
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(p.blue))
        Spacer(Modifier.width(8.dp))
        if (!compact) {
          Text(run.project, style = Type.micro, color = p.onPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 160.dp))
          Spacer(Modifier.width(8.dp))
        }
        Text(clockText(app.timer.runningSeconds), style = Type.item, color = p.onPrimary)
        IconButton(onClick = { scope.launch { app.timer.stop() } }, modifier = Modifier.size(36.dp).semantics { contentDescription = "Stop the timer" }) {
          Glyph(R.drawable.ic_square, size = 15.dp, tint = p.onPrimary)
        }
      }
    }
    if (app.timer.running == null) app.timer.snap?.elsewhere?.let { away ->
      Row(Modifier.clip(Corner.pill).background(p.card).border(1.dp, p.line, Corner.pill).clickable {
        app.launch { app.switchSpace(app.desk.companies?.teams?.firstOrNull { it.name == away.name }?.id ?: "") }
      }.padding(horizontal = 12.dp).heightIn(min = 40.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(p.blue))
        Spacer(Modifier.width(8.dp))
        Text(if (compact) "Running elsewhere" else "Running in " + away.name, style = Type.micro, color = p.ink, maxLines = 1)
      }
    }
    AccountButton(onWall)
  }
}

fun clockText(seconds: Long): String {
  val s = maxOf(0, seconds)
  return "%d:%02d:%02d".format(s / 3600, (s / 60) % 60, s % 60)
}

@Composable
private fun SpaceSwitcher(modifier: Modifier = Modifier) {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  var open by remember { mutableStateOf(false) }
  val companies = desk.companies?.teams ?: emptyList()
  val current = companies.firstOrNull { it.id == desk.space }
  Box(modifier) {
    Row(
      Modifier.clip(Corner.pill).background(p.card).border(1.dp, p.line, Corner.pill).clickable { open = true }
        .heightIn(min = 40.dp).padding(start = 6.dp, end = 12.dp)
        .semantics { contentDescription = "Space: " + (current?.name ?: "Personal") },
      verticalAlignment = Alignment.CenterVertically,
    ) {
      if (current != null) Mark(current.name, current.mark, size = 28.dp)
      else Avatar(desk.me?.avatar, desk.me?.avatarPhoto, desk.me?.name ?: "", size = 28.dp)
      Spacer(Modifier.width(8.dp))
      Text(current?.name ?: "Personal", style = Type.item, color = p.ink, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 180.dp))
      Spacer(Modifier.width(4.dp))
      Glyph(R.drawable.ic_chevron_down, size = 15.dp, tint = p.muted)
    }
    val items = buildList {
      add(MenuItem("Personal", R.drawable.ic_user, checked = desk.space.isEmpty()) { app.launch { app.switchSpace("") } })
      for (c in companies) add(MenuItem(c.name + if (!c.active) " (read-only)" else "", R.drawable.ic_building_2, checked = c.id == desk.space) {
        app.launch { app.switchSpace(c.id) }
      })
      add(MenuLine)
      add(MenuItem("Companies on the desk", R.drawable.ic_external_link) { app.openDesk("/app?app=settings&tab=companies") })
    }
    PaperMenu(open, { open = false }, items)
  }
}

@Composable
private fun AccountButton(onWall: Boolean) {
  val app = LocalApp.current
  val me = app.desk.me
  var open by remember { mutableStateOf(false) }
  Box {
    Box(Modifier.clip(CircleShape).clickable { open = true }.padding(2.dp).semantics { contentDescription = "Your account" }) {
      Avatar(me?.avatar, me?.avatarPhoto, me?.name ?: "", size = 36.dp)
    }
    PaperMenu(open, { open = false }, listOf(
      MenuItem("Account", R.drawable.ic_user) { app.nav.open(Screen.Top.Account) },
      MenuItem("Settings", R.drawable.ic_settings) { app.nav.open(Screen.Top.Settings) },
      MenuItem("Open the desk", R.drawable.ic_external_link) { app.openDesk() },
      MenuLine,
      MenuItem("Sign out", R.drawable.ic_log_out) { app.launch { app.signOut() } },
    ))
  }
}

/* What the whole app should know: a read-only company, a save that did not go. */
@Composable
private fun Notices() {
  val app = LocalApp.current
  val desk = app.desk
  val p = paper
  Column(Modifier.padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    if (desk.readOnly) Banner(com.airlystudio.involets.data.DeskStore.READ_ONLY, icon = R.drawable.ic_lock)
    desk.trouble?.let { t ->
      if (t != com.airlystudio.involets.data.DeskStore.READ_ONLY) Banner(t, tone = p.sunk, onClose = { desk.trouble = null })
    }
  }
}

@Composable
private fun ToastHost(modifier: Modifier) {
  val app = LocalApp.current
  val p = paper
  val t = app.toast
  LaunchedEffect(t?.at) { if (t != null) { delay(4000); if (app.toast?.at == t.at) app.dismissToast() } }
  AnimatedVisibility(t != null, modifier.navigationBarsPadding().padding(16.dp), enter = fadeIn() + slideInVertically { it / 2 }, exit = fadeOut() + slideOutVertically { it / 2 }) {
    val shown = t ?: return@AnimatedVisibility
    Row(Modifier.clip(Corner.pill).background(p.primary).padding(start = 18.dp, end = 6.dp).heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
      Text(shown.text, style = Type.body, color = p.onPrimary, modifier = Modifier.padding(vertical = 10.dp))
      if (shown.action != null) {
        Spacer(Modifier.width(8.dp))
        Text(shown.action, style = Type.item, color = p.blue, modifier = Modifier.clip(Corner.pill).clickable { app.dismissToast(); shown.onAction?.invoke() }
          .padding(horizontal = 12.dp, vertical = 10.dp))
      } else Spacer(Modifier.width(12.dp))
    }
  }
}

@Composable
private fun AskForNotifications() {
  if (Build.VERSION.SDK_INT < 33) return
  val context = LocalContext.current
  val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
  LaunchedEffect(Unit) {
    val prefs = context.getSharedPreferences("involets", 0)
    if (!Live.canNotify(context) && !prefs.getBoolean("askedNotify", false)) {
      prefs.edit().putBoolean("askedNotify", true).apply()
      launcher.launch(Manifest.permission.POST_NOTIFICATIONS)
    }
  }
}

/* A screen's frame: its title (and a back arrow on a page), its actions, and
   a scrolling column held to a readable width on a wide window. */
@Composable
fun Page(
  title: String,
  modifier: Modifier = Modifier,
  subtitle: String? = null,
  back: Boolean = false,
  maxWidth: Dp = 980.dp,
  onWall: Boolean = false,
  actions: @Composable () -> Unit = {},
  content: LazyListScope.() -> Unit,
) {
  val app = LocalApp.current
  val p = paper
  Box(modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
    LazyColumn(
      Modifier.widthIn(max = maxWidth).fillMaxSize(),
      contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 96.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      item(key = "head") {
        Row(Modifier.fillMaxWidth().padding(bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
          if (back) {
            IconButton(onClick = { app.nav.back() }, modifier = Modifier.semantics { contentDescription = "Back" }) {
              Glyph(R.drawable.ic_arrow_left, size = 22.dp, tint = if (onWall) Color.White else p.ink)
            }
          }
          Column(Modifier.weight(1f)) {
            Text(title, style = Type.pageTitle, color = if (onWall) Color.White else p.ink, maxLines = 2, overflow = TextOverflow.Ellipsis)
            subtitle?.let { Text(it, style = Type.body, color = if (onWall) Color.White.copy(alpha = .92f) else p.muted) }
          }
          Row(verticalAlignment = Alignment.CenterVertically) { actions() }
        }
      }
      content()
    }
  }
}

