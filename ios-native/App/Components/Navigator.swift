import SwiftUI
import CoreSpotlight

/* Where the app is: the selected tab, and in each list-and-detail tab the
 * open record and the pages pushed after it. Links from outside (a widget,
 * Spotlight, Siri, involets://) arrive here and are turned into a tab and a
 * selection. */
enum Route: Hashable, Codable {
  case project(String)
  case client(String)
  case invoice(String)
  case reports
  case trash
  case settings
  case noClient
  case clientsList
}

@Observable
final class Navigator {
  var tab: AppSection = .today
  /* an iPhone's tab bar has no Clients, Reports, Trash or Settings tab:
     those open on Today's stack there */
  var compact = true
  var todayPath: [Route] = []
  var timesheetPath: [Route] = []
  var searchPath: [Route] = []
  var settingsPath: [Route] = []
  var reportsPath: [Route] = []
  var trashPath: [Route] = []

  /* the list-and-detail tabs: what is selected, and what was pushed after */
  var project: String?
  var projectPath: [Route] = []
  var client: String?
  var clientPath: [Route] = []
  var invoice: String?
  var invoicePath: [Route] = []

  /* sheets any screen may raise */
  var newInvoiceFor: String??
  var showingAccount = false

  func reset() {
    tab = .today
    todayPath = []; timesheetPath = []; searchPath = []; settingsPath = []; reportsPath = []; trashPath = []
    project = nil; projectPath = []; client = nil; clientPath = []; invoice = nil; invoicePath = []
    newInvoiceFor = nil; showingAccount = false
  }

  /* Somewhere in the app, from anywhere: the record's own tab, selected. */
  func show(_ route: Route) {
    if compact {
      switch route {
      case .client, .noClient, .clientsList, .reports, .trash:
        tab = .today; todayPath = [route]; return
      case .settings:
        showingAccount = true; return
      default: break
      }
    }
    switch route {
    case .project(let id): tab = .projects; project = id; projectPath = []
    case .client(let id): tab = .clients; client = id; clientPath = []
    case .noClient: tab = .clients; client = NoClient.id; clientPath = []
    case .invoice(let id): tab = .invoices; invoice = id; invoicePath = []
    case .reports: tab = .reports
    case .trash: tab = .trash
    case .settings: tab = .settings
    case .clientsList: tab = .clients
    }
  }

  /* involets://open/<kind>/<id>, from the widgets and the intents. The
     sign-in links (connect, auth) are the session's and are left alone. */
  func open(_ url: URL) -> Bool {
    guard url.scheme == "involets", url.host == "open" else { return false }
    let parts = url.pathComponents.filter { $0 != "/" }
    switch (parts.first, parts.dropFirst().first) {
    case ("timesheet", _): tab = .timesheet
    case ("today", _): tab = .today
    case ("project", let id?): show(.project(id))
    case ("client", let id?): show(.client(id))
    case ("invoice", let id?): show(.invoice(id))
    case ("invoices", _): tab = .invoices
    default: tab = .today
    }
    return true
  }

  /* A Spotlight result: its identifier is "project:<id>", "client:<id>" or
     "invoice:<id>" (Intents/Spotlight.swift). */
  func continueActivity(_ activity: NSUserActivity) {
    guard let id = (activity.userInfo?[CSSearchableItemActivityIdentifier] ?? activity.userInfo?["id"]) as? String else { return }
    openIdentifier(id)
  }

  func openIdentifier(_ id: String) {
    let parts = id.split(separator: ":", maxSplits: 1).map(String.init)
    guard parts.count == 2 else { return }
    switch parts[0] {
    case "project": show(.project(parts[1]))
    case "client": show(.client(parts[1]))
    case "invoice": show(.invoice(parts[1]))
    default: break
    }
  }
}

/* The No client folder: every project without a client, in every space,
   kept as a selectable row in Clients like the desk's card. */
enum NoClient {
  static let id = "__no_client__"
}

/* The pages a stack can push, in every tab. */
struct RouteDestination: ViewModifier {
  func body(content: Content) -> some View {
    content.navigationDestination(for: Route.self) { route in
      switch route {
      case .project(let id): ProjectDetail(id: id)
      case .client(let id): ClientDetail(id: id)
      case .noClient: ClientDetail(id: NoClient.id)
      case .invoice(let id): InvoiceDetail(id: id)
      case .reports: ReportsView()
      case .trash: TrashView()
      case .settings: SettingsView()
      case .clientsList: ClientsStack()
      }
    }
  }
}

extension View {
  func routes() -> some View { modifier(RouteDestination()) }
}
