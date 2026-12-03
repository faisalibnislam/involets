import SwiftUI

/* The web app's Button (the design system's, forced to a pill by skin.css):
 * primary black, secondary white with a 1px edge, ghost and tinted; small 32,
 * medium 42, large 52 tall, never under 44 to touch on a phone. It presses
 * down a point, as the desk's buttons do. */
struct PaperButtonStyle: ButtonStyle {
  enum Kind { case primary, secondary, ghost, tinted(Color), danger }
  enum Size { case sm, md, lg }

  var kind: Kind = .primary
  var size: Size = .md
  var fill = false
  @Environment(\.isEnabled) private var enabled

  private var height: CGFloat { switch size { case .sm: 32; case .md: 42; case .lg: 52 } }
  private var pad: CGFloat { switch size { case .sm: 13; case .md: 17; case .lg: 26 } }
  private var font: Font { switch size { case .sm: Typo.supportingMedium; case .md: Typo.bodyMedium; case .lg: Typo.sans(15, medium: true) } }

  func makeBody(configuration: Configuration) -> some View {
    let pressed = configuration.isPressed
    configuration.label
      .font(font)
      .labelStyle(PaperLabelStyle(size: size))
      .lineLimit(1)
      .padding(.horizontal, pad)
      .frame(maxWidth: fill ? .infinity : nil)
      .frame(height: height)
      .foregroundStyle(foreground)
      .background(background(pressed), in: Capsule())
      .overlay { if case .secondary = kind { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
      .elevation(shadow)
      .contentShape(Capsule())
      .frame(minHeight: Space.touch)
      .offset(y: pressed ? 1 : 0)
      .opacity(enabled ? 1 : 0.45)
      .animation(.easeOut(duration: 0.14), value: pressed)
  }

  private var foreground: Color {
    switch kind {
    case .primary: .white
    case .danger: .white
    case .secondary, .tinted: P.ink
    case .ghost: P.secondary
    }
  }

  private func background(_ pressed: Bool) -> Color {
    switch kind {
    case .primary: pressed ? Color(hex: 0x2E2E2E) : .black
    case .danger: P.red
    case .secondary: pressed ? P.grey1 : .white
    case .ghost: pressed ? P.grey1 : .clear
    case .tinted(let c): c
    }
  }

  private var shadow: Elevation {
    switch kind {
    case .primary, .danger: size == .lg ? .buttonLg : (size == .md ? .buttonMd : .buttonSm)
    case .secondary: .xs
    case .ghost, .tinted: .xs
    }
  }
}

/* icon and title centred, at the web's gap and icon size */
struct PaperLabelStyle: LabelStyle {
  var size: PaperButtonStyle.Size
  func makeBody(configuration: Configuration) -> some View {
    HStack(spacing: size == .sm ? 6 : (size == .md ? 8 : 10)) {
      configuration.icon.frame(width: iconSize, height: iconSize)
      configuration.title
    }
  }
  private var iconSize: CGFloat { switch size { case .sm: 15; case .md: 17; case .lg: 19 } }
}

extension ButtonStyle where Self == PaperButtonStyle {
  static func paper(_ kind: PaperButtonStyle.Kind = .primary, _ size: PaperButtonStyle.Size = .md, fill: Bool = false) -> PaperButtonStyle {
    PaperButtonStyle(kind: kind, size: size, fill: fill)
  }
}

/* A button with a Lucide icon and a title, the web's most common shape. */
struct PaperButton: View {
  var title: String
  var icon: String?
  var kind: PaperButtonStyle.Kind = .primary
  var size: PaperButtonStyle.Size = .md
  var fill = false
  var action: () -> Void

  init(_ title: String, icon: String? = nil, kind: PaperButtonStyle.Kind = .primary, size: PaperButtonStyle.Size = .md,
       fill: Bool = false, action: @escaping () -> Void) {
    self.title = title; self.icon = icon; self.kind = kind; self.size = size; self.fill = fill; self.action = action
  }

  var body: some View {
    Button(action: action) {
      if let icon {
        Label { Text(title) } icon: { Icon(icon, size: size == .sm ? 15 : (size == .md ? 17 : 19)) }
      } else {
        Text(title)
      }
    }
    .buttonStyle(.paper(kind, size, fill: fill))
  }
}
