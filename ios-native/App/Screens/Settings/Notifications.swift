import SwiftUI

/* The notification centre's notices, worked out from what the app knows, as
 * the desk works out its own (coreNotes and recurringNotes in
 * involets-desktop.jsx): recurring drafts waiting to be reviewed, the
 * overdue invoice, the last one paid, the project with the most unbilled
 * time, a timer still running, and company invitations. Each is read once it
 * is opened or marked read; what has been read is kept on this device, by
 * the notice's id. Settings → Notifications' switches (the desk's notif)
 * silence a source rather than hide its rows, so it never counts either. */
@Observable
final class Notifications {
  struct Item: Identifiable, Hashable {
    var id: String
    var title: String
    var body: String
    var when: String
    var icon: String
    var tint: String
    var read: Bool
    var route: Route?
    var app: DeskApp?
  }

  private static let readKey = "involet.notes.read.v1"
  private static let clearedKey = "involet.notes.cleared.v1"

  private var desk: DeskStore?
  private var timer: TimerModel?
  private(set) var readIDs: Set<String> = Set(Vault.defaults.stringArray(forKey: readKey) ?? [])
  private(set) var cleared: Set<String> = Set(Vault.defaults.stringArray(forKey: clearedKey) ?? [])

  /* the app's models, once, at the root */
  func attach(_ desk: DeskStore, _ timer: TimerModel) {
    self.desk = desk
    self.timer = timer
  }

  var items: [Item] {
    guard let desk, desk.notif("on") else { return [] }
    var out: [Item] = []

    if desk.notif("recurring") {
      let since = Clock.addDays(Clock.localDay, -42)
      let drafts = desk.openInvoices
        .filter { $0.schedule != nil && $0.status == "draft" && ($0.issued ?? "") >= since }
        .sorted { ($0.issued ?? "") > ($1.issued ?? "") }
        .prefix(6)
      for i in drafts {
        out.append(Item(id: "r-" + i.id, title: "\(i.id) is ready to review", body: "\(i.project) · drafted by its schedule",
                        when: Clock.short(i.issued ?? ""), icon: "repeat", tint: "sky", read: false, route: .invoice(i.id)))
      }
    }

    if let invites = desk.companies?.invites {
      for i in invites {
        out.append(Item(id: "i-" + i.id, title: "\(i.by) invited you to \(i.team)", body: "Joining is free",
                        when: "", icon: "user-plus", tint: "sky", read: false, route: .settings("companies")))
      }
    }

    if desk.notif("overdue"), let o = desk.overdue.first {
      let client = desk.clientName(o.clientId)
      out.append(Item(id: "n-overdue", title: "\(o.id) is \(desk.daysOverdue(o)) days late", body: client.isEmpty ? "No client" : client,
                      when: (o.due ?? "").isEmpty ? "today" : "due " + Clock.short(o.due ?? ""), icon: "clock-alert", tint: "coral",
                      read: false, route: .invoice(o.id)))
    } else if let paid = desk.liveInvoices.filter({ $0.paidAt != nil }).max(by: { ($0.paidAt ?? 0) < ($1.paidAt ?? 0) }) {
      out.append(Item(id: "n-paid-" + paid.id, title: "\(paid.id) was marked paid",
                      body: desk.money(paid.total, paid.currency) + " · " + desk.clientName(paid.clientId),
                      when: Clock.short(Clock.localDay(paid.paidAt ?? 0)), icon: "circle-check", tint: "sage", read: false, route: .invoice(paid.id)))
    }

    if desk.notif("unbilled"),
       let top = desk.activeProjects.filter({ $0.model == "hourly" && desk.unbilledMinutes($0) >= 30 })
        .max(by: { desk.unbilledMinutes($0) < desk.unbilledMinutes($1) }) {
      let mins = Int(desk.unbilledMinutes(top))
      out.append(Item(id: "n-unbilled-" + top.id, title: "\(top.name) has \(mins / 60)h \(String(format: "%02d", mins % 60))m unbilled",
                      body: desk.money(desk.unbilledValue(top)) + " · " + (desk.clientName(top.clientId).isEmpty ? "No client" : desk.clientName(top.clientId)),
                      when: "now", icon: "circle-dashed", tint: "butter", read: false, route: .project(top.id)))
    }

    if desk.notif("timer"), let clock = timer?.clock {
      let mins = max(0, Int(Date().timeIntervalSince(clock.anchor) / 60))
      out.append(Item(id: "n-timer", title: "The timer has been running \(mins / 60)h \(String(format: "%02d", mins % 60))m",
                      body: clock.project.isEmpty ? "No project" : clock.project, when: "now", icon: "timer", tint: "lavender",
                      read: false, app: .timesheet))
    }

    return out
      .filter { !cleared.contains($0.id) }
      .map { var n = $0; n.read = readIDs.contains(n.id); return n }
  }

  var fresh: [Item] { Array(items.filter { !$0.read }.prefix(50)) }
  var readList: [Item] {
    let keep = Int(desk?.state["notif"]?["keep"]?.double ?? 150)
    return Array(items.filter(\.read).prefix(keep))
  }

  /* the bell's dot: unread notices, unless the count is switched off */
  var unread: Int { (desk?.notif("badge") ?? true) ? fresh.count : 0 }

  func markRead(_ id: String) {
    readIDs.insert(id)
    save()
  }

  func markAllRead() {
    for n in items { readIDs.insert(n.id) }
    save()
  }

  /* Clear the record: the read notices go; a notice that comes back new
     shows again under its own id. */
  func clear() {
    for n in items where n.read { cleared.insert(n.id) }
    Vault.defaults.set(Array(cleared), forKey: Self.clearedKey)
  }

  private func save() {
    Vault.defaults.set(Array(readIDs), forKey: Self.readKey)
  }
}

/* The notification centre (NotificationCentre in involets-chrome.jsx): New
 * and Read, Mark all read, and each notice a row with its tinted tile, its
 * title (Medium while unread), what it is about and when, and the accent
 * dot; opening one opens its record and marks it read. */
struct NotificationCenterSheet: View {
  @Environment(Notifications.self) private var notes
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @State private var tab = "new"

  var body: some View {
    let list = tab == "new" ? notes.fresh : notes.readList
    VStack(alignment: .leading, spacing: 0) {
      Text("Notifications").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
        .padding(.top, 8).padding(.bottom, 14)
      HStack(spacing: 6) {
        tabButton("new", "New", notes.fresh.count)
        tabButton("read", "Read", nil)
        Spacer(minLength: 0)
        if tab == "new" && !notes.fresh.isEmpty {
          PaperButton("Mark all read", kind: .ghost, size: .sm) { withAnimation(.snappy) { notes.markAllRead() } }
        }
      }
      .frame(minHeight: 36)
      .padding(.bottom, 8)
      .overlay(alignment: .bottom) { Rule() }
      .padding(.bottom, 4)

      if list.isEmpty {
        VStack(spacing: 8) {
          RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
            .fill(TintTile.paper(tab == "new" ? "sage" : "cream"))
            .frame(width: 40, height: 40)
            .overlay { Icon(tab == "new" ? "check" : "inbox", size: 20).foregroundStyle(P.ink) }
            .rotationEffect(.degrees(-4))
          Text(tab == "new" ? "All caught up" : "Nothing read yet").font(Typo.bodyMedium).foregroundStyle(P.ink)
          Text(tab == "new" ? "Nothing is waiting on you." : "Notices you have opened will collect here.")
            .font(Typo.supporting).foregroundStyle(P.muted).multilineTextAlignment(.center).frame(maxWidth: 220)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 30).padding(.bottom, 26)
      } else {
        VStack(spacing: 0) {
          ForEach(list) { n in row(n) }
        }
      }
    }
    .padding(.horizontal, 22)
    .padding(.bottom, 22)
    .sensoryFeedback(.selection, trigger: tab)
  }

  private func tabButton(_ id: String, _ label: String, _ count: Int?) -> some View {
    let on = tab == id
    return Button { tab = id } label: {
      HStack(spacing: 6) {
        Text(label).font(Typo.sans(13, medium: on))
        if let count, count > 0 { Text("\(count)").font(Typo.sans(13)).monospacedDigit().foregroundStyle(on ? P.muted : P.faint) }
      }
      .foregroundStyle(on ? P.ink : P.muted)
      .padding(.horizontal, 10)
      .frame(height: 26)
      .background { if on { Capsule().fill(P.paper).elevation(.xs) } }
      .overlay { if on { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
      .frame(minHeight: Space.touch)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(on ? .isSelected : [])
  }

  private func row(_ n: Notifications.Item) -> some View {
    Button { open(n) } label: {
      HStack(alignment: .top, spacing: 10) {
        TintTile(icon: n.icon, tint: n.tint, size: 28, glyph: 15, edge: true)
        VStack(alignment: .leading, spacing: 2) {
          Text(n.title).font(Typo.sans(13, medium: !n.read)).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
          Text(n.when.isEmpty ? n.body : "\(n.body) · \(n.when)").font(Typo.supporting).foregroundStyle(P.muted)
            .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        if !n.read { Circle().fill(Color.black).frame(width: 6, height: 6).padding(.top, 6) }
      }
      .padding(.horizontal, 10).padding(.vertical, 8)
      .opacity(n.read ? 0.62 : 1)
      .contentShape(.rect)
    }
    .buttonStyle(NoticePress())
    .accessibilityElement(children: .combine)
    .accessibilityHint(n.read ? "" : "Unread")
  }

  private func open(_ n: Notifications.Item) {
    notes.markRead(n.id)
    overlay.dismissSheet()
    if let route = n.route { nav.show(route) } else if let app = n.app { nav.open(app) }
  }
}

/* the sunken wash while a notice is held */
private struct NoticePress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? P.sunken : .clear, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
  }
}
