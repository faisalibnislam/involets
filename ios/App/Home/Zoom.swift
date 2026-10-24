import SwiftUI

/* An app opens out of its icon and closes back into it, as on the iPhone.
 *
 * The app is drawn at its full size, scaled down to the icon and grown back
 * out, its outline a rounded rectangle that starts as the icon's circle. The
 * icon's own colour and glyph sit over it at first and fade as it opens, so
 * the first frame is the icon itself. Opened from somewhere that is not an
 * icon (a widget, a notification), it rises from a little smaller instead. */
enum Zoom {
  static let open = Animation.spring(response: 0.44, dampingFraction: 0.86)
  static let close = Animation.spring(response: 0.38, dampingFraction: 0.9)

  /* `view` is where the app is laid out, `screen` what it covers when open
     (a phone's whole screen; a tablet's window), both in window points. */
  static func transition(app: AppKey, origin: CGRect?, view: CGRect, screen: CGRect, corner: CGFloat) -> AnyTransition {
    .modifier(active: ZoomFromIcon(p: 0, app: app, origin: origin, view: view, screen: screen, corner: corner),
              identity: ZoomFromIcon(p: 1, app: app, origin: origin, view: view, screen: screen, corner: corner))
  }
}

struct ZoomFromIcon: ViewModifier, Animatable {
  var p: CGFloat
  var app: AppKey
  var origin: CGRect?
  var view: CGRect
  var screen: CGRect
  var corner: CGFloat

  var animatableData: CGFloat {
    get { p }
    set { p = newValue }
  }

  func body(content: Content) -> some View {
    let S = screen.isEmpty ? view : screen
    let O = origin ?? S.insetBy(dx: S.width * 0.08, dy: S.height * 0.08)
    let fromIcon = origin != nil
    let t = min(max(p, 0), 1)
    func mix(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a + (b - a) * t }
    let R = CGRect(x: mix(O.minX, S.minX), y: mix(O.minY, S.minY), width: mix(O.width, S.width), height: mix(O.height, S.height))
    let s = max(mix(O.width / max(S.width, 1), 1), 0.01)
    let radius = mix(fromIcon ? O.width / 2 : corner, corner)
    let toCentre = CGSize(width: S.midX - view.midX, height: S.midY - view.midY)
    let anchor = UnitPoint(x: view.width > 0 ? (S.midX - view.minX) / view.width : 0.5,
                           y: view.height > 0 ? (S.midY - view.minY) / view.height : 0.5)
    return content
      .overlay {
        if fromIcon {
          ZStack {
            app.tile
            Image("app-" + app.rawValue)
              .renderingMode(.template).resizable().interpolation(.high)
              .frame(width: S.width * 34 / 64, height: S.width * 34 / 64)
              .foregroundStyle(app.light ? Color(hex: 0x111216) : .white)
          }
          .frame(width: S.width, height: S.height)
          .offset(toCentre)
          .opacity(Double(max(0, 1 - t / 0.45)))
          .allowsHitTesting(false)
        }
      }
      .mask {
        RoundedRectangle(cornerRadius: radius / s, style: .continuous)
          .frame(width: R.width / s, height: R.height / s)
          .offset(toCentre)
      }
      .scaleEffect(s, anchor: anchor)
      .offset(x: R.midX - S.midX, y: R.midY - S.midY)
      .opacity(fromIcon ? 1 : Double(min(1, t * 1.6)))
  }
}
