import SwiftUI

/* Support: placeholder until its phase draws it. */
struct SupportScreen: View {

  var body: some View {
    ScreenScroll {
      EmptyState(icon: "life-buoy", title: "Support", text: "Coming in this build.")
    }
  }
}
