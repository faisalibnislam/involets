import SwiftUI

/* Each app's first screen, and every page an app can push. The phone frame
 * and the iPad window both show an app through these, so a screen is written
 * once. Screens adapt to the phone through the `phone` environment value, as
 * the web's screens do through usePhone(). */
struct AppScreen: View {
  var app: DeskApp

  var body: some View {
    switch app {
    case .overview: OverviewScreen()
    case .timesheet: TimesheetScreen()
    case .projects: ProjectsScreen()
    case .clients: ClientsScreen()
    case .invoices: InvoicesScreen()
    case .reports: ReportsScreen()
    case .settings: SettingsScreen()
    case .brand: BrandScreen()
    case .support: SupportScreen()
    case .trash: TrashScreen()
    case .search: SearchScreen()
    }
  }
}

struct RouteScreen: View {
  var route: Route

  var body: some View {
    switch route {
    case .project(let id): ProjectDetailScreen(id: id)
    case .client(let id): ClientDetailScreen(id: id)
    case .noClient: ClientDetailScreen(id: NoClient.id)
    case .invoice(let id): InvoiceDetailScreen(id: id)
    case .settings(let section): SettingsSectionScreen(section: section)
    case .trash: TrashScreen()
    case .ticket(let id): TicketScreen(id: id)
    }
  }
}

/* is the screen drawn in the phone layout (the web's usePhone) */
extension EnvironmentValues {
  @Entry var phone: Bool = true
}

/* A screen's ground and scroll, the web's way: bg-page, the phone gutter of
   16, padding 24 16 56 (14 16 12 for the phone header). */
struct ScreenScroll<Content: View>: View {
  @Environment(\.phone) private var phone
  @ViewBuilder var content: Content

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) { content }
        .padding(.horizontal, phone ? Space.gutter : 28)
        .padding(.top, phone ? 14 : 24)
        .padding(.bottom, 56)
        .frame(maxWidth: phone ? .infinity : 1100, alignment: .leading)
        .frame(maxWidth: .infinity)
    }
    .scrollDismissesKeyboard(.interactively)
    .background(P.page)
  }
}

/* The web's ScreenHeader. On phone: no title (the bar shows it), an optional
   eyebrow, then one wrapping row of the screen's controls. In a window: the
   eyebrow, the page title at 26 and the controls on the right. */
struct ScreenHeader<Actions: View>: View {
  @Environment(\.phone) private var phone
  var title: String
  var eyebrow: String?
  @ViewBuilder var actions: Actions

  var body: some View {
    if phone {
      VStack(alignment: .leading, spacing: 10) {
        if let eyebrow { Text(eyebrow).eyebrow() }
        FlowRow(spacing: 8) { actions }
      }
    } else {
      HStack(alignment: .bottom, spacing: 16) {
        VStack(alignment: .leading, spacing: 4) {
          if let eyebrow { Text(eyebrow).eyebrow() }
          Text(title).font(Typo.pageTitle).tracking(-0.52).foregroundStyle(P.ink)
        }
        Spacer(minLength: 12)
        FlowRow(spacing: 8, alignment: .trailing) { actions }
      }
    }
  }
}

/* Children laid out left to right, wrapping onto new lines, as the web's
   flex-wrap rows do. */
struct FlowRow: Layout {
  var spacing: CGFloat = 8
  var alignment: HorizontalAlignment = .leading

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let width = proposal.width ?? .infinity
    var x: CGFloat = 0, y: CGFloat = 0, line: CGFloat = 0, maxX: CGFloat = 0
    for s in subviews {
      let size = s.sizeThatFits(.unspecified)
      if x > 0, x + size.width > width { x = 0; y += line + spacing; line = 0 }
      x += size.width + spacing
      maxX = max(maxX, x - spacing)
      line = max(line, size.height)
    }
    /* never claim an infinite width: offered unlimited room, report what the
       row really uses (an infinite answer froze a parent that asked) */
    let w = proposal.width.flatMap { $0.isFinite ? $0 : nil } ?? maxX
    return CGSize(width: w, height: y + line)
  }

  func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
    var rows: [[(LayoutSubview, CGSize)]] = [[]]
    var x: CGFloat = 0
    for s in subviews {
      let size = s.sizeThatFits(.unspecified)
      if x > 0, x + size.width > bounds.width { rows.append([]); x = 0 }
      rows[rows.count - 1].append((s, size))
      x += size.width + spacing
    }
    var y = bounds.minY
    for row in rows {
      let w = row.reduce(0) { $0 + $1.1.width } + spacing * CGFloat(max(0, row.count - 1))
      let h = row.map(\.1.height).max() ?? 0
      var x = alignment == .trailing ? bounds.maxX - w : bounds.minX
      for (s, size) in row {
        s.place(at: CGPoint(x: x, y: y + (h - size.height) / 2), proposal: ProposedViewSize(size))
        x += size.width + spacing
      }
      y += h + spacing
    }
  }
}
