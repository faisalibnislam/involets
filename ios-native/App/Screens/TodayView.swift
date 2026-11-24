import SwiftUI

/* Today: the one screen that stands on the wallpaper. Frosted glass cards
 * over it (paperGlass, as frosted as the picture asks):
 * what needs attention, the timer, the figures that matter this week, and
 * today's entries, then Clients, Reports, Trash and Settings as icons: on
 * iPhone the tab bar has no room for them, and on iPad they are the same
 * places as the sidebar's. */
struct TodayView: View {
  @Environment(SessionModel.self) private var session
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav
  @Environment(\.horizontalSizeClass) private var width

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        Text(greeting)
          .font(.title3.weight(.medium))
          .foregroundStyle(.primary)
          .onWallpaper()
          .padding(.horizontal, 4)

        notices

        if width == .regular {
          /* side by side, the same height */
          HStack(alignment: .top, spacing: 16) {
            TimerCard(fill: true).frame(maxWidth: .infinity)
            figures.frame(maxWidth: .infinity)
          }
          .fixedSize(horizontal: false, vertical: true)
        } else {
          TimerCard()
          figures
        }

        todayEntries

        shortcuts
      }
      .padding(.horizontal, 16)
      .padding(.bottom, 24)
      .frame(maxWidth: 980)
      .frame(maxWidth: .infinity)
    }
    .background { WallpaperBackground() }
    .navigationTitle("Today")
    .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
    .toolbar {
      if !timer.snapshot.teams.isEmpty {
        ToolbarItem(placement: .topBarLeading) { SpaceMenu() }
      }
      /* the face on its own, as on the system's own home screens, not in
         a glass circle */
      ToolbarItem(placement: .topBarTrailing) {
        Button { nav.showingAccount = true } label: {
          AvatarView(who: session.who, size: 34)
            .shadow(color: .black.opacity(0.18), radius: 4, y: 2)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Account and settings")
      }
      .sharedBackgroundVisibility(.hidden)
    }
    .refreshable { await session.refresh() }
  }

  private var greeting: String {
    let h = Calendar.current.component(.hour, from: Date())
    let part = h < 12 ? "Good morning" : (h < 18 ? "Good afternoon" : "Good evening")
    if let name = session.who?.name?.split(separator: " ").first, !name.isEmpty { return "\(part), \(name)" }
    return part
  }

  @ViewBuilder private var notices: some View {
    if desk.readOnly {
      Notice(symbol: "lock.fill", text: "This company's plan has ended, so its space is read-only until its owner renews it.")
    }
    if !desk.overdue.isEmpty {
      Button { nav.tab = .invoices } label: {
        Notice(symbol: "exclamationmark.triangle.fill",
               text: desk.overdue.count == 1 ? "1 invoice is overdue" : "\(desk.overdue.count) invoices are overdue",
               tone: Brand.redSurface)
      }
      .buttonStyle(.plain)
    }
    if !desk.waitingDrafts.isEmpty {
      Button { nav.tab = .invoices } label: {
        Notice(symbol: "repeat",
               text: desk.waitingDrafts.count == 1 ? "1 recurring draft is ready to send" : "\(desk.waitingDrafts.count) recurring drafts are ready to send",
               tone: Brand.blueSurface)
      }
      .buttonStyle(.plain)
    }
  }

  private var figures: some View {
    Grid(horizontalSpacing: 16, verticalSpacing: 16) {
      GridRow {
        Figure(label: "Unbilled", value: desk.money(desk.unbilledTotal))
        Figure(label: "Outstanding", value: desk.money(desk.outstanding))
      }
      GridRow {
        Figure(label: "Overdue", value: desk.money(desk.overdue.reduce(0) { $0 + $1.total }),
               tone: desk.overdue.isEmpty ? nil : Brand.red)
        Figure(label: "Paid this month", value: desk.money(paidThisMonth))
      }
    }
    .frame(maxHeight: .infinity, alignment: .top)
    .padding(20)
    .paperGlass(interactive: true)
    .onTapGesture { nav.show(.reports) }
    .accessibilityAddTraits(.isButton)
    .accessibilityHint("Opens Reports")
  }

  private var paidThisMonth: Double {
    let cal = Calendar.current
    return desk.openInvoices.filter { inv in
      guard inv.status == "paid", let ms = inv.paidAt else { return false }
      return cal.isDate(Date(timeIntervalSince1970: ms / 1000), equalTo: Date(), toGranularity: .month)
    }.reduce(0) { $0 + $1.total }
  }

  @ViewBuilder private var todayEntries: some View {
    let rows = timer.snapshot.entries.filter { $0.day == timer.today }.reversed()
    if !rows.isEmpty {
      VStack(alignment: .leading, spacing: 0) {
        Text("Today's time").font(.headline).padding(.bottom, 8)
        ForEach(Array(rows)) { e in
          Button { timer.sheet = timer.draft(for: e) } label: {
            EntryLine(entry: e)
          }
          .buttonStyle(.plain)
          if e.id != rows.last?.id { Divider() }
        }
      }
      .padding(20)
      .paperGlass()
    }
  }

  /* Clients, Reports, Trash and Settings as the desk's own icons standing
     on the wallpaper, labelled underneath, the way a home screen shows
     apps: no glass around them (glass is for controls, and four panes of it
     under the cards were glass on glass). */
  private var shortcuts: some View {
    let wide = width == .regular
    return HStack(alignment: .top, spacing: wide ? 28 : 0) {
      /* on iPad each is a tab of its own in the sidebar; on iPhone they open
         here, over Today */
      shortcut(.clients) { wide ? (nav.tab = .clients) : nav.todayPath.append(.clientsList) }
      shortcut(.reports) { wide ? (nav.tab = .reports) : nav.todayPath.append(.reports) }
      shortcut(.trash) { wide ? (nav.tab = .trash) : nav.todayPath.append(.trash) }
      shortcut(.settings) { wide ? (nav.tab = .settings) : (nav.showingAccount = true) }
      if wide { Spacer(minLength: 0) }
    }
    .padding(.top, 8)
    .padding(.horizontal, wide ? 8 : 0)
  }

  private func shortcut(_ s: AppSection, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      VStack(spacing: 7) {
        AppTile(section: s, size: 60)
          .shadow(color: .black.opacity(0.16), radius: 8, y: 4)
        Text(s.title)
          .font(.footnote.weight(.medium))
          .foregroundStyle(.primary)
          .lineLimit(1).minimumScaleFactor(0.8)
          .onWallpaper()
      }
      .frame(maxWidth: width == .regular ? 84 : .infinity)
      .contentShape(.rect)
    }
    .buttonStyle(IconPress())
    .accessibilityLabel(s.title)
  }
}

/* Words standing straight on the picture: a soft halo of paper by day and
   night by night, so a bright cloud or a dark hill under a letter does not
   take it away. */
struct OnWallpaper: ViewModifier {
  @Environment(\.colorScheme) private var scheme
  func body(content: Content) -> some View {
    content.shadow(color: (scheme == .dark ? Color.black : Color.white).opacity(0.7), radius: 4)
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
