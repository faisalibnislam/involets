import SwiftUI
import UIKit

/* The web app's phone layout (phoneShell in public/app/involets-desktop.jsx):
 * Home on the wallpaper, or one app full screen on the page ground, both
 * under the same white pill bar. No dock, no tab bar, no widgets. */
struct PhoneShell: View {
  @Environment(DeskNav.self) private var nav

  var body: some View {
    ZStack {
      if let app = nav.app {
        PhoneAppFrame(app: app)
          .transition(.opacity)
      } else {
        PhoneHome()
          .transition(.opacity)
      }
    }
    .animation(.easeOut(duration: 0.14), value: nav.app)
    .environment(\.phone, true)
  }
}

/* The phone bar: 56 tall, 12 from the sides, safe area + 8 from the top,
   white and round with the bar shadow. */
struct PhoneBar<Content: View>: View {
  @ViewBuilder var content: Content

  var body: some View {
    HStack(spacing: 6) { content }
      .padding(.horizontal, 8)
      .frame(height: 56)
      .background(Color.white, in: Capsule())
      .overlay(Capsule().strokeBorder(Color.black.opacity(0.05), lineWidth: 1))
      .elevation(.bar)
      .padding(.horizontal, 12)
      .padding(.top, 8)
  }
}

/* A button in the bar: 44 tall, a grey pill while pressed. */
struct BarButtonStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .frame(minHeight: 44)
      .padding(.horizontal, 10)
      .background(configuration.isPressed ? P.grey1 : .clear, in: Capsule())
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
  }
}

// MARK: - Home

struct PhoneHome: View {
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(TimerModel.self) private var timer

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        VStack(alignment: .leading, spacing: 2) {
          Text(Date.now, format: .dateTime.weekday(.wide).day().month(.wide))
            .font(Typo.supportingMedium)
          Text(greeting)
            .font(Typo.greeting).tracking(-0.56)
            .lineLimit(2).minimumScaleFactor(0.75)
        }
        .foregroundStyle(P.ink)
        .shadow(color: .white.opacity(0.6), radius: 6)
        .padding(.horizontal, 4).padding(.top, 6).padding(.bottom, 16)

        HomeTimerCard()

        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 18) {
          ForEach(DeskApp.homeGrid) { app in HomeIcon(app: app) }
        }
        .padding(.top, 22)

        HStack(alignment: .top, spacing: 12) {
          HomeFigure(label: "Today", value: hm(timer.todayMinutes(at: .now)), caption: todayCaption, fill: P.paper, money: false) {
            nav.open(.timesheet)
          }
          HomeFigure(label: "Unbilled", value: desk.money(desk.unbilledTotal), caption: unbilledCaption, fill: P.butter, money: true) {
            nav.open(.projects)
          }
        }
        .padding(.top, 24)
      }
      .padding(.horizontal, 16)
      .padding(.top, 76)
      .padding(.bottom, 40)
    }
    .scrollIndicators(.hidden)
    .background { WallpaperBackground() }
    .overlay(alignment: .top) { HomeBar() }
    .refreshable { await session.refresh() }
  }

  private var greeting: String {
    let h = Calendar.current.component(.hour, from: Date())
    let part = h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
    if let name = session.who?.name?.split(separator: " ").first, !name.isEmpty { return "\(part), \(name)" }
    return part
  }

  private var todayCaption: String {
    timer.isRunning ? "timer still running" : (timer.todayMinutes(at: .now) == 0 ? "nothing tracked yet" : "tracked today")
  }

  private var unbilledCaption: String {
    let n = desk.unbilledProjects
    return n == 0 ? "everything is billed" : "across \(n) project\(n == 1 ? "" : "s")"
  }
}

/* Home's bar: the space switcher, then the bell and the account. */
private struct HomeBar: View {
  @Environment(SessionModel.self) private var session
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay
  @Environment(\.openURL) private var openURL

  var body: some View {
    PhoneBar {
      SpaceSwitcher()
      Spacer(minLength: 4)
      Button { nav.open(.search) } label: { Icon("search", size: 18).foregroundStyle(P.ink) }
        .buttonStyle(BarButtonStyle())
        .accessibilityLabel("Search")
      NotificationBell()
      Button { overlay.showMenu(accountMenu, title: session.who?.email, fromBar: true) } label: {
        AvatarView(who: session.who, size: 34)
      }
      .buttonStyle(BarButtonStyle())
      .accessibilityLabel("Account")
    }
  }

  private var accountMenu: [Overlay.MenuItem] {
    [
      .init(title: "Settings", icon: "settings") { nav.open(.settings) },
      .init(title: "Support", icon: "life-buoy") { nav.open(.support) },
      .init(title: "Privacy policy", icon: "shield") { openURL(Client.siteURL("/privacy")) },
      .init(title: "Terms of service", icon: "file-text") { openURL(Client.siteURL("/terms")) },
      .divider(),
      .init(title: "Log out", icon: "log-out", danger: true) { Task { await session.signOut() } },
    ]
  }
}

/* The compact timer card: white, radius 22; the dot and Timer or Tracking,
   the clock at 34, the project line; the 56 TimerButton; under a rule, Add
   time and Timesheet. */
struct HomeTimerCard: View {
  @Environment(TimerModel.self) private var timer
  @Environment(DeskNav.self) private var nav
  @Environment(DeskStore.self) private var desk

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .center, spacing: 12) {
        VStack(alignment: .leading, spacing: 0) {
          HStack(spacing: 8) {
            Circle().fill(timer.isRunning ? P.green : P.strong).frame(width: 8, height: 8)
            Text(timer.isRunning ? "Tracking" : "Timer").font(Typo.supportingMedium).foregroundStyle(P.ink)
          }
          Group {
            if let clock = timer.clock {
              RunningTime(anchor: clock.anchor)
            } else {
              Text("0:00")
            }
          }
          .font(Typo.timer).tracking(-1)
          .foregroundStyle(P.ink)
          .padding(.top, 6)
          Button { timer.sheet = timer.newDraft() } label: {
            Text(line).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1)
          }
          .buttonStyle(.plain)
          .padding(.top, 6)
        }
        Spacer(minLength: 8)
        TimerButton(running: timer.isRunning) {
          if timer.isRunning { timer.stop() } else if timer.snapshot.trackable.isEmpty { timer.sheet = timer.newDraft() } else { timer.startLatest() }
        }
        .disabled(desk.readOnly)
      }
      .padding(.bottom, 12)
      Rule()
      HStack {
        PaperButton("Add time", icon: "plus", kind: .ghost, size: .sm) { timer.sheet = timer.newDraft() }
        Spacer()
        PaperButton("Timesheet", icon: "clock", kind: .ghost, size: .sm) { nav.open(.timesheet) }
      }
      .padding(.top, 4)
    }
    .padding(.horizontal, 16).padding(.top, 16).padding(.bottom, 6)
    .paper(Radius.home, elevation: .sm)
  }

  private var line: String {
    if let c = timer.clock { return c.client.isEmpty ? c.project : "\(c.project) · \(c.client)" }
    return timer.snapshot.trackable.isEmpty ? "Nothing running" : "Choose what to track"
  }
}

private struct HomeIcon: View {
  var app: DeskApp
  @Environment(DeskNav.self) private var nav
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Button { nav.open(app) } label: {
      VStack(spacing: 6) {
        AppIcon(app: app, size: 58)
          .overlay(alignment: .topTrailing) {
            if app == .invoices, !desk.overdue.isEmpty { CountDot(count: desk.overdue.count).offset(x: 4, y: -2) }
          }
        Text(app.title)
          .font(Typo.label)
          .foregroundStyle(P.ink)
          .lineLimit(1)
          .padding(.horizontal, 6).padding(.vertical, 1)
          .background(Color.white.opacity(0.62), in: Capsule())
      }
      .frame(maxWidth: .infinity)
      .contentShape(.rect)
    }
    .buttonStyle(PressScale(scale: 0.92))
    .accessibilityLabel(app.title)
  }
}

private struct HomeFigure: View {
  var label: String
  var value: String
  var caption: String
  var fill: Color
  var money: Bool
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      VStack(alignment: .leading, spacing: 6) {
        Text(label).font(Typo.supportingMedium).foregroundStyle(P.ink)
        if money { MoneyText(value, size: 24) } else { Text(value).font(Typo.moneyLg).foregroundStyle(P.ink) }
        Text(caption).font(Typo.label).foregroundStyle(P.secondary).lineLimit(2)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(16)
      .paper(Radius.home, fill: fill, elevation: .sm)
    }
    .buttonStyle(PressScale(scale: 0.98))
  }
}

// MARK: - an app open

/* An app full screen on the page ground under the bar: Back (a page) or Home
   on the left, the title in the middle, the running timer on the right. */
struct PhoneAppFrame: View {
  var app: DeskApp
  @Environment(DeskNav.self) private var nav
  @State private var barHeight: CGFloat = 68

  /* The bar floats over the stack; each page keeps room for it with an inset
     of its own, because an inset on the NavigationStack does not reach a
     ScrollView inside it while the system bar is hidden (pages started under
     the bar). */
  var body: some View {
    NavigationStack(path: nav.path(app)) {
      AppScreen(app: app)
        .toolbar(.hidden, for: .navigationBar)
        .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: barHeight) }
        .navigationDestination(for: Route.self) { route in
          RouteScreen(route: route).toolbar(.hidden, for: .navigationBar)
            .safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: barHeight) }
        }
        /* inside the stack, on each page: an inset on the stack itself
           reached its scroll views only after their first layout, so a
           page opened from a link started under the bar */
        .safeAreaInset(edge: .top, spacing: 0) { AppBar(app: app).padding(.bottom, 12) }
    }
    .overlay(alignment: .top) {
      AppBar(app: app).padding(.bottom, 12)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { barHeight = $0 }
    }
    .background(P.page.ignoresSafeArea())
  }
}

/* the room the bar takes: 8 above it, 56 of bar, 12 under it */
private struct UnderBar: ViewModifier {
  func body(content: Content) -> some View {
    content.safeAreaInset(edge: .top, spacing: 0) { Color.clear.frame(height: 76) }
  }
}

private struct AppBar: View {
  var app: DeskApp
  @Environment(DeskNav.self) private var nav
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer

  var body: some View {
    let deep = !(nav.paths[app] ?? []).isEmpty
    PhoneBar {
      Button { nav.back() } label: {
        HStack(spacing: 2) {
          Icon("chevron-left", size: 22)
          Text(deep ? "Back" : "Home").font(Typo.sans(15))
        }
        .foregroundStyle(P.ink)
      }
      .buttonStyle(BarButtonStyle())
      .frame(width: 96, alignment: .leading)
      Spacer(minLength: 0)
      Text(title).font(Typo.phoneTitle).foregroundStyle(P.ink).lineLimit(1)
        .accessibilityAddTraits(.isHeader)
      Spacer(minLength: 0)
      Group {
        if let clock = timer.clock {
          Button { nav.open(.timesheet) } label: {
            HStack(spacing: 6) {
              Circle().fill(P.green).frame(width: 6, height: 6)
              RunningTime(anchor: clock.anchor).font(Typo.sans(13, medium: true)).monospacedDigit()
            }
            .foregroundStyle(P.ink)
            .padding(.horizontal, 10).frame(height: 34)
            .background(P.sage, in: Capsule())
          }
          .buttonStyle(PressScale())
          .accessibilityLabel("Timer running, open Timesheet")
        } else {
          Color.clear.frame(width: 74, height: 34)
        }
      }
      .frame(width: 96, alignment: .trailing)
    }
  }

  private var title: String {
    guard let route = nav.paths[app]?.last else { return app.title }
    switch route {
    case .project(let id): return desk.project(id)?.name ?? "Project"
    case .client(let id): return desk.client(id)?.name ?? "Client"
    case .noClient: return "No client"
    case .invoice(let id): return id
    case .settings(let s): return SettingsSections.title(s)
    case .trash: return "Trash"
    case .ticket: return "Support"
    }
  }
}

/* Settings' sections by their web ids, for the bar's title. */
enum SettingsSections {
  static func title(_ id: String) -> String {
    switch id {
    case "company": "Company"
    case "companies": "Companies"
    case "people": "People"
    case "brand": "Branding"
    case "invoicing": "Invoicing"
    case "time": "Time tracking"
    case "wallpaper": "Wallpaper"
    case "payment": "Payment"
    case "notifications": "Notifications"
    case "profile": "Profile"
    case "account": "Account"
    case "plan": "Plan"
    default: "Settings"
    }
  }
}

/* With the system bar hidden, iOS turns off swipe back; this keeps it, so an
   app's pages still go back with the edge swipe. */
extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
  override open func viewDidLoad() {
    super.viewDidLoad()
    interactivePopGestureRecognizer?.delegate = self
  }

  public func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
    viewControllers.count > 1
  }
}
