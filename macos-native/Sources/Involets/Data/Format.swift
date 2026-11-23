import SwiftUI

/* Dates, durations and money, as the desk writes them. Copied from the
 * iPhone app (ios/Shared/Theme.swift and ios/App/Data/Figures.swift), so
 * the Mac, the phone and the desk say the same thing the same way. */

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

  private static func mix(_ hex: UInt32, _ share: Double) -> Color {
    func part(_ shift: UInt32) -> Double {
      let c = Double((hex >> shift) & 0xFF) / 255
      return c * share + 1 * (1 - share)
    }
    return Color(.sRGB, red: part(16), green: part(8), blue: part(0), opacity: 1)
  }
}
