import SwiftUI

/* The running timer on the home screen: the clock counting, what it is on,
 * Stop; or, with nothing running, today's total and Start (on what you were
 * last doing). Add time and the Timesheet sit under it. */
struct TimerCard: View {
  @Environment(TimerModel.self) private var timer
  @Environment(Router.self) private var router

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { ctx in
      VStack(spacing: 0) {
        HStack(alignment: .center, spacing: 14) {
          VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 8) {
              Circle().fill(timer.isRunning ? Color(hex: 0x1DBF73) : Paper.grey2).frame(width: 8, height: 8)
              Text(timer.isRunning ? "Running" : "Not running").font(Face.sans(13, .medium)).foregroundStyle(Paper.secondary)
            }
            Text(clock(ctx.date)).font(Face.figure(34)).monospacedDigit().foregroundStyle(Paper.title)
              .lineLimit(1).minimumScaleFactor(0.6)
              .accessibilityIdentifier("timer-clock")
            Text(line(ctx.date)).font(Face.sans(14)).foregroundStyle(Paper.secondary).lineLimit(1)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          Button {
            if timer.isRunning { timer.stop() } else { timer.startLatest() }
          } label: {
            /* both glyphs stay drawn and cross-fade, so Start and Stop
               change places rather than blink */
            ZStack {
              Glyph(name: "play", size: 20, color: Paper.title).modifier(IconSwap(shown: !timer.isRunning))
              Glyph(name: "square", size: 20, color: .white).modifier(IconSwap(shown: timer.isRunning))
            }
            .animation(.spring(duration: 0.3, bounce: 0), value: timer.isRunning)
              .frame(width: 60, height: 60)
              .background(Circle().fill(timer.isRunning ? Paper.title : Paper.raised))
              .overlay(Circle().strokeBorder(timer.isRunning ? .clear : Paper.accent, lineWidth: 2))
              .contentShape(Circle())
          }
          .buttonStyle(Press())
          .disabled(!timer.isRunning && timer.snapshot.trackable.isEmpty)
          .accessibilityLabel(timer.isRunning ? "Stop the timer" : "Start the timer")
          .accessibilityIdentifier("timer-toggle")
        }
        Hairline().padding(.top, 14)
        HStack {
          Button { timer.sheet = timer.newDraft() } label: {
            HStack(spacing: 8) { Glyph(name: "plus", size: 17); Text("Add time").font(Face.sans(15)) }
              .frame(height: 46).contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .disabled(timer.snapshot.trackable.isEmpty)
          Spacer()
          Button { router.open(.timesheet) } label: {
            HStack(spacing: 8) { Glyph(name: "clock", size: 17); Text("Timesheet").font(Face.sans(15)) }
              .frame(height: 46).contentShape(Rectangle())
          }
          .buttonStyle(Press())
        }
        .foregroundStyle(Paper.title)
      }
      .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 2)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised)
        .shadow(color: .black.opacity(0.10), radius: 12, y: 8))
    }
  }

  private func clock(_ now: Date) -> String {
    guard let c = timer.clock else { return hhmm(timer.todayMinutes(at: now)) }
    return hhmm(max(0, Int(now.timeIntervalSince(c.anchor) / 60)))
  }

  private func line(_ now: Date) -> String {
    if let c = timer.clock { return c.client.isEmpty ? c.project : c.project + " · " + c.client }
    if timer.snapshot.trackable.isEmpty { return "Make a project on your desk to track time." }
    if let e = timer.snapshot.latest, let p = timer.snapshot.project(e.project) { return "Today so far · last on " + p.name }
    return "Today so far"
  }
}

/* Which space the phone is in: your own, or a company's. */
struct SpaceMenu: View {
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session

  var body: some View {
    let teams = timer.snapshot.teams
    PaperMenu(items: {
      [MenuEntry(title: "Personal", icon: "user", checked: timer.space.isEmpty) { session.setSpace("") }]
        + teams.map { t in MenuEntry(title: t.name, icon: "building-2", checked: timer.space == t.id) { session.setSpace(t.id) } }
    }) {
      HStack(spacing: 8) {
        if let t = teams.first(where: { $0.id == timer.space }) {
          Mark(name: t.name, logo: t.mark, size: 26, fill: Paper.accent)
        } else {
          Glyph(name: "user", size: 17)
        }
        Text(name).font(Face.sans(15, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        if !teams.isEmpty { Glyph(name: "chevrons-up-down", size: 14, color: Paper.secondary) }
      }
      .padding(.leading, 6)
      .frame(height: 44)
      .contentShape(Rectangle())
    }
    .disabled(teams.isEmpty)
    .accessibilityLabel("Space: " + name)
  }

  private var name: String {
    timer.space.isEmpty ? "Personal" : (timer.snapshot.teams.first { $0.id == timer.space }?.name ?? "Company")
  }
}

/* No connection: what is shown is the last answer, and acts wait. */
struct OfflineStrip: View {
  @Environment(TimerModel.self) private var timer

  var body: some View {
    if timer.offline {
      let waiting = timer.snapshot.pending ?? 0
      Strip(icon: "cloud-off", text: waiting > 0
            ? "You're offline. \(waiting == 1 ? "One timer change waits" : "\(waiting) timer changes wait") to be sent."
            : "You're offline. What you see is from your last connection.")
    }
  }
}

/* One of two icons sharing a place: in at full size and sharp, out small,
   faint and blurred. */
private struct IconSwap: ViewModifier {
  var shown: Bool
  func body(content: Content) -> some View {
    content
      .scaleEffect(shown ? 1 : 0.25)
      .opacity(shown ? 1 : 0)
      .blur(radius: shown ? 0 : 4)
  }
}
