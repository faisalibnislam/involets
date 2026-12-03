import SwiftUI

/* An icon from the web app's set (Lucide, the same SVGs as the desk, in
 * Assets.xcassets/Lucide), at a size in points, in the current foreground
 * style. */
struct Icon: View {
  var name: String
  var size: CGFloat = 16

  init(_ name: String, size: CGFloat = 16) {
    self.name = name
    self.size = size
  }

  var body: some View {
    Image("Lucide/\(name)")
      .renderingMode(.template)
      .resizable()
      .interpolation(.high)
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

/* An app's round icon as the web draws it (involets-icons.jsx, FLAT): a
   circle in the app's colour with its drawn glyph, white or near-black on
   the light tiles. */
struct AppIcon: View {
  var app: DeskApp
  var size: CGFloat = 58

  var body: some View {
    Circle()
      .fill(app.tile)
      .frame(width: size, height: size)
      .overlay {
        Image(app.glyph)
          .renderingMode(.template)
          .resizable()
          .interpolation(.high)
          .frame(width: size * 0.56, height: size * 0.56)
          .foregroundStyle(app.darkGlyph ? Color(hex: 0x111216) : .white)
      }
      .shadow(color: .black.opacity(0.07), radius: 1, y: 1.2)
      .accessibilityHidden(true)
  }
}
