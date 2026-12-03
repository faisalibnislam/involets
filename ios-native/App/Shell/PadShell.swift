import SwiftUI

/* The web desk on iPad: the menu bar hanging from the top, the wallpaper,
 * the dock and apps in windows. Placeholder until the iPad phase draws it:
 * for now the phone layout, centred. */
struct PadShell: View {
  var body: some View {
    PhoneShell()
  }
}

/* Which layout a width gets, by the web's own breakpoints: a phone at 560
   points or less, the desk above (snug single window below 1014). */
struct DeskRoot: View {
  var body: some View {
    GeometryReader { geo in
      Group {
        if geo.size.width <= 560 { PhoneShell() } else { PadShell() }
      }
      .frame(width: geo.size.width, height: geo.size.height)
    }
    .ignoresSafeArea(.keyboard)
  }
}
