import SwiftUI
import AppKit
import ImageIO

/* The desk's wallpapers, the same five as WALLPAPERS in
 * public/app/involets-desktop.jsx and the iPhone app's
 * ios/App/Shell/Wallpapers.swift, each in its 4K cut and its 1280px
 * preview (copied into the bundle by build.sh, under wallpapers/).
 *
 * ONE CHOICE, THE DESK'S. The pick is the desk's own `paper` in desk:state,
 * written one key at a time (DeskStore.patchState), so choosing one here
 * changes the desk and the phone too, and theirs shows here. This Mac keeps
 * the last one it knew (involet.wallpaper.v1) for the sign-in window and a
 * start with no connection. On a Mac it stands behind the sign-in window and
 * the head of Overview; the window's lists are the system's own paper. */
struct WallpaperInfo: Identifiable, Equatable {
  var id: String
  var label: String
  var file: String
  var thumb: String
  /* the colours at the picture's top and foot: what shows while it loads */
  var top: UInt32
  var foot: UInt32
  var isDefault = false

  static let all: [WallpaperInfo] = [
    WallpaperInfo(id: "bliss-mls-1", label: "Involets Bliss", file: "bliss-mls-1-4k.jpg", thumb: "bliss-mls-1-thumb.jpg", top: 0x50BCF6, foot: 0x73A539, isDefault: true),
    WallpaperInfo(id: "dreamy-hills", label: "Dreamy hills", file: "dreamy-hills-4k.webp", thumb: "dreamy-hills-thumb.jpg", top: 0x3AB9FE, foot: 0x1588BF),
    WallpaperInfo(id: "misty-mountains", label: "Misty mountains", file: "misty-mountains-4k.webp", thumb: "misty-mountains-thumb.jpg", top: 0x49B3FE, foot: 0xCAE1F7),
    WallpaperInfo(id: "serene-hills", label: "Serene hills", file: "serene-hills-4k.webp", thumb: "serene-hills-thumb.jpg", top: 0x37AEFD, foot: 0x5F9613),
    WallpaperInfo(id: "sunny-hills", label: "Sunny hills", file: "sunny-hills-4k.webp", thumb: "sunny-hills-thumb.jpg", top: 0x27A7FE, foot: 0x82AF11),
  ]
  static let standard = all.first { $0.isDefault } ?? all[0]

  /* an id the desk saved, or the default for one no longer offered */
  static func named(_ id: String?) -> WallpaperInfo { all.first { $0.id == id } ?? standard }

  func url(_ name: String) -> URL? {
    Bundle.main.resourceURL?.appendingPathComponent("wallpapers", isDirectory: true).appendingPathComponent(name)
  }

  var ground: LinearGradient {
    LinearGradient(colors: [Color(hex: top), Color(hex: foot)], startPoint: .top, endPoint: .bottom)
  }
}

@Observable
final class Wallpapers {
  static let shared = Wallpapers()
  private static let key = "involet.wallpaper.v1"

  private(set) var current = WallpaperInfo.named(UserDefaults.standard.string(forKey: key))
  private(set) var image: NSImage?
  private(set) var previews: [String: NSImage] = [:]
  private var loadedID: String?
  /* a pick on its way to the server, which a refresh reading the old one
     meanwhile must not undo */
  var pending: String?

  /* What Overview's head stands on: a picture a little wider than the
     window, decoded away from the main thread and swapped in once ready. */
  func prepare() {
    let want = current
    guard loadedID != want.id else { return }
    loadedID = want.id
    Task {
      let img = await Self.thumbnail(want.url(want.file), side: 2600)
      guard self.current.id == want.id else { return }
      withAnimation(.easeInOut(duration: 0.4)) { self.image = img }
    }
  }

  func show(_ id: String?) {
    let w = WallpaperInfo.named(id)
    UserDefaults.standard.set(w.id, forKey: Self.key)
    guard w.id != current.id else { return }
    current = w
    prepare()
  }

  func loadPreviews() {
    for w in WallpaperInfo.all where previews[w.id] == nil {
      Task {
        if let img = await Self.thumbnail(w.url(w.thumb), side: 640) { self.previews[w.id] = img }
      }
    }
  }

  /* ImageIO's own thumbnail, so a picture is never decoded larger than it
     is drawn */
  @concurrent private static func thumbnail(_ url: URL?, side: Int) async -> NSImage? {
    guard let url, let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let opts: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceThumbnailMaxPixelSize: side,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceShouldCacheImmediately: true,
    ]
    guard let cg = CGImageSourceCreateThumbnailAtIndex(src, 0, opts as CFDictionary) else { return nil }
    return NSImage(cgImage: cg, size: NSSize(width: cg.width, height: cg.height))
  }
}

extension DeskStore {
  /* The desk's choice, as desk:state last said. Nothing said yet (a desk
     that has never saved its state) leaves this Mac's own. */
  func adoptWallpaper() {
    guard Wallpapers.shared.pending == nil, case .object(let o) = state, !o.isEmpty else { return }
    Wallpapers.shared.show(state["paper"]?.string)
  }

  /* Picked here: shown at once, and written into the desk's state, only
     that key, so the desk and the phone open on it too. */
  func pickWallpaper(_ id: String) {
    let walls = Wallpapers.shared
    walls.show(id)
    walls.pending = id
    patchState({ $0["paper"] = .string(id) }, then: { _ in
      if walls.pending == id { walls.pending = nil }
    })
  }
}

/* The wallpaper, filling whatever it is given, its ground showing first. */
struct WallpaperBackdrop: View {
  var walls = Wallpapers.shared
  /* which part of the picture a short frame keeps: the hills, on Overview */
  var alignment: Alignment = .center

  var body: some View {
    GeometryReader { geo in
      ZStack(alignment: alignment) {
        walls.current.ground
        if let img = walls.image {
          Image(nsImage: img).resizable().aspectRatio(contentMode: .fill)
            .frame(width: geo.size.width, height: geo.size.height, alignment: alignment)
            .transition(.opacity)
        }
      }
      .frame(width: geo.size.width, height: geo.size.height)
    }
    .clipped()
    .onAppear { walls.prepare() }
    .accessibilityHidden(true)
  }
}
