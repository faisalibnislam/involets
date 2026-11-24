import Testing
import Foundation
import UIKit
@testable import Involets

/* The wallpapers are the desk's five, under the desk's ids, and every one
 * of them is in the bundle (scripts/resources.sh). */
struct WallpaperTests {
  @Test func theDesksFiveUnderTheDesksIds() {
    #expect(WallpaperInfo.all.map(\.id) == ["bliss-mls-1", "dreamy-hills", "misty-mountains", "serene-hills", "sunny-hills"])
    #expect(WallpaperInfo.standard.id == "bliss-mls-1")
  }

  /* as on the desk: none saved, or one no longer offered, is the default */
  @Test func anUnknownIdIsTheDefault() {
    #expect(WallpaperInfo.named(nil).id == "bliss-mls-1")
    #expect(WallpaperInfo.named("meadow").id == "bliss-mls-1")
    #expect(WallpaperInfo.named("sunny-hills").id == "sunny-hills")
  }

  @Test func everyOneIsInTheBundle() {
    for w in WallpaperInfo.all { #expect(w.url != nil, "\(w.file) is not in the app") }
  }

  /* The veil lifts a dark foot and leaves a pale one, by day; by night it
     always dims a little, and more where the picture is brighter. */
  @Test func theVeilFollowsThePicture() {
    let grass = WallTone(top: 0.43, middle: 0.35, foot: 0.31).veil(dark: false)
    let mist = WallTone(top: 0.43, middle: 0.6, foot: 0.74).veil(dark: false)
    #expect(grass.foot > 0.3)
    #expect(mist.foot == 0)
    let night = WallTone(top: 0.43, middle: 0.35, foot: 0.31).veil(dark: true)
    #expect(night.top >= 0.25 && night.foot >= 0.25)
    #expect(WallTone(top: 0.8, middle: 0.8, foot: 0.8).veil(dark: true).foot > WallTone(top: 0.15, middle: 0.15, foot: 0.15).veil(dark: true).foot)
  }

  /* every wallpaper in the bundle can be measured, to values in range */
  @Test func everyWallpaperMeasures() async throws {
    for w in WallpaperInfo.all {
      let img = try #require(w.url.flatMap { UIImage(contentsOfFile: $0.path) }?.preparingThumbnail(of: CGSize(width: 160, height: 90))?.cgImage)
      let tone = try #require(WallTone.measure(img, focus: 0.62))
      #expect((0...1).contains(tone.top) && (0...1).contains(tone.foot), "\(w.id)")
    }
  }
}
