import SwiftUI

/* Signed in: the home screen, and an app over it.
 *
 * On a phone an app fills the screen under its own pill bar, with Back
 * walking its history and then home (the desk's phoneShell). On a tablet
 * the wallpaper stays: an app is a window filling the screen down to the
 * dock, and the dock stays at the foot, as on a Mac. */
struct Shell: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav
  @Environment(\.scenePhase) private var scenePhase
  /* where an app is laid out, and what it covers when open (Zoom.swift) */
  @State private var appFrame: CGRect = .zero
  @State private var screenFrame: CGRect = .zero

  var body: some View {
    ZStack {
      Wallpaper()
        .onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { screenFrame = $0 }
      if UIDeviceShim.isPad { pad } else { phone }
      /* what is lifted while rearranging rides over everything */
      DragLayer()
      TouchHost()
    }
    .floatingLayer()
    .overlay(alignment: .top) { Trouble() }
    .sheet(item: $model.sheet) { draft in AddTimeSheet(draft: draft).environmentObject(model) }
    .sheet(item: $nav.sheet) { sheet in
      Group {
        switch sheet {
        case .newInvoice(let p): NewInvoiceSheet(projectID: p)
        case .editProject(let p, let c): ProjectEditSheet(projectID: p, clientID: c)
        case .editClient(let c): ClientEditSheet(clientID: c)
        case .newTicket: NewTicketSheet()
        case .addToHome: AddToHomeSheet()
        }
      }
      .environmentObject(model).environmentObject(desk).environmentObject(home).environmentObject(nav)
      .paperSheet()
    }
    .confirmCard($nav.confirm)
    .sheet(isPresented: $nav.bell) {
      BellSheet().environmentObject(desk).environmentObject(nav)
    }
    .task {
      await desk.refresh()
      home.adopt(desk.me)
      Reminders.plan(desk)
      /* a live query on the desk; here, a look every so often while open */
      while !Task.isCancelled {
        try? await Task.sleep(nanoseconds: 25_000_000_000)
        if scenePhase == .active { await desk.load() }
      }
    }
    .onChange(of: desk.me) { _, me in home.adopt(me) }
    .onChange(of: model.snapshot.fetchedAt) { _, _ in
      Reminders.timer(model.clock)
      Task { await desk.load() }
    }
    .onChange(of: scenePhase) { _, phase in if phase == .active { Task { await desk.refresh(); Reminders.plan(desk) } } }
    .onChange(of: desk.invoices) { _, _ in Reminders.plan(desk) }
  }

  /* The home screen stays underneath, stepping back a little while an app
     is open, and the app zooms out of its icon over it. */
  private var phone: some View {
    ZStack {
      HomeView()
        .scaleEffect(nav.app == nil ? 1 : 0.94)
        .opacity(nav.app == nil ? 1 : 0)
        .allowsHitTesting(nav.app == nil)
      if let app = nav.app {
        AppRoot(app: app)
          .background(Paper.page.ignoresSafeArea())
          .edgeBack()
          .transition(Zoom.transition(app: app, origin: nav.origin, view: appFrame, screen: screenFrame, corner: 0))
          .zIndex(1)
      }
    }
    .background { Color.clear.onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { appFrame = $0 } }
  }

  /* On a tablet the app is a window down to the dock, zooming out of the
     icon tapped (in the dock or on the page). */
  private var pad: some View {
    VStack(spacing: 12) {
      ZStack {
        HomeView(showDock: false)
          .scaleEffect(nav.app == nil ? 1 : 0.96)
          .opacity(nav.app == nil ? 1 : 0)
          .allowsHitTesting(nav.app == nil)
        if let app = nav.app {
          AppRoot(app: app)
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.page).shadow(color: .black.opacity(0.18), radius: 18, y: 12))
            .padding(.horizontal, 14)
            .edgeBack()
            .transition(Zoom.transition(app: app, origin: nav.origin, view: appFrame, screen: appFrame, corner: 18))
            .zIndex(1)
        }
      }
      .background {
        Color.clear.padding(.horizontal, 14)
          .onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { appFrame = $0 }
      }
      Dock()
        .padding(.bottom, 6)
        .zIndex(2)
    }
  }
}

/* The press-and-hold recogniser for rearranging, with what it needs. */
private struct TouchHost: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav
  @Environment(\.floater) private var floater

  var body: some View {
    HomeTouch(home: home, nav: nav, floater: floater)
      .frame(width: 0, height: 0)
      .allowsHitTesting(false)
      .onChange(of: home.editing) { _, _ in }
  }
}

/* One app, with its own history. */
struct AppRoot: View {
  @EnvironmentObject var nav: Nav
  var app: AppKey

  var body: some View {
    NavigationStack(path: $nav.path) {
      root
        .navigationDestination(for: Route.self) { route in
          switch route {
          case .project(let id): ProjectDetail(projectID: id)
          case .client(let id): ClientDetail(clientID: id)
          case .noClient: ClientDetail(clientID: nil)
          case .invoice(let id): InvoiceDetail(invoiceID: id)
          case .settings(let s): SettingsSectionView(section: s)
          case .ticket(let id): TicketView(ticketID: id)
          }
        }
    }
  }

  @ViewBuilder private var root: some View {
    switch app {
    case .dashboard: OverviewApp()
    case .time: TimesheetApp()
    case .projects: ProjectsApp()
    case .clients: ClientsApp()
    case .invoices: InvoicesApp()
    case .reports: ReportsApp()
    case .search: SearchApp()
    case .brand: SettingsSectionView(section: .brand, title: "Brand")
    case .support: SupportApp()
    case .settings: SettingsApp()
    case .trash: TrashApp()
    }
  }
}

/* Something the account refused, or the phone could not send, on butter at
   the top for a few seconds. */
struct Trouble: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel

  var body: some View {
    if let text = desk.trouble ?? model.trouble {
      HStack(spacing: 10) {
        Glyph(name: "circle-alert", size: 15, color: Paper.secondary)
        Text(text).font(Face.sans(14)).foregroundStyle(Paper.title).fixedSize(horizontal: false, vertical: true)
        Spacer(minLength: 0)
        Button { desk.trouble = nil; model.trouble = nil } label: { Glyph(name: "x", size: 14, color: Paper.secondary) }
          .buttonStyle(Press()).accessibilityLabel("Dismiss")
      }
      .padding(.horizontal, 16).padding(.vertical, 12)
      .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Paper.butter).shadow(color: .black.opacity(0.12), radius: 10, y: 6))
      .padding(.horizontal, 16)
      .transition(.move(edge: .top).combined(with: .opacity))
      .task(id: text) {
        try? await Task.sleep(nanoseconds: 6_000_000_000)
        withAnimation { desk.trouble = nil; model.trouble = nil }
      }
    }
  }
}

/* Sliding in from the left edge goes back, as everywhere on iOS: a screen
   back inside an app, home from an app's first screen. The navigation
   stack's own swipe is gone with its bar, so this does both: it follows the
   finger and lets go past a third of the way, or on a flick. */
private struct EdgeBack: ViewModifier {
  @EnvironmentObject var nav: Nav
  @State private var dx: CGFloat = 0

  func body(content: Content) -> some View {
    content
      /* from an app's first screen it shrinks toward home as it follows the
         finger, then zooms back into its icon */
      .scaleEffect(nav.path.isEmpty ? 1 - min(dx, 400) / 400 * 0.18 : 1)
      .offset(x: nav.path.isEmpty ? dx * 0.6 : dx * 0.35)
      .overlay(alignment: .leading) {
        Color.white.opacity(0.001)
          .frame(width: 20)
          .contentShape(Rectangle())
          .gesture(
            DragGesture(minimumDistance: 6, coordinateSpace: .global)
              .onChanged { g in dx = max(0, g.translation.width) }
              .onEnded { g in
                let go = g.translation.width > 110 || g.predictedEndTranslation.width > 240
                guard go else {
                  withAnimation(.spring(response: 0.3, dampingFraction: 0.85)) { dx = 0 }
                  return
                }
                if nav.path.isEmpty {
                  nav.home()
                  DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { withAnimation(Zoom.close) { dx = 0 } }
                } else {
                  withAnimation(.spring(response: 0.3, dampingFraction: 0.9)) { dx = 0 }
                  nav.back()
                }
              }
          )
          .accessibilityHidden(true)
      }
  }
}

extension View {
  func edgeBack() -> some View { modifier(EdgeBack()) }
}
