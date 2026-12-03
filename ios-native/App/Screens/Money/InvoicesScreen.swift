import SwiftUI

/* Invoices, as the web's InvoicesScreen: the member picker in a company, the
 * search and New invoice, the status tabs (All, Drafts, Sent, Paid and, once a
 * client is archived, Archived) and the client filter, the overdue notice,
 * the three figures, then the rows in a white card, each with its ⋯ menu.
 * Overdue is not a tab: it is a sent invoice past its due date, under Sent. */
struct InvoicesScreen: View {
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay
  @Environment(\.phone) private var phone

  @State private var filter = "All"
  @State private var query = ""
  @State private var client = "all"

  var body: some View {
    let anyArchived = desk.clients.contains(where: \.isArchived)
    let archivedTab = filter == "Archived" && anyArchived
    let scoped = desk.liveInvoices.filter { desk.inScope($0) }
    let all = scoped.filter { archivedTab ? desk.invoiceArchived($0) : !desk.invoiceArchived($0) }
    let choices = desk.clients.filter { archivedTab ? $0.isArchived : !$0.isArchived }
      .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    let pick = client == "all" || client == "none" || choices.contains(where: { $0.id == client }) ? client : "all"
    let invs = all.filter { i in
      pick == "all" ? true : pick == "none" ? desk.client(i.clientId) == nil : i.clientId == pick
    }
    let shown = invs.filter(byFilter).filter(matches)
      .sorted { ($0.issued ?? "", $0.id) > ($1.issued ?? "", $1.id) }
    let overdue = invs.filter { desk.status($0) == "overdue" }
    let outstanding = invs.filter { ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }
    let paid = invs.filter { $0.status == "paid" }

    ScreenScroll {
      if phone {
        MoneyMemberPicker()
        HStack(spacing: 8) {
          SearchField(placeholder: "Find an invoice", text: $query)
          PaperButton("New invoice", icon: "plus", size: .sm) { newInvoice() }.disabled(desk.readOnly)
        }
      } else {
        ScreenHeader(title: "Invoices") {
          MoneyMemberPicker()
          SearchField(placeholder: "Find an invoice", text: $query).frame(width: 210)
          PaperButton("New invoice", icon: "plus", size: .sm) { newInvoice() }.disabled(desk.readOnly)
        }
      }
      FlowRow(spacing: 10) {
        Segmented(options: (["All", "Drafts", "Sent", "Paid"] + (anyArchived ? ["Archived"] : [])).map { ($0, $0) },
                  selection: $filter, small: true)
        PickerField(options: [("all", "All clients")] + choices.map { ($0.id, $0.name) } + (archivedTab ? [] : [("none", "No client")]),
                    selection: Binding(get: { pick }, set: { client = $0 }), height: 36, title: "Client")
          .frame(width: 190)
      }
      .padding(.top, -2)

      if !overdue.isEmpty {
        let oldest = overdue.sorted { ($0.due ?? "") < ($1.due ?? "") }.first
        Notice(tone: .warning,
               title: overdue.count == 1 ? "One invoice is overdue" : "\(overdue.count) invoices are overdue",
               text: oldest.map(overdueLine) ?? "One of your invoices has passed its due date.",
               action: "Open it") {
          if let o = oldest ?? invs.first { nav.push(.invoice(o.id), in: .invoices) }
        }
        .padding(.bottom, 4)
      }

      if !invs.isEmpty {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 14, alignment: .top), count: phone ? 2 : 3), spacing: 14) {
          FigureCard(label: "Outstanding", value: desk.money(outstanding), caption: "invoiced, awaiting payment")
          FigureCard(label: "Overdue", value: desk.money(overdue.reduce(0) { $0 + $1.total }),
                     caption: "\(overdue.count) " + (overdue.count == 1 ? "invoice past due" : "invoices past due"),
                     fill: P.coral, tone: overdue.isEmpty ? P.ink : P.redInk)
          FigureCard(label: "Paid this year", value: desk.money(paid.reduce(0) { $0 + $1.total }),
                     caption: "\(paid.count) " + (paid.count == 1 ? "invoice" : "invoices"), fill: P.sage)
        }
        .padding(.bottom, 8)
      }

      if shown.isEmpty {
        empty(invs: invs, all: all, pick: pick, choices: choices, archivedTab: archivedTab)
      } else {
        RowCard(items: shown) { inv in
          InvoiceRowView(invoice: inv) {
            overlay.showMenu(InvoiceMenu.items(inv, desk: desk, overlay: overlay), title: inv.id)
          }
        }
      }
    }
    .onAppear {
      client = InvoiceClientFilter.read(desk.space)
      #if DEBUG
      if let s = ProcessInfo.processInfo.environment["IV_SHEET"], s.hasPrefix("new-invoice") {
        NewInvoiceSheet.present(project: s.split(separator: ":").dropFirst().first.map(String.init), overlay: overlay)
      }
      #endif
    }
    .onChange(of: client) { _, v in InvoiceClientFilter.write(desk.space, v) }
    .onChange(of: desk.space) { _, s in client = InvoiceClientFilter.read(s) }
    .sensoryFeedback(.selection, trigger: client)
  }

  private func newInvoice() { NewInvoiceSheet.present(project: nil, overlay: overlay) }

  private func byFilter(_ i: InvoiceRow) -> Bool {
    switch filter {
    case "Drafts": i.status == "draft"
    case "Sent": ["sent", "overdue"].contains(i.status)
    case "Paid": i.status == "paid"
    default: true
    }
  }

  private func matches(_ i: InvoiceRow) -> Bool {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    guard !q.isEmpty else { return true }
    return [i.id, desk.clientName(i.clientId), i.project].joined(separator: " ").lowercased().contains(q)
  }

  private func overdueLine(_ i: InvoiceRow) -> String {
    let d = desk.daysOverdue(i)
    let who = desk.clientName(i.clientId)
    return i.id + (who.isEmpty ? "" : " for " + who) + " passed its due date" + (d > 0 ? " \(d) \(d == 1 ? "day" : "days") ago" : "") + "."
  }

  @ViewBuilder
  private func empty(invs: [InvoiceRow], all: [InvoiceRow], pick: String, choices: [ClientRow], archivedTab: Bool) -> some View {
    if invs.isEmpty && (pick != "all" || archivedTab) && all.count + (archivedTab ? 1 : 0) > 0 {
      let name = pick == "none" ? "projects without a client" : (choices.first { $0.id == pick }?.name ?? "this client")
      VStack(spacing: 0) {
        EmptyState(icon: "file-text", title: archivedTab && all.isEmpty ? "No archived invoices" : "No invoices for " + name, text: "")
        if pick != "all" {
          PaperButton("Show all clients", kind: .secondary) { client = "all" }.padding(.top, -36).padding(.bottom, 40)
        }
      }
    } else if invs.isEmpty && !desk.liveInvoices.isEmpty && desk.scoped {
      EmptyState(icon: "file-text",
                 title: desk.member == desk.me?.id ? "You have no invoices here yet" : "No invoices for " + desk.memberName,
                 text: "Everybody in " + (desk.team?.name ?? "the company") + " is under All members.",
                 action: "Show all members") { Members.shared.set("*", for: desk.space) }
    } else if invs.isEmpty {
      EmptyState(icon: "file-text", title: "No invoices yet", text: "Your desk is suspiciously clean.",
                 action: "Create your first invoice") { newInvoice() }
    } else if filter == "Sent" {
      EmptyState(icon: "circle-check", title: "Nothing to chase", text: "Everyone has paid.")
    } else {
      EmptyState(icon: "file-text", title: "Nothing here", text: "Bill a project and the invoice will show up in this list.",
                 action: "New invoice") { newInvoice() }
    }
  }
}
