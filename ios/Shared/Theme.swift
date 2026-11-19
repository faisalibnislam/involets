import SwiftUI
import UIKit
import CoreText

/* The product's paper, on a phone: the values app/skin.css resolves the
 * design system's tokens to, the same short list the Mac panel copies
 * (macos/Sources/Involets/Theme.swift). Light only, like the extension, the
 * desk and the Mac. A colour added here that is not in skin.css is how an
 * app starts looking almost like the product. */
enum Paper {
  static let raised = Color(hex: 0xFFFFFF)           // --surface-raised / --surface-paper
  static let page = Color(hex: 0xF7F9FA)             // the paper behind cards on a phone (grey-1 lifted toward white)
  static let sunken = Color(hex: 0xEDF1F3)           // --surface-sunken / --p-grey-1
  static let grey2 = Color(hex: 0xDDE1E3)            // --p-grey-2
  static let title = Color(hex: 0x000000)            // --text-title / --text-body
  static let secondary = Color(hex: 0x474747)        // --text-secondary
  static let muted = Color(hex: 0x616161)            // --text-muted
  /* the one blue, #B0E1F5: a fill, never words */
  static let accent = Color(hex: 0xB0E1F5)           // --accent
  static let accentSurface = Color(hex: 0xD8F0FA)    // --accent-surface
  static let butter = Color(hex: 0xFEF3D5)           // --paper-butter
  static let butterEdge = Color(hex: 0xFEE5A0)       // --edge-butter
  static let cream = Color(hex: 0xEDF1F3)            // --paper-cream
  static let lavender = Color(hex: 0xF1F9FD)         // --paper-lavender
  static let coral = Color(hex: 0xA0261E)            // --ink-coral: what ends something
  static let danger = Color(hex: 0xC2362B)           // the fill of a button that removes something
  static let mint = Color(hex: 0xE5F8EE)             // a paid badge: the green, mixed toward white
  static let redSurface = Color(hex: 0xFDECEB)       // an overdue badge: the red, mixed toward white
  static let hairline = Color.black.opacity(0.08)    // --border-hairline
  static let border = Color.black.opacity(0.13)      // --border-subtle
}

/* Inter for words and Inter Tight for figures, from the site's own variable
   files (public/app/fonts, copied in by scripts/resources.sh). A variable
   file is asked for by its named instance: "Inter-Regular_Medium". */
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

  static func sans(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    named("Inter-Regular" + weight.suffix, size: size, fallback: weight.system)
  }

  static func figure(_ size: CGFloat, _ weight: Weight = .regular) -> Font {
    named("InterTight-Regular" + weight.suffix, size: size, fallback: weight.system)
  }

  private static var cache: [String: Font] = [:]

  private static func named(_ name: String, size: CGFloat, fallback: Font.Weight) -> Font {
    let key = "\(name)-\(size)"
    if let font = cache[key] { return font }
    register()
    let font = UIFont(name: name, size: size).map { Font($0) } ?? .system(size: size, weight: fallback)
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

/* Lucide, as the extension and the Mac draw: vector templates in the asset
   catalog (scripts/assets.mjs), so an icon takes whatever ink it is given. */
struct Glyph: View {
  var name: String
  var size: CGFloat = 16
  var color: Color = Paper.title

  var body: some View {
    Image(name)
      .renderingMode(.template)
      .resizable()
      .interpolation(.high)
      .frame(width: size, height: size)
      .foregroundStyle(color)
      .accessibilityHidden(true)
  }
}

/* The Involets wordmark, black. */
struct Wordmark: View {
  var height: CGFloat = 18
  var body: some View {
    Image("wordmark")
      .renderingMode(.template)
      .resizable()
      .aspectRatio(1481.0 / 298.0, contentMode: .fit)
      .frame(height: height)
      .foregroundStyle(Paper.title)
      .accessibilityLabel("Involets")
  }
}

/* The account's picture: an uploaded photo wins, then one of the sixteen
   drawn avatars, then the first letter on the one blue. */
struct AvatarView: View {
  var who: Snapshot.Who?
  var size: CGFloat = 30

  /* Bounded, and emptied under memory pressure: a photo's key is its whole
     data URL, and every changed photo or teammate added another for good. */
  private static let cache: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.countLimit = 64
    return c
  }()

  private var image: UIImage? {
    guard let who = who else { return nil }
    if let photo = who.photo, photo.hasPrefix("data:"), let comma = photo.firstIndex(of: ",") {
      if let hit = Self.cache.object(forKey: photo as NSString) { return hit }
      if let data = Data(base64Encoded: String(photo[photo.index(after: comma)...])), let img = UIImage(data: data) {
        Self.cache.setObject(img, forKey: photo as NSString)
        return img
      }
    }
    let id = (who.avatar?.isEmpty == false ? who.avatar! : "av-01")
    if let hit = Self.cache.object(forKey: id as NSString) { return hit }
    if let url = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: "avatars"),
       let img = UIImage(contentsOfFile: url.path) {
      Self.cache.setObject(img, forKey: id as NSString)
      return img
    }
    return nil
  }

  var body: some View {
    Group {
      if let image = image {
        Image(uiImage: image).resizable().interpolation(.high).aspectRatio(contentMode: .fill)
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

enum Clock {
  private static let utc = TimeZone(identifier: "UTC")

  private static let isoFormatter: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    f.timeZone = utc
    return f
  }()

  static func date(_ iso: String) -> Date? { isoFormatter.date(from: iso) }
  static func iso(_ date: Date) -> String { isoFormatter.string(from: date) }

  /* The phone's own date, in its own zone: what "today" means to the account. */
  static let localFormatter: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f
  }()

  /* Asked by the client's own actor too, so it shares no formatter across
     threads; and asked per invoice row (status, overdue), so it builds none
     either: the Gregorian day in the phone's zone, as en_US_POSIX wrote it. */
  nonisolated static var localDay: String {
    let c = Calendar(identifier: .gregorian).dateComponents(in: .current, from: Date())
    return String(format: "%04d-%02d-%02d", c.year ?? 1970, c.month ?? 1, c.day ?? 1)
  }

  private static var patterns: [String: DateFormatter] = [:]

  /* Fixed English names, as the desk writes them ("Sep", not "Sept"). */
  static func text(_ iso: String, _ pattern: String) -> String {
    guard let date = date(iso) else { return "" }
    if let f = patterns[pattern] { return f.string(from: date) }
    let f = DateFormatter()
    f.timeZone = utc
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = pattern
    patterns[pattern] = f
    return f.string(from: date)
  }

  /* An instant from the account: ISO 8601, with or without a fraction. */
  nonisolated static func instant(_ iso: String?) -> Date? {
    guard let raw = iso, !raw.isEmpty else { return nil }
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let d = f.date(from: raw) { return d }
    f.formatOptions = [.withInternetDateTime]
    if let d = f.date(from: raw) { return d }
    let trimmed = raw.replacingOccurrences(of: "\\.\\d+", with: "", options: .regularExpression)
    return f.date(from: trimmed)
  }

  static func shift(_ iso: String, days: Int) -> String {
    guard let d = date(iso) else { return iso }
    return Self.iso(d.addingTimeInterval(Double(days) * 86400))
  }
}

/* "45m" under the hour, "2:17" over it: the product's one way of writing a
   duration, in the badge, the panel and the desk. */
func hm(_ minutes: Int) -> String {
  let m = max(0, minutes)
  return m < 60 ? "\(m)m" : "\(m / 60):\(String(format: "%02d", m % 60))"
}

/* A day total, always hours and minutes, so a row of them compares. */
func hhmm(_ minutes: Int) -> String {
  let m = max(0, minutes)
  return "\(m / 60):\(String(format: "%02d", m % 60))"
}

/* What somebody types into Duration: "1:30", "1.5", "90", "1h 30m", "45m". */
func parseMinutes(_ text: String) -> Int {
  let t = text.trimmingCharacters(in: .whitespaces).lowercased()
  if t.isEmpty { return 0 }
  if let colon = t.firstIndex(of: ":") {
    let h = Int(t[..<colon]) ?? 0
    let m = Int(t[t.index(after: colon)...]) ?? 0
    return max(0, h * 60 + m)
  }
  if t.contains("h") || t.hasSuffix("m") {
    var total = 0
    if let h = t.range(of: "h") {
      total += Int((Double(t[..<h.lowerBound].trimmingCharacters(in: .whitespaces)) ?? 0) * 60)
      let rest = t[h.upperBound...].replacingOccurrences(of: "m", with: "").trimmingCharacters(in: .whitespaces)
      total += Int(rest) ?? 0
    } else {
      total += Int(t.dropLast().trimmingCharacters(in: .whitespaces)) ?? 0
    }
    return max(0, total)
  }
  if t.contains("."), let hours = Double(t) { return max(0, Int((hours * 60).rounded())) }
  return max(0, Int(t) ?? 0)
}

extension Color {
  init(hex: UInt32, opacity: Double = 1) {
    self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255,
              blue: Double(hex & 0xFF) / 255, opacity: opacity)
  }
}
