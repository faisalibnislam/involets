import SwiftUI

/* Invoice: placeholder until its phase draws it. */
struct InvoiceDetailScreen: View {
  var id: String

  var body: some View {
    ScreenScroll {
      EmptyState(icon: "receipt", title: "Invoice", text: "Coming in this build.")
    }
  }
}
