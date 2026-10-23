import SwiftUI

/* The home screen's widgets. The timer and today's figures come from the
 * timer's own answer (the Client, shared with the lock screen and the home
 * screen widget); the money comes from the desk's records. */
struct WidgetView: View {
  var kind: WidgetKind

  var body: some View {
    switch kind {
    case .timer: TimerCard()
    case .today: TodayCard()
    case .unbilled: UnbilledCard()
    case .outstanding: OutstandingCard()
    case .week: WeekCard()
    }
  }
}

private struct Tile<Content: View>: View {
  var fill: Color = Paper.raised
  @ViewBuilder var content: () -> Content
  var body: some View {
    VStack(alignment: .leading, spacing: 6) { content() }
      .padding(.horizontal, 18).padding(.vertical, 16)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(fill).shadow(color: .black.opacity(0.10), radius: 9, y: 6))
  }
}

struct TimerCard: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var nav: Nav

  var body: some View {
    TimelineView(.periodic(from: .now, by: 1)) { ctx in
      VStack(spacing: 0) {
        HStack(alignment: .center, spacing: 12) {
          VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
              Circle().fill(model.isRunning ? Color(hex: 0x1DBF73) : Paper.grey2).frame(width: 8, height: 8)
              Text(model.isRunning ? "Timer" : "Not running").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            }
            Text(clock(ctx.date)).font(Face.figure(52)).monospacedDigit().foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.6)
            Text(line).font(Face.sans(15)).foregroundStyle(Paper.secondary).lineLimit(1)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          Button {
            guard Home.tapAllowed else { return }
            if model.isRunning { model.stop() } else { model.sheet = model.newDraft() }
          } label: {
            Glyph(name: model.isRunning ? "square" : "play", size: 20)
              .frame(width: 64, height: 64)
              .background(Circle().fill(Paper.raised))
              .overlay(Circle().strokeBorder(Paper.accent, lineWidth: 2))
              .contentShape(Circle())
          }
          .buttonStyle(Press())
          .disabled(!model.isRunning && model.snapshot.trackable.isEmpty)
          .accessibilityLabel(model.isRunning ? "Stop the timer" : "Start a timer")
        }
        Hairline().padding(.top, 16)
        HStack {
          Button { if Home.tapAllowed { model.sheet = model.newDraft() } } label: {
            HStack(spacing: 8) { Glyph(name: "plus", size: 18); Text("Add time").font(Face.sans(16)) }.frame(height: 48)
          }
          .buttonStyle(Press())
          .disabled(model.snapshot.trackable.isEmpty)
          Spacer()
          Button { nav.open(.time) } label: {
            HStack(spacing: 8) { Glyph(name: "clock", size: 18); Text("Timesheet").font(Face.sans(16)) }.frame(height: 48)
          }
          .buttonStyle(Press())
        }
        .foregroundStyle(Paper.title)
      }
      .padding(.horizontal, 20).padding(.top, 18).padding(.bottom, 4)
      .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.10), radius: 12, y: 8))
    }
  }

  private func clock(_ now: Date) -> String {
    guard let c = model.clock else { return "0:00" }
    let m = max(0, Int(now.timeIntervalSince(c.anchor) / 60))
    return hhmm(m)
  }

  private var line: String {
    if let c = model.clock { return c.client.isEmpty ? c.project : c.project + " · " + c.client }
    if let e = model.snapshot.latest, let p = model.snapshot.project(e.project) { return "Last: " + p.name }
    return "Start one, or add the time you worked."
  }
}

struct TodayCard: View {
  @EnvironmentObject var model: AppModel
  var body: some View {
    TimelineView(.periodic(from: .now, by: 30)) { ctx in
      Tile {
        Text("Today").font(Face.sans(15)).foregroundStyle(Paper.title)
        Text(duration(Double(today(ctx.date)))).font(Face.figure(30)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.6)
        Text(count).font(Face.sans(13)).foregroundStyle(Paper.muted)
      }
    }
  }
  private func today(_ now: Date) -> Int {
    guard let d = model.snapshot.week.first(where: { $0.day == model.today }) else { return 0 }
    return model.total(d, at: now)
  }
  private var count: String {
    let n = model.snapshot.entries.filter { $0.day == model.today }.count
    return n == 0 ? "Nothing yet" : "\(n) \(n == 1 ? "entry" : "entries")"
  }
}

struct UnbilledCard: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var body: some View {
    Button { nav.open(.projects) } label: {
      Tile(fill: Paper.butter) {
        Text("Unbilled").font(Face.sans(15)).foregroundStyle(Paper.title)
        Text(desk.money(desk.unbilledTotal)).font(Face.figure(30)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.5)
        Text(desk.unbilledProjects == 0 ? "All billed" : "\(desk.unbilledProjects) \(desk.unbilledProjects == 1 ? "project" : "projects")")
          .font(Face.sans(13)).foregroundStyle(Paper.secondary)
      }
    }
    .buttonStyle(Press())
  }
}

struct OutstandingCard: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var body: some View {
    Button { nav.open(.invoices) } label: {
      Tile {
        Text("Outstanding").font(Face.sans(15)).foregroundStyle(Paper.title)
        Text(desk.money(desk.outstanding)).font(Face.figure(30)).foregroundStyle(Paper.title).lineLimit(1).minimumScaleFactor(0.5)
        let n = desk.overdue.count
        Text(n > 0 ? "\(n) overdue" : "Nothing overdue").font(Face.sans(13)).foregroundStyle(n > 0 ? Paper.coral : Paper.muted)
      }
    }
    .buttonStyle(Press())
  }
}

struct WeekCard: View {
  @EnvironmentObject var model: AppModel
  @EnvironmentObject var nav: Nav
  var body: some View {
    Button { nav.open(.time) } label: {
      Tile {
        HStack {
          Text("This week").font(Face.sans(15)).foregroundStyle(Paper.title)
          Spacer()
          Text(duration(Double(model.snapshot.week.reduce(0) { $0 + $1.minutes }))).font(Face.figure(18)).foregroundStyle(Paper.title)
        }
        let top = max(60, model.snapshot.week.map(\.minutes).max() ?? 60)
        HStack(alignment: .bottom, spacing: 8) {
          ForEach(model.snapshot.week) { d in
            VStack(spacing: 6) {
              RoundedRectangle(cornerRadius: 5, style: .continuous)
                .fill(d.day == model.today ? Paper.title : Paper.accent)
                .frame(height: max(4, CGFloat(d.minutes) / CGFloat(top) * 64))
              Text(Clock.text(d.day, "EEEEE")).font(Face.sans(12)).foregroundStyle(Paper.muted)
            }
            .frame(maxWidth: .infinity)
          }
        }
        .frame(height: 86, alignment: .bottom)
      }
    }
    .buttonStyle(Press())
  }
}

/* What the bell holds: what the desk would raise as a notice. Overdue
   invoices, recurring drafts waiting, and replies from support. */
enum Notices {
  struct Item: Identifiable {
    var id: String
    var icon: String
    var title: String
    var text: String
    var open: () -> Void
  }

  @MainActor static func count(_ desk: Desk) -> Int { desk.overdue.count + desk.waitingDrafts.count + Support.shared.unread }

  @MainActor
  static func items(_ desk: Desk, _ nav: Nav) -> [Item] {
    var out: [Item] = []
    for i in desk.overdue {
      let d = desk.daysOverdue(i)
      out.append(Item(id: "o" + i.id, icon: "triangle-alert", title: i.id + " is overdue",
                      text: "\(desk.clientName(i.clientId).isEmpty ? i.project : desk.clientName(i.clientId)) · \(desk.money(i.total, i.currency)) · \(d) \(d == 1 ? "day" : "days") late",
                      open: { nav.open(.invoices, .invoice(i.id)) }))
    }
    for i in desk.waitingDrafts {
      out.append(Item(id: "r" + i.id, icon: "repeat", title: "A recurring draft is waiting",
                      text: i.id + " for " + (desk.clientName(i.clientId).isEmpty ? i.project : desk.clientName(i.clientId)),
                      open: { nav.open(.invoices, .invoice(i.id)) }))
    }
    for t in Support.shared.tickets where t.unread {
      out.append(Item(id: "s" + t.id, icon: "mail", title: "Involets replied", text: t.subject, open: { nav.open(.support, .ticket(t.id)) }))
    }
    return out
  }
}

struct BellSheet: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @ObservedObject private var support = Support.shared
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: "Notifications", onCancel: { dismiss() }, onDone: nil)
      ScrollView {
        let items = Notices.items(desk, nav)
        if items.isEmpty {
          EmptyNote(icon: "bell", title: "Nothing new", text: "Overdue invoices, recurring drafts and replies from us show up here.")
        } else {
          ListCard {
            ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
              if i > 0 { Hairline() }
              Button { dismiss(); item.open() } label: {
                HStack(alignment: .top, spacing: 12) {
                  Glyph(name: item.icon, size: 18).frame(width: 34, height: 34).background(Circle().fill(Paper.sunken))
                  VStack(alignment: .leading, spacing: 2) {
                    Text(item.title).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
                    Text(item.text).font(Face.sans(13)).foregroundStyle(Paper.muted).multilineTextAlignment(.leading)
                  }
                  Spacer(minLength: 0)
                }
                .padding(.vertical, 12).contentShape(Rectangle())
              }
              .buttonStyle(Press())
            }
          }
          .padding(16)
        }
      }
    }
    .background(Paper.page)
    .presentationDetents([.medium, .large])
    .paperSheet()
    .task { await support.load() }
  }
}
