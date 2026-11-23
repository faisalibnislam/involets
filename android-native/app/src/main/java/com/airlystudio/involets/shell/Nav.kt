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
    More("More", AppIcon.Overview, R.drawable.ic_layout_grid),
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

  fun back(): Boolean {
    if (stack.size > 1) { stack.removeAt(stack.lastIndex); return true }
    if (top != Screen.Top.Overview) { open(Screen.Top.Overview); return true }
    return false
  }
}
