import SwiftUI

/* Project: placeholder until its phase draws it. */
struct ProjectDetailScreen: View {
  var id: String

  var body: some View {
    ScreenScroll {
      EmptyState(icon: "folder", title: "Project", text: "Coming in this build.")
    }
  }
}
