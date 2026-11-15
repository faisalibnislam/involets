import SwiftUI

/* Signed in: the home screen on the wallpaper, and an open app over it.
 *
 * The home screen is fixed: the pill bar, the timer card, and the apps in
 * the order AppID lists them. Nothing on it moves, pages or rearranges (the
 * rebuild of November 2026 took that engine out). An app fills the screen
 * under its own bar, on iPhone and iPad alike. */
struct Shell: View {
  @Environment(Router.self) private var router

  var body: some View {
    @Bindable var router = router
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
        TimerSlot()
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

/* The pill bar: which space (phase 2 brings the switcher), and whose
   account. */
struct HomeBar: View {
  var body: some View {
    HStack(spacing: 6) {
      HStack(spacing: 8) {
        Glyph(name: "user", size: 17)
        Text("Personal").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
      }
      .padding(.leading, 6)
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

/* Where the running timer stands on the home screen (phase 2). */
struct TimerSlot: View {
  var body: some View {
    HStack(spacing: 12) {
      Glyph(name: "timer", size: 20)
        .frame(width: 40, height: 40)
        .background(Circle().fill(Paper.accentSurface))
      VStack(alignment: .leading, spacing: 2) {
        Text("No timer running").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
        Text("0:00 today").font(Face.figure(13)).foregroundStyle(Paper.muted).monospacedDigit()
      }
      Spacer(minLength: 8)
      PillButton(title: "Start", icon: "play", style: .primary) {}
        .disabled(true).opacity(0.5)
    }
    .padding(14)
    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised)
      .shadow(color: .black.opacity(0.10), radius: 9, y: 6))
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
          case .page(let title): AppScreen(title: title) { EmptyNote(icon: "file-text", title: title, text: "A page inside the app.") }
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
    #if DEBUG
    if app == .account {
      ControlsGallery()
    } else {
      placeholder
    }
    #else
    placeholder
    #endif
  }

  private var placeholder: some View {
    AppScreen(title: app.title) {
      EmptyNote(icon: "layout-grid", title: app.title, text: "This app comes back in a later step of the rebuild.")
    }
  }
}
