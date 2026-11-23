import SwiftUI
import AppKit
import CoreText

/* Involets on a Mac: the system's own controls, popover and type, light
 * and dark as the system is, with the product's identity kept where it is
 * the product's — the palette (public/app/skin.css), Inter Tight for the
 * clock and the figures, and the project folder colours.
 *
 * The one blue, #B0E1F5, is a fill and never words: it is too pale to read
 * on paper. Red is kept for what is overdue and what removes something.
 * Everything else that carries words uses the system's label colours, so it
 * reads in both appearances. */
enum Ink {
  /* the one blue */
  static let blue = Color(hex: 0xB0E1F5)
  /* --ink-coral and the fill of a button that removes something */
  static let red = Color(hex: 0xC2362B)
  /* the strips' tints, mixed toward white; in the dark the same colours at
     a fraction, so they stay a tint and not a light */
  static let overdueFill = Color(light: 0xFDECEB, dark: 0xF05454, darkOpacity: 0.24)
  static let draftFill = Color(light: 0xEDF1F3, dark: 0xFFFFFF, darkOpacity: 0.10)
  static let sentFill = Color(light: 0xD8F0FA, dark: 0xB0E1F5, darkOpacity: 0.22)
  static let butterFill = Color(light: 0xFEF3D5, dark: 0xFDCA41, darkOpacity: 0.18)
  /* black pills on paper, white ones in the dark: the desk's primary button */
  static let pill = Color(light: 0x000000, dark: 0xFFFFFF)
  static let onPill = Color(light: 0xFFFFFF, dark: 0x000000)
}

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
              blue: Double(hex & 0xFF) / 255, opacity: opacity)
  }

  /* One colour per appearance, resolved by AppKit as the window draws. */
  init(light: UInt32, dark: UInt32, darkOpacity: Double = 1) {
    self.init(nsColor: NSColor(name: nil) { appearance in
      func ns(_ hex: UInt32, _ a: Double) -> NSColor {
        NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
                blue: CGFloat(hex & 0xFF) / 255, alpha: a)
      }
      let isDark = appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
      return isDark ? ns(dark, darkOpacity) : ns(light, 1)
    })
  }
}

/* Inter Tight for titles and figures, from the site's own variable file
   (public/app/fonts, copied into the bundle by build.sh). Words stay in the
   system's face: on a Mac that is what a window's words are set in. A
   variable file is asked for by its named instance. */
enum Face {
  private static var registered = false

  static func register() {
    guard !registered else { return }
    registered = true
    guard let dir = Bundle.main.resourceURL?.appendingPathComponent("fonts", isDirectory: true) else { return }
    for name in ["inter-latin-wght-normal.woff2", "inter-tight-latin-wght-normal.woff2"] {
      let url = dir.appendingPathComponent(name)
      if FileManager.default.fileExists(atPath: url.path) {
        CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
      }
    }
  }

  /* a title or a figure: Inter Tight, with natural-width digits as the desk
     sets them, falling back to the system's rounded face */
  static func figure(_ size: CGFloat, _ weight: Weight = .regular, relativeTo style: Font.TextStyle = .body) -> Font {
    register()
    let name = "InterTight-Regular" + weight.suffix
    if NSFont(name: name, size: size) != nil { return .custom(name, size: size, relativeTo: style) }
    return .system(size: size, weight: weight.system)
  }

  enum Weight {
    case regular, medium, semibold
    var suffix: String {
      switch self {
      case .regular: return ""
      case .medium: return "_Medium"
      case .semibold: return "_SemiBold"
      }
    }
    var system: Font.Weight {
      switch self {
      case .regular: return .regular
      case .medium: return .medium
      case .semibold: return .semibold
      }
    }
  }
}

/* The desk's primary button: a pill, black on paper and white in the dark,
   icon and label centred. Secondary actions are the system's own buttons. */
struct PillButtonStyle: ButtonStyle {
  var destructive = false
  @Environment(\.isEnabled) private var enabled

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: 13, weight: .medium))
      .foregroundStyle(destructive ? Color.white : Ink.onPill)
      .padding(.horizontal, 14)
      .frame(minHeight: 28)
      .background(Capsule().fill(destructive ? Ink.red : Ink.pill))
      .opacity(enabled ? (configuration.isPressed ? 0.75 : 1) : 0.35)
      .contentShape(Capsule())
  }
}

extension ButtonStyle where Self == PillButtonStyle {
  static var pill: PillButtonStyle { PillButtonStyle() }
}

/* A project's folder colour as a small swatch: the tint's paper with its
   edge, which is all of a folder colour the desk ever paints. */
struct TintDot: View {
  var tint: String?
  var size: CGFloat = 10
  var body: some View {
    let t = Tint.of(tint)
    Circle().fill(t.edge).frame(width: size, height: size)
      .overlay(Circle().strokeBorder(Color.primary.opacity(0.15), lineWidth: 0.5))
      .accessibilityHidden(true)
  }
}
