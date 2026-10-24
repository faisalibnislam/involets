import SwiftUI

/* The home screen as the person arranged it: pages of widgets and apps, and
 * the dock. Kept on this phone and on the account (users:setHomeLayout), so
 * a new phone or a fresh install opens on the same home. Phones and tablets
 * keep one each, because a tablet's grid is wider and its dock longer; an
 * Android phone reads the phone one. */
enum Slot: Hashable, Codable, Identifiable {
  case app(AppKey)
  case widget(WidgetKind)

  var id: String { key }
  var isWidget: Bool { if case .widget = self { return true }; return false }

  var key: String {
    switch self {
    case .app(let a): return "app:" + a.rawValue
    case .widget(let w): return "widget:" + w.rawValue
    }
  }

  init?(key: String) {
    if key.hasPrefix("app:"), let a = AppKey(rawValue: String(key.dropFirst(4))) { self = .app(a); return }
    if key.hasPrefix("widget:"), let w = WidgetKind(rawValue: String(key.dropFirst(7))) { self = .widget(w); return }
    return nil
  }

  init(from decoder: Decoder) throws {
    let s = try decoder.singleValueContainer().decode(String.self)
    guard let v = Slot(key: s) else { throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: s)) }
    self = v
  }
  func encode(to encoder: Encoder) throws {
    var c = encoder.singleValueContainer()
    try c.encode(key)
  }
}

enum WidgetKind: String, CaseIterable, Codable, Identifiable {
  case timer, today, unbilled, outstanding, week

  var id: String { rawValue }
  var title: String {
    switch self {
    case .timer: return "Timer"
    case .today: return "Today"
    case .unbilled: return "Unbilled"
    case .outstanding: return "Outstanding"
    case .week: return "This week"
    }
  }
  var blurb: String {
    switch self {
    case .timer: return "The running timer, with Stop, Add time and Timesheet"
    case .today: return "Time tracked today"
    case .unbilled: return "Work not yet invoiced"
    case .outstanding: return "Invoices sent and not yet paid"
    case .week: return "This week, day by day"
    }
  }
  /* two of the small ones share a row */
  var half: Bool { self == .today || self == .unbilled || self == .outstanding }
}

struct HomeLayout: Codable, Equatable {
  var pages: [[Slot]]
  var dock: [AppKey]

  static let phone = HomeLayout(
    pages: [
      [.widget(.timer), .widget(.today), .widget(.unbilled)],
      [.app(.dashboard), .app(.reports), .app(.search), .app(.brand), .app(.support), .app(.settings), .app(.trash)],
    ],
    dock: [.time, .projects, .clients, .invoices]
  )

  static let tablet = HomeLayout(
    pages: [[.widget(.timer), .widget(.today), .widget(.unbilled), .app(.dashboard), .app(.time), .app(.projects),
             .app(.clients), .app(.invoices), .app(.reports), .app(.search), .app(.brand), .app(.support), .app(.settings), .app(.trash)]],
    dock: AppKey.allCases
  )

  static var dockMax: Int { UIDeviceShim.isPad ? 14 : 4 }

  /* Everything placed somewhere, nothing twice, no empty page left behind
     (but always one page). */
  func tidy() -> HomeLayout {
    var seen = Set<String>()
    var pages = self.pages.map { page in page.filter { seen.insert($0.key).inserted } }
    var dockSeen = Set<AppKey>()
    let dock = Array(self.dock.filter { dockSeen.insert($0).inserted }.prefix(Self.dockMax))
    pages = pages.enumerated().filter { !$0.element.isEmpty || $0.offset == 0 }.map(\.element)
    if pages.isEmpty { pages = [[]] }
    return HomeLayout(pages: pages, dock: dock)
  }

  /* what is not on the home screen at all, offered under Add */
  var hiddenApps: [AppKey] {
    let placed = Set(pages.flatMap { $0 }.compactMap { s -> AppKey? in if case .app(let a) = s { return a }; return nil })
    return AppKey.allCases.filter { !placed.contains($0) && !dock.contains($0) }
  }
  var hiddenWidgets: [WidgetKind] {
    let placed = Set(pages.flatMap { $0 }.compactMap { s -> WidgetKind? in if case .widget(let w) = s { return w }; return nil })
    return WidgetKind.allCases.filter { !placed.contains($0) }
  }
}

/* The arrangement in use, and where it is kept. */
@MainActor
final class Home: ObservableObject {
  @Published var layout: HomeLayout
  @Published var editing = false {
    didSet {
      Home.rearranging = editing
      if editing && !oldValue { Home.startedAt = Date() }
    }
  }
  /* Read by Nav: letting go of the long press that starts rearranging is
     also a tap on whatever was under the finger, and must not open it. */
  static var rearranging = false
  static var startedAt = Date.distantPast
  static var tapAllowed: Bool { !rearranging && Date().timeIntervalSince(startedAt) > 0.8 }
  @Published var page = 0
  /* While something is lifted: the arrangement as it would be if it were
     let go now, drawn instead of `layout` so the rest move out of its way;
     and which slot is lifted, drawn as a gap. */
  @Published var live: HomeLayout?
  @Published var dragging: Slot?
  var shown: HomeLayout { live ?? layout }

  private var push: Task<Void, Never>?
  private let kind = UIDeviceShim.isPad ? "tablet" : "phone"
  private var key: String { "home.layout." + kind }

  init() {
    let fallback = UIDeviceShim.isPad ? HomeLayout.tablet : HomeLayout.phone
    if let data = Vault.defaults.data(forKey: "home.layout." + (UIDeviceShim.isPad ? "tablet" : "phone")),
       let saved = try? JSONDecoder().decode(HomeLayout.self, from: data) {
      layout = saved.tidy()
    } else {
      layout = fallback
    }
  }

  /* The account's copy, once it is known: it wins over what this phone had,
     unless this phone changed something it has not sent yet. */
  func adopt(_ me: Me?) {
    guard push == nil, let any = me?.homeLayouts?[kind], !any.isNull,
          let theirs = Wire.decode(HomeLayout.self, from: any.any) else { return }
    let tidy = theirs.tidy()
    if tidy != layout { layout = tidy; keepHere() }
  }

  func change(_ edit: (inout HomeLayout) -> Void) {
    var next = layout
    edit(&next)
    layout = next.tidy()
    page = min(page, layout.pages.count - 1)
    keepHere()
    push?.cancel()
    push = Task { [kind, layout] in
      try? await Task.sleep(nanoseconds: 1_200_000_000)
      guard !Task.isCancelled else { return }
      _ = try? await Client.shared.call("mutation", "users:setHomeLayout", ["kind": kind, "layout": Wire.object(layout)])
      await MainActor.run { self.push = nil }
    }
  }

  private func keepHere() {
    if let data = try? JSONEncoder().encode(layout) { Vault.defaults.set(data, forKey: key) }
  }

  func reset() {
    change { $0 = UIDeviceShim.isPad ? HomeLayout.tablet : HomeLayout.phone }
  }

  // MARK: - moves

  func remove(_ slot: Slot) {
    change { l in for i in l.pages.indices { l.pages[i].removeAll { $0 == slot } } }
  }

  func removeFromDock(_ app: AppKey) {
    change { l in
      l.dock.removeAll { $0 == app }
      if !l.pages.flatMap({ $0 }).contains(.app(app)) { l.pages[l.pages.count - 1].append(.app(app)) }
    }
  }

  /* Into the dock as well (the desk's Keep in Dock). On a tablet an app may
     be on a page and in the dock at once, as on the desk; on a phone the dock
     is where it goes. */
  func keepInDock(_ app: AppKey) {
    if UIDeviceShim.isPad {
      change { l in if !l.dock.contains(app) { l.dock.append(app) } }
    } else {
      toDock(app)
    }
  }

  /* Dropped on another slot: it takes that place, wherever it came from. */
  func move(_ slot: Slot, before target: Slot) {
    guard slot != target else { return }
    change { l in
      if case .app(let a) = slot { l.dock.removeAll { $0 == a } }
      for i in l.pages.indices { l.pages[i].removeAll { $0 == slot } }
      for i in l.pages.indices {
        if let at = l.pages[i].firstIndex(of: target) { l.pages[i].insert(slot, at: at); return }
      }
      l.pages[l.pages.count - 1].append(slot)
    }
  }

  /* Dropped on a page's empty space: to the end of that page. */
  func move(_ slot: Slot, toPage index: Int) {
    change { l in
      if case .app(let a) = slot { l.dock.removeAll { $0 == a } }
      for i in l.pages.indices { l.pages[i].removeAll { $0 == slot } }
      while l.pages.count <= index { l.pages.append([]) }
      l.pages[index].append(slot)
    }
  }

  func toDock(_ app: AppKey, before target: AppKey? = nil) {
    change { l in
      /* where it was, so an app a full dock gives up can take its place */
      var was: (Int, Int)?
      for p in l.pages.indices { if let i = l.pages[p].firstIndex(of: .app(app)) { was = (p, i); break } }
      for i in l.pages.indices { l.pages[i].removeAll { $0 == .app(app) } }
      l.dock.removeAll { $0 == app }
      if let t = target, let at = l.dock.firstIndex(of: t) { l.dock.insert(app, at: at) } else { l.dock.append(app) }
      if l.dock.count > HomeLayout.dockMax, let out = l.dock.last(where: { $0 != app }) {
        l.dock.removeAll { $0 == out }
        if let (p, i) = was { l.pages[p].insert(.app(out), at: min(i, l.pages[p].count)) } else { l.pages[l.pages.count - 1].append(.app(out)) }
      }
    }
  }

  func add(_ slot: Slot) {
    change { l in l.pages[min(page, l.pages.count - 1)].insert(slot, at: 0) }
  }

  func addPage() {
    change { l in if !(l.pages.last?.isEmpty ?? true) { l.pages.append([]) } }
    page = layout.pages.count - 1
  }
}

/* Where the person is: the app that is open and how far into it. */
@MainActor
final class Nav: ObservableObject {
  @Published var app: AppKey?
  @Published var path: [Route] = []
  @Published var sheet: Sheet?
  @Published var bell = false
  /* a question before an act, as the desk's confirm dialog asks it */
  @Published var confirm: Confirm?

  /* Where the open app zooms out of and back into: its icon, when it is on
     screen (Zoom.swift). */
  @Published var origin: CGRect?

  func open(_ app: AppKey, _ route: Route? = nil) {
    guard Home.tapAllowed, !Hold.recent else { return }
    if self.app != app { path = [] }
    if let r = route { path.append(r) }
    guard self.app != app else { return }
    origin = Nav.icon(app)
    withAnimation(Zoom.open) { self.app = app }
  }

  @MainActor static func icon(_ app: AppKey) -> CGRect? {
    let screen = UIScreen.main.bounds
    for key in [IconFrames.dock(app), IconFrames.tile(app)] {
      if let f = IconFrames.map[key], f.width > 10, screen.contains(CGPoint(x: f.midX, y: f.midY)) { return f }
    }
    return nil
  }

  func go(_ r: Route) {
    guard !Hold.recent else { return }
    path.append(r)
  }

  func back() {
    if !path.isEmpty { path.removeLast() } else { home() }
  }

  func home() {
    guard let open = app else { path = []; return }
    /* where its icon is now: published first, so the closing zoom reads it */
    origin = Nav.icon(open)
    DispatchQueue.main.async {
      withAnimation(Zoom.close) { self.app = nil }
      self.path = []
    }
  }
}

enum Route: Hashable {
  case project(String)
  case client(String)
  case invoice(String)
  case settings(SettingsSection)
  case ticket(String)
  case noClient
}

enum Sheet: Identifiable, Equatable {
  case newInvoice(project: String?)
  case editProject(String?, client: String? = nil)
  case editClient(String?)
  case newTicket
  case addToHome

  var id: String {
    switch self {
    case .newInvoice(let p): return "inv-" + (p ?? "")
    case .editProject(let p, let c): return "proj-" + (p ?? "new") + (c ?? "")
    case .editClient(let c): return "client-" + (c ?? "new")
    case .newTicket: return "ticket"
    case .addToHome: return "add"
    }
  }
}

struct Confirm: Identifiable {
  var id = UUID()
  var title: String
  var message: String
  var action: String
  var danger = true
  var run: () -> Void
}
