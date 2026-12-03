import SwiftUI

/* The design system's KpiCard: a label with its icon (and the week's trend on
 * the right), the figure, a caption; on white or a tint paper, a button when
 * it leads somewhere. */
struct KpiTile<Value: View>: View {
  var label: String
  var icon: String?
  var fill: Color = P.paper
  var caption: String?
  var trend: (up: Bool, label: String)?
  var action: (() -> Void)?
  @ViewBuilder var value: Value

  var body: some View {
    let card = VStack(alignment: .leading, spacing: 3) {
      HStack(spacing: 7) {
        if let icon { Icon(icon, size: 14).opacity(0.55) }
        Text(label).font(Typo.label).foregroundStyle(fill == P.paper ? P.muted : P.secondary).lineLimit(1)
        Spacer(minLength: 4)
        if let trend {
          HStack(spacing: 3) {
            Icon(trend.up ? "trending-up" : "trending-down", size: 13)
            Text(trend.label).lineLimit(1)
          }
          .font(Typo.supportingMedium)
          .foregroundStyle(trend.up ? Color(hex: 0x0E7A47) : P.muted)
        }
      }
      .padding(.bottom, 7)
      value.frame(minHeight: 40, alignment: .leading)
      if let caption {
        Text(caption).font(Typo.supporting).foregroundStyle(fill == P.paper ? P.muted : P.secondary).lineLimit(2)
      }
    }
    .frame(maxWidth: .infinity, alignment: .topLeading)
    .padding(16)
    .paper(Radius.lg, fill: fill, elevation: .sm, edge: fill == P.paper ? nil : Color.black.opacity(0.05))
    .accessibilityElement(children: .combine)
    if let action {
      Button(action: action) { card }.buttonStyle(PressScale(scale: 0.98))
    } else {
      card
    }
  }
}

/* A step's number in its chip: sage with a tick when done, the one blue when
   it is the next one, sunken otherwise. */
struct StepChip: View {
  var n: Int
  var done: Bool
  var current: Bool
  var size: CGFloat = 28

  var body: some View {
    Circle()
      .fill(done ? P.sage : (current ? P.accentSurface : P.sunken))
      .overlay(Circle().strokeBorder(done ? Color(hex: 0x9FE5C2) : (current ? P.blue : P.hairline), lineWidth: 1))
      .overlay {
        if done { Icon("check", size: size > 24 ? 14 : 12).foregroundStyle(P.ink) }
        else { Text("\(n)").font(Typo.sans(size > 24 ? 12 : 11, medium: true)).monospacedDigit().foregroundStyle(current ? P.ink : P.muted) }
      }
      .frame(width: size, height: size)
      .elevation(current ? .xs : .buttonSm)
      .accessibilityHidden(true)
  }
}

/* The full checklist, for a desk with nothing on it at all. */
struct SetupSteps: View {
  var steps: [OverviewScreen.Step]
  var next: OverviewScreen.Step?

  var body: some View {
    VStack(spacing: 0) {
      ForEach(Array(steps.enumerated()), id: \.element.id) { n, s in
        let current = next?.id == s.id
        let last = n == steps.count - 1
        HStack(alignment: .top, spacing: 14) {
          VStack(spacing: 0) {
            StepChip(n: n + 1, done: s.done, current: current)
            if !last { Rectangle().fill(P.hairline).frame(width: 1).frame(minHeight: 16, maxHeight: .infinity) }
          }
          VStack(alignment: .leading, spacing: 1) {
            Text(s.title).font(Typo.sans(15, medium: true)).foregroundStyle(s.done ? P.secondary : P.ink)
            Text(s.done ? s.doneBody : s.body).font(Typo.supporting).foregroundStyle(P.muted)
              .fixedSize(horizontal: false, vertical: true)
          }
          .padding(.top, 3).padding(.bottom, last ? 0 : 22)
          .frame(maxWidth: .infinity, alignment: .leading)
          Group {
            if s.done { Text("Done").eyebrow().foregroundStyle(Color(hex: 0x0E7A47)) }
            else if current { PaperButton(s.label, size: .sm, action: s.action) }
          }
          .frame(minHeight: 28)
        }
        .accessibilityElement(children: .combine)
      }
    }
  }
}

/* The same three steps once the desk has something on it: one quiet card
   above the dashboard, gone for good when the third is done. On a phone the
   steps are a list and the next action spans the card. */
struct SetupStrip: View {
  var steps: [OverviewScreen.Step]
  var next: OverviewScreen.Step
  var done: Int
  @Environment(\.phone) private var phone

  var body: some View {
    Card(padding: 16) {
      if phone {
        Text("Getting started · \(done) of 3 done").eyebrow()
        VStack(alignment: .leading, spacing: 10) {
          ForEach(Array(steps.enumerated()), id: \.element.id) { n, s in
            HStack(spacing: 10) {
              StepChip(n: n + 1, done: s.done, current: next.id == s.id, size: 24)
              Text(s.title).font(Typo.sans(15)).foregroundStyle(s.done ? P.muted : P.ink).strikethrough(s.done)
            }
          }
        }
        .padding(.top, 12).padding(.bottom, 14)
        PaperButton(next.label, fill: true, action: next.action)
      } else {
        HStack(spacing: 20) {
          VStack(alignment: .leading, spacing: 2) {
            Text("Getting started").eyebrow()
            Text("\(done) of 3 done").font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink)
          }
          FlowRow(spacing: 18) {
            ForEach(Array(steps.enumerated()), id: \.element.id) { n, s in
              HStack(spacing: 8) {
                StepChip(n: n + 1, done: s.done, current: next.id == s.id, size: 22)
                Text(s.title).font(Typo.supporting).foregroundStyle(s.done ? P.muted : P.secondary).strikethrough(s.done)
              }
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          PaperButton(next.label, size: .sm, action: next.action)
        }
      }
    }
  }
}

/* A project as a small folder card: the tab in its colour, the name and the
   client, and what is waiting to be billed. */
struct ProjectMiniCard: View {
  var project: ProjectRow
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(TimerModel.self) private var timer

  var body: some View {
    let tint = Tint.of(project.tint)
    let billing = desk.billing(project)
    let running = timer.clock != nil && desk.liveEntries.contains { $0.running && $0.projectId == project.id }
    Button { nav.show(.project(project.id)) } label: {
      VStack(alignment: .leading, spacing: 0) {
        /* the folder's tab */
        UnevenRoundedRectangle(topLeadingRadius: 10, topTrailingRadius: 10, style: .continuous)
          .fill(tint.paper)
          .overlay(UnevenRoundedRectangle(topLeadingRadius: 10, topTrailingRadius: 10, style: .continuous)
            .strokeBorder(tint.edge, lineWidth: 1).mask(Rectangle().padding(.bottom, -1)))
          .frame(width: 92, height: 12)
          .padding(.leading, 14)
        VStack(alignment: .leading, spacing: 0) {
          HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 2) {
              Text(project.name).font(Typo.display(17)).foregroundStyle(P.ink).lineLimit(1)
              Text(desk.clientName(project.clientId).isEmpty ? "No client" : desk.clientName(project.clientId))
                .font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1)
            }
            Spacer(minLength: 6)
            if running { StatusBadge(.running) }
          }
          Spacer(minLength: 18)
          HStack(alignment: .lastTextBaseline) {
            VStack(alignment: .leading, spacing: 2) {
              Text(project.model == "recurring" ? "Billed" : "Unbilled").font(Typo.label).foregroundStyle(P.secondary)
              MoneyText(desk.money(project.model == "recurring" ? desk.billedValue(project) : desk.unbilledValue(project)), size: 20)
            }
            Spacer()
            Text(billing.label).font(Typo.label).foregroundStyle(P.secondary)
              .padding(.horizontal, 9).frame(height: 22)
              .background(Color.white.opacity(0.7), in: Capsule())
          }
        }
        .padding(16)
        .frame(maxWidth: .infinity, minHeight: 132, alignment: .topLeading)
        .background(tint.paper, in: .rect(cornerRadius: Radius.lg, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(tint.edge, lineWidth: 1))
        .elevation(.sm)
      }
      .contentShape(.rect)
    }
    .buttonStyle(PressScale(scale: 0.98))
    .accessibilityElement(children: .combine)
    .accessibilityHint("Opens the project")
  }
}

/* What happened lately, built from what the desk knows: the time tracked
   and what happened to the invoices, by day, the last fortnight, ten lines
   at most (the web's activity, involets-screens.jsx). */
enum ActivityFeed {
  struct Item: Identifiable {
    let id = UUID()
    var kind: String
    var text: String
    var detail: String
    var amount: String?
    var time: String
  }
  struct Group: Identifiable {
    var id: String { day }
    var day: String
    var label: String
    var items: [Item]
  }

  static func groups(desk: DeskStore, today: String) -> [Group] {
    var bucket: [String: [Item]] = [:]
    func put(_ day: String, _ item: Item) { if !day.isEmpty { bucket[day, default: []].append(item) } }
    for e in desk.liveEntries {
      let name = desk.project(e.projectId)?.name ?? "a project"
      put(e.date, e.running
          ? Item(kind: "timer", text: "Tracking " + (e.description.isEmpty ? name : e.description), detail: name, time: e.startTime)
          : Item(kind: "time", text: "Added " + DeskStore.durationText(e.mins).replacingOccurrences(of: "h 0", with: "h ") + " to " + name,
                 detail: e.description, time: e.startTime))
    }
    for inv in desk.liveInvoices {
      let who = desk.clientName(inv.clientId)
      let amount = desk.money(inv.total, inv.currency)
      if let paid = inv.paidAt { put(Clock.localDay(paid), Item(kind: "paid", text: inv.id + " was paid", detail: who, amount: amount, time: "")) }
      if inv.status == "draft" { continue }
      let overdue = desk.status(inv) == "overdue"
      put(inv.issued ?? "", Item(kind: overdue ? "overdue" : "invoice", text: inv.id + (overdue ? " became overdue" : " was sent"),
                                 detail: who, amount: amount, time: ""))
    }
    let cutoff = Clock.shift(today, days: -14)
    let yesterday = Clock.shift(today, days: -1)
    var left = 10
    var out: [Group] = []
    for day in bucket.keys.filter({ $0 >= cutoff && $0 <= today }).sorted(by: >) {
      guard left > 0 else { break }
      let items = bucket[day]!.sorted { $0.time > $1.time }.prefix(left)
      left -= items.count
      out.append(Group(day: day, label: day == today ? "Today" : (day == yesterday ? "Yesterday" : Clock.short(day)), items: Array(items)))
    }
    return out
  }
}

/* The design system's ActivityList in its card. */
struct ActivityCard: View {
  var groups: [ActivityFeed.Group]

  private func look(_ kind: String) -> (icon: String, fill: Color) {
    switch kind {
    case "timer": return ("clock", Tint.of("lavender").paper)
    case "invoice": return ("file-text", Tint.of("sky").paper)
    case "paid": return ("check", Tint.of("sage").paper)
    case "sent": return ("send", Tint.of("sky").paper)
    case "overdue": return ("clock-alert", P.coral)
    default: return ("plus", Tint.of("lavender").paper)
    }
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(groups.enumerated()), id: \.element.id) { gi, g in
        VStack(alignment: .leading, spacing: 0) {
          Text(g.label).eyebrow().padding(.horizontal, 10).padding(.bottom, 10)
          ForEach(g.items) { it in
            let k = look(it.kind)
            HStack(alignment: .top, spacing: 12) {
              RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).fill(k.fill)
                .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(Color.black.opacity(0.06), lineWidth: 1))
                .overlay { Icon(k.icon, size: 14).foregroundStyle(P.ink) }
                .frame(width: 28, height: 28)
                .padding(.top, 1)
              (Text(it.text).foregroundStyle(P.ink)
               + Text(it.detail.isEmpty ? "" : " · " + it.detail).foregroundStyle(P.muted))
                .font(Typo.sans(14)).lineSpacing(3).lineLimit(2)
                .frame(maxWidth: .infinity, alignment: .leading)
              if let amount = it.amount {
                Text(amount).font(Typo.sans(14, medium: true)).monospacedDigit().foregroundStyle(P.ink)
              }
              if !it.time.isEmpty {
                Text(it.time).font(Typo.sans(11)).monospacedDigit().foregroundStyle(P.muted)
              }
            }
            .padding(.horizontal, 10).padding(.vertical, 9)
            .accessibilityElement(children: .combine)
          }
        }
        .padding(.bottom, gi == groups.count - 1 ? 0 : 22)
      }
    }
    .padding(.horizontal, 8).padding(.vertical, 14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .paper(Radius.lg, elevation: .sm)
  }
}
