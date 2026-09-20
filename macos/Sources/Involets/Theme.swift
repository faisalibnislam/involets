import AppKit
import SwiftUI

/* The product's paper, in Swift.
 *
 * These are the design system's own tokens, copied rather than read, and the
 * copying is the part to be careful about. Every value here appears in
 * `_ds/…/tokens/colors.css` under the name in the comment beside it, and the
 * list is deliberately short: only what the panel actually draws. A token
 * that is not on this list is one the panel does not use, and adding a
 * colour here that is not in that file is how an app starts looking almost
 * like the product.
 *
 * The web panel resolved these at run time and got them right for free. The
 * price of drawing natively is this list; the price of not drawing natively
 * was an origin, a bundler, two megabytes of React and a set of icons that
 * would not load.
 */
enum Paper {
  /* the warm scale — paper, and the ink on it */
  static let paper = Color(hex: 0xFFFDF9)       // --surface-paper
  static let raised = Color(hex: 0xFFFFFF)      // --surface-raised
  static let sunken = Color(hex: 0xF6F2EA)      // --surface-sunken / --warm-100
  static let title = Color(hex: 0x12100C)       // --text-title / --warm-950
  static let body = Color(hex: 0x211E19)        // --text-body / --warm-900
  static let secondary = Color(hex: 0x544E45)   // --text-secondary / --warm-700
  static let muted = Color(hex: 0x756E63)       // --text-muted / --warm-600
  static let faint = Color(hex: 0x9C9384)       // --text-faint / --warm-500

  /* the one accent, which is what "running" looks like everywhere in
     Involets — see TimerPanel, which paints the row on the clock with it */
  static let accent = Color(hex: 0x4F5CB2)      // --accent / --lav-600
  static let accentSurface = Color(hex: 0xE9EAFA) // --accent-surface / --lav-100

  /* the two tinted papers the panel uses for a question and for a receipt */
  static let butter = Color(hex: 0xFBF3DA)      // --paper-butter / --but-100
  static let butterEdge = Color(hex: 0xF6E5B2)  // --edge-butter / --but-200
  static let sage = Color(hex: 0xE5EEE3)        // --paper-sage / --sag-100
  static let sageEdge = Color(hex: 0xCADDC7)    // --edge-sage / --sag-200

  /* --border-hairline and --border-subtle are the same ink at two strengths */
  static let hairline = Color(hex: 0x211E19, opacity: 0.07)
  static let border = Color(hex: 0x211E19, opacity: 0.10)

  static let nsPaper = NSColor(srgbRed: 1, green: 0.992, blue: 0.976, alpha: 1)
}

/* Two faces, and both of them are already on the Mac.
 *
 * Public Sans is carried in the design system as a variable woff2, and
 * CoreText reads woff2 — so the app registers the same file the website
 * serves rather than shipping a second copy in another format.
 *
 * The figures are set in the serif the token asks for. `--font-serif` is
 * "Recoleta", then Iowan Old Style; Recoleta is licensed for the site and
 * has never been carried into the extension, so every big numeral in the
 * popup has in fact been Iowan Old Style all along. It is a system face
 * here, which means the native panel sets them in exactly what the web one
 * did.
 */
enum Face {
  private static var registered = false

  static func register() {
    guard !registered else { return }
    registered = true
    let fonts = Bundle.main.resourceURL!.appendingPathComponent("web/fonts", isDirectory: true)
    for name in ["public-sans-latin.woff2", "public-sans-latin-italic.woff2"] {
      let url = fonts.appendingPathComponent(name)
      guard FileManager.default.fileExists(atPath: url.path) else { continue }
      CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
  }

  /* By PostScript name: the variable file reports its family as "Public Sans
     Thin", which is true of one instance of it and useless for asking. */
  static func sans(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    register()
    if let font = NSFont(name: weight.postScript, size: size) { return Font(font) }
    return .system(size: size, weight: weight.system)
  }

  static func figure(_ size: CGFloat) -> Font {
    if let font = NSFont(name: "IowanOldStyle-Roman", size: size) { return Font(font) }
    return .system(size: size, design: .serif)
  }

  enum Weight {
    case regular, medium, semibold
    var postScript: String {
      switch self {
      case .regular: return "PublicSansRoman-Regular"
      case .medium: return "PublicSansRoman-Medium"
      case .semibold: return "PublicSansRoman-SemiBold"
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

/* "45m" under the hour, "2:17" over it -- the product's one way of writing a
   duration, the same in the badge, the panel and beside an entry on the
   desk. A second way of writing it would be one too many. */
func hm(_ minutes: Int) -> String {
  let m = max(0, minutes)
  return m < 60 ? "\(m)m" : "\(m / 60):\(String(format: "%02d", m % 60))"
}

/* The desk's own spelling for a day total, which is written as hours and
   minutes even when it is none: the week strip is a row of figures to
   compare, and "0m" beside "2:17" does not compare. */
func hhmm(_ minutes: Int) -> String {
  let m = max(0, minutes)
  return "\(m / 60):\(String(format: "%02d", m % 60))"
}

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(
      .sRGB,
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255,
      opacity: opacity
    )
  }
}
