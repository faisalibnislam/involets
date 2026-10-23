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

/* The nine project colours (IVC.FOLDER_COLOURS), and the old ids that
   resolve to them (FOLDER_ALIAS). */
struct Tint: Identifiable, Hashable {
  var id: String
  var label: String
  var hex: UInt32

  static let all: [Tint] = [
    Tint(id: "sky", label: "Sky", hex: 0xCDECF9), Tint(id: "lavender", label: "Blue", hex: 0xB0E1F5),
    Tint(id: "mint", label: "Light green", hex: 0xB0EDD0), Tint(id: "sage", label: "Green", hex: 0x1DCB78),
    Tint(id: "moss", label: "Deep green", hex: 0x148E54), Tint(id: "butter", label: "Yellow", hex: 0xFDCA41),
    Tint(id: "amber", label: "Deep yellow", hex: 0xCAA234), Tint(id: "cream", label: "Grey", hex: 0xDDE1E3),
    Tint(id: "ink", label: "Black", hex: 0x000000),
  ]
  static let alias: [String: String] = [
    "peach": "amber", "coral": "amber", "clay": "amber", "rose": "butter", "teal": "mint", "indigo": "lavender",
    "plum": "lavender", "olive": "moss", "ocean": "lavender", "slate": "cream", "wine": "ink",
  ]
  static func of(_ id: String?) -> Tint {
    let key = alias[id ?? ""] ?? id ?? "sky"
    return all.first { $0.id == key } ?? all[0]
  }
  var color: Color { Color(hex: hex) }
}

/* The apps on the phone, as the desk names and draws them: the key is the
   desk's own (FLAT in involets-icons.jsx), and so are the tile colour and
   the glyph, drawn from the same paths (Assets.xcassets/Apps). */
enum AppKey: String, CaseIterable, Identifiable, Codable {
  case dashboard, time, projects, clients, invoices, reports, search, brand, support, settings, trash

  var id: String { rawValue }

  var title: String {
    switch self {
    case .dashboard: return "Overview"
    case .time: return "Timesheet"
    case .projects: return "Projects"
    case .clients: return "Clients"
    case .invoices: return "Invoices"
    case .reports: return "Reports"
    case .search: return "Search"
    case .brand: return "Brand"
    case .support: return "Support"
    case .settings: return "Settings"
    case .trash: return "Trash"
    }
  }

  /* the tile, FC in involets-icons.jsx */
  var tile: Color {
    switch self {
    case .dashboard: return Color(hex: 0xB0E1F5)
    case .clients: return Color(hex: 0x7C63F2)
    case .projects: return Color(hex: 0xFDCA41)
    case .time: return Color(hex: 0x1DBF73)
    case .invoices: return Color(hex: 0x15B3A4)
    case .reports: return Color(hex: 0xFF8740)
    case .search: return Color(hex: 0x1A2F5E)
    case .trash, .settings: return Color(hex: 0x7D8996)
    case .brand: return Color(hex: 0xEE6AA7)
    case .support: return Color(hex: 0xF05454)
    }
  }
  /* a white glyph cannot read on yellow or the blue */
  var light: Bool { self == .dashboard || self == .projects }
}

/* An app's icon: the round tile and the glyph, as AppIcon draws it on the desk. */
struct AppTile: View {
  var app: AppKey
  var size: CGFloat = 60

  var body: some View {
    ZStack {
      Circle().fill(app.tile)
      Image("app-" + app.rawValue)
        .renderingMode(.template)
        .resizable()
        .interpolation(.high)
        .frame(width: size * 34 / 64, height: size * 34 / 64)
        .foregroundStyle(app.light ? Color(hex: 0x111216) : .white)
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}

/* A picture kept as a data URL on the account (a client's logo, a company's
   mark, a photo), drawn. */
enum DataImage {
  private static var cache: [String: UIImage] = [:]
  static func image(_ url: String?) -> UIImage? {
    guard let url = url, url.hasPrefix("data:"), let comma = url.firstIndex(of: ",") else { return nil }
    if let hit = cache[url] { return hit }
    guard let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let img = UIImage(data: data) else { return nil }
    cache[url] = img
    return img
  }

  /* A picture cut to a square of `side` pixels, as a JPEG data URL (the
     desk's squareImage). */
  static func square(_ image: UIImage, side: CGFloat = 128) -> String? {
    let s = min(image.size.width, image.size.height)
    guard s > 0 else { return nil }
    let crop = CGRect(x: (image.size.width - s) / 2, y: (image.size.height - s) / 2, width: s, height: s)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let out = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format).image { _ in
      image.draw(in: CGRect(x: -crop.minX * side / s, y: -crop.minY * side / s, width: image.size.width * side / s, height: image.size.height * side / s))
    }
    guard let data = out.jpegData(compressionQuality: 0.85) else { return nil }
    return "data:image/jpeg;base64," + data.base64EncodedString()
  }
}

/* A client's or company's mark: the logo, else the first letter. */
struct Mark: View {
  var name: String
  var logo: String?
  var size: CGFloat = 36
  var fill: Color = Paper.sunken

  var body: some View {
    Group {
      if let img = DataImage.image(logo) {
        Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          fill
          Text(String(name.prefix(1)).uppercased()).font(Face.sans(size * 0.42, .medium)).foregroundStyle(Paper.title)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
  }
}
