import SwiftUI

/* Money as the desk's Money component writes it: the currency's own symbol,
 * grouped, two places. One formatter per code. */
enum Money {
  private static var cache: [String: NumberFormatter] = [:]

  static func text(_ amount: Double, _ code: String) -> String {
    let key = code.isEmpty ? "USD" : code
    let f: NumberFormatter
    if let hit = cache[key] { f = hit } else {
      f = NumberFormatter()
      f.numberStyle = .currency
      f.locale = Locale(identifier: "en_US")
      f.currencyCode = key
      f.minimumFractionDigits = 2
      f.maximumFractionDigits = 2
      cache[key] = f
    }
    return f.string(from: NSNumber(value: amount)) ?? String(format: "%.2f", amount)
  }

  /* Whole and grouped, for a figure in a sentence ("$2,400 total"). */
  static func plain(_ amount: Double) -> String {
    let f = NumberFormatter()
    f.numberStyle = .decimal
    f.locale = Locale(identifier: "en_US")
    f.maximumFractionDigits = amount == amount.rounded() ? 0 : 2
    return f.string(from: NSNumber(value: amount)) ?? String(amount)
  }

  /* What a person typed into an amount: "1,250.50", "$900". */
  static func parse(_ text: String) -> Double {
    Double(text.filter { $0.isNumber || $0 == "." }) ?? 0
  }
}

/* "5h 47m", the desk's Duration for a total. */
func duration(_ minutes: Double) -> String {
  let m = max(0, Int(minutes.rounded()))
  if m < 60 { return "\(m)m" }
  return m % 60 == 0 ? "\(m / 60)h" : "\(m / 60)h \(m % 60)m"
}

extension Clock {
  /* "23 Oct", the store's shortDate. */
  static func short(_ iso: String) -> String {
    guard !iso.isEmpty else { return "" }
    return text(iso, "d MMM")
  }
  /* "23 Oct 2026" */
  static func long(_ iso: String?) -> String {
    guard let iso = iso, !iso.isEmpty else { return "" }
    return text(iso, "d MMM yyyy")
  }
  static func isoInstant(_ millis: Double) -> String {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f.string(from: Date(timeIntervalSince1970: millis / 1000))
  }
  static func instantMillis(_ j: JSON?) -> Double? {
    guard let j = j else { return nil }
    if let n = j.double, j.string == nil || Double(j.string!) != nil { return n }
    guard let d = instant(j.string) else { return nil }
    return d.timeIntervalSince1970 * 1000
  }
  /* The local day of a moment, as an ISO date. */
  static func localDay(_ millis: Double) -> String {
    localFormatter.string(from: Date(timeIntervalSince1970: millis / 1000))
  }
  static func addDays(_ iso: String, _ n: Int) -> String { shift(iso, days: n) }
  /* Monday of the week a day is in. */
  static func monday(_ iso: String) -> String {
    guard let d = date(iso) else { return iso }
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "UTC")!
    let wd = cal.component(.weekday, from: d)
    return shift(iso, days: -((wd + 5) % 7))
  }
}

/* The twenty project colours (IVC.FOLDER_COLOURS, October 2026), and the
   old ids that resolve to them (FOLDER_ALIAS). Each is painted only as its
   light paper and edge, mixed toward white exactly as skin.css mixes its
   --paper-* and --edge-* tokens, so black words on them clear 11:1; the
   full-strength colour is never a fill. */
struct Tint: Identifiable, Hashable {
  var id: String
  var label: String
  /* the colour the tokens mix from, and how much of it each takes */
  var base: UInt32
  var paperShare: Double
  var edgeShare: Double

  static let all: [Tint] = [
    Tint(id: "sky", label: "Sky", base: 0xB0E1F5, paperShare: 0.55, edgeShare: 1),
    Tint(id: "lavender", label: "Blue", base: 0xB0E1F5, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "lagoon", label: "Teal", base: 0x4FC9BE, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "mint", label: "Light green", base: 0x1DCB78, paperShare: 0.35 * 0.45, edgeShare: 0.35),
    Tint(id: "sage", label: "Green", base: 0x1DCB78, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "moss", label: "Deep green", base: 0x1DCB78, paperShare: 0.30, edgeShare: 0.62),
    Tint(id: "butter", label: "Yellow", base: 0xFDCA41, paperShare: 0.22, edgeShare: 0.50),
    Tint(id: "amber", label: "Deep yellow", base: 0xFDCA41, paperShare: 0.40, edgeShare: 0.78),
    Tint(id: "apricot", label: "Peach", base: 0xFFCBA4, paperShare: 0.45, edgeShare: 1),
    Tint(id: "tangerine", label: "Orange", base: 0xFF9A3C, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "tomato", label: "Red", base: 0xFF6F61, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "blush", label: "Light pink", base: 0xFFC6D9, paperShare: 0.45, edgeShare: 1),
    Tint(id: "pink", label: "Pink", base: 0xFF7AB2, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "berry", label: "Berry", base: 0xC2407F, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "lilac", label: "Lilac", base: 0xD8CBF5, paperShare: 0.45, edgeShare: 1),
    Tint(id: "violet", label: "Purple", base: 0x9D7CEB, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "grape", label: "Deep purple", base: 0x6C4CB8, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "cocoa", label: "Brown", base: 0xA47551, paperShare: 0.18, edgeShare: 0.40),
    Tint(id: "cream", label: "Grey", base: 0xDDE1E3, paperShare: 0.4, edgeShare: 1),
    Tint(id: "ink", label: "Dark grey", base: 0x000000, paperShare: 0.09, edgeShare: 0.26),
  ]

  static let alias: [String: String] = [
    "peach": "amber", "coral": "amber", "clay": "amber", "rose": "butter", "teal": "mint", "indigo": "lavender",
    "plum": "lavender", "olive": "moss", "ocean": "lavender", "slate": "cream", "wine": "ink",
  ]

  static func of(_ id: String?) -> Tint {
    let key = alias[id ?? ""] ?? id ?? "sky"
    return all.first { $0.id == key } ?? all[0]
  }

  /* the card's paper and its edge (cream is the grey pair: --p-grey-1/2) */
  var paper: Color { id == "cream" ? Color(hex: 0xEDF1F3) : Self.mix(base, paperShare) }
  var edge: Color { id == "cream" ? Color(hex: 0xDDE1E3) : Self.mix(base, edgeShare) }

  /* The project's colour as a mark (a dot, a folder, a bar): the colour
     itself, which in the dark reads on its own. Grey and dark grey become
     the system's greys. */
  var swatch: Color {
    switch id {
    case "cream": return Color(.systemGray3)
    case "ink": return Color(.systemGray)
    default: return Color(hex: base)
    }
  }

  /* A card in the project's colour: the desk's light paper in the light,
     the colour sunk into the dark background in the dark. */
  var surface: Color {
    let light = id == "cream" ? UIColor(hex: 0xEDF1F3) : Self.mixUI(base, paperShare, toward: 0xFFFFFF)
    let dark = Self.mixUI(id == "ink" ? 0x8E8E93 : base, 0.22, toward: 0x1C1C1E)
    return Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? dark : light })
  }

  private static func mixUI(_ hex: UInt32, _ share: Double, toward: UInt32) -> UIColor {
    func part(_ c: UInt32, _ shift: UInt32) -> Double { Double((c >> shift) & 0xFF) / 255 }
    func m(_ shift: UInt32) -> CGFloat { CGFloat(part(hex, shift) * share + part(toward, shift) * (1 - share)) }
    return UIColor(red: m(16), green: m(8), blue: m(0), alpha: 1)
  }

  private static func mix(_ hex: UInt32, _ share: Double) -> Color {
    func part(_ shift: UInt32) -> Double {
      let c = Double((hex >> shift) & 0xFF) / 255
      return c * share + 1 * (1 - share)
    }
    return Color(.sRGB, red: part(16), green: part(8), blue: part(0), opacity: 1)
  }
}
