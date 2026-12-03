import SwiftUI

/* The apps the native app has, as the web desk names, orders and draws them
 * (DOCK_ALL and FLAT in public/app/involets-icons.jsx). No App Store and no
 * add-ons (the owner's call, December 2026). */
enum DeskApp: String, CaseIterable, Identifiable, Codable, Hashable {
  case overview, timesheet, projects, clients, invoices, reports, settings, brand, support, trash, search

  var id: String { rawValue }

  var title: String {
    switch self {
    case .overview: "Overview"
    case .timesheet: "Timesheet"
    case .projects: "Projects"
    case .clients: "Clients"
    case .invoices: "Invoices"
    case .reports: "Reports"
    case .settings: "Settings"
    case .brand: "Brand"
    case .support: "Support"
    case .trash: "Trash"
    case .search: "Search"
    }
  }

  /* the phone home screen's grid, in the web's order */
  static let homeGrid: [DeskApp] = [.overview, .timesheet, .projects, .clients, .invoices, .reports, .settings, .brand, .support]

  /* the iPad dock: the apps, then the desk's tools */
  static let dock: [DeskApp] = [.overview, .clients, .projects, .timesheet, .invoices, .reports]

  var tile: Color {
    switch self {
    case .overview: Color(hex: 0xB0E1F5)
    case .timesheet: Color(hex: 0x1DBF73)
    case .projects: Color(hex: 0xFDCA41)
    case .clients: Color(hex: 0x7C63F2)
    case .invoices: Color(hex: 0x15B3A4)
    case .reports: Color(hex: 0xFF8740)
    case .settings, .trash: Color(hex: 0x7D8996)
    case .brand: Color(hex: 0xEE6AA7)
    case .support: Color(hex: 0xF05454)
    case .search: Color(hex: 0x1A2F5E)
    }
  }

  var glyph: String {
    switch self {
    case .overview: "app-dashboard"
    case .timesheet: "app-time"
    case .projects: "app-projects"
    case .clients: "app-clients"
    case .invoices: "app-invoices"
    case .reports: "app-reports"
    case .settings: "app-settings"
    case .brand: "app-brand"
    case .support: "app-support"
    case .trash: "app-trash"
    case .search: "app-search"
    }
  }

  var darkGlyph: Bool { self == .overview || self == .projects }
}
