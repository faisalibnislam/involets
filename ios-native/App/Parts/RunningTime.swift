import SwiftUI

/* A clock counting up from `anchor`, H:MM:SS, redrawn each second. */
struct RunningTime: View {
  var anchor: Date

  var body: some View {
    TimelineView(.periodic(from: anchor, by: 1)) { ctx in
      let s = max(0, Int(ctx.date.timeIntervalSince(anchor)))
      Text(String(format: "%d:%02d:%02d", s / 3600, (s % 3600) / 60, s % 60))
        .monospacedDigit()
        .contentTransition(.numericText(countsDown: false))
    }
  }
}
