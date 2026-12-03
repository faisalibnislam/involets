import SwiftUI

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
