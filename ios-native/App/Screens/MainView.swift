import SwiftUI

/* The app's frame: a tab bar on iPhone and a sidebar on iPad, the system's
 * own (TabView, sidebar-adaptable). On iPhone the bar holds Today,
 * Timesheet, Projects, Invoices and Search, which is as many as it shows
 * without a More tab; Clients, Reports, Trash and Settings are reached from
 * Today and the account button, and all of them sit in the sidebar on iPad. */
struct MainView: View {
  @Environment(Navigator.self) private var nav
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(\.horizontalSizeClass) private var width

  var body: some View {
    @Bindable var nav = nav
    @Bindable var timer = timer
    TabView(selection: $nav.tab) {
      Tab(AppSection.today.title, systemImage: AppSection.today.symbol, value: AppSection.today) {
        NavigationStack(path: $nav.todayPath) { TodayView().routes() }
      }
      Tab(AppSection.timesheet.title, systemImage: AppSection.timesheet.symbol, value: AppSection.timesheet) {
        NavigationStack(path: $nav.timesheetPath) { TimesheetView().routes() }
      }

      Tab(AppSection.projects.title, systemImage: AppSection.projects.symbol, value: AppSection.projects) {
        ProjectsSplit()
      }
      Tab(AppSection.invoices.title, systemImage: AppSection.invoices.symbol, value: AppSection.invoices) {
        InvoicesSplit()
      }
      .badge(desk.overdue.count)

      /* On iPad only: an iPhone's bar shows four tabs and Search, and
         anything more becomes a More tab. */
      if width == .regular {
        TabSection("More") {
          Tab(AppSection.clients.title, systemImage: AppSection.clients.symbol, value: AppSection.clients) {
            ClientsSplit()
          }
          Tab(AppSection.reports.title, systemImage: AppSection.reports.symbol, value: AppSection.reports) {
            NavigationStack(path: $nav.reportsPath) { ReportsView().routes() }
          }
          Tab(AppSection.trash.title, systemImage: AppSection.trash.symbol, value: AppSection.trash) {
            NavigationStack(path: $nav.trashPath) { TrashView().routes() }
          }
          Tab(AppSection.settings.title, systemImage: AppSection.settings.symbol, value: AppSection.settings) {
            NavigationStack(path: $nav.settingsPath) { SettingsView().routes() }
          }
        }
      }

      Tab(value: AppSection.search, role: .search) {
        NavigationStack(path: $nav.searchPath) { SearchView().routes() }
      }
    }
    .tabViewStyle(.sidebarAdaptable)
    .tabBarMinimizeBehavior(.onScrollDown)
    .tabViewSidebarHeader { SidebarHeader() }
    .tabViewBottomAccessory { TimerAccessory() }
    .onChange(of: width, initial: true) { _, w in nav.compact = w != .regular }
    /* a project made or changed here is one the timer can run on: the
       timer's own list (/api/extension) is asked again once a save lands */
    .onChange(of: desk.syncing) { was, now in
      if was && !now { Task { _ = await timer.refresh() } }
    }
    .sheet(item: $timer.sheet) { draft in
      EntryEditor(draft: draft)
    }
    .sheet(isPresented: $nav.showingAccount) {
      NavigationStack { SettingsView(asSheet: true).routes() }
    }
    .sheet(item: Binding(
      get: { nav.newInvoiceFor.map { NewInvoiceRequest(project: $0) } },
      set: { if $0 == nil { nav.newInvoiceFor = nil } }
    )) { request in
      NewInvoiceSheet(projectID: request.project)
    }
  }
}

private struct NewInvoiceRequest: Identifiable {
  var project: String?
  var id: String { project ?? "-" }
}

/* The iPad sidebar's head: whose space this is, and the switcher. */
private struct SidebarHeader: View {
  var body: some View {
    SpaceMenu(style: .sidebar)
      .frame(maxWidth: .infinity, alignment: .leading)
  }
}
