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
  static let paper = tone(0xFFFDF9, 0x211E19)        // --surface-paper / --warm-900
  static let raised = tone(0xFFFFFF, 0x35312B)       // --surface-raised / --warm-800
  static let sunken = tone(0xF6F2EA, 0x12100C)       // --warm-100 / --warm-950
  static let title = tone(0x12100C, 0xFAF7F1)        // --warm-950 / --warm-50
  static let body = tone(0x211E19, 0xF6F2EA)         // --warm-900 / --warm-100
  static let secondary = tone(0x544E45, 0xD9D0BF)    // --warm-700 / --warm-300
  static let muted = tone(0x756E63, 0xBFB5A2)        // --warm-600 / --warm-400
  static let faint = tone(0x9C9384, 0x9C9384)        // --warm-500, which reads on both

  /* the one accent, which is what "running" looks like everywhere in
     Involets. On dark paper the ink and the surface swap ends of the ramp:
     lav-600 on lav-100 is unreadable the other way up. */
  static let accent = tone(0x4F5CB2, 0xD3D7F5)       // --lav-600 / --lav-200
  static let accentSurface = tone(0xE9EAFA, 0x313A78) // --lav-100 / --lav-800
  /* what sits ON the accent when the accent is the fill */
  static let onAccent = tone(0xFFFDF9, 0x12100C)
  /* The accent as a FILL under white — a switch that is on, a prominent
     button. lav-600 in both appearances: the dark-mode accent above is a
     pale ink for text on dark paper, and white on it does not read. */
  static let accentFill = tone(0x4F5CB2, 0x4F5CB2)   // --lav-600

  /* the tinted papers: butter for a question, sage kept for a confirmation */
  static let butter = tone(0xFBF3DA, 0x584512)       // --but-100 / --but-800
  static let butterEdge = tone(0xF6E5B2, 0x6E561A)   // --but-200 / a step above but-800
  static let sage = tone(0xE5EEE3, 0x2F4E2D)         // --sag-100 / --sag-800
  static let sageEdge = tone(0xCADDC7, 0x3D6339)     // --sag-200 / a step above sag-800

  /* --border-hairline and --border-subtle are one ink at two strengths, and
     the ink changes ends with the paper */
  static let hairline = ink(0x211E19, 0.07, 0xFFFFFF, 0.07)
  static let border = ink(0x211E19, 0.10, 0xFFFFFF, 0.14)

  /* The window that holds the panel when it is pinned is painted with this,
     so its title bar is the same colour as the head underneath it. */
  static var nsPaper: NSColor { NSColor(name: nil) { appearance in
    dark(appearance) ? rgb(0x211E19, 1) : rgb(0xFFFDF9, 1)
  } }

  /* DARK MODE IS NOT A SECOND DESIGN.
   *
   * Every value above is one of the design system's own tokens at each end
   * of the same ramp: paper is warm-900 instead of surface-paper, ink is
   * warm-50 instead of warm-950, and the accent swaps lav-600 for lav-200
   * because a colour chosen to be read on cream cannot be read on coal.
   *
   * It matters more here than on the website. A menu bar panel drops out of
   * a dark bar at eleven at night, and a cream rectangle doing that is a
   * torch in the face. The panel was briefly nailed to light -- it had to
   * be, because the controls were picking their own colours and drawing
   * white on cream -- and being nailed to light is exactly what makes an
   * app feel like it was ported rather than written here.
   */
  private static func tone(_ light: UInt32, _ dark: UInt32) -> Color {
    Color(nsColor: NSColor(name: nil) { appearance in
      Paper.dark(appearance) ? rgb(dark, 1) : rgb(light, 1)
    })
  }

  private static func ink(_ light: UInt32, _ lightAlpha: Double, _ darkHex: UInt32, _ darkAlpha: Double) -> Color {
    Color(nsColor: NSColor(name: nil) { appearance in
      Paper.dark(appearance) ? rgb(darkHex, darkAlpha) : rgb(light, lightAlpha)
    })
  }

  private static func dark(_ appearance: NSAppearance) -> Bool {
    appearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
  }

  private static func rgb(_ hex: UInt32, _ alpha: Double) -> NSColor {
    NSColor(
      srgbRed: CGFloat((hex >> 16) & 0xFF) / 255,
      green: CGFloat((hex >> 8) & 0xFF) / 255,
      blue: CGFloat(hex & 0xFF) / 255,
      alpha: CGFloat(alpha)
    )
  }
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

  /* Kept, because NSFont(name:size:) is a lookup by PostScript name and the
     panel asks for the same dozen fonts on every single frame. */
  private static var cache: [String: Font] = [:]

  /* By PostScript name: the variable file reports its family as "Public Sans
     Thin", which is true of one instance of it and useless for asking. */
  static func sans(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    let key = "\(weight.postScript)-\(size)"
    if let font = cache[key] { return font }
    register()
    let font = NSFont(name: weight.postScript, size: size).map(Font.init)
      ?? .system(size: size, weight: weight.system)
    cache[key] = font
    return font
  }

  static func figure(_ size: CGFloat) -> Font {
    let key = "figure-\(size)"
    if let font = cache[key] { return font }
    let font = NSFont(name: "IowanOldStyle-Roman", size: size).map(Font.init)
      ?? .system(size: size, design: .serif)
    cache[key] = font
    return font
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

/* DATES ARE FORMATTED ONCE, NOT PER FRAME.
 *
 * A DateFormatter costs about a millisecond to build, and the week strip was
 * building twenty-one of them every time SwiftUI drew it — three for each of
 * seven days, plus one more for the title, plus one inside every call that
 * turned a stored ISO date back into a Date. Hovering a day re-renders the
 * strip, so that was happening continuously while the pointer moved, which
 * is precisely what "laggy" feels like.
 *
 * They are all on the main actor and used one at a time, which is the only
 * way a shared DateFormatter is safe.
 */
@MainActor
enum Clock {
  private static let utc = TimeZone(identifier: "UTC")

  private static let isoFormatter: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    f.timeZone = utc
    return f
  }()

  private static var patterns: [String: DateFormatter] = [:]

  static func date(_ iso: String) -> Date? { isoFormatter.date(from: iso) }
  static func iso(_ date: Date) -> String { isoFormatter.string(from: date) }

  /* The caller's own date, in the caller's own zone — which is what the
     worker means by today and what the account is asked about. */
  static let localFormatter: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f
  }()

  static var localDay: String { localFormatter.string(from: Date()) }

  static func text(_ iso: String, _ pattern: String) -> String {
    guard let date = date(iso) else { return "" }
    if let f = patterns[pattern] { return f.string(from: date) }
    let f = DateFormatter()
    f.timeZone = utc
    /* Fixed English names, not the Mac's own. Under en_GB current ICU spells
       September "Sept", and the desk's panel says "Sep" (IV.MONTHS_SHORT) --
       the same date may not read two ways in one product. */
    f.locale = Locale(identifier: "en_US_POSIX")
    if pattern == "full" { f.dateStyle = .full } else { f.dateFormat = pattern }
    patterns[pattern] = f
    return f.string(from: date)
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
