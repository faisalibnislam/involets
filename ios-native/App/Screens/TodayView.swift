import SwiftUI

/* Home (December 2026, the owner's design): the wallpaper as it is, the
 * desk's white pill bar at the top (the space switcher, Search and your
 * face), the date and a greeting standing on the sky, the timer card in
 * white paper, and every app as a round icon with its name on a small white
 * pill. No glass and no wash over the picture. The dock below is MainView's.
 * Overdue invoices show as a count on Invoices; the figures and today's
 * entries live in Overview. */
struct TodayView: View {
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav
  @Environment(\.horizontalSizeClass) private var width

  /* the eight apps, in the desk's home screen order */
  private let apps: [AppSection] = [.overview, .timesheet, .projects, .clients, .invoices, .reports, .trash, .settings]

  var body: some View {
    let wide = width == .regular
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        pillBar
          .padding(.bottom, 28)

        VStack(alignment: .leading, spacing: 2) {
          Text(Date.now, format: .dateTime.weekday(.wide).day().month(.wide))
            .font(.subheadline.weight(.medium))
          Text(greeting)
            .font(.system(size: wide ? 38 : 32, weight: .medium))
            .lineLimit(2).minimumScaleFactor(0.7)
        }
        .foregroundStyle(.primary)
        .onWallpaper()
        .padding(.horizontal, 10)
        .padding(.bottom, 18)

        TimerCard()
          .padding(.bottom, 26)

        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: wide ? 8 : 4), spacing: 18) {
          ForEach(apps) { s in icon(s) }
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 8)
      .padding(.bottom, 24)
      .frame(maxWidth: wide ? 760 : .infinity)
      .frame(maxWidth: .infinity)
    }
    .scrollBounceBehavior(.basedOnSize)
    .background { WallpaperBackground() }
    .toolbar(.hidden, for: .navigationBar)
    .refreshable { await session.refresh() }
  }

  /* the desk's phone bar: one white pill, space on the left, Search and
     the account on the right */
  private var pillBar: some View {
    HStack(spacing: 14) {
      SpaceMenu()
      Spacer(minLength: 8)
      Button { nav.tab = .search } label: {
        Image(systemName: "magnifyingglass")
          .font(.body.weight(.medium))
          .frame(width: 36, height: 36)
          .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Search")
      Button { nav.showingAccount = true } label: {
        AvatarView(who: session.who, size: 38)
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Account and settings")
    }
    .padding(.leading, 20).padding(.trailing, 8).padding(.vertical, 8)
    .paperCard(32)
  }

  private var greeting: String {
    let h = Calendar.current.component(.hour, from: Date())
    let part = h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
    if let name = session.who?.name?.split(separator: " ").first, !name.isEmpty { return "\(part), \(name)" }
    return part
  }

  private func icon(_ s: AppSection) -> some View {
    Button { nav.tab = s } label: {
      VStack(spacing: 8) {
        RoundIcon(section: s, size: 64)
          .overlay(alignment: .topTrailing) {
            if s == .invoices, !desk.overdue.isEmpty {
              Text("\(desk.overdue.count)")
                .font(.caption2.weight(.semibold)).monospacedDigit()
                .foregroundStyle(.white)
                .padding(.horizontal, 6).frame(minWidth: 20, minHeight: 20)
                .background(Brand.red, in: Capsule())
                .offset(x: 4, y: -2)
            }
          }
          .shadow(color: .black.opacity(0.14), radius: 6, y: 3)
        Text(s == .settings ? "Account" : s.title)
          .font(.footnote.weight(.medium))
          .foregroundStyle(.primary)
          .lineLimit(1).minimumScaleFactor(0.8)
          .padding(.horizontal, 9).padding(.vertical, 3)
          .background(Color.white, in: Capsule())
      }
      .frame(maxWidth: .infinity)
      .contentShape(.rect)
    }
    .buttonStyle(IconPress())
    .accessibilityLabel(s == .invoices && !desk.overdue.isEmpty
      ? "Invoices, \(desk.overdue.count) overdue" : (s == .settings ? "Account" : s.title))
  }
}

/* Words standing straight on the picture: a soft halo of paper, so a dark
   hill under a letter does not take it away. */
struct OnWallpaper: ViewModifier {
  func body(content: Content) -> some View {
    content.shadow(color: Color.white.opacity(0.7), radius: 4)
  }
}

extension View {
  func onWallpaper() -> some View { modifier(OnWallpaper()) }
}

/* A home screen icon's press: it sinks a little and comes back. */
struct IconPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.9 : 1)
      .opacity(configuration.isPressed ? 0.85 : 1)
      .animation(.snappy(duration: 0.18), value: configuration.isPressed)
  }
}

/* One entry: its project, what it was, and its length. */
struct EntryLine: View {
  @Environment(TimerModel.self) private var timer
  var entry: Snapshot.Entry

  var body: some View {
    let p = timer.snapshot.project(entry.project)
    HStack(spacing: 12) {
      ProjectMark(tint: p?.tint ?? "sky")
      VStack(alignment: .leading, spacing: 2) {
        Text(p?.name ?? "No project").font(.body).lineLimit(1)
        Text(entry.description.isEmpty ? (p?.client ?? "") : entry.description)
          .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
      }
      Spacer()
      if entry.running {
        Image(systemName: "record.circle").foregroundStyle(Brand.red).symbolEffect(.pulse, options: .repeating)
      }
      TimelineView(.periodic(from: .now, by: entry.running ? 30 : 3600)) { ctx in
        Text(hm(timer.minutes(of: entry, at: ctx.date))).monospacedDigit().foregroundStyle(.secondary)
      }
      if !entry.billable {
        Image(systemName: "dollarsign.circle").symbolVariant(.slash).foregroundStyle(.secondary)
          .accessibilityLabel("Not billable")
      }
    }
    .padding(.vertical, 10)
    .contentShape(.rect)
  }
}
