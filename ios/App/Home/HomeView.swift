import SwiftUI

/* The home screen: the desk's phone home (phoneShell), on the wallpaper.
 * The pill bar with the space, the bell and the account; the greeting;
 * pages of widgets and apps the person arranges; the dock. Press and hold
 * anywhere to rearrange. */
struct HomeView: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav
  var showDock = true

  var body: some View {
    /* The margin lives inside each page, not around the pager, so a page
       slides in from the screen's edge instead of being cut off at the
       margin (the same rule for the Android home). */
    /* The bar floats over the pages, so a page scrolls up under it and on
       to the top of the screen instead of stopping at a line below it. */
    VStack(spacing: 14) {
      pages
      if home.shown.pages.count > 1 { dots }
      if showDock { Dock().padding(.horizontal, Self.margin) }
    }
    .overlay(alignment: .top) {
      Group { if home.editing { EditBar() } else { HomeBar() } }
        .padding(.horizontal, Self.margin)
        .padding(.top, 6)
        .onGeometryChange(for: CGFloat.self, of: { $0.size.height }) { barHeight = $0 }
    }
    .padding(.bottom, UIDeviceShim.isPad ? 14 : 4)
  }

  @State private var barHeight: CGFloat = 62

  static var margin: CGFloat { UIDeviceShim.isPad ? 28 : 16 }

  /* Our own pager, not a TabView: it stands still while something is
     lifted, and turns when the lifted thing is held at its side. */
  private var pages: some View {
    let shown = home.shown
    return ScrollView(.horizontal, showsIndicators: false) {
      LazyHStack(spacing: 0) {
        ForEach(0..<shown.pages.count, id: \.self) { index in
          ScrollView(showsIndicators: false) {
            PageView(index: index, slots: shown.pages[index])
              .padding(.horizontal, Self.margin)
              .padding(.top, barHeight + 22)
              .padding(.bottom, 12)
          }
          .scrollDisabled(home.dragging != nil)
          .noEdgeGlass()
          /* while rearranging, a tap on the wallpaper is Done */
          .background {
            if home.editing {
              Color.white.opacity(0.001).onTapGesture { withAnimation(.spring(response: 0.3, dampingFraction: 0.85)) { home.editing = false } }
            }
          }
          .containerRelativeFrame(.horizontal)
          .id(index)
        }
      }
      .scrollTargetLayout()
    }
    .scrollTargetBehavior(.paging)
    .scrollPosition(id: Binding(get: { home.page }, set: { if let v = $0 { home.page = v } }))
    .scrollDisabled(home.dragging != nil)
  }

  private var dots: some View {
    HStack(spacing: 8) {
      ForEach(0..<home.shown.pages.count, id: \.self) { i in
        Circle().fill(Color.white.opacity(i == home.page ? 1 : 0.5)).frame(width: 8, height: 8)
          .onTapGesture { withAnimation { home.page = i } }
      }
    }
    .accessibilityHidden(true)
  }
}

/* The bar: the space, the bell, the account. */
struct HomeBar: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @Environment(\.openURL) private var openURL
  @State private var confirmDelete = false

  var body: some View {
    HStack(spacing: 6) {
      SpaceMenu()
      Spacer(minLength: 0)
      Button { nav.bell = true } label: {
        Glyph(name: "bell", size: 21)
          .frame(width: 44, height: 44)
          .overlay(alignment: .topTrailing) {
            if Notices.count(desk) > 0 {
              Circle().fill(Paper.coral).frame(width: 8, height: 8).overlay(Circle().strokeBorder(.white, lineWidth: 2)).offset(x: -10, y: 10)
            }
          }
          .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .accessibilityLabel("Notifications")
      AccountMenu()
    }
    .padding(.leading, 14).padding(.trailing, 8)
    .frame(height: 56)
    .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.10), radius: 9, y: 6))
  }
}

/* Which space the phone is in: your own, or a company's. */
struct SpaceMenu: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk

  var body: some View {
    PaperMenu(items: {
      [MenuEntry(title: "Personal", icon: "user", checked: desk.space.isEmpty) { switchTo("") }]
        + model.snapshot.teams.map { t in MenuEntry(title: t.name, icon: "building-2", checked: desk.space == t.id) { switchTo(t.id) } }
    }) {
      HStack(spacing: 8) {
        if desk.inCompany, let t = model.snapshot.teams.first(where: { $0.id == desk.space }) {
          Mark(name: t.name, logo: t.mark, size: 24, fill: Paper.accent)
        } else {
          Glyph(name: "user", size: 18, color: Paper.secondary)
        }
        Text(name).font(Face.sans(15)).foregroundStyle(Paper.secondary).lineLimit(1)
        if !model.snapshot.teams.isEmpty { Glyph(name: "chevrons-up-down", size: 14, color: Paper.secondary) }
      }
      .frame(height: 44)
      .contentShape(Rectangle())
    }
    .disabled(model.snapshot.teams.isEmpty)
    .accessibilityLabel("Space: " + name)
  }

  private var name: String {
    desk.space.isEmpty ? "Personal" : (model.snapshot.teams.first { $0.id == desk.space }?.name ?? desk.team?.name ?? "Company")
  }

  private func switchTo(_ id: String) {
    guard id != desk.space else { return }
    Vault.space = id
    model.setSpace(id)
    Task {
      await desk.load(force: true)
      _ = try? await Client.shared.call("mutation", "users:setLastSpace", ["space": id])
    }
  }
}

struct AccountMenu: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @EnvironmentObject var home: Home
  @Environment(\.openURL) private var openURL

  var body: some View {
    /* Deleting the account is never in a menu like this one: it lives at
       the foot of Settings → Account and security (a rule, see CLAUDE.md) */
    PaperMenu(items: {
      [
        .header(desk.me?.email ?? model.snapshot.who?.email ?? ""),
        MenuEntry(title: "Settings", icon: "settings") { nav.open(.settings) },
        MenuEntry(title: "Edit home screen", icon: "layout-grid") { withAnimation { home.editing = true } },
        MenuEntry(title: "Open Involets on the web", icon: "globe") { openURL(model.siteURL) },
        .line,
        MenuEntry(title: "Sign out", icon: "log-out", destructive: true) { Task { await model.signOut() } },
        .line,
        .note("Version " + (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")),
      ]
    }) {
      AvatarView(who: model.snapshot.who, size: 40).contentShape(Circle())
    }
    .accessibilityLabel("Account")
  }
}

/* While rearranging: Add, and Done. */
struct EditBar: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav

  var body: some View {
    HStack(spacing: 10) {
      Button { nav.sheet = .addToHome } label: {
        HStack(spacing: 6) { Glyph(name: "plus", size: 15); Text("Add").font(Face.sans(15)) }
          .padding(.horizontal, 14).frame(height: 40).overlay(Capsule().strokeBorder(Paper.border))
      }
      .buttonStyle(Press())
      Text("Editing home").font(Face.sans(14)).foregroundStyle(Paper.secondary).frame(maxWidth: .infinity)
      Button { withAnimation { home.editing = false } } label: {
        Text("Done").font(Face.sans(15, .medium)).foregroundStyle(.white).padding(.horizontal, 18).frame(height: 40).background(Capsule().fill(Paper.title))
      }
      .buttonStyle(Press())
    }
    .padding(.horizontal, 8)
    .frame(height: 56)
    .background(Capsule().fill(Paper.raised).shadow(color: .black.opacity(0.10), radius: 9, y: 6))
  }
}

/* One page: the greeting on the first, then widgets and apps in the order
   the person put them. Apps fill a grid; two small widgets share a row. One
   layout holds them all, so anything that moves glides to its new place. */
struct PageView: View {
  @EnvironmentObject var home: Home
  var index: Int
  var slots: [Slot]

  var body: some View {
    PageGrid(columns: UIDeviceShim.isPad ? 6 : 4, rowSpacing: UIDeviceShim.isPad ? 34 : 26) {
      if index == 0 { Greeting().layoutValue(key: Span.self, value: .full) }
      ForEach(slots) { slot in
        Cell(slot: slot) {
          switch slot {
          case .app(let a): AppIconButton(app: a)
          case .widget(let w): WidgetView(kind: w)
          }
        }
        .layoutValue(key: Span.self, value: Span.of(slot))
      }
    }
  }
}

enum Span: LayoutValueKey {
  case full, half, icon
  static let defaultValue = Span.icon
  static func of(_ s: Slot) -> Span {
    if case .widget(let w) = s { return w.half ? .half : .full }
    return .icon
  }
}

/* Widgets across the page (two small ones side by side), apps in a grid
   between them, in the order given. */
struct PageGrid: Layout {
  var columns: Int
  var rowSpacing: CGFloat
  var blockSpacing: CGFloat = 16
  var columnSpacing: CGFloat = 6
  var pairSpacing: CGFloat = 12

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let w = proposal.width ?? 360
    return CGSize(width: w, height: frames(w, subviews).height)
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    let f = frames(bounds.width, subviews)
    for (i, r) in f.rects.enumerated() {
      subviews[i].place(at: CGPoint(x: bounds.minX + r.minX, y: bounds.minY + r.minY), proposal: ProposedViewSize(r.size))
    }
  }

  private func frames(_ width: CGFloat, _ subviews: Subviews) -> (rects: [CGRect], height: CGFloat) {
    let cell = (width - columnSpacing * CGFloat(columns - 1)) / CGFloat(columns)
    let halfW = (width - pairSpacing) / 2
    var rects = [CGRect](repeating: .zero, count: subviews.count)
    var y: CGFloat = 0
    var first = true
    var last: Span?
    var col = 0, rowH: CGFloat = 0
    var openHalf: CGFloat?
    func gap(_ g: CGFloat) { if !first { y += g }; first = false }
    func closeIcons() { if col > 0 { y += rowH; col = 0; rowH = 0 } }
    func closeHalf() { if let h = openHalf { y += h; openHalf = nil } }
    func height(_ i: Int, _ w: CGFloat) -> CGFloat { subviews[i].sizeThatFits(ProposedViewSize(width: w, height: nil)).height }

    for i in subviews.indices {
      let span = subviews[i][Span.self]
      switch span {
      case .icon:
        closeHalf()
        if col == 0 { gap(last == .icon ? rowSpacing : blockSpacing) }
        let h = height(i, cell)
        rects[i] = CGRect(x: CGFloat(col) * (cell + columnSpacing), y: y, width: cell, height: h)
        rowH = max(rowH, h)
        col += 1
        if col == columns { y += rowH; col = 0; rowH = 0 }
      case .half:
        closeIcons()
        let h = height(i, halfW)
        if let open = openHalf {
          rects[i] = CGRect(x: halfW + pairSpacing, y: y, width: halfW, height: h)
          y += max(open, h)
          openHalf = nil
        } else {
          gap(blockSpacing)
          rects[i] = CGRect(x: 0, y: y, width: halfW, height: h)
          openHalf = h
        }
      case .full:
        closeIcons(); closeHalf()
        gap(blockSpacing)
        let h = height(i, width)
        rects[i] = CGRect(x: 0, y: y, width: width, height: h)
        y += h
      }
      last = span
    }
    closeIcons(); closeHalf()
    return (rects, y)
  }
}

/* A slot on a page: tappable as itself; while rearranging it shakes and
   carries a remove badge. A press and hold anywhere is the shell's
   (HomeTouch, Drag.swift): the menu, then the lift. */
struct Cell<Content: View>: View {
  @EnvironmentObject var home: Home
  var slot: Slot
  @ViewBuilder var content: () -> Content

  var body: some View {
    content()
      .allowsHitTesting(!home.editing)
      .overlay(alignment: .topLeading) {
        if home.editing && home.dragging == nil {
          RemoveBadge(label: "Remove from home") { withAnimation(.spring(response: 0.34, dampingFraction: 0.82)) { home.remove(slot) } }
            .offset(x: slot.isWidget ? -8 : 2, y: -8)
            .transition(.scale.combined(with: .opacity))
        }
      }
      .jiggle(home.editing && home.dragging != slot, strength: slot.isWidget ? 0.5 : 1.4)
      /* the lifted one leaves its gap behind, riding on the drag layer */
      .opacity(home.dragging == slot ? 0 : 1)
      .iconFrame(slot.key)
  }
}

struct RemoveBadge: View {
  var label: String
  var action: () -> Void
  var body: some View {
    Button(action: action) {
      Glyph(name: "minus", size: 12).frame(width: 24, height: 24)
        .background(Circle().fill(.white).shadow(color: .black.opacity(0.22), radius: 3, y: 1))
        .frame(width: 40, height: 40)
        .contentShape(Rectangle())
    }
    .buttonStyle(Press())
    .padding(-8)
    .accessibilityLabel(label)
  }
}

/* The shake while rearranging, each one a little out of step with the
   next, as on the iPhone. */
private struct Jiggle: ViewModifier {
  var on: Bool
  var strength: Double
  @State private var phase = Double.random(in: 0...1)
  @State private var tilt = false

  func body(content: Content) -> some View {
    content
      .rotationEffect(.degrees(on ? (tilt ? strength : -strength) : 0))
      .offset(y: on ? (tilt ? 0.4 : -0.4) : 0)
      .onAppear { if on { start() } }
      .onChange(of: on) { _, now in if now { start() } else { withAnimation(.easeOut(duration: 0.15)) { tilt = false } } }
  }

  private func start() {
    tilt = false
    withAnimation(.easeInOut(duration: 0.13 + phase * 0.03).repeatForever(autoreverses: true).delay(phase * 0.12)) { tilt = true }
  }
}

extension View {
  func jiggle(_ on: Bool, strength: Double = 1.4) -> some View { modifier(Jiggle(on: on, strength: strength)) }
}

/* An app's tile pressed: it sinks a little, as the iPhone's do. */
struct IconPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.9 : 1)
      .brightness(configuration.isPressed ? -0.06 : 0)
      .animation(.spring(response: 0.22, dampingFraction: 0.7), value: configuration.isPressed)
  }
}

/* An app on a page: the tile and its name on a white pill, as on the desk. */
struct AppIconButton: View {
  @EnvironmentObject var nav: Nav
  @EnvironmentObject var desk: Desk
  var app: AppKey
  var size: CGFloat = UIDeviceShim.isPad ? 76 : 64
  var label = true

  var body: some View {
    Button { nav.open(app) } label: {
      VStack(spacing: 7) {
        AppTile(app: app, size: size)
          .shadow(color: .black.opacity(0.12), radius: 5, y: 4)
          .overlay(alignment: .topTrailing) { badge }
          .iconFrame(IconFrames.tile(app))
        if label {
          Text(app.title).font(Face.sans(13)).foregroundStyle(Paper.title).lineLimit(1)
            .padding(.horizontal, 9).padding(.vertical, 3)
            .background(Capsule().fill(Color.white.opacity(0.88)))
        }
      }
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(IconPress())
    .accessibilityLabel(app.title)
    .accessibilityIdentifier("icon-" + app.rawValue)
  }

  @ViewBuilder private var badge: some View {
    let n = app == .invoices ? desk.overdue.count : (app == .trash ? 0 : 0)
    if n > 0 {
      Text("\(n)").font(Face.sans(12, .medium)).foregroundStyle(.white)
        .padding(.horizontal, 6).frame(minWidth: 20, minHeight: 20)
        .background(Capsule().fill(Paper.coral)).offset(x: 4, y: -4)
    }
  }
}

/* "Friday 23 October / Good morning, Mira". */
struct Greeting: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(Clock.text(Clock.localDay, "EEEE d MMMM")).font(Face.sans(15)).foregroundStyle(Paper.title)
      Text(hello + ", " + first).font(Face.figure(30)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.7)
    }
    .padding(.horizontal, 6)
    .shadow(color: .white.opacity(0.6), radius: 8)
  }

  private var hello: String {
    let h = Calendar.current.component(.hour, from: Date())
    return h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
  }
  private var first: String {
    if let me = desk.me { return me.first }
    let name = (model.snapshot.who?.name ?? "").trimmingCharacters(in: .whitespaces)
    return name.split(separator: " ").first.map(String.init) ?? "there"
  }
}

/* The dock: the apps the person keeps closest, on every page. On a tablet
   it stays at the foot while an app is open, like the Mac's. */
struct Dock: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav

  private var size: CGFloat { UIDeviceShim.isPad ? 50 : 54 }

  var body: some View {
    HStack(spacing: UIDeviceShim.isPad ? 12 : 0) {
      ForEach(home.shown.dock) { app in
        Button { nav.open(app) } label: {
          VStack(spacing: 4) {
            AppTile(app: app, size: size)
              .iconFrame(IconFrames.dock(app))
            /* the app's name under it, on the phone and the tablet alike
               (the desk's dock on the web stays as it is) */
            Text(app.title).font(Face.sans(11)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.8)
            if UIDeviceShim.isPad {
              Circle().fill(nav.app == app ? Paper.title : .clear).frame(width: 5, height: 5)
            }
          }
          .frame(maxWidth: UIDeviceShim.isPad ? nil : .infinity)
          .contentShape(Rectangle())
        }
        .buttonStyle(IconPress())
        .accessibilityLabel(app.title)
        .accessibilityIdentifier("dock-" + app.rawValue)
        .allowsHitTesting(!home.editing)
        .overlay(alignment: .topLeading) {
          if home.editing && home.dragging == nil {
            RemoveBadge(label: "Take " + app.title + " out of the dock") {
              withAnimation(.spring(response: 0.34, dampingFraction: 0.82)) { home.removeFromDock(app) }
            }
            .offset(x: UIDeviceShim.isPad ? -4 : 6, y: -6)
            .transition(.scale.combined(with: .opacity))
          }
        }
        .jiggle(home.editing && home.dragging != .app(app), strength: 1.6)
        .opacity(home.dragging == .app(app) ? 0 : 1)
      }
    }
    .padding(.horizontal, UIDeviceShim.isPad ? 14 : 8)
    .padding(.vertical, UIDeviceShim.isPad ? 8 : 10)
    .frame(minWidth: UIDeviceShim.isPad ? 120 : nil, minHeight: UIDeviceShim.isPad ? 0 : 84)
    .background(RoundedRectangle(cornerRadius: UIDeviceShim.isPad ? 26 : 30, style: .continuous)
      /* solid white, as the desk's dock */
      .fill(Paper.raised)
      .shadow(color: .black.opacity(0.14), radius: 12, y: 8))
    .frame(maxWidth: UIDeviceShim.isPad ? nil : .infinity)
    .onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { IconFrames.dock = $0 }
  }
}

/* Add: the widgets and apps not on the home screen. */
struct AddToHomeSheet: View {
  @EnvironmentObject var home: Home
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: "Add to home", onCancel: { dismiss() }, onDone: nil)
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          SectionTitle(text: "Widgets")
          if home.layout.hiddenWidgets.isEmpty {
            Text("Every widget is on your home screen.").font(Face.sans(14)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
          }
          ListCard {
            ForEach(Array(home.layout.hiddenWidgets.enumerated()), id: \.element) { i, w in
              if i > 0 { Hairline() }
              Button { home.add(.widget(w)); dismiss() } label: {
                HStack(spacing: 12) {
                  VStack(alignment: .leading, spacing: 2) {
                    Text(w.title).font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
                    Text(w.blurb).font(Face.sans(13)).foregroundStyle(Paper.muted)
                  }
                  Spacer()
                  Glyph(name: "plus", size: 16)
                }
                .padding(.vertical, 13).contentShape(Rectangle())
              }
              .buttonStyle(Press())
            }
          }
          SectionTitle(text: "Dock")
          let outOfDock = AppKey.allCases.filter { !home.layout.dock.contains($0) }
          if outOfDock.isEmpty {
            Text("Every app is in the dock.").font(Face.sans(14)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
          } else {
            ListCard {
              ForEach(Array(outOfDock.enumerated()), id: \.element) { i, a in
                if i > 0 { Hairline() }
                Button { home.keepInDock(a) } label: {
                  HStack(spacing: 12) {
                    AppTile(app: a, size: 36)
                    Text(a.title).font(Face.sans(16)).foregroundStyle(Paper.title)
                    Spacer()
                    Text(home.layout.dock.count < HomeLayout.dockMax ? "Keep in Dock" : "Dock is full").font(Face.sans(14)).foregroundStyle(Paper.secondary)
                  }
                  .padding(.vertical, 10).contentShape(Rectangle())
                }
                .buttonStyle(Press())
                .disabled(home.layout.dock.count >= HomeLayout.dockMax)
              }
            }
          }
          SectionTitle(text: "Apps")
          if home.layout.hiddenApps.isEmpty {
            Text("Every app is on your home screen or in the dock.").font(Face.sans(14)).foregroundStyle(Paper.muted).padding(.horizontal, 4)
          } else {
            ListCard {
              ForEach(Array(home.layout.hiddenApps.enumerated()), id: \.element) { i, a in
                if i > 0 { Hairline() }
                Button { home.add(.app(a)); dismiss() } label: {
                  HStack(spacing: 12) {
                    AppTile(app: a, size: 36)
                    Text(a.title).font(Face.sans(16)).foregroundStyle(Paper.title)
                    Spacer()
                    Glyph(name: "plus", size: 16)
                  }
                  .padding(.vertical, 10).contentShape(Rectangle())
                }
                .buttonStyle(Press())
              }
            }
          }
          Button { home.reset(); dismiss() } label: {
            Text("Put the home screen back as it was").font(Face.sans(14)).foregroundStyle(Paper.title).underline()
          }
          .padding(.horizontal, 4).padding(.top, 8)
        }
        .padding(16)
      }
    }
    .background(Paper.page)
    .presentationDetents([.medium, .large])
    .paperSheet()
  }
}

/* An app's menu, on a page or in the dock: open it, put it in the dock or
   take it out (the desk's Keep in Dock and Remove from Dock), take it off
   the home screen, or start rearranging. Every choice is kept on the
   account with the rest of the arrangement. */
