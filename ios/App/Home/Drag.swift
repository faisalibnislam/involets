import SwiftUI
import UIKit

/* Rearranging the home screen, as the iPhone's own does it.
 *
 * Not the system's drag and drop: that lifts the item on a shaded platter
 * in a window of its own and only acts when the finger is let go exactly
 * over a target, so nothing moved out of the way and most drops missed.
 * Here one press-and-hold recogniser on the shell follows the finger; the
 * item rides under it on our own layer; the others spring out of the way
 * as it passes (`Home.live`, worked out afresh from where the drag began
 * at every step, so it can always be undone by moving back); and letting
 * go keeps what is on screen.
 *
 * Every icon and widget reports where it is (`IconFrames`), which is how a
 * point under the finger becomes a place in the arrangement, and how an app
 * knows where to zoom from when it opens. */

/* Where each slot is on screen, in window coordinates. Not published:
   it changes as things move and nothing should redraw because of it. */
@MainActor
enum IconFrames {
  static var map: [String: CGRect] = [:]
  static var dock: CGRect = .zero

  static func page(_ s: Slot) -> String { s.key }
  /* an app's tile alone, in the dock and on a page: where it lifts from,
     settles into and opens from */
  static func dock(_ a: AppKey) -> String { "dock:" + a.rawValue }
  static func tile(_ a: AppKey) -> String { "tile:" + a.rawValue }
}

extension View {
  /* Report this view's place under `key`. */
  func iconFrame(_ key: String) -> some View {
    onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { IconFrames.map[key] = $0 }
  }
}

/* The finger and what rides under it; only the floating layer watches this,
   so following the finger redraws nothing else. */
@MainActor
final class HomeDrag: ObservableObject {
  static let shared = HomeDrag()

  @Published var center: CGPoint = .zero
  @Published var size: CGSize = .zero
  @Published var lifted = false
  @Published var slot: Slot?

  var grab: CGSize = .zero
  var start: CGPoint = .zero
  var from: Origin = .none
  var base: HomeLayout?
  var target: Target?
  var edgeSince: Date?
  var menuOpen = false

  enum Origin: Equatable { case none, page(Int, Int), dock(Int) }
  enum Target: Equatable { case page(Int, Int), dock(Int) }
}

/* The floating layer: the lifted icon or widget, a little larger, with a
   soft round shadow and no box around it. */
struct DragLayer: View {
  @ObservedObject var drag = HomeDrag.shared

  var body: some View {
    GeometryReader { geo in
      if let slot = drag.slot {
        let o = geo.frame(in: .global).origin
        Group {
          switch slot {
          case .app(let a):
            AppTile(app: a, size: drag.size.width)
              .shadow(color: .black.opacity(drag.lifted ? 0.28 : 0.12), radius: drag.lifted ? 16 : 5, y: drag.lifted ? 12 : 4)
          case .widget(let w):
            WidgetView(kind: w)
              .frame(width: drag.size.width)
              .shadow(color: .black.opacity(drag.lifted ? 0.24 : 0.1), radius: drag.lifted ? 20 : 6, y: drag.lifted ? 14 : 4)
          }
        }
        .scaleEffect(drag.lifted ? (slot.isWidget ? 1.04 : 1.14) : 1)
        .position(x: drag.center.x - o.x, y: drag.center.y - o.y)
        .allowsHitTesting(false)
      }
    }
    .ignoresSafeArea()
    .allowsHitTesting(false)
  }
}

/* The press-and-hold recogniser, put on the shell's own UIKit view so it
   sees every touch on the home screen and none on a sheet (a sheet is a
   window of its own). */
struct HomeTouch: UIViewRepresentable {
  var home: Home
  var nav: Nav
  var floater: Floater?

  func makeCoordinator() -> Engine { Engine() }

  func makeUIView(context: Context) -> Probe {
    let v = Probe()
    v.engine = context.coordinator
    return v
  }

  func updateUIView(_ v: Probe, context: Context) {
    context.coordinator.home = home
    context.coordinator.nav = nav
    context.coordinator.floater = floater
    context.coordinator.tune()
  }

  static func dismantleUIView(_ v: Probe, coordinator: Engine) { coordinator.detach() }

  final class Probe: UIView {
    weak var engine: Engine?
    override func didMoveToWindow() {
      super.didMoveToWindow()
      if let root = window?.rootViewController?.view { engine?.attach(to: root) } else { engine?.detach() }
    }
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? { nil }
  }

  @MainActor
  final class Engine: NSObject, UIGestureRecognizerDelegate {
    var home: Home?
    var nav: Nav?
    var floater: Floater?
    private var press: UILongPressGestureRecognizer?
    private let drag = HomeDrag.shared
    private let tick = UISelectionFeedbackGenerator()

    func attach(to view: UIView) {
      guard press?.view !== view else { return }
      detach()
      let g = UILongPressGestureRecognizer(target: self, action: #selector(pressed(_:)))
      g.delegate = self
      g.cancelsTouchesInView = true
      g.allowableMovement = 12
      view.addGestureRecognizer(g)
      press = g
      tune()
    }

    func detach() {
      if let g = press { g.view?.removeGestureRecognizer(g) }
      press = nil
    }

    /* While rearranging an icon lifts at once, as on the iPhone; otherwise
       a press and hold opens its menu first. */
    func tune() { press?.minimumPressDuration = (home?.editing ?? false) ? 0.14 : 0.42 }

    // MARK: delegate

    func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
      guard let home = home, let nav = nav else { return false }
      /* on a phone only the home screen rearranges; on a tablet the dock
         stays on screen under an open app and rearranges too */
      if nav.app != nil && !UIDeviceShim.isPad { return false }
      if nav.sheet != nil || nav.bell || nav.confirm != nil || floater?.shown != nil { return false }
      let p = g.location(in: nil)
      guard let found = slotAt(p) else { return false }
      if nav.app != nil, case .page = found.origin { return false }
      _ = home
      return true
    }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }

    // MARK: the gesture

    @objc private func pressed(_ g: UILongPressGestureRecognizer) {
      guard let home = home else { return }
      let p = g.location(in: nil)
      switch g.state {
      case .began:
        guard let found = slotAt(p) else { return }
        stopScrolling(g)
        drag.start = p
        drag.from = found.origin
        drag.slot = nil
        if home.editing {
          lift(found, at: p)
        } else if case .app(let a) = found.slot {
          /* the app's menu, as the iPhone shows one; moving on from here
             lifts the icon and starts rearranging */
          UIImpactFeedbackGenerator(style: .medium).impactOccurred()
          Hold.at = Date()
          if let nav = nav {
            let inDock: Bool = { if case .dock = found.origin { return true }; return false }()
            openMenu(floater, Menus.app(a, inDock: inDock, home, nav), from: found.frame)
            drag.menuOpen = true
          }
          pending = found
        } else {
          withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) { home.editing = true }
          lift(found, at: p)
        }
      case .changed:
        if drag.slot == nil, let found = pending {
          guard hypot(p.x - drag.start.x, p.y - drag.start.y) > 10 else { return }
          floater?.close()
          drag.menuOpen = false
          withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) { home.editing = true }
          lift(found, at: p)
          pending = nil
        }
        guard drag.slot != nil else { return }
        follow(p)
      case .ended, .cancelled, .failed:
        pending = nil
        if drag.slot != nil { drop() }
        drag.menuOpen = false
      default: break
      }
    }

    private var pending: Found?

    struct Found { var slot: Slot; var origin: HomeDrag.Origin; var frame: CGRect }

    /* What is under the finger: an app in the dock, or a slot on the page
       in view. */
    private func slotAt(_ p: CGPoint) -> Found? {
      guard let home = home else { return nil }
      let l = home.shown
      for (i, a) in l.dock.enumerated() {
        if let f = IconFrames.map[IconFrames.dock(a)], f.insetBy(dx: -4, dy: -4).contains(p) {
          return Found(slot: .app(a), origin: .dock(i), frame: f)
        }
      }
      guard nav?.app == nil, l.pages.indices.contains(home.page) else { return nil }
      for (i, s) in l.pages[home.page].enumerated() {
        if let f = IconFrames.map[s.key], f.contains(p) { return Found(slot: s, origin: .page(home.page, i), frame: f) }
      }
      return nil
    }

    private func lift(_ found: Found, at p: CGPoint) {
      guard let home = home else { return }
      UIImpactFeedbackGenerator(style: .medium).impactOccurred()
      tick.prepare()
      /* an app's cell takes in its name; it is lifted as its tile alone */
      var f = found.frame
      if case .app(let a) = found.slot, case .page = found.origin, let tile = IconFrames.map[IconFrames.tile(a)] { f = tile }
      let size = f.size
      let center = CGPoint(x: f.midX, y: f.midY)
      drag.size = size
      drag.grab = CGSize(width: p.x - center.x, height: p.y - center.y)
      drag.center = center
      drag.base = home.layout
      drag.target = nil
      drag.edgeSince = nil
      drag.slot = found.slot
      home.live = home.layout
      home.dragging = found.slot
      withAnimation(.spring(response: 0.28, dampingFraction: 0.7)) { drag.lifted = true }
    }

    private func follow(_ p: CGPoint) {
      guard let home = home, let slot = drag.slot else { return }
      drag.center = CGPoint(x: p.x - drag.grab.width, y: p.y - drag.grab.height)
      turnPageIfHeld(p)
      guard let t = target(at: p, slot: slot, home: home), t != drag.target else { return }
      drag.target = t
      tick.selectionChanged()
      withAnimation(.spring(response: 0.36, dampingFraction: 0.82)) { home.live = apply(t, slot: slot) }
    }

    /* Held at the side of the screen, the page turns (and past the last
       page with anything on it, a new page opens). */
    private func turnPageIfHeld(_ p: CGPoint) {
      guard let home = home, let slot = drag.slot, nav?.app == nil else { return }
      let w = UIScreen.main.bounds.width
      let step = p.x < 26 ? -1 : (p.x > w - 26 ? 1 : 0)
      guard step != 0 else { drag.edgeSince = nil; return }
      guard let since = drag.edgeSince else { drag.edgeSince = Date(); return }
      guard Date().timeIntervalSince(since) > 0.6 else { return }
      drag.edgeSince = Date()
      let live = home.shown
      let lastUsed = live.pages.lastIndex { !$0.filter { $0 != slot }.isEmpty } ?? 0
      let next = home.page + step
      guard next >= 0, next <= lastUsed + 1 else { return }
      let count = live.pages.indices.contains(next) ? live.pages[next].filter { $0 != slot }.count : 0
      let t = HomeDrag.Target.page(next, count)
      drag.target = t
      tick.selectionChanged()
      withAnimation(.spring(response: 0.36, dampingFraction: 0.82)) {
        home.live = apply(t, slot: slot)
        home.page = next
      }
    }

    private func target(at p: CGPoint, slot: Slot, home: Home) -> HomeDrag.Target? {
      let live = home.shown
      if case .app(let a) = slot, IconFrames.dock.insetBy(dx: -6, dy: -14).contains(p) {
        let others = live.dock.filter { $0 != a }
        let k = others.filter { (IconFrames.map[IconFrames.dock($0)]?.midX ?? .infinity) < p.x }.count
        return .dock(k)
      }
      guard nav?.app == nil, live.pages.indices.contains(home.page) else { return nil }
      let page = live.pages[home.page]
      let others = page.filter { $0 != slot }
      let mine = page.firstIndex(of: slot)
      for (k, s) in others.enumerated() {
        guard let f = IconFrames.map[s.key] else { continue }
        let inner = f.insetBy(dx: f.width * 0.18, dy: f.height * 0.18)
        if inner.contains(p) {
          if let d = mine, d <= k { return .page(home.page, k + 1) }
          return .page(home.page, k)
        }
      }
      /* past everything on the page: the end of it */
      let bottom = others.compactMap { IconFrames.map[$0.key]?.maxY }.max() ?? 0
      if p.y > bottom && p.y < IconFrames.dock.minY - 10 { return .page(home.page, others.count) }
      /* out of the dock, onto the page */
      if mine == nil && p.y < IconFrames.dock.minY - 10 { return .page(home.page, others.count) }
      return nil
    }

    /* The arrangement with the item at `t`, worked out from where the drag
       began, so moving back undoes it. A full dock gives the app it pushes
       out to the place the lifted one came from. */
    private func apply(_ t: HomeDrag.Target, slot: Slot) -> HomeLayout {
      guard var l = drag.base else { return home?.layout ?? .phone }
      for i in l.pages.indices { l.pages[i].removeAll { $0 == slot } }
      if case .app(let a) = slot { l.dock.removeAll { $0 == a } }
      switch t {
      case .page(let p, let i):
        while l.pages.count <= p { l.pages.append([]) }
        l.pages[p].insert(slot, at: min(max(i, 0), l.pages[p].count))
      case .dock(let i):
        guard case .app(let a) = slot else { break }
        l.dock.insert(a, at: min(max(i, 0), l.dock.count))
        if l.dock.count > HomeLayout.dockMax, let out = l.dock.last(where: { $0 != a }) {
          l.dock.removeAll { $0 == out }
          if case .page(let p, let at) = drag.from, l.pages.indices.contains(p) {
            l.pages[p].insert(.app(out), at: min(at, l.pages[p].count))
          } else {
            let p = min(home?.page ?? 0, l.pages.count - 1)
            l.pages[p].append(.app(out))
          }
        }
      }
      return l
    }

    /* Let go: keep what is on screen, and settle the item into its place. */
    private func drop() {
      guard let home = home, let slot = drag.slot else { return }
      let live = home.live
      home.live = nil
      if let live = live, live != home.layout {
        home.change { $0 = live }
      }
      UIImpactFeedbackGenerator(style: .light).impactOccurred()
      DispatchQueue.main.async { [drag] in
        let key: String = {
          guard case .app(let a) = slot else { return slot.key }
          return home.layout.dock.contains(a) ? IconFrames.dock(a) : IconFrames.tile(a)
        }()
        var to = drag.center
        if let f = IconFrames.map[key] {
          to = CGPoint(x: f.midX, y: f.midY)
          drag.size = f.size
        }
        withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
          drag.center = to
          drag.lifted = false
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
          guard drag.slot == slot, !drag.lifted else { return }
          drag.slot = nil
          home.dragging = nil
        }
      }
    }

    /* The page under the finger must not scroll while something is lifted. */
    private func stopScrolling(_ g: UIGestureRecognizer) {
      guard let view = g.view else { return }
      var hit = view.hitTest(g.location(in: view), with: nil)
      while let v = hit {
        if let s = v as? UIScrollView { s.panGestureRecognizer.isEnabled = false; s.panGestureRecognizer.isEnabled = true }
        hit = v.superview
      }
    }
  }
}
