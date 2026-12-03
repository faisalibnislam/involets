import SwiftUI

/* The web app's shadows (skin.css), each a pair of CSS box-shadows drawn as
 * two SwiftUI shadows. A CSS spread of -n is approximated by a smaller
 * radius, since SwiftUI has no spread. */
enum Elevation {
  case xs, sm, md, float, bar, buttonSm, buttonMd, buttonLg

  fileprivate var layers: [(opacity: Double, radius: CGFloat, y: CGFloat)] {
    switch self {
    case .xs: [(0.025, 0.5, 0.5)]
    case .sm: [(0.02, 0.5, 0.5), (0.07, 2.5, 3)]
    case .md: [(0.02, 1, 1), (0.09, 4, 6)]
    case .float: [(0.025, 1.5, 1), (0.14, 9, 12)]
    case .bar: [(0.03, 0.5, 0.5), (0.10, 3.5, 4)]
    case .buttonSm: [(0.07, 0.5, 0.5)]
    case .buttonMd: [(0.06, 0.5, 0.5), (0.11, 1.5, 2)]
    case .buttonLg: [(0.06, 1, 1), (0.16, 3, 5)]
    }
  }
}

private struct ElevationModifier: ViewModifier {
  var level: Elevation
  func body(content: Content) -> some View {
    let l = level.layers
    content
      .shadow(color: .black.opacity(l[0].opacity), radius: l[0].radius, y: l[0].y)
      .shadow(color: .black.opacity(l.count > 1 ? l[1].opacity : 0), radius: l.count > 1 ? l[1].radius : 0, y: l.count > 1 ? l[1].y : 0)
  }
}

extension View {
  func elevation(_ level: Elevation) -> some View { modifier(ElevationModifier(level: level)) }

  /* White paper as the web draws a card: white, a radius, a hairline when
     asked, and a shadow. */
  func paper(_ radius: CGFloat = Radius.lg, fill: Color = P.paper, elevation: Elevation = .sm, edge: Color? = nil) -> some View {
    let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
    return self
      .background(fill, in: shape)
      .overlay { if let edge { shape.strokeBorder(edge, lineWidth: 1) } }
      .elevation(elevation)
  }
}
