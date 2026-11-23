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
  private var loading: String?
  /* a pick on its way to the server, which a refresh reading the old one
     meanwhile must not undo */
  var pending: String?

  /* What the home screen stands on: decoded away from the main thread, and
     only swapped in once it is ready, so a change crossfades rather than
     flashing the colours behind it. */
  func prepare() {
    let want = current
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
