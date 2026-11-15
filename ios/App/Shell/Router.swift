import SwiftUI

/* The apps on the phone, in the order the home screen shows them. Each one
 * is drawn as the desk draws it (FLAT in involets-icons.jsx): the tile's
 * colour and the glyph (Assets.xcassets/Icons/app-*) are the desk's own. */
enum AppID: String, CaseIterable, Identifiable {
  case overview, timesheet, projects, clients, invoices, reports, trash, account

  var id: String { rawValue }

  var title: String {
    switch self {
    case .overview: "Overview"
    case .timesheet: "Timesheet"
    case .projects: "Projects"
    case .clients: "Clients"
    case .invoices: "Invoices"
    case .reports: "Reports"
    case .trash: "Trash"
    case .account: "Account"
    }
  }

  /* the desk's key for the glyph (APPS in scripts/assets.mjs) */
  var glyph: String {
    switch self {
    case .overview: "app-dashboard"
    case .timesheet: "app-time"
    case .account: "app-settings"
    default: "app-" + rawValue
    }
  }

  /* the tile, FC in involets-icons.jsx */
  var tile: Color {
    switch self {
    case .overview: Color(hex: 0xB0E1F5)
    case .timesheet: Color(hex: 0x1DBF73)
    case .projects: Color(hex: 0xFDCA41)
    case .clients: Color(hex: 0x7C63F2)
    case .invoices: Color(hex: 0x15B3A4)
    case .reports: Color(hex: 0xFF8740)
    case .trash, .account: Color(hex: 0x7D8996)
    }
  }

  /* a white glyph cannot read on yellow or the blue */
  var darkGlyph: Bool { self == .overview || self == .projects }
}

/* A page inside an app, pushed on its stack. The apps add their own cases
   as they arrive (a project, a client, an invoice). */
enum Route: Hashable {
  case page(String)
}

/* Where the person is: the app that is open and how far into it. Back walks
   the app's own pages, then goes home. */
@Observable
final class Router {
  var app: AppID?
  var path: [Route] = []
  /* a question before an act, asked over the whole shell */
  var confirm: Confirm?

  func open(_ app: AppID, _ route: Route? = nil) {
    guard !Hold.recent else { return }
    if self.app != app { path = [] }
    if let route { path.append(route) }
    guard self.app != app else { return }
    withAnimation(.spring(response: 0.38, dampingFraction: 0.9)) { self.app = app }
  }

  func go(_ route: Route) {
    guard !Hold.recent else { return }
    path.append(route)
  }

  func back() {
    if path.isEmpty { home() } else { path.removeLast() }
  }

  func home() {
    withAnimation(.spring(response: 0.34, dampingFraction: 0.92)) { app = nil }
    path = []
  }
}
