import AppKit
import SwiftUI

/* The product's paper, in Swift.
 *
 * October 2026: the panel is drawn exactly as the Chrome extension's popup
 * is, which is the desk's own timer panel (IVC.TimerPanel) under the
 * popup's head. White paper, black ink, the one blue as a fill, pills for
 * every control, Inter for words and Inter Tight for figures. No material
 * and no Liquid Glass: those made the Mac a different-looking product from
 * the one in the browser beside it.
 *
 * These are the values app/skin.css resolves the design system's tokens to,
 * copied rather than read. Every one appears in that file (or the design
 * system's tokens it re-points) under the name in the comment beside it,
 * and the list is deliberately short: only what the panel draws. Adding a
 * colour here that is not in skin.css is how an app starts looking almost
 * like the product.
 *
 * Light only, like the extension and the desk. The panel forces the aqua
 * appearance (Panel.swift, AppDelegate.swift), so a system control that
 * slips through still draws on white.
 */
enum Paper {
  static let raised = Color(hex: 0xFFFFFF)           // --surface-raised / --surface-paper
  static let sunken = Color(hex: 0xEDF1F3)           // --surface-sunken / --p-grey-1
  static let grey2 = Color(hex: 0xDDE1E3)            // --p-grey-2
  static let title = Color(hex: 0x000000)            // --text-title / --text-body
  static let secondary = Color(hex: 0x474747)        // --text-secondary (black 72% on white)
  static let muted = Color(hex: 0x616161)            // --text-muted (black 62% on white)
  static let faint = Color(hex: 0x616161)            // --text-faint, which skin.css lifts to muted

  /* the one blue, #B0E1F5 (--p-blue / --p-sky), which is what "running"
     looks like everywhere in Involets. A FILL, never words: too pale to read
     as text, so what sits on it is black. */
  static let accent = Color(hex: 0xB0E1F5)           // --accent
  static let accentSurface = Color(hex: 0xD8F0FA)    // --accent-surface (the blue 50% on white)
  static let accentHover = Color(hex: 0xEEF8FC)      // the blue 16% on white: a lit menu row

  /* the tinted papers: butter for a question or a warning */
  static let butter = Color(hex: 0xFEF3D5)           // --paper-butter
  static let butterEdge = Color(hex: 0xFEE5A0)       // --edge-butter
  static let cream = Color(hex: 0xEDF1F3)            // --paper-cream
  static let lavender = Color(hex: 0xF1F9FD)         // --paper-lavender

  static let coral = Color(hex: 0xA0261E)            // --ink-coral: what ends something

  /* --border-hairline and --border-subtle: one ink at two strengths */
  static let hairline = Color.black.opacity(0.08)
  static let border = Color.black.opacity(0.13)

  /* the window that holds the panel when it is pinned */
  static let nsRaised = NSColor.white
}

/* The two faces the desk and the extension use, from the same files the
   website serves (public/app/fonts, copied in by build.sh). CoreText reads
   woff2, so there is no second copy in another format to keep in step.

   Both are variable files, and a variable file is asked for by its named
   instance's PostScript name: "Inter-Regular_Medium", not "Inter-Medium",
   which CoreText does not know and quietly answers with Helvetica. */
enum Face {
  private static var registered = false

  static func register() {
    guard !registered else { return }
    registered = true
    let fonts = Bundle.main.resourceURL!.appendingPathComponent("web/fonts", isDirectory: true)
    for name in ["inter-latin-wght-normal.woff2", "inter-tight-latin-wght-normal.woff2"] {
      let url = fonts.appendingPathComponent(name)
      guard FileManager.default.fileExists(atPath: url.path) else { continue }
      CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
  }

  private static var cache: [String: Font] = [:]

  /* Inter, for words. Regular for most text, Medium for emphasis (the
     desk's --fw-semibold is Medium too), and nothing Bold. */
  static func sans(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    named("Inter-Regular" + weight.suffix, size: size, fallback: weight.system)
  }

  /* Inter Tight, for figures: the timer, a row's duration, a total. */
  static func figure(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    named("InterTight-Regular" + weight.suffix, size: size, fallback: weight.system)
  }

  private static func named(_ name: String, size: CGFloat, fallback: Font.Weight) -> Font {
    let key = "\(name)-\(size)"
    if let font = cache[key] { return font }
    register()
    let font = NSFont(name: name, size: size).map(Font.init) ?? .system(size: size, weight: fallback)
    cache[key] = font
    return font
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

/* The extension's icons are Lucide (the design system's Icon), so the Mac's
   are too: the same SVGs, copied in by build.sh with their stroke made
   black, drawn as templates so they take whatever ink they are given. An
   SF Symbol beside the web's Lucide is a second icon set. */
struct Glyph: View {
  var name: String
  var size: CGFloat = 14
  var color: Color = Paper.title

  private static var images: [String: NSImage] = [:]

  static func image(_ name: String) -> NSImage? {
    if let cached = images[name] { return cached }
    guard
      let url = Bundle.main.url(forResource: name, withExtension: "svg", subdirectory: "Resources/icons"),
      let image = NSImage(contentsOf: url)
    else { return nil }
    image.isTemplate = true
    images[name] = image
    return image
  }

  var body: some View {
    if let image = Self.image(name) {
      Image(nsImage: image)
        .renderingMode(.template)
        .resizable()
        .interpolation(.high)
        .frame(width: size, height: size)
        .foregroundStyle(color)
        .accessibilityHidden(true)
    } else {
      Color.clear.frame(width: size, height: size)
    }
  }
}

/* The account's picture: an uploaded photo (a data URL) wins, then one of
   the sixteen drawn avatars (app/avatars, copied in by build.sh), then the
   first letter of the name on the one blue. */
struct AvatarView: View {
  var who: Snapshot.Who?
  var size: CGFloat = 26

  private static var cache: [String: NSImage] = [:]

  private var image: NSImage? {
    guard let who = who else { return nil }
    if let photo = who.photo, photo.hasPrefix("data:"), let comma = photo.firstIndex(of: ",") {
      if let hit = Self.cache[photo] { return hit }
      let b64 = String(photo[photo.index(after: comma)...])
      if let data = Data(base64Encoded: b64), let img = NSImage(data: data) {
        Self.cache[photo] = img
        return img
      }
    }
    let id = (who.avatar?.isEmpty == false ? who.avatar! : "av-01")
    if let hit = Self.cache[id] { return hit }
    if let url = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: "Resources/avatars"),
       let img = NSImage(contentsOf: url) {
      Self.cache[id] = img
      return img
    }
    return nil
  }

  var body: some View {
    Group {
      if let image = image {
        Image(nsImage: image).resizable().interpolation(.high).aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          Paper.accent
          Text(String((who?.name ?? who?.email ?? "?").prefix(1)).uppercased())
            .font(Face.sans(size * 0.42, .medium)).foregroundStyle(Paper.title)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
    .overlay(Circle().strokeBorder(Color.black.opacity(0.1), lineWidth: 1))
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

/* A length of time in a sentence: "45m", "1h 05m". "1:05" is a figure,
   and reads as a clock time inside words. */
func hmLong(_ minutes: Int) -> String {
  let m = max(0, minutes)
  return m < 60 ? "\(m)m" : "\(m / 60)h \(String(format: "%02d", m % 60))m"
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
