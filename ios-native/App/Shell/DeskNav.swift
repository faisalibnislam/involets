import SwiftUI
import CoreSpotlight

/* The pages an app can push, in every app's stack. */
enum Route: Hashable, Codable {
  case project(String)
  case client(String)
  case noClient
  case invoice(String)
  case settings(String)     // a Settings section by its web id: company, people, brand, invoicing, time, wallpaper, payment, notifications, profile, account, plan
  case trash
  case ticket(String)       // a Support ticket
}

/* The No client folder: every project without a client, a row in Clients
   like the desk's card. */
enum NoClient {
  static let id = "__no_client__"
}

/* Where the app is, the web desk's way. On iPhone one app is open over Home
 * (or none: Home); on iPad apps open in windows, the last one in front. Each
 * app keeps its own stack. Links from outside (widgets, Spotlight, Siri,
 * involets://) arrive here. */
@Observable
final class DeskNav {
  /* the app in front; nil is Home (iPhone) or the bare desk (iPad) */
  var app: DeskApp?
  /* each app's pushed pages */
  var paths: [DeskApp: [Route]] = [:]
  /* iPad: the open windows, back to front */
  var windows: [DeskApp] = []

  func open(_ a: DeskApp) {
    app = a
    windows.removeAll { $0 == a }
    windows.append(a)
  }

  func close(_ a: DeskApp) {
    windows.removeAll { $0 == a }
    paths[a] = nil
    if app == a { app = windows.last }
  }

  func home() { app = nil }

  /* the phone bar's Back: a page, else Home */
  func back() {
    guard let a = app else { return }
    if var p = paths[a], !p.isEmpty { p.removeLast(); paths[a] = p } else { home() }
  }

  func path(_ a: DeskApp) -> Binding<[Route]> {
    Binding(get: { self.paths[a] ?? [] }, set: { self.paths[a] = $0 })
  }

  func push(_ route: Route, in a: DeskApp? = nil) {
    guard let a = a ?? app else { return }
    paths[a, default: []].append(route)
  }

  func reset() {
    app = nil; paths = [:]; windows = []
  }

  /* Somewhere in the app, from anywhere: the record's own app, the record pushed. */
  func show(_ route: Route) {
    let a: DeskApp
    switch route {
    case .project: a = .projects
    case .client, .noClient: a = .clients
    case .invoice: a = .invoices
    case .settings: a = .settings
    case .trash: a = .projects
    case .ticket: a = .support
    }
    open(a)
    paths[a] = [route]
  }

  /* involets://open/<kind>/<id>, from the widgets and the intents. */
  func open(_ url: URL) -> Bool {
    guard url.scheme == "involets", url.host == "open" else { return false }
    let parts = url.pathComponents.filter { $0 != "/" }
    switch (parts.first, parts.dropFirst().first) {
    case ("timesheet", _): open(.timesheet)
    case ("today", _), ("home", _): home()
    case ("overview", _): open(.overview)
    case ("project", let id?): show(.project(id))
    case ("client", let id?): show(.client(id))
    case ("invoice", let id?): show(.invoice(id))
    case ("invoices", _): open(.invoices)
    default: home()
    }
    return true
  }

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
