import SwiftUI

/* Signed in: the home screen on the wallpaper, and an open app over it.
 *
 * The home screen is fixed: the pill bar, the timer card, and the apps in
 * the order AppID lists them. Nothing on it moves, pages or rearranges (the
 * rebuild of November 2026 took that engine out). An app fills the screen
 * under its own bar, on iPhone and iPad alike. */
struct Shell: View {
  @Environment(Router.self) private var router
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(\.scenePhase) private var scenePhase

  var body: some View {
    @Bindable var router = router
    @Bindable var timer = timer
    ZStack {
      Wallpaper()
      HomeScreen()
      if let app = router.app {
        AppFrame(app: app)
          .transition(.move(edge: .bottom).combined(with: .opacity))
          .zIndex(1)
      }
    }
    .floatingLayer()
    .confirmCard($router.confirm)
    .sheet(item: $timer.sheet) { draft in EntrySheet(draft: draft) }
    .sheet(item: $router.sheet) { sheet in
      switch sheet {
      case .editProject(let p, let c): ProjectEditSheet(projectID: p, clientID: c)
      case .editClient(let c): ClientEditSheet(clientID: c)
      case .newInvoice: PhasePlaceholderSheet(title: "New invoice")
      }
    }
    .task {
      /* the desk's live query, here a look every so often while open */
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(25))
        if scenePhase == .active { await session.refresh() }
      }
    }
  }
}

/* The home screen. */
struct HomeScreen: View {
  @Environment(Router.self) private var router

  /* eight apps, two even rows of four on every screen */
  private var columns: [GridItem] {
    Array(repeating: GridItem(.flexible(), spacing: 8, alignment: .top), count: 4)
  }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 22) {
        Greeting()
        OfflineStrip()
        TimerCard()
        LazyVGrid(columns: columns, spacing: 22) {
          ForEach(AppID.allCases) { app in AppIconButton(app: app) }
        }
        .padding(.top, 4)
      }
      .padding(.horizontal, UIDeviceShim.isPad ? 28 : 16)
      .padding(.top, 10)
      .padding(.bottom, 30)
      .frame(maxWidth: UIDeviceShim.isPad ? 820 : .infinity)
      .frame(maxWidth: .infinity)
    }
    .scrollBounceBehavior(.basedOnSize)
    .safeAreaInset(edge: .top, spacing: 0) {
      HomeBar()
        .frame(maxWidth: UIDeviceShim.isPad ? 820 : .infinity)
        .padding(.horizontal, 12).padding(.top, 6)
    }
  }
}

/* The pill bar: which space, and whose account. */
struct HomeBar: View {
  var body: some View {
    HStack(spacing: 6) {
      SpaceMenu()
      Spacer(minLength: 0)
      AccountMenu()
    }
    .padding(.leading, 12).padding(.trailing, 6)
    .frame(height: 56)
    .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.10), radius: 9, y: 6))
  }
}

/* The avatar, and what it opens: who is signed in, the account, the desk,
   and signing out. Deleting the account is never here; it is last on the
   Account page. */
struct AccountMenu: View {
  @Environment(SessionModel.self) private var session
  @Environment(Router.self) private var router
  @Environment(\.openURL) private var openURL

  var body: some View {
    PaperMenu(items: items) {
      AvatarView(who: session.who, size: 36)
        .frame(width: 44, height: 44)
        .contentShape(Rectangle())
    }
    .accessibilityLabel("Account")
    .accessibilityIdentifier("account-menu")
  }

  private func items() -> [MenuEntry] {
    var list: [MenuEntry] = []
    if let name = session.who?.name, !name.isEmpty { list.append(.header(name)) }
    if let email = session.who?.email { list.append(.note(email)) }
    if !list.isEmpty { list.append(.line) }
    list.append(MenuEntry(title: "Account", icon: "user") { router.open(.account) })
    list.append(MenuEntry(title: "Open the desk", icon: "external-link") { openURL(Client.siteURL("/app")) })
    list.append(.line)
    list.append(MenuEntry(title: "Sign out", icon: "log-out") {
      router.confirm = Confirm(title: "Sign out of Involets?", message: "The timer keeps running on your account; this " + (UIDeviceShim.isPad ? "iPad" : "phone") + " stops showing it.", action: "Sign out", danger: false, cancel: "Cancel") {
        router.home()
        Task { await session.signOut() }
      }
    })
    return list
  }
}

/* "Friday 23 October / Good morning". */
struct Greeting: View {
  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(Date.now.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(Locale(identifier: "en_GB"))))
        .font(Face.sans(15)).foregroundStyle(Paper.title)
      Text(hello).font(Face.figure(32)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.7)
    }
    .padding(.horizontal, 6)
    .shadow(color: .white.opacity(0.6), radius: 8)
  }

  private var hello: String {
    let h = Calendar.current.component(.hour, from: Date())
    return h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
  }
}

/* An app on the home screen: the tile and its name on a white pill, as on the desk. */
struct AppIconButton: View {
  @Environment(Router.self) private var router
  var app: AppID

  private var size: CGFloat { UIDeviceShim.isPad ? 76 : 62 }

  var body: some View {
    Button { router.open(app) } label: {
      VStack(spacing: 7) {
        AppTile(app: app, size: size)
          .shadow(color: .black.opacity(0.12), radius: 5, y: 4)
        Text(app.title).font(Face.sans(13)).foregroundStyle(Paper.title).lineLimit(1)
          .padding(.horizontal, 9).padding(.vertical, 3)
          .background(Capsule().fill(Color.white.opacity(0.88)))
      }
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(IconPress())
    .accessibilityLabel(app.title)
    .accessibilityIdentifier("icon-" + app.rawValue)
  }
}

struct IconPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.92 : 1)
      .brightness(configuration.isPressed ? -0.06 : 0)
      .animation(.spring(response: 0.22, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/* An open app: its own stack of pages, under its own bar. */
struct AppFrame: View {
  @Environment(Router.self) private var router
  var app: AppID

  var body: some View {
    @Bindable var router = router
    NavigationStack(path: $router.path) {
      AppRoot(app: app)
        .navigationDestination(for: Route.self) { route in
          switch route {
          case .project(let id): ProjectDetail(projectID: id)
          case .client(let id): ClientDetail(clientID: id)
          case .noClient: ClientDetail(clientID: nil)
          case .invoice(let id):
            AppScreen(title: id) { EmptyNote(icon: "receipt-text", title: id, text: "Invoices come back in the next step of the rebuild.") }
          }
        }
    }
    .edgeBack()
    .background(Paper.page.ignoresSafeArea())
  }
}

/* Which screen each app opens on. Every app is a placeholder until its
   phase of the rebuild brings it back. */
struct AppRoot: View {
  var app: AppID

  var body: some View {
    switch app {
    case .timesheet: TimesheetApp()
    case .projects: ProjectsApp()
    case .clients: ClientsApp()
    #if DEBUG
    case .account: ControlsGallery()
    #endif
    default: placeholder
    }
  }

  private var placeholder: some View {
    AppScreen(title: app.title) {
      EmptyNote(icon: "layout-grid", title: app.title, text: "This app comes back in a later step of the rebuild.")
    }
  }
}

/* A form that a later step of the rebuild brings back. */
struct PhasePlaceholderSheet: View {
  @Environment(\.dismiss) private var dismiss
  var title: String

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: title, onCancel: { dismiss() }, onDone: nil)
      EmptyNote(icon: "receipt-text", title: title, text: "This comes back in the next step of the rebuild.")
      Spacer()
    }
    .background(Paper.page)
    .paperSheet()
  }
}
