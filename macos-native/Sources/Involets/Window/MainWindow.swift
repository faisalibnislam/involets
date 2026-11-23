import SwiftUI

/* The window: a sidebar of the desk's apps, the same nine as the iPhone
 * and iPad app (Overview, Timesheet, Projects, Clients, Invoices, Reports,
 * Trash, Account, Settings), each one the system's own lists, tables and
 * forms. Brand, Support and the add-on App Store stay on the desk; the
 * sidebar's foot links to it.
 *
 * Signed out, or signed in for the timer only, the window is the sign-in. */
struct MainWindow: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    Group {
      switch model.phase {
      case .loading:
        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
      case .signedOut:
        SignInView(mode: .signIn)
      case .needsCode:
        SignInView(mode: .code)
      case .ready:
        if model.timerOnly {
          SignInView(mode: .upgrade)
        } else {
          Workspace()
        }
      }
    }
    .sheet(item: Binding(get: { model.timer.sheet }, set: { model.timer.sheet = $0 })) { d in
      EntryForm(draft: d) { model.timer.sheet = nil }
        .padding(20)
        .frame(width: 440)
        .environment(model)
    }
  }
}

struct Workspace: View {
  @Environment(AppModel.self) private var model
  @State private var columns = NavigationSplitViewVisibility.all

  var body: some View {
    @Bindable var model = model
    NavigationSplitView(columnVisibility: $columns) {
      Sidebar()
        .navigationSplitViewColumnWidth(min: 190, ideal: 210, max: 260)
    } detail: {
      NavigationStack {
        detail(model.section)
          /* never taller than the window: a section that asks for more
             height than there is would otherwise push the window's whole
             content up under the toolbar */
          .frame(maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: .top)
          /* the strips sit in the top inset, so every section keeps the
             toolbar's safe area whatever its first view is */
          .safeAreaInset(edge: .top, spacing: 0) { strips }
      }
      .id(model.section)
    }
    .navigationTitle(model.section.title)
    .navigationSubtitle(subtitle)
    .toolbar {
      ToolbarItem(placement: .navigation) {
        if !model.timer.snapshot.teams.isEmpty { SpacePicker() }
      }
      ToolbarItem(placement: .principal) { ToolbarTimer() }
      ToolbarItemGroup(placement: .primaryAction) {
        if [.projects, .clients, .invoices, .reports].contains(model.section) { MemberPicker() }
        Button { Task { await model.refresh() } } label: { Label("Refresh", systemImage: "arrow.clockwise") }
          .help("Ask the account again (⌘R)")
      }
    }
    .task { if !model.desk.loaded { await model.loadDesk() } }
  }

  @ViewBuilder private var strips: some View {
    VStack(spacing: 0) {
      if model.desk.readOnly { ReadOnlyBanner() }
      if let t = model.desk.trouble ?? model.trouble {
        Banner(icon: "exclamationmark.circle", text: t, fill: Ink.butterFill) {
          model.desk.trouble = nil; model.trouble = nil
        }
      }
      if let a = model.away.question {
        AwayStrip(absence: a).padding(.horizontal, 16).padding(.top, 10)
      }
    }
  }

  private var subtitle: String {
    if let t = model.desk.team { return t.name }
    return model.timer.snapshot.teams.isEmpty ? "" : "Personal"
  }

  @ViewBuilder private func detail(_ s: Pane) -> some View {
    switch s {
    case .overview: OverviewView()
    case .timesheet: TimesheetView()
    case .projects: ProjectsView()
    case .clients: ClientsView()
    case .invoices: InvoicesView()
    case .reports: ReportsView()
    case .trash: TrashView()
    case .account: AccountView()
    case .settings: DeskSettingsView()
    }
  }
}

struct Sidebar: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    @Bindable var model = model
    List(selection: Binding(get: { model.section }, set: { if let s = $0 { model.section = s } })) {
      Section {
        ForEach([Pane.overview, .timesheet, .projects, .clients, .invoices, .reports]) { s in row(s) }
      }
      Section {
        ForEach([Pane.trash, .account, .settings]) { s in row(s) }
      }
      Section("On the desk") {
        DeskLink(title: "Brand", symbol: "paintbrush.fill", tile: 0xEE6AA7, path: "/app?app=brand")
        DeskLink(title: "Support", symbol: "lifepreserver.fill", tile: 0xF05454, path: "/app?app=support")
        DeskLink(title: "App Store", symbol: "bag.fill", tile: 0x2F6BFF, path: "/app?app=appstore")
      }
    }
    .listStyle(.sidebar)
  }

  private func row(_ s: Pane) -> some View {
    Label { Text(s.title) } icon: { AppTile(section: s, size: 20) }
      .badge(badge(s))
      .tag(s)
  }

  private func badge(_ s: Pane) -> Int {
    switch s {
    case .invoices: return model.desk.overdue.count
    case .trash: return 0
    default: return 0
    }
  }
}

/* A part of Involets that lives on the desk, opened in the browser. */
struct DeskLink: View {
  var title: String
  var symbol: String
  var tile: UInt32
  var path: String

  var body: some View {
    Button { NSWorkspace.shared.open(Client.siteURL(path)) } label: {
      Label {
        HStack {
          Text(title)
          Spacer()
          Image(systemName: "arrow.up.forward").font(.caption).foregroundStyle(.tertiary)
        }
      } icon: {
        RoundedRectangle(cornerRadius: 5, style: .continuous).fill(Color(hex: tile)).frame(width: 20, height: 20)
          .overlay(Image(systemName: symbol).font(.system(size: 10.5, weight: .semibold)).foregroundStyle(.white))
      }
    }
    .buttonStyle(.plain)
    .help("Opens " + title + " on the desk in your browser")
  }
}

/* The timer in the window's toolbar: what runs and for how long, and the
   button that stops it; idle, Start on the last thing and Add Time. */
struct ToolbarTimer: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let timer = model.timer
    TimelineView(.periodic(from: .now, by: 1)) { ctx in
      HStack(spacing: 8) {
        if let clock = timer.clock {
          Circle().fill(Ink.green).frame(width: 7, height: 7).accessibilityHidden(true)
          Text(clock.project).lineLimit(1).frame(maxWidth: 220, alignment: .leading)
          Text(Self.clock(clock, ctx.date)).font(Face.figure(15, .medium)).monospacedDigit()
          Button { model.stop() } label: { Label("Stop", systemImage: "stop.fill") }
            .help("Stop the timer (⌘↩)")
        } else {
          Text("Today " + hhmm(timer.todayMinutes(at: ctx.date))).monospacedDigit().foregroundStyle(.secondary)
          Button { model.toggle() } label: { Label("Start", systemImage: "play.fill") }
            .help("Start the last thing you were on (⌘↩)")
            .disabled(timer.snapshot.trackable.isEmpty)
          Button { timer.sheet = timer.newDraft() } label: { Label("Add Time", systemImage: "plus") }
            .help("Start a timer or add time you have spent (⌘N)")
            .disabled(timer.snapshot.trackable.isEmpty)
        }
      }
      .labelStyle(.titleAndIcon)
      .padding(.horizontal, 6)
    }
  }

  static func clock(_ c: RunningClock, _ now: Date) -> String {
    let s = max(0, Int(now.timeIntervalSince(c.anchor)))
    return String(format: "%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60)
  }
}

/* Whose work, in a company's space: one choice for Projects, Clients,
   Invoices and Reports (Members). */
struct MemberPicker: View {
  @Environment(AppModel.self) private var model

  var body: some View {
    let desk = model.desk
    if desk.inCompany, desk.people.count > 1 {
      Picker(selection: Binding(get: { desk.member }, set: { Members.shared.set($0, for: desk.space) })) {
        Text("All members").tag("*")
        Divider()
        ForEach(desk.people) { p in
          Text(p.id == desk.me?.id ? p.name + " (you)" : p.name).tag(p.id)
        }
      } label: { Label("Whose work", systemImage: "person.2") }
        .pickerStyle(.menu)
        .help("Whose work these lists show")
    }
  }
}

struct Banner: View {
  var icon: String
  var text: String
  var fill: Color
  var onClose: (() -> Void)? = nil

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: icon)
      Text(text).fixedSize(horizontal: false, vertical: true)
      Spacer()
      if let onClose { Button("OK", action: onClose).controlSize(.small) }
    }
    .font(.callout)
    .padding(.horizontal, 16).padding(.vertical, 9)
    .frame(maxWidth: .infinity)
    .background(fill)
  }
}

/* A company whose owner's plan has ended: everything reads, nothing saves. */
struct ReadOnlyBanner: View {
  var body: some View {
    Banner(icon: "lock", text: "This company's plan has ended, so its space is read-only until its owner renews it.", fill: Ink.butterFill)
  }
}

/* Nothing for the member picked: say so, and offer everybody's. */
struct MemberEmpty: View {
  @Environment(AppModel.self) private var model
  var what: String

  var body: some View {
    let desk = model.desk
    ContentUnavailableView {
      Label("Nothing here for " + (desk.member == desk.me?.id ? "you" : (desk.person(desk.member)?.name ?? "this member")), systemImage: "person.crop.circle.badge.questionmark")
    } description: {
      Text("These are the " + what + (desk.member == desk.me?.id ? " you own" : " they own") + " or have tracked time on.")
    } actions: {
      Button("Show All Members") { Members.shared.set("*", for: desk.space) }
    }
  }
}
