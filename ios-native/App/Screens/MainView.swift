import SwiftUI

/* The app's frame (December 2026, the owner's design): no system tab bar or
 * sidebar, whose Liquid Glass looked out of place beside the desk. Home is
 * the wallpaper with every app's icon; each app opens full screen with the
 * system's own navigation inside it. On iPad the desk's white dock stands at
 * the bottom of every screen, Home included: Home, Timesheet, Projects and
 * Invoices. On iPhone there is no dock (the owner's call, December 2026):
 * each app's first screen has Home at its top left (homeButton()). While the
 * timer runs, a white pill at the bottom shows it, except on Home, where the
 * timer card already does. */
struct MainView: View {
  @Environment(Navigator.self) private var nav
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(\.horizontalSizeClass) private var width

  var body: some View {
    @Bindable var nav = nav
    @Bindable var timer = timer
    ZStack {
      switch nav.tab {
      case .today: NavigationStack(path: $nav.todayPath) { TodayView().routes() }
      case .overview: NavigationStack(path: $nav.overviewPath) { OverviewView().homeButton().routes() }
      case .timesheet: NavigationStack(path: $nav.timesheetPath) { TimesheetView().homeButton().routes() }
      case .projects: ProjectsSplit()
      case .clients: ClientsSplit()
      case .invoices: InvoicesSplit()
      case .reports: NavigationStack(path: $nav.reportsPath) { ReportsView().homeButton().routes() }
      case .trash: NavigationStack(path: $nav.trashPath) { TrashView().homeButton().routes() }
      case .settings: NavigationStack(path: $nav.settingsPath) { SettingsView().homeButton().routes() }
      case .search: NavigationStack(path: $nav.searchPath) { SearchView().homeButton().routes() }
      }
    }
    .safeAreaInset(edge: .bottom, spacing: 0) {
      VStack(spacing: 8) {
        if timer.isRunning && nav.tab != .today {
          TimerPill().transition(.move(edge: .bottom).combined(with: .opacity))
        }
        if width == .regular { Dock() }
      }
      .frame(maxWidth: 560)
      .padding(.horizontal, 12)
      .padding(.bottom, 4)
      .animation(.smooth, value: timer.isRunning)
    }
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

/* The desk's dock, as skin.css draws it: solid white, 18-point corners, a
   hairline and a light shadow, the apps as round icons with their names.
   The open app's name is in full ink, the others in grey. */
private struct Dock: View {
  @Environment(Navigator.self) private var nav
  @Environment(DeskStore.self) private var desk
  private let apps: [AppSection] = [.today, .timesheet, .projects, .invoices]

  var body: some View {
    HStack(spacing: 0) {
      ForEach(apps) { s in
        let open = nav.tab == s
        Button { nav.tab = s } label: {
          VStack(spacing: 4) {
            RoundIcon(section: s, size: 40)
              .overlay(alignment: .topTrailing) {
                if s == .invoices, !desk.overdue.isEmpty {
                  Circle().fill(Brand.red).frame(width: 11, height: 11)
                    .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                    .offset(x: 2, y: -1)
                }
              }
            Text(s.title)
              .font(.caption2.weight(open ? .semibold : .medium))
              .foregroundStyle(open ? Color.primary : Color.secondary)
              .lineLimit(1).minimumScaleFactor(0.8)
          }
          .frame(maxWidth: .infinity)
          .contentShape(.rect)
        }
        .buttonStyle(IconPress())
        .accessibilityLabel(s.title)
        .accessibilityAddTraits(open ? .isSelected : [])
      }
    }
    .padding(.horizontal, 6).padding(.top, 9).padding(.bottom, 7)
    .paperCard(18)
  }
}

/* On iPhone, where there is no dock: Home at the top left of each app's
   first screen, the way back to the icons. iPad has the dock instead. */
private struct HomeButton: ViewModifier {
  @Environment(Navigator.self) private var nav
  @Environment(\.horizontalSizeClass) private var width

  func body(content: Content) -> some View {
    content.toolbar {
      if width != .regular {
        ToolbarItem(placement: .topBarLeading) {
          Button { nav.tab = .today } label: {
            Label("Home", systemImage: "chevron.backward")
          }
          .accessibilityLabel("Home")
        }
      }
    }
  }
}

extension View {
  func homeButton() -> some View { modifier(HomeButton()) }
}
