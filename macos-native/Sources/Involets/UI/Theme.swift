import SwiftUI
import AppKit
import CoreText

/* Involets on a Mac: the system's own controls, materials and type, light
 * and dark as the system is, with the product's identity kept where it is
 * the product's — the palette (public/app/skin.css), Inter Tight for titles
 * and figures, the drawn app tiles (FLAT and FC in
 * public/app/involets-icons.jsx) and the desk's wallpapers.
 *
 * The one blue, #B0E1F5, is a fill and never words: it is too pale to read
 * on paper. Red is kept for what is overdue and what removes something.
 * Everything else that carries words uses the system's label colours, so it
 * reads in both appearances. */
enum Ink {
  /* the one blue, and the lighter shade the desk mixes toward white */
  static let blue = Color(hex: 0xB0E1F5)
  static let blueSurface = Color(hex: 0xD8F0FA)
  static let yellow = Color(hex: 0xFDCA41)
  static let green = Color(hex: 0x1DCB78)
  /* --ink-coral and the fill of a button that removes something */
  static let red = Color(hex: 0xC2362B)
  /* a paid badge and an overdue one, mixed toward white; in the dark the
     same colours at a fraction, so they stay a tint and not a light */
  static let paidFill = Color(light: 0xE5F8EE, dark: 0x1DCB78, darkOpacity: 0.22)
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

  static func title(_ size: CGFloat = 26) -> Font { figure(size, .medium, relativeTo: .largeTitle) }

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

/* The drawn app tiles: a colour from FC and a glyph, white on the dark
   tiles and black on the light ones (FC_LIGHT). The glyphs are SF Symbols,
   the Mac's own, standing where the desk's Phosphor ones stand. */
enum Section: String, CaseIterable, Identifiable, Hashable {
  case overview, timesheet, projects, clients, invoices, reports, trash, account, settings

  var id: String { rawValue }

  var title: String {
    switch self {
    case .overview: return "Overview"
    case .timesheet: return "Timesheet"
    case .projects: return "Projects"
    case .clients: return "Clients"
    case .invoices: return "Invoices"
    case .reports: return "Reports"
    case .trash: return "Trash"
    case .account: return "Account"
    case .settings: return "Settings"
    }
  }

  var symbol: String {
    switch self {
    case .overview: return "square.grid.2x2.fill"
    case .timesheet: return "clock.fill"
    case .projects: return "folder.fill"
    case .clients: return "person.2.fill"
    case .invoices: return "doc.text.fill"
    case .reports: return "chart.bar.fill"
    case .trash: return "trash.fill"
    case .account: return "person.crop.circle.fill"
    case .settings: return "gearshape.fill"
    }
  }

  /* FC: blue, green, yellow, violet, teal, orange, slate, graphite, slate */
  var tile: UInt32 {
    switch self {
    case .overview: return 0xB0E1F5
    case .timesheet: return 0x1DBF73
    case .projects: return 0xFDCA41
    case .clients: return 0x7C63F2
    case .invoices: return 0x15B3A4
    case .reports: return 0xFF8740
    case .trash: return 0x7D8996
    case .account: return 0x2A2E35
    case .settings: return 0x7D8996
    }
  }

  var lightTile: Bool { self == .overview || self == .projects }

  /* ⌘1 … ⌘9, in the sidebar's order */
  var key: KeyEquivalent { KeyEquivalent(Character(String((Self.allCases.firstIndex(of: self) ?? 0) + 1))) }
}

struct AppTile: View {
  var section: Section
  var size: CGFloat = 20

  var body: some View {
    RoundedRectangle(cornerRadius: size * 0.26, style: .continuous)
      .fill(Color(hex: section.tile))
      .frame(width: size, height: size)
      .overlay {
        Image(systemName: section.symbol)
          .font(.system(size: size * 0.52, weight: .semibold))
          .foregroundStyle(section.lightTile ? Color.black : Color.white)
      }
      .accessibilityHidden(true)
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
  static var dangerPill: PillButtonStyle { PillButtonStyle(destructive: true) }
}

/* A small coloured badge: the desk's StatusIndicator, sentence case. */
struct Badge: View {
  var text: String
  var fill: Color

  var body: some View {
    Text(text)
      .font(.system(size: 11, weight: .medium))
      .padding(.horizontal, 8).padding(.vertical, 2)
      .background(Capsule().fill(fill))
      .foregroundStyle(.primary)
  }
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

/* A figure with its label under it: Overview's and Reports' cards. */
struct FigureCard: View {
  var label: String
  var value: String
  var note: String? = nil
  var alert = false

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(label).font(.subheadline).foregroundStyle(.secondary)
      Text(value).font(Face.figure(24, .medium, relativeTo: .title)).monospacedDigit()
        .foregroundStyle(alert ? Ink.red : .primary)
        .lineLimit(1).minimumScaleFactor(0.6)
      if let note { Text(note).font(.caption).foregroundStyle(.secondary).lineLimit(2) }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(14)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.background.secondary))
    .accessibilityElement(children: .combine)
  }
}
