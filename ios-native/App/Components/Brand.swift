import SwiftUI

/* The parts of the app that are Involets rather than the system's: the
 * desk's own app tiles (FLAT in public/app/involets-icons.jsx), used where
 * iOS itself draws a coloured tile (Settings rows, the iPad sidebar's
 * sections, the Today shortcuts); the wallpaper behind the Today screen and
 * the sign-in; and the small marks the desk draws beside money and projects. */

enum AppSection: String, CaseIterable, Identifiable, Codable, Hashable {
  /* today is Home: the wallpaper with the timer card and every app's icon */
  case today, overview, timesheet, projects, clients, invoices, reports, trash, settings, search

  var id: String { rawValue }

  var title: String {
    switch self {
    case .today: "Home"
    case .overview: "Overview"
    case .timesheet: "Timesheet"
    case .projects: "Projects"
    case .clients: "Clients"
    case .invoices: "Invoices"
    case .reports: "Reports"
    case .trash: "Trash"
    case .settings: "Settings"
    case .search: "Search"
    }
  }

  /* The system's symbol, for the tab bar and the sidebar, which draw in
     the system's own way. */
  var symbol: String {
    switch self {
    case .today: "house"
    case .overview: "square.grid.2x2"
    case .timesheet: "clock"
    case .projects: "folder"
    case .clients: "person.2"
    case .invoices: "doc.text"
    case .reports: "chart.bar"
    case .trash: "trash"
    case .settings: "gearshape"
    case .search: "magnifyingglass"
    }
  }

  /* The desk's drawn tile for this app: the glyph in the asset catalog and
     the tile's colour (FC), with a black glyph where white would not read. */
  var tile: (glyph: String, color: UInt32, darkGlyph: Bool) {
    switch self {
    /* Home has no tile of its own on the desk: the house in black */
    case .today: ("", 0x111111, false)
    case .overview: ("app-dashboard", 0xB0E1F5, true)
    case .timesheet: ("app-time", 0x1DBF73, false)
    case .projects: ("app-projects", 0xFDCA41, true)
    case .clients: ("app-clients", 0x7C63F2, false)
    case .invoices: ("app-invoices", 0x15B3A4, false)
    case .reports: ("app-reports", 0xFF8740, false)
    case .trash: ("app-trash", 0x7D8996, false)
    case .settings: ("app-settings", 0x7D8996, false)
    case .search: ("app-search", 0x1A2F5E, false)
    }
  }
}

/* A rounded tile in the desk's colour with its drawn glyph, the size of an
   icon in Settings by default. */
struct AppTile: View {
  var section: AppSection
  var size: CGFloat = 29

  var body: some View {
    let t = section.tile
    RoundedRectangle(cornerRadius: size * 0.24, style: .continuous)
      .fill(Color(hex: t.color).gradient)
      .frame(width: size, height: size)
      .overlay {
        if t.glyph.isEmpty {
          Image(systemName: "house.fill")
            .font(.system(size: size * 0.42, weight: .medium))
            .foregroundStyle(.white)
        } else {
          Image(t.glyph)
            .renderingMode(.template)
            .resizable()
            .interpolation(.high)
            .frame(width: size * 0.64, height: size * 0.64)
            .foregroundStyle(t.darkGlyph ? Color.black : Color.white)
        }
      }
      .accessibilityHidden(true)
  }
}

/* The home screen's and the dock's icon: a round tile in the desk's colour
   with its drawn glyph (Home, which the desk has no tile for, is a house). */
struct RoundIcon: View {
  var section: AppSection
  var size: CGFloat = 64

  var body: some View {
    let t = section.tile
    Circle()
      .fill(Color(hex: t.color).gradient)
      .frame(width: size, height: size)
      .overlay {
        if t.glyph.isEmpty {
          Image(systemName: "house.fill")
            .font(.system(size: size * 0.4, weight: .medium))
            .foregroundStyle(.white)
        } else {
          Image(t.glyph)
            .renderingMode(.template)
            .resizable()
            .interpolation(.high)
            .frame(width: size * 0.56, height: size * 0.56)
            .foregroundStyle(t.darkGlyph ? Color.black : Color.white)
        }
      }
      .accessibilityHidden(true)
  }
}

/* A label with the desk's tile, for rows in lists and the sidebar. */
struct TileLabel: View {
  var section: AppSection
  var title: String?

  var body: some View {
    Label {
      Text(title ?? section.title)
    } icon: {
      AppTile(section: section, size: 28)
    }
  }
}

/* The chosen wallpaper, filling whatever it is behind, as it is: no wash
   over it (December 2026, the owner's call). Words standing on it carry
   their own halo (onWallpaper) and everything else sits on white paper. */
struct WallpaperBackground: View {
  private var walls: Wallpapers { Wallpapers.shared }

  var body: some View {
    GeometryReader { geo in
      ZStack {
        walls.current.ground
        if let image = walls.image {
          WallpaperFill(image: image, size: geo.size)
            .transition(.opacity)
        }
      }
    }
    .ignoresSafeArea()
    .onAppear { walls.prepare() }
    .accessibilityHidden(true)
  }
}

/* White paper, as the desk draws its dock, windows and widgets
   (public/app/skin.css, the dock tray): solid white, a hairline edge and a
   light shadow. Not Liquid Glass: over the wallpaper it took on the grass's
   green and looked out of place beside the desk. */
struct PaperCard: ViewModifier {
  var radius: CGFloat = 22

  func body(content: Content) -> some View {
    let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
    content
      .background(Color.white, in: shape)
      .overlay(shape.strokeBorder(Color.black.opacity(0.05), lineWidth: 1))
      .shadow(color: .black.opacity(0.03), radius: 0.5, y: 0.5)
      .shadow(color: .black.opacity(0.10), radius: 8, y: 4)
  }
}

extension View {
  func paperCard(_ radius: CGFloat = 22) -> some View {
    modifier(PaperCard(radius: radius))
  }
}

/* An invoice's status as the desk names it, as a small capsule. */
struct StatusBadge: View {
  var status: String

  var body: some View {
    Text(label)
      .font(.caption.weight(.medium))
      .padding(.horizontal, 8).padding(.vertical, 3)
      .foregroundStyle(ink)
      .background(fill, in: .capsule)
  }

  private var label: String {
    switch status {
    case "draft": "Draft"
    case "sent": "Sent"
    case "paid": "Paid"
    case "overdue": "Overdue"
    default: status.capitalized
    }
  }

  private var fill: Color {
    switch status {
    case "paid": Brand.greenSurface
    case "overdue": Brand.redSurface
    case "sent": Brand.blueSurface
    default: Color(.tertiarySystemFill)
    }
  }

  private var ink: Color { status == "overdue" ? Brand.red : .primary }
}

/* A project's billing state, Unbilled, Partially billed or Billed. */
struct BillingBadge: View {
  var billing: DeskStore.Billing

  var body: some View {
    Text(billing.label)
      .font(.caption.weight(.medium))
      .padding(.horizontal, 8).padding(.vertical, 3)
      .background(fill, in: .capsule)
  }

  private var fill: Color {
    switch billing {
    case .billed: Brand.greenSurface
    case .partial, .unbilled: Brand.yellowSurface
    case .recurring: Brand.blueSurface
    }
  }
}

/* A project's colour, as a folder in its tint. */
struct ProjectMark: View {
  var tint: String
  var size: CGFloat = 22

  var body: some View {
    Image(systemName: "folder.fill")
      .font(.system(size: size * 0.82))
      .foregroundStyle(Tint.of(tint).swatch.gradient)
      .frame(width: size, height: size)
      .accessibilityHidden(true)
  }
}

/* A client's logo, or the first letter of its name. */
struct ClientLogo: View {
  var client: ClientRow?
  var size: CGFloat = 32

  var body: some View {
    Group {
      if let image = Pictures.image(client?.logo) {
        Image(uiImage: image).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          Color(.tertiarySystemFill)
          Text(String((client?.name ?? "?").prefix(1)).uppercased())
            .font(.system(size: size * 0.42, weight: .medium))
            .foregroundStyle(.secondary)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(.rect(cornerRadius: size * 0.24, style: .continuous))
    .accessibilityHidden(true)
  }
}

/* A figure with its label, for summaries: the value large, the label small. */
struct Figure: View {
  var label: String
  var value: String
  var tone: Color? = nil

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(label).font(.subheadline).foregroundStyle(.secondary)
      Text(value).font(.title2.weight(.semibold)).monospacedDigit()
        .foregroundStyle(tone ?? .primary)
        .contentTransition(.numericText())
        .lineLimit(1).minimumScaleFactor(0.6)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }
}

/* A notice at the head of a list: a company that is read-only, drafts that
   wait, invoices that are overdue. */
struct Notice: View {
  var symbol: String
  var text: String
  var tone: Color = Brand.yellowSurface

  var body: some View {
    Label(text, systemImage: symbol)
      .font(.subheadline)
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(12)
      .background(tone, in: .rect(cornerRadius: 14, style: .continuous))
  }
}

/* Data URLs (photos, logos), decoded once. */
enum Pictures {
  private static let cache: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.countLimit = 64
    return c
  }()

  static func image(_ dataURL: String?) -> UIImage? {
    guard let s = dataURL, s.hasPrefix("data:"), let comma = s.firstIndex(of: ",") else { return nil }
    if let hit = cache.object(forKey: s as NSString) { return hit }
    guard let data = Data(base64Encoded: String(s[s.index(after: comma)...])), let img = UIImage(data: data) else { return nil }
    cache.setObject(img, forKey: s as NSString)
    return img
  }

  /* A square picture cut to 128px as a JPEG data URL, as the desk keeps
     logos and photos (IVTEAM.squareImage). */
  static func square(_ data: Data, side: CGFloat = 128) -> String? {
    guard let img = UIImage(data: data) else { return nil }
    let s = min(img.size.width, img.size.height)
    let crop = CGRect(x: (img.size.width - s) / 2, y: (img.size.height - s) / 2, width: s, height: s)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    let out = UIGraphicsImageRenderer(size: CGSize(width: side, height: side), format: format).image { _ in
      img.draw(in: CGRect(x: -crop.minX * side / s, y: -crop.minY * side / s,
                          width: img.size.width * side / s, height: img.size.height * side / s))
    }
    guard let jpeg = out.jpegData(compressionQuality: 0.82) else { return nil }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }
}
