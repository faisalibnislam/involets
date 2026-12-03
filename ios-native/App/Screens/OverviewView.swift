import SwiftUI

/* Overview: what Home used to carry under the timer, now an app of its own
 * (December 2026), drawn the system's way like the other apps: what needs
 * attention, the four figures that matter (tap them for Reports) and
 * today's entries (tap one to edit it). */
struct OverviewView: View {
  @Environment(TimerModel.self) private var timer
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav

  var body: some View {
    List {
      notices

      Section {
        Grid(horizontalSpacing: 16, verticalSpacing: 18) {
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
        .padding(.vertical, 6)
        .contentShape(.rect)
        .onTapGesture { nav.tab = .reports }
        .accessibilityAddTraits(.isButton)
        .accessibilityHint("Opens Reports")
      }

      Section("Today's time") {
        let rows = Array(timer.snapshot.entries.filter { $0.day == timer.today }.reversed())
        if rows.isEmpty {
          Text("Nothing tracked today yet.").foregroundStyle(.secondary)
        } else {
          ForEach(rows) { e in
            Button { timer.sheet = timer.draft(for: e) } label: { EntryLine(entry: e) }
              .buttonStyle(.plain)
          }
        }
      }
    }
    .listStyle(.insetGrouped)
    .navigationTitle("Overview")
    .refreshable { _ = await timer.refresh() }
  }

  @ViewBuilder private var notices: some View {
    if desk.readOnly || !desk.overdue.isEmpty || !desk.waitingDrafts.isEmpty {
      Section {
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
      .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
      .listRowBackground(Color.clear)
    }
  }

  private var paidThisMonth: Double {
    let cal = Calendar.current
    return desk.openInvoices.filter { inv in
      guard inv.status == "paid", let ms = inv.paidAt else { return false }
      return cal.isDate(Date(timeIntervalSince1970: ms / 1000), equalTo: Date(), toGranularity: .month)
    }.reduce(0) { $0 + $1.total }
  }
}
