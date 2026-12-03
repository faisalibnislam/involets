import SwiftUI

/* The web desk on iPad (involets-desktop.jsx): the wallpaper, the menu bar
 * hanging from the top, the dock and the apps in windows. At 1014 points and
 * up the desk is roomy: floating windows over the Timer widget on the left
 * and Today and Unbilled on the right. Below that one snug window fills the
 * desk, 12 in, above the dock (the web's tablet layout). The parts live in
 * Shell/Desk. */
struct PadShell: View {
  @State private var chrome = DeskChrome()

  var body: some View {
    GeometryReader { geo in
      DeskShell(size: geo.size, topInset: geo.safeAreaInsets.top)
        .ignoresSafeArea(.container, edges: .top)
    }
    .ignoresSafeArea(.keyboard)
    .environment(chrome)
  }
}

/* Which layout a width gets, by the web's own breakpoints: a phone at 560
   points or less, the desk above (snug single window below 1014). In debug
   builds IV_FORCE_WIDTH (and IV_FORCE_HEIGHT) draw the desk at another size,
   centred, to look at an 11-inch iPad's 820 on a 13-inch simulator. */
struct DeskRoot: View {
  var body: some View {
    GeometryReader { geo in
      Group {
        if let forced = Self.forced(geo.size) {
          ZStack {
            Color.black.ignoresSafeArea()
            Group {
              if forced.width <= 560 { PhoneShell() } else { PadShell() }
            }
            .frame(width: forced.width, height: forced.height)
            .clipped()
          }
        } else if geo.size.width <= 560 {
          PhoneShell()
        } else {
          PadShell()
        }
      }
      .frame(width: geo.size.width, height: geo.size.height)
    }
    .ignoresSafeArea(.keyboard)
  }

  private static func forced(_ size: CGSize) -> CGSize? {
    #if DEBUG
    let env = ProcessInfo.processInfo.environment
    guard let w = env["IV_FORCE_WIDTH"].flatMap(Double.init) else { return nil }
    let h = env["IV_FORCE_HEIGHT"].flatMap(Double.init) ?? Double(size.height)
    return CGSize(width: min(w, Double(size.width)), height: min(h, Double(size.height)))
    #else
    return nil
    #endif
  }
}
