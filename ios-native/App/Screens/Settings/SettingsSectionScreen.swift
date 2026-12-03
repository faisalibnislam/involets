import SwiftUI

/* Settings: placeholder until its phase draws it. */
struct SettingsSectionScreen: View {
  var section: String

  var body: some View {
    ScreenScroll {
      EmptyState(icon: "settings", title: "Settings", text: "Coming in this build.")
    }
  }
}
