import SwiftUI
import ImageIO

/* The desk's wallpapers, the same five as WALLPAPERS in
 * public/app/involets-desktop.jsx, each in the 4K cut the desk gives tablets
 * and phones (carried in by scripts/resources.sh, under wallpapers/). Adding
 * one is its cut there, a line here, and its line on the desk.
 *
 * ONE CHOICE, THE DESK'S. The pick is the desk's own `paper`, in the desk's
 * state on the server (desk:state, merged key by key), so choosing one here
 * changes the desk too and the desk's choice shows here. This device keeps
 * the last one it knew (involet.wallpaper.v1), so the sign-in screen and a
 * start with no connection stand on the right picture. A desk saved with a
 * wallpaper no longer offered, or with none, gets the default, as on the
 * desk. Your own photos are not offered, deliberately, as on the desk. */
struct WallpaperInfo: Identifiable, Equatable {
  var id: String
  var label: String
  var file: String
  /* the colours at the picture's top and foot, measured from the 4K cut:
     what shows while it loads */
  var top: UInt32
  var foot: UInt32
  var isDefault = false

  static let all: [WallpaperInfo] = [
    WallpaperInfo(id: "bliss-mls-1", label: "Involets Bliss", file: "bliss-mls-1.jpg", top: 0x50BCF6, foot: 0x73A539, isDefault: true),
    WallpaperInfo(id: "dreamy-hills", label: "Dreamy hills", file: "dreamy-hills.webp", top: 0x3AB9FE, foot: 0x1588BF),
    WallpaperInfo(id: "misty-mountains", label: "Misty mountains", file: "misty-mountains.webp", top: 0x49B3FE, foot: 0xCAE1F7),
    WallpaperInfo(id: "serene-hills", label: "Serene hills", file: "serene-hills.webp", top: 0x37AEFD, foot: 0x5F9613),
    WallpaperInfo(id: "sunny-hills", label: "Sunny hills", file: "sunny-hills.webp", top: 0x27A7FE, foot: 0x82AF11),
  ]
  static let standard = all.first { $0.isDefault } ?? all[0]

  /* an id the desk saved, or the default for one no longer offered */
  static func named(_ id: String?) -> WallpaperInfo { all.first { $0.id == id } ?? standard }

  var url: URL? {
    let name = (file as NSString).deletingPathExtension, ext = (file as NSString).pathExtension
    return Bundle.main.url(forResource: name, withExtension: ext, subdirectory: "wallpapers")
  }

  var ground: LinearGradient {
    LinearGradient(colors: [Color(hex: top), Color(hex: foot)], startPoint: .top, endPoint: .bottom)
  }
}

/* How light the picture is where the interface stands on it, in three
   bands: the top (the title and greeting, on the sky), the middle (the
   cards) and the foot (the timer strip, the tab bar and the shortcut
   labels). Each is the relative luminance (0 black, 1 white) a quarter of
   the band's pixels are darker than, so a busy patch of grass counts, not
   only its average. Until the picture is measured, the measured top and foot
   colours stand in. */
nonisolated struct WallTone: Equatable, Sendable {
  var top: Double
  var middle: Double
  var foot: Double

  init(top: Double, middle: Double, foot: Double) {
    self.top = top; self.middle = middle; self.foot = foot
  }

  init(_ w: WallpaperInfo) {
    let t = Self.luminance(w.top), f = Self.luminance(w.foot)
    self.init(top: t, middle: (t + f) / 2, foot: f)
  }

  static func luminance(_ hex: UInt32) -> Double {
    luminance(Double((hex >> 16) & 0xFF), Double((hex >> 8) & 0xFF), Double(hex & 0xFF))
  }

  static func luminance(_ r: Double, _ g: Double, _ b: Double) -> Double {
    func lin(_ c: Double) -> Double { let v = c / 255; return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  }

  /* How much paper (light) or night (dark) to lay over each band so the
     ink there reads and the system's glass settles on one look: in light,
     the foot is lifted to about 0.62, where black glyphs on the tab bar clear
     12:1 and the glass stays light; in dark, it is brought down to 0.09,
     where the glass turns dark and white glyphs clear 7:1; the top only to
     0.2, where a large white title still clears 4:1, so the picture stays. A picture that
     is already there gets nothing (misty mountains' pale foot, say). */
  func veil(dark: Bool) -> (top: Double, middle: Double, foot: Double) {
    func lift(_ l: Double, to t: Double) -> Double { min(0.62, max(0, (t - l) / max(0.001, 1 - l))) }
    func dim(_ l: Double, to t: Double) -> Double { min(0.7, max(0.25, 1 - t / max(0.001, l))) }
    return dark
      ? (dim(top, to: 0.2), dim(middle, to: 0.18), dim(foot, to: 0.09))
      : (lift(top, to: 0.40), lift(middle, to: 0.36), lift(foot, to: 0.62))
  }

  /* How frosted the cards are: more over a darker or busier middle. */
  func cardTint(dark: Bool) -> Double {
    dark ? 0.36 : min(0.72, max(0.55, 0.72 - middle * 0.4))
  }

  /* The three bands of a small copy of the picture, as the phone crops it
     (the desk's focus, 62% across) or the tablet (centred). */
  static func measure(_ cg: CGImage, focus: Double) -> WallTone? {
    let w = cg.width, h = cg.height
    guard w > 0, h > 0, let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                            space: CGColorSpaceCreateDeviceRGB(),
                                            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
          let data = ctx.data else { return nil }
    ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
    let px = data.bindMemory(to: UInt8.self, capacity: w * h * 4)
    /* a portrait screen's share of a landscape picture, around the focus */
    let span = min(w, max(1, Int(Double(h) * 0.5)))
    let x0 = max(0, min(w - span, Int(Double(w) * focus) - span / 2))
    func band(_ from: Double, _ to: Double) -> Double {
      var ls: [Double] = []
      for y in Int(Double(h) * from)..<max(Int(Double(h) * from) + 1, Int(Double(h) * to)) {
        for x in x0..<(x0 + span) {
          let i = (y * w + x) * 4
          ls.append(luminance(Double(px[i]), Double(px[i + 1]), Double(px[i + 2])))
        }
      }
      ls.sort()
      return ls.isEmpty ? 0.5 : ls[ls.count / 4]
    }
    return WallTone(top: band(0, 0.3), middle: band(0.3, 0.65), foot: band(0.72, 1))
  }
}

/* The wallpaper this device shows, and the pictures behind it. Only the one
   on screen is kept whole (a 4K picture is about 33 MB decoded); the
   previews are small and kept. */
@Observable
final class Wallpapers {
  static let shared = Wallpapers()
  private static let key = "involet.wallpaper.v1"

  private(set) var current: WallpaperInfo = WallpaperInfo.named(Vault.defaults.string(forKey: key))
  private(set) var image: UIImage?
  private(set) var previews: [String: UIImage] = [:]
  private(set) var shownID: String?
  /* how light the one on screen is (WallTone), measured once per picture */
  private(set) var tone: WallTone = WallTone(WallpaperInfo.named(Vault.defaults.string(forKey: key)))
  private var tones: [String: WallTone] = [:]
  private var loading: String?
  /* a pick on its way to the server, which a refresh reading the old one
     meanwhile must not undo */
  var pending: String?

  /* What the home screen stands on: decoded away from the main thread, and
     only swapped in once it is ready, so a change crossfades rather than
     flashing the colours behind it. */
  func prepare() {
    let want = current
    measure(want)
    /* The first one is there from the first frame, as it always was: the
       picture is only read here and decoded as it is drawn. */
    if image == nil, loading == nil, let url = want.url, let img = UIImage(contentsOfFile: url.path) {
      image = img
      shownID = want.id
      return
    }
    guard loading != want.id, shownID != want.id else { return }
    loading = want.id
    Task {
      let img = await Self.decode(want.url)
      guard self.current.id == want.id else { return }
      withAnimation(.easeInOut(duration: 0.45)) {
        self.image = img
        self.shownID = want.id
      }
      self.loading = nil
    }
  }

  /* The choice, made here or read from the desk. */
  func show(_ id: String?) {
    let w = WallpaperInfo.named(id)
    Vault.defaults.set(w.id, forKey: Self.key)
    guard w.id != current.id else { return }
    current = w
    prepare()
  }

  func preview(_ w: WallpaperInfo) -> UIImage? { previews[w.id] }

  /* The bands of the one on screen: its stand-in at once, the picture's own
     once a small copy is read (off the main thread, once per picture). */
  private func measure(_ w: WallpaperInfo) {
    if let known = tones[w.id] { if tone != known { withAnimation(.smooth) { tone = known } }; return }
    if tone != WallTone(w) { withAnimation(.smooth) { tone = WallTone(w) } }
    let focus = UIDeviceShim.isPad ? 0.5 : 0.62
    Task {
      guard let small = await Self.thumbnail(w.url, side: 160)?.cgImage,
            let measured = await Self.bands(small, focus: focus) else { return }
      self.tones[w.id] = measured
      guard self.current.id == w.id else { return }
      withAnimation(.smooth) { self.tone = measured }
    }
  }

  @concurrent private static func bands(_ cg: CGImage, focus: Double) async -> WallTone? {
    WallTone.measure(cg, focus: focus)
  }

  func loadPreviews() {
    for w in WallpaperInfo.all where previews[w.id] == nil {
      Task {
        if let img = await Self.thumbnail(w.url, side: 720) { self.previews[w.id] = img }
      }
    }
  }

  @concurrent private static func decode(_ url: URL?) async -> UIImage? {
    guard let url, let img = UIImage(contentsOfFile: url.path) else { return nil }
    return await img.byPreparingForDisplay() ?? img
  }

  /* ImageIO's own thumbnail, so a preview never decodes the whole picture
     where the format allows it */
  @concurrent private static func thumbnail(_ url: URL?, side: Int) async -> UIImage? {
    guard let url, let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let opts: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceThumbnailMaxPixelSize: side,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
    ]
    guard let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { return nil }
    return UIImage(cgImage: cg)
  }
}

extension DeskStore {
  /* The desk's choice, as desk:state last said. Nothing said yet (a desk
     that has never saved its state) leaves this device's own. */
  func adoptWallpaper() {
    guard Wallpapers.shared.pending == nil, case .object(let o) = state, !o.isEmpty else { return }
    Wallpapers.shared.show(state["paper"]?.string)
  }

  /* Picked here: shown at once, and written into the desk's state, only
     that key, so the desk opens on it too. */
  func pickWallpaper(_ id: String) {
    let walls = Wallpapers.shared
    walls.show(id)
    walls.pending = id
    /* not saved: the next refresh puts back what the desk holds */
    patchState({ $0["paper"] = .string(id) }, then: { _ in
      if walls.pending == id { walls.pending = nil }
    })
  }
}

/* Cover, with the picture's focus 62% across on a phone (where the desk's
   phone home puts it) and centred on a tablet. */
struct WallpaperFill: View {
  var image: UIImage
  var size: CGSize

  var body: some View {
    let iw = max(image.size.width, 1), ih = max(image.size.height, 1)
    let scale = max(size.width / iw, size.height / ih)
    let w = iw * scale, h = ih * scale
    let fx: CGFloat = UIDeviceShim.isPad ? 0.5 : 0.62
    Image(uiImage: image).resizable()
      .frame(width: w, height: h)
      .offset(x: -(w - size.width) * fx, y: -(h - size.height) / 2)
      .frame(width: size.width, height: size.height, alignment: .topLeading)
      .clipped()
  }
}
