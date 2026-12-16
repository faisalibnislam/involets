import SwiftUI

/* Overview (involets-screens.jsx, DashboardScreen): the overdue and
 * recurring-draft alerts, the getting-started strip until the first invoice,
 * the four figures (Today, This week, Unbilled on butter, Outstanding on
 * coral while something is overdue), then Needs attention, Recent projects
 * and Recent activity, each only while it has something to say. A desk with
 * nothing on it at all gets "Three steps to your first invoice" instead.
 * The greeting is the window's title in an iPad window; on a phone the bar
 * names the screen. Overview is always the whole space's, never a member's. */
struct OverviewScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer
  @Environment(SessionModel.self) private var session
  @Environment(DeskNav.self) private var nav
  @Environment(\.phone) private var phone
  @State private var width: CGFloat = 0

  private var today: String { Clock.localDay }

  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      ScreenScroll {
        if steps.done == 0 { firstRun } else { dashboard(ctx.date) }
      }
      #if DEBUG
      .defaultScrollAnchor(ProcessInfo.processInfo.environment["IV_SCROLL"] == "bottom" ? .bottom : .top)
      #endif
    }
  }

  // MARK: - the three steps

  struct Step: Identifiable {
    var id: String
    var title: String
    var body: String
    var doneBody: String
    var done: Bool
    var label: String
    var action: () -> Void
  }

  private var steps: (list: [Step], next: Step?, done: Int) {
    let projects = desk.liveProjects.count, entries = desk.liveEntries, invoices = desk.liveInvoices.count
    let tracked = entries.reduce(0) { $0 + $1.mins }
    let list = [
      Step(id: "project", title: "Create a project",
           body: "A project holds its client, its rate and the time you track against it.",
           doneBody: "\(projects) \(projects == 1 ? "project" : "projects") on the desk",
           done: projects > 0, label: "New project", action: { nav.open(.projects) }),
      Step(id: "time", title: "Track some time",
           body: "Start the timer, or add time you already worked.",
           doneBody: DeskStore.durationText(tracked) + " tracked",
           done: !entries.isEmpty, label: projects == 1 ? "Start timer" : "Add time", action: startTime),
      Step(id: "invoice", title: "Send an invoice",
           body: "Bill part or all of a project, then send it as a PDF.",
           doneBody: "\(invoices) \(invoices == 1 ? "invoice" : "invoices") made",
           done: invoices > 0, label: "New invoice", action: { nav.open(.invoices) }),
    ]
    return (list, list.first { !$0.done }, list.filter(\.done).count)
  }

  /* One project is unambiguous, so the button starts it; more than one is a
     choice, and the timesheet is where choices are made. */
  private func startTime() {
    if desk.liveProjects.count == 1, let p = desk.liveProjects.first, p.tracksTime {
      timer.start(p.id)
      desk.reloadAfterTimer()
    } else {
      nav.open(.timesheet)
    }
  }

  private var firstName: String {
    let name = desk.me?.name.isEmpty == false ? desk.me!.name : (session.who?.name ?? "")
    return name.split(separator: " ").first.map(String.init) ?? "there"
  }

  @ViewBuilder private var greeting: some View {
    if !phone {
      HStack(spacing: 12) {
        AvatarView(who: session.who, size: 38)
        Text(steps.done == 0 ? "Welcome, \(firstName)" : "Good afternoon, \(firstName)")
          .font(Typo.pageTitle).tracking(-0.52).foregroundStyle(P.ink)
      }
      .padding(.bottom, 4)
    }
  }

  @ViewBuilder private var firstRun: some View {
    if phone {
      ScreenHeader(title: "Overview") {
        PaperButton("New project", icon: "plus", size: .sm) { nav.open(.projects) }
      }
    } else {
      HStack(alignment: .bottom) {
        greeting
        Spacer()
        PaperButton("New project", icon: "plus", size: .sm) { nav.open(.projects) }
      }
    }
    VStack(alignment: .leading, spacing: 0) {
      Text("Nothing here yet").eyebrow().padding(.bottom, 12)
      Text("Three steps to your first invoice")
        .font(Typo.displaySm).tracking(-0.66).foregroundStyle(P.ink)
        .fixedSize(horizontal: false, vertical: true)
      Card(padding: 28) { SetupSteps(steps: steps.list, next: steps.next) }
        .padding(.top, 26)
      Text("Start with one project. Clients, time and invoices all connect to it.")
        .font(Typo.sans(15)).italic().foregroundStyle(P.secondary)
        .padding(.top, 20).padding(.leading, 2)
    }
    .frame(maxWidth: 560)
    .frame(maxWidth: .infinity)
    .padding(.top, 14).padding(.bottom, 44)
  }

  // MARK: - the dashboard

  @ViewBuilder private func dashboard(_ now: Date) -> some View {
    greeting
    VStack(alignment: .leading, spacing: 0) {
      alerts
      if let next = steps.next { SetupStrip(steps: steps.list, next: next, done: steps.done).padding(.bottom, phone ? 18 : 22) }
      figures(now).padding(.bottom, 26)
      lists(now)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
  }

  @ViewBuilder private var alerts: some View {
    let overdue = desk.overdue
    if !overdue.isEmpty {
      Notice(tone: .warning,
             title: overdue.count == 1 ? "One invoice is overdue" : "\(overdue.count) invoices are overdue",
             text: overdue.map(\.id).joined(separator: " and ") + " passed the due date.",
             action: "Review") { nav.open(.invoices) }
        .padding(.bottom, 20)
    }
    let drafts = desk.waitingDrafts
    if !drafts.isEmpty {
      let named = drafts.prefix(3).map { "\($0.id) (\($0.project))" }.joined(separator: ", ")
      let more = drafts.count > 3 ? " and \(drafts.count - 3) more" : ""
      Notice(tone: .info,
             title: drafts.count == 1 ? "A recurring invoice is ready to review" : "\(drafts.count) recurring invoices are ready to review",
             text: named + more + ". They're drafts, so nothing has gone to your clients.",
             action: "Review") {
        if drafts.count == 1 { nav.show(.invoice(drafts[0].id)) } else { nav.open(.invoices) }
      }
      .padding(.bottom, 20)
    }
  }

  private func figures(_ now: Date) -> some View {
    let clock = timer.clock
    let todays = desk.liveEntries.filter { $0.date == today }
    let todayMins = desk.minutes(todays, clock: clock, at: now)
    let ticking = todays.contains(where: \.running) && timer.isRunning
    let touched = Set(todays.map { $0.projectId ?? "" }).count
    let week = Set(DeskStore.weekDays(offset: 0, today: today))
    let weekMins = desk.minutes(desk.liveEntries.filter { week.contains($0.date) }, clock: clock, at: now)
    /* against last week up to the same day */
    let lastMonday = Clock.shift(Clock.monday(today), days: -7)
    let lastSame = Clock.shift(today, days: -7)
    let prev = desk.liveEntries.filter { $0.date >= lastMonday && $0.date <= lastSame }.reduce(0) { $0 + $1.mins }
    let trend: (up: Bool, label: String)? = {
      if prev == 0 && weekMins == 0 { return nil }
      let diff = weekMins - prev
      if diff == 0 { return (true, "level with last week") }
      let h = abs(diff) / 60, m = abs(diff) % 60
      let said = (h > 0 ? "\(h)h" : "") + (h > 0 && m > 0 ? " " : "") + (m > 0 || h == 0 ? "\(m)m" : "")
      return (diff > 0, (diff > 0 ? "+" : "\u{2212}") + said)
    }()
    let overdue = desk.overdue.count
    let cols = Array(repeating: GridItem(.flexible(minimum: 0), spacing: 14), count: (width == 0 || width >= 720) && !phone ? 4 : 2)
    return LazyVGrid(columns: cols, spacing: 14) {
      KpiTile(label: "Today", icon: "clock",
              caption: ticking ? "timer still running" : (touched > 0 ? "across \(touched) \(touched == 1 ? "project" : "projects")" : "nothing tracked yet")) {
        DurationFigure(minutes: todayMins)
      }
      KpiTile(label: "This week", icon: "calendar-days", caption: "Mon – Sun", trend: trend) {
        DurationFigure(minutes: weekMins)
      }
      KpiTile(label: "Unbilled", fill: P.butter, caption: "ready to invoice", action: { nav.open(.invoices) }) {
        MoneyText(desk.money(desk.unbilledTotal), size: 24)
      }
      KpiTile(label: "Outstanding", fill: overdue > 0 ? P.coral : P.paper,
              caption: overdue > 0 ? "\(overdue) overdue" : "awaiting payment", action: { nav.open(.invoices) }) {
        MoneyText(desk.money(desk.outstanding), size: 24)
      }
    }
  }

  @ViewBuilder private func lists(_ now: Date) -> some View {
    let activity = ActivityFeed.groups(desk: desk, today: today)
    let twoCol = !phone && width * 0.6 >= 540 && !activity.isEmpty
    if twoCol {
      HStack(alignment: .top, spacing: 26) {
        leftColumn(twoCol: true).frame(maxWidth: .infinity, alignment: .topLeading).layoutPriority(1.5)
        activityCard(activity).frame(maxWidth: .infinity, alignment: .topLeading)
      }
    } else {
      VStack(alignment: .leading, spacing: 26) {
        leftColumn(twoCol: false)
        if !activity.isEmpty { activityCard(activity) }
      }
    }
  }

  @ViewBuilder private func leftColumn(twoCol: Bool) -> some View {
    let needs = desk.openInvoices.filter { ["sent", "overdue"].contains(desk.status($0)) }
    let projects = Array(desk.activeProjects.prefix(2))
    VStack(alignment: .leading, spacing: 0) {
      if !needs.isEmpty {
        SectionHead(title: "Needs attention", link: "All invoices") { nav.open(.invoices) }
        RowCard(items: needs) { InvoiceRowView(invoice: $0) }
          .padding(.bottom, 26)
      }
      if !projects.isEmpty {
        SectionHead(title: "Recent projects", link: "All projects") { nav.open(.projects) }
        let pair = width * (twoCol ? 0.3 : 0.5) >= 250
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(minimum: 0), spacing: 20), count: pair ? 2 : 1), spacing: 20) {
          ForEach(projects) { ProjectMiniCard(project: $0) }
        }
      }
    }
  }

  private func activityCard(_ groups: [ActivityFeed.Group]) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      SectionHead(title: "Recent activity")
      ActivityCard(groups: groups)
    }
  }
}

/* A figure in the design system's Duration, size lg: "2h 05m". */
struct DurationFigure: View {
  var minutes: Int
  var body: some View {
    Text(DeskStore.durationText(minutes))
      .font(Typo.sans(20, medium: true)).tracking(-0.4).monospacedDigit().foregroundStyle(P.ink)
      .contentTransition(.numericText())
  }
}
