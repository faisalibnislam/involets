package com.airlystudio.involets.shell

import androidx.compose.runtime.mutableStateListOf
import com.airlystudio.involets.R
import com.airlystudio.involets.ui.AppIcon

/* Where the app is: one stack, whose first entry is the app open (Overview,
   Projects, …) and whose rest are its pages. On a wide window a list and the
   page beside it show together (Navigation 3's list-detail scenes); on a
   phone the page covers the list, and back, predictive, uncovers it. */
sealed interface Screen {
  /* the apps, in the navigation suite's order */
  enum class Top(val label: String, val icon: AppIcon, val glyph: Int) : Screen {
    Overview("Overview", AppIcon.Overview, R.drawable.ic_house),
    Timesheet("Timesheet", AppIcon.Timesheet, R.drawable.ic_clock),
    Projects("Projects", AppIcon.Projects, R.drawable.ic_folder),
    Clients("Clients", AppIcon.Clients, R.drawable.ic_users),
    Invoices("Invoices", AppIcon.Invoices, R.drawable.ic_receipt_text),
    Reports("Reports", AppIcon.Reports, R.drawable.ic_chart_column),
    Trash("Trash", AppIcon.Trash, R.drawable.ic_trash_2),
    Account("Account", AppIcon.Account, R.drawable.ic_user),
    Settings("Settings", AppIcon.Settings, R.drawable.ic_settings),
    More("More", AppIcon.Overview, R.drawable.ic_layout_grid);

    /* opens its pages beside it on a wide window (a list-detail pair) */
    val hasDetail: Boolean get() = this == Projects || this == Clients || this == Invoices || this == Settings
  }

  data class Project(val id: String) : Screen
  data class Client(val id: String) : Screen
  data class Invoice(val id: String) : Screen
  data class NewInvoice(val project: String?) : Screen
  data class SettingsPage(val page: String) : Screen

  val isPage: Boolean get() = this !is Top
}

class Nav {
  val stack = mutableStateListOf<Screen>(Screen.Top.Overview)
  val top: Screen.Top get() = stack.first() as Screen.Top
  val page: Screen? get() = stack.drop(1).lastOrNull()

  fun open(top: Screen.Top) {
    if (stack.size == 1 && stack[0] == top) return
    stack.clear(); stack.add(top)
  }

  /* A page opened from a page of the same kind takes its place, so back goes
     to the list rather than through every page seen. */
  fun push(s: Screen, from: Screen.Top? = null) {
    if (from != null && top != from) open(from)
    val last = stack.last()
    if (last.isPage && last::class == s::class) stack[stack.lastIndex] = s
    else if (last != s) stack.add(s)
  }

  /* The stack as words, for the saved state when Android ends the process
     while the app is away, and back again. */
  fun save(): List<String> = stack.map { s ->
    when (s) {
      is Screen.Top -> "top:" + s.name
      is Screen.Project -> "project:" + s.id
      is Screen.Client -> "client:" + s.id
      is Screen.Invoice -> "invoice:" + s.id
      is Screen.NewInvoice -> "new-invoice:" + (s.project ?: "")
      is Screen.SettingsPage -> "settings:" + s.page
    }
  }

  fun restore(words: List<String>) {
    val screens = words.mapNotNull { w ->
      val (kind, v) = w.split(":", limit = 2).let { it[0] to it.getOrElse(1) { "" } }
      when (kind) {
        "top" -> Screen.Top.entries.firstOrNull { it.name == v }
        "project" -> Screen.Project(v)
        "client" -> Screen.Client(v)
        "invoice" -> Screen.Invoice(v)
        "new-invoice" -> Screen.NewInvoice(v.ifEmpty { null })
        "settings" -> Screen.SettingsPage(v)
        else -> null
      }
    }
    if (screens.firstOrNull() !is Screen.Top) return
    stack.clear(); stack.addAll(screens)
  }

  fun back(): Boolean {
    if (stack.size > 1) { stack.removeAt(stack.lastIndex); return true }
    if (top != Screen.Top.Overview) { open(Screen.Top.Overview); return true }
    return false
  }
}
