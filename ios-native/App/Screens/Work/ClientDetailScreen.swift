import SwiftUI

/* Client: placeholder until its phase draws it. */
struct ClientDetailScreen: View {
  var id: String

  var body: some View {
    ScreenScroll {
      EmptyState(icon: "users", title: "Client", text: "Coming in this build.")
    }
  }
}
