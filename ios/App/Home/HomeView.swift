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
    VStack(spacing: 14) {
      Group { if home.editing { EditBar() } else { HomeBar() } }
        .padding(.horizontal, Self.margin)
      pages
      if home.layout.pages.count > 1 || home.editing { dots }
      if showDock { Dock().padding(.horizontal, Self.margin) }
    }
    .padding(.top, 6)
    .padding(.bottom, UIDeviceShim.isPad ? 14 : 4)
  }

  static var margin: CGFloat { UIDeviceShim.isPad ? 28 : 16 }

  private var pages: some View {
    TabView(selection: $home.page) {
      ForEach(Array(home.layout.pages.enumerated()), id: \.offset) { index, page in
        ScrollView(showsIndicators: false) {
          PageView(index: index, slots: page)
            .padding(.horizontal, Self.margin)
            .padding(.top, 8)
            .padding(.bottom, 12)
        }
        .tag(index)
      }
      if home.editing, !(home.layout.pages.last?.isEmpty ?? true) {
        NewPageDrop().padding(.horizontal, Self.margin).tag(home.layout.pages.count)
      }
    }
    .tabViewStyle(.page(indexDisplayMode: .never))
    .overlay {
      if home.editing {
        HStack {
          PageTurn(step: -1)
          Spacer()
          PageTurn(step: 1)
        }
      }
    }
  }

  private var dots: some View {
    HStack(spacing: 8) {
      ForEach(0..<home.layout.pages.count, id: \.self) { i in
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
    Menu {
      Button { switchTo("") } label: { if desk.space.isEmpty { Label("Personal", systemImage: "checkmark") } else { Text("Personal") } }
      ForEach(model.snapshot.teams) { t in
        Button { switchTo(t.id) } label: { if desk.space == t.id { Label(t.name, systemImage: "checkmark") } else { Text(t.name) } }
      }
    } label: {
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
    Menu {
      Section(desk.me?.email ?? model.snapshot.who?.email ?? "") {
        Button { nav.open(.settings) } label: { Label("Settings", systemImage: "gearshape") }
        Button { withAnimation { home.editing = true } } label: { Label("Edit home screen", systemImage: "square.grid.2x2") }
        Button { openURL(model.siteURL) } label: { Label("Open Involets on the web", systemImage: "safari") }
      }
      Button(role: .destructive) { Task { await model.signOut() } } label: { Label("Sign out", systemImage: "rectangle.portrait.and.arrow.right") }
      /* Deleting the account is never in a menu like this one: it lives at
         the foot of Settings → Account and security (a rule, see CLAUDE.md) */
      Section {
        Text("Version " + (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""))
      }
    } label: {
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
   the person put them. Apps fill a grid; two small widgets share a row. */
struct PageView: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  var index: Int
  var slots: [Slot]

  private var columns: Int { UIDeviceShim.isPad ? 6 : 4 }

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      if index == 0 { Greeting() }
      ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
        switch row {
        case .wide(let w):
          Cell(slot: .widget(w)) { WidgetView(kind: w) }
        case .pair(let a, let b):
          HStack(alignment: .top, spacing: 12) {
            Cell(slot: .widget(a)) { WidgetView(kind: a) }
            if let b = b { Cell(slot: .widget(b)) { WidgetView(kind: b) } } else { Color.clear.frame(maxWidth: .infinity) }
          }
        case .apps(let apps):
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: columns), spacing: UIDeviceShim.isPad ? 34 : 26) {
            ForEach(apps, id: \.self) { a in Cell(slot: .app(a)) { AppIconButton(app: a) } }
          }
        }
      }
      if home.editing {
        Color.clear.frame(height: 80).frame(maxWidth: .infinity)
          .contentShape(Rectangle())
          .dropDestination(for: String.self) { keys, _ in
            guard let k = keys.first, let s = Slot(key: k) else { return false }
            withAnimation { home.move(s, toPage: index) }
            return true
          }
      }
    }
  }

  enum Row { case wide(WidgetKind), pair(WidgetKind, WidgetKind?), apps([AppKey]) }

  private var rows: [Row] {
    var out: [Row] = []
    var apps: [AppKey] = []
    var half: WidgetKind?
    func flushApps() { if !apps.isEmpty { out.append(.apps(apps)); apps = [] } }
    func flushHalf() { if let h = half { out.append(.pair(h, nil)); half = nil } }
    for s in slots {
      switch s {
      case .app(let a):
        flushHalf(); apps.append(a)
      case .widget(let w):
        flushApps()
        if w.half {
          if let h = half { out.append(.pair(h, w)); half = nil } else { half = w }
        } else {
          flushHalf(); out.append(.wide(w))
        }
      }
    }
    flushHalf(); flushApps()
    return out
  }
}

/* A slot on a page: tappable as itself, and while editing it shakes,
   carries a remove badge, drags and takes drops. */
struct Cell<Content: View>: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var nav: Nav
  var slot: Slot
  @ViewBuilder var content: () -> Content
  @State private var wobble = false

  var body: some View {
    content()
      .allowsHitTesting(!home.editing)
      /* while rearranging, this takes the touch: the button below must not
         open the app, and the drag needs something to start from */
      .overlay { if home.editing { Color.white.opacity(0.001).contentShape(Rectangle()) } }
      .overlay(alignment: .topLeading) {
        if home.editing {
          Button { withAnimation { home.remove(slot) } } label: {
            Glyph(name: "minus", size: 12).frame(width: 24, height: 24)
              .background(Circle().fill(.white).shadow(color: .black.opacity(0.2), radius: 3, y: 1))
          }
          .buttonStyle(Press())
          .offset(x: -6, y: -6)
          .accessibilityLabel("Remove from home")
        }
      }
      .rotationEffect(.degrees(home.editing ? (wobble ? 1.2 : -1.2) : 0))
      .animation(home.editing ? .easeInOut(duration: 0.13).repeatForever(autoreverses: true) : .default, value: wobble)
      .onAppear { wobble = true }
      .simultaneousGesture(LongPressGesture(minimumDuration: 0.5).onEnded { _ in withAnimation { home.editing = true } },
                           including: home.editing || !slot.isWidget ? .subviews : .all)
      /* an app answers a press and hold with its menu, as the desk answers a right-click */
      .menuWhen(!home.editing && !slot.isWidget) { if case .app(let a) = slot { AppMenu(app: a, inDock: false) } }
      /* the preview is drawn outside the view tree, so it is handed what
         the widget inside it reads */
      .dragWhen(home.editing, key: slot.key, shape: slot.isWidget ? AnyShape(RoundedRectangle(cornerRadius: 20, style: .continuous)) : AnyShape(Circle())) {
        Group {
          /* an app is dragged as its round tile alone, a widget as itself */
          if case .app(let a) = slot { AppTile(app: a, size: UIDeviceShim.isPad ? 76 : 64) } else { content().frame(width: 300) }
        }
        .environmentObject(home).environmentObject(desk).environmentObject(model).environmentObject(nav)
      }
      .dropDestination(for: String.self) { keys, _ in
        guard home.editing, let k = keys.first, let s = Slot(key: k) else { return false }
        withAnimation { home.move(s, before: slot) }
        return true
      }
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
        if label {
          Text(app.title).font(Face.sans(13)).foregroundStyle(Paper.title).lineLimit(1)
            .padding(.horizontal, 9).padding(.vertical, 3)
            .background(Capsule().fill(Color.white.opacity(0.88)))
        }
      }
      .frame(maxWidth: .infinity)
      .contentShape(Rectangle())
    }
    .buttonStyle(Press())
    .accessibilityLabel(app.title)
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

/* The last page while rearranging: drop here for a new page. */
struct NewPageDrop: View {
  @EnvironmentObject var home: Home
  var body: some View {
    VStack(spacing: 10) {
      Glyph(name: "plus", size: 22, color: .white)
      Text("Drop here for a new page").font(Face.sans(15)).foregroundStyle(.white)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Color.white.opacity(0.8), style: StrokeStyle(lineWidth: 2, dash: [8, 6])))
    .padding(.vertical, 20)
    .dropDestination(for: String.self) { keys, _ in
      guard let k = keys.first, let s = Slot(key: k) else { return false }
      withAnimation { home.move(s, toPage: home.layout.pages.count) }
      return true
    }
  }
}

/* The dock: the apps the person keeps closest, on every page. On a tablet
   it stays at the foot while an app is open, like the Mac's. */
struct Dock: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav
  @State private var wobble = false

  private var size: CGFloat { UIDeviceShim.isPad ? 50 : 54 }

  var body: some View {
    HStack(spacing: UIDeviceShim.isPad ? 12 : 0) {
      ForEach(home.layout.dock) { app in
        Button { nav.open(app) } label: {
          VStack(spacing: 4) {
            AppTile(app: app, size: size)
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
        .buttonStyle(Press())
        .allowsHitTesting(!home.editing)
        /* while rearranging, this takes the touch: the button below must not
           open the app, and the drag needs something to start from */
          .overlay { if home.editing { Color.white.opacity(0.001).contentShape(Rectangle()) } }
        .overlay(alignment: .topLeading) {
          if home.editing {
            Button { withAnimation { home.removeFromDock(app) } } label: {
              Glyph(name: "minus", size: 12).frame(width: 24, height: 24)
                .background(Circle().fill(.white).shadow(color: .black.opacity(0.2), radius: 3, y: 1))
            }
            .buttonStyle(Press())
            .offset(x: UIDeviceShim.isPad ? -6 : 4, y: -6)
            .accessibilityLabel("Take " + app.title + " out of the dock")
          }
        }
        .rotationEffect(.degrees(home.editing ? (wobble ? 1.5 : -1.5) : 0))
        .animation(home.editing ? .easeInOut(duration: 0.13).repeatForever(autoreverses: true) : .default, value: wobble)
        .onAppear { wobble = true }
        .menuWhen(!home.editing) { AppMenu(app: app, inDock: true) }
        .dragWhen(home.editing, key: Slot.app(app).key, shape: AnyShape(Circle())) { AppTile(app: app, size: size) }
        .dropDestination(for: String.self) { keys, _ in
          guard home.editing, let k = keys.first, case .app(let a)? = Slot(key: k) else { return false }
          withAnimation { home.toDock(a, before: app) }
          return true
        }
        .accessibilityLabel(app.title)
      }
      if home.editing && home.layout.dock.count < HomeLayout.dockMax {
        RoundedRectangle(cornerRadius: size / 2).strokeBorder(Paper.border, style: StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
          .frame(width: size, height: size)
          .frame(maxWidth: UIDeviceShim.isPad ? nil : .infinity)
          .dropDestination(for: String.self) { keys, _ in
            guard let k = keys.first, case .app(let a)? = Slot(key: k) else { return false }
            withAnimation { home.toDock(a) }
            return true
          }
      }
    }
    .padding(.horizontal, UIDeviceShim.isPad ? 14 : 8)
    .padding(.vertical, UIDeviceShim.isPad ? 8 : 10)
    .background(RoundedRectangle(cornerRadius: UIDeviceShim.isPad ? 26 : 30, style: .continuous)
      /* solid white, as the desk's dock */
      .fill(Paper.raised)
      .shadow(color: .black.opacity(0.14), radius: 12, y: 8))
    .frame(maxWidth: UIDeviceShim.isPad ? nil : .infinity)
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
  }
}

extension View {
  /* Dragging only while rearranging: otherwise a long press is what starts
     rearranging, and a drag would take it first. */
  @ViewBuilder
  /* `shape` is what is being dragged: without it iOS lifts the item on a
     shaded rectangle the size of its whole cell. */
  func dragWhen<P: View>(_ on: Bool, key: String, shape: AnyShape, @ViewBuilder preview: () -> P) -> some View {
    if on {
      self.draggable(key) { preview().contentShape(.dragPreview, shape).clipShape(shape) }
    } else { self }
  }
}

/* A strip at the side of the pages while rearranging: hold something you are
   dragging over it and the page turns, as on the iPhone's own home screen. */
struct PageTurn: View {
  @EnvironmentObject var home: Home
  var step: Int
  @State private var over = false

  var body: some View {
    Color.white.opacity(over ? 0.18 : 0.001)
      .frame(width: 26)
      .dropDestination(for: String.self) { keys, _ in
        guard let k = keys.first, let s = Slot(key: k) else { return false }
        withAnimation { home.move(s, toPage: max(0, home.page)) }
        return true
      } isTargeted: { on in
        over = on
        guard on else { return }
        Task {
          try? await Task.sleep(nanoseconds: 550_000_000)
          guard over else { return }
          let next = home.page + step
          let last = home.layout.pages.count - (home.layout.pages.last?.isEmpty ?? true ? 1 : 0)
          if next >= 0 && next <= last { withAnimation { home.page = next } }
        }
      }
  }
}

/* An app's menu, on a page or in the dock: open it, put it in the dock or
   take it out (the desk's Keep in Dock and Remove from Dock), take it off
   the home screen, or start rearranging. Every choice is kept on the
   account with the rest of the arrangement. */
struct AppMenu: View {
  @EnvironmentObject var home: Home
  @EnvironmentObject var nav: Nav
  var app: AppKey
  var inDock: Bool

  var body: some View {
    Button { nav.open(app) } label: { Label("Open " + app.title, systemImage: "arrow.up.forward.app") }
    if home.layout.dock.contains(app) {
      Button { withAnimation { home.removeFromDock(app) } } label: { Label("Remove from Dock", systemImage: "minus.circle") }
    } else if home.layout.dock.count < HomeLayout.dockMax {
      Button { withAnimation { home.keepInDock(app) } } label: { Label("Keep in Dock", systemImage: "plus.circle") }
    }
    if !inDock {
      Button(role: .destructive) { withAnimation { home.remove(.app(app)) } } label: { Label("Remove from home screen", systemImage: "trash") }
    }
    Divider()
    Button { withAnimation { home.editing = true } } label: { Label("Edit home screen", systemImage: "square.grid.2x2") }
  }
}

extension View {
  @ViewBuilder
  func menuWhen<M: View>(_ on: Bool, @ViewBuilder menu: () -> M) -> some View {
    if on { self.contextMenu { menu() } } else { self }
  }
}
