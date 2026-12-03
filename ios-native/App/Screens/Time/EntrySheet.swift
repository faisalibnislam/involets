import SwiftUI

/* Adding, starting or editing an entry, as the web's timer sheet (a bottom
   sheet on phone). Placeholder until the Time phase draws it. */
struct EntrySheet: View {
  var draft: TimerModel.Draft
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text("Add time").font(Typo.display(26))
      PaperButton("Close", kind: .secondary) { overlay.dismissSheet() }
    }
    .padding(22)
  }
}
