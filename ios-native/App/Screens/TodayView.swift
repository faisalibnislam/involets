import SwiftUI

/* Today: the one screen that stands on the wallpaper. Glass cards over it:
 * what needs attention, the timer, the figures that matter this week, and
 * today's entries. Reports, Trash and Settings are one tap away here on
 * iPhone, where the tab bar has no room for them. */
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
          .padding(.horizontal, 4)

        notices

        if width == .regular {
          HStack(alignment: .top, spacing: 16) {
            TimerCard().frame(maxWidth: .infinity)
            figures.frame(maxWidth: .infinity)
          }
        } else {
          TimerCard()
          figures
        }

        todayEntries

        if width == .compact { shortcuts }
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
      ToolbarItem(placement: .topBarTrailing) {
        Button { nav.showingAccount = true } label: {
          AvatarView(who: session.who, size: 30)
        }
        .accessibilityLabel("Account and settings")
      }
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
    .padding(20)
    .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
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
      .glassEffect(.regular, in: .rect(cornerRadius: 28, style: .continuous))
    }
  }

  private var shortcuts: some View {
    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 4), spacing: 12) {
      shortcut(.clients) { nav.todayPath.append(.clientsList) }
      shortcut(.reports) { nav.todayPath.append(.reports) }
      shortcut(.trash) { nav.todayPath.append(.trash) }
      shortcut(.settings) { nav.showingAccount = true }
    }
  }

  private func shortcut(_ s: AppSection, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      VStack(spacing: 8) {
        AppTile(section: s, size: 44)
        Text(s.title).font(.caption.weight(.medium)).foregroundStyle(.primary).lineLimit(1).minimumScaleFactor(0.8)
      }
      .frame(maxWidth: .infinity)
      .padding(.vertical, 14)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .glassEffect(.regular.interactive(), in: .rect(cornerRadius: 22, style: .continuous))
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
