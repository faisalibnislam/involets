import SwiftUI

/* New invoice, as the web's CreateInvoiceScreen, in a tall bottom sheet:
 * Cancel, Save as draft and Review invoice; the project and its client with
 * the rate; the unbilled time to bill (hourly) or the amount (fixed price and
 * recurring); the invoice's number, dates, currency and tax; the contact
 * person in a company; then "This invoice" with its lines and sums, and what
 * happens next. Reviewing makes the draft and opens it; saving it as a draft
 * goes back to the list.
 *
 * Other screens open it with NewInvoiceSheet.present(project:overlay:). */
struct NewInvoiceSheet: View {
  var projectID: String?

  /* the one way in, from anywhere: a project's page passes its id */
  @MainActor
  static func present(project: String?, overlay: Overlay) {
    overlay.present { NewInvoiceSheet(projectID: project) }
  }

  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay
  @Environment(\.phone) private var phone

  @State private var project = ""
  @State private var chosen: Set<String> = []
  @State private var amount = ""
  @State private var number = ""
  @State private var issued = Date()
  @State private var due = Date()
  @State private var currency = "USD"
  @State private var taxed = true
  @State private var detail = true
  @State private var note = ""
  @State private var contact = ""
  @State private var ready = false

  private var billable: [ProjectRow] { desk.activeProjects.filter { desk.inScope($0) || !desk.scoped } }

  var body: some View {
    let p = desk.project(project)
    let spec = p.map(makeSpec)
    let sums = spec.map { desk.draft($0) }
    let subtotal = sums?.subtotal ?? 0
    let remaining = p.map { $0.model == "fixed" ? max(0, $0.price - $0.billed) : 0 } ?? 0
    let over = p?.model == "fixed" && Money.parse(amount) > remaining + 0.005
    let blocked = subtotal <= 0 || over || desk.readOnly

    VStack(alignment: .leading, spacing: 0) {
      VStack(alignment: .leading, spacing: 12) {
        Text("New invoice").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink)
        if !billable.isEmpty {
          FlowRow(spacing: 8) {
            PaperButton("Cancel", kind: .ghost, size: .sm) { overlay.dismissSheet() }
            PaperButton("Save as draft", kind: .secondary, size: .sm) { saveDraft() }.disabled(blocked)
            PaperButton("Review invoice", icon: "receipt-text", size: .sm) { review() }.disabled(blocked)
          }
        }
      }
      .padding(.horizontal, 22).padding(.top, 8).padding(.bottom, 16)

      VStack(alignment: .leading, spacing: 16) {
        if billable.isEmpty {
          EmptyState(icon: "folder-plus", title: "Nothing to invoice yet",
                     text: "An invoice bills a project. Start one, track time against it, and it turns up here ready to bill.")
          PaperButton("Cancel", kind: .secondary, fill: true) { overlay.dismissSheet() }
        } else if let p {
          projectCard(p)
          if p.model == "hourly" { timeCard(p) } else { amountCard(p, remaining: remaining, over: over) }
          invoiceCard()
          if desk.inCompany, !desk.people.isEmpty { contactCard() }
          summaryCard(sums, blocked: blocked)
          if p.model == "hourly" {
            Notice(tone: .info, title: "What happens next",
                   text: "The selected entries count as billed as soon as the invoice is made, as a draft or not. Roll the invoice back to unbill them. Unselected time stays unbilled.")
          } else if p.model == "fixed" {
            Notice(tone: .info, title: "Partial billing",
                   text: "Billing " + desk.money(Money.parse(amount)) + " leaves " + desk.money(max(0, remaining - Money.parse(amount))) + " on the project.")
          } else {
            Notice(tone: .info, title: "Recurring project",
                   text: "Its invoices are drafted on schedule. This one is made now, beside them, for the amount you set.")
          }
        }
      }
      .padding(16)
      .padding(.bottom, 24)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(P.page)
    }
    .onAppear(perform: seed)
    .onChange(of: project) { _, _ in pickDefaults() }
  }

  // MARK: the cards

  private func projectCard(_ p: ProjectRow) -> some View {
    Card(padding: 20) {
      VStack(alignment: .leading, spacing: 16) {
        PickerField(label: "Project",
                    options: billable.map { b in (b.id, b.name + (desk.clientName(b.clientId).isEmpty ? "" : " · " + desk.clientName(b.clientId))) },
                    selection: $project, title: "Project")
        VStack(alignment: .leading, spacing: 6) {
          Text("Client").font(Typo.supportingMedium).foregroundStyle(P.secondary)
          Text(desk.clientName(p.clientId).isEmpty ? "No client" : desk.clientName(p.clientId))
            .font(Typo.input).foregroundStyle(P.secondary)
            .padding(.horizontal, 14).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
            .background(P.grey1, in: Capsule())
            .overlay(Capsule().strokeBorder(P.hairline, lineWidth: 1))
        }
      }
      HStack(spacing: 10) {
        Text(rateBadge(p)).font(Typo.label).foregroundStyle(P.ink)
          .padding(.horizontal, 9).frame(height: 22)
          .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
        Text(p.model == "hourly" ? "Choose the unbilled time to invoice." : "Enter how much of the project value to bill now.")
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
      .padding(.top, 14)
    }
  }

  private func rateBadge(_ p: ProjectRow) -> String {
    switch p.model {
    case "hourly": desk.business.currency + Money.plain(p.rate) + "/hour"
    case "recurring": "Recurring " + desk.business.currency + Money.plain(p.price)
    default: "Fixed " + desk.business.currency + Money.plain(p.price)
    }
  }

  private func timeCard(_ p: ProjectRow) -> some View {
    let time = desk.unbilledEntries(p)
    let count = time.filter { chosen.contains($0.id) }.count
    return Card(padding: 20) {
      HStack(alignment: .firstTextBaseline) {
        CardTitle("Unbilled time")
        Spacer(minLength: 8)
        Text("\(count) of \(time.count) selected").font(Typo.supporting).foregroundStyle(P.muted)
        if !time.isEmpty {
          PaperButton(count == time.count ? "Clear all" : "Select all", kind: .ghost, size: .sm) {
            chosen = count == time.count ? [] : Set(time.map(\.id))
          }
        }
      }
      .padding(.bottom, 10)
      if time.isEmpty {
        EmptyState(icon: "circle-check", title: "Everything is billed", text: "There is no unbilled time on this project.")
          .padding(.vertical, -28)
      } else {
        ForEach(time) { e in
          let on = Binding(get: { chosen.contains(e.id) }, set: { v in if v { chosen.insert(e.id) } else { chosen.remove(e.id) } })
          HStack(alignment: .center, spacing: 12) {
            Checkbox(isOn: on)
            RoundedRectangle(cornerRadius: 3, style: .continuous).fill(Tint.of(p.tint).edge).frame(width: 4, height: 30)
            VStack(alignment: .leading, spacing: 2) {
              Text(e.description.isEmpty ? p.name : e.description).font(Typo.body).foregroundStyle(P.ink).lineLimit(2)
              Text(Clock.short(e.date)).font(Typo.supporting).foregroundStyle(P.secondary)
            }
            Spacer(minLength: 6)
            VStack(alignment: .trailing, spacing: 2) {
              Text(hhmm(e.mins)).font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink)
              Text(desk.money(e.minutes / 60 * p.rate)).font(Typo.supporting).monospacedDigit().foregroundStyle(P.secondary)
            }
          }
          .contentShape(.rect)
          .onTapGesture { on.wrappedValue.toggle() }
          .accessibilityElement(children: .combine)
          .accessibilityAddTraits(.isButton)
          .accessibilityValue(on.wrappedValue ? "Selected" : "Not selected")
          if e.id != time.last?.id { Rule() }
        }
      }
    }
    .sensoryFeedback(.selection, trigger: chosen)
  }

  private func amountCard(_ p: ProjectRow, remaining: Double, over: Bool) -> some View {
    Card(padding: 20) {
      CardTitle("Amount to bill").padding(.bottom, 6)
      if p.model == "fixed" {
        Text(desk.money(p.billed) + " of " + desk.money(p.price) + " is already billed.")
          .font(Typo.body).foregroundStyle(P.secondary).padding(.bottom, 18)
      } else {
        Text(desk.money(p.price) + " each period.").font(Typo.body).foregroundStyle(P.secondary).padding(.bottom, 18)
      }
      PillField(placeholder: "0.00", text: $amount, icon: desk.business.currency == "$" ? "dollar-sign" : nil, keyboard: .decimalPad, height: 52)
      if over {
        Text("More than the remaining value").font(Typo.supporting).foregroundStyle(P.redInk).padding(.top, 6)
      }
      if p.model == "fixed" {
        HStack(spacing: 8) {
          PaperButton("Bill the rest", kind: .secondary, size: .sm) { amount = String(format: "%.2f", remaining) }
          PaperButton("Half", kind: .secondary, size: .sm) { amount = String(format: "%.2f", remaining / 2) }
        }
        .padding(.top, 12)
      }
    }
  }

  private func invoiceCard() -> some View {
    let biz = desk.business
    return Card(padding: 20) {
      CardTitle("Invoice").padding(.bottom, 14)
      VStack(alignment: .leading, spacing: 16) {
        PillField("Invoice number", placeholder: "INV-0001", text: $number)
          .textInputAutocapitalization(.characters).autocorrectionDisabled()
        /* the web's auto-fit grid: side by side where there is room, one a
           row on a phone */
        let pair = phone ? AnyLayout(VStackLayout(alignment: .leading, spacing: 16)) : AnyLayout(HStackLayout(alignment: .top, spacing: 12))
        pair {
          DateField(label: "Issue date", date: $issued)
          DateField(label: "Due date", date: $due)
        }
        pair {
          PickerField(label: "Currency", options: currencies.map { ($0, $0) }, selection: $currency, title: "Currency")
          VStack(alignment: .leading, spacing: 6) {
            Text(biz.taxLabel + " rate").font(Typo.supportingMedium).foregroundStyle(P.secondary)
            Text(Money.plain(biz.taxRate) + "%").font(Typo.input).foregroundStyle(P.secondary)
              .padding(.horizontal, 14).frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
              .background(P.grey1, in: Capsule())
              .overlay(Capsule().strokeBorder(P.hairline, lineWidth: 1))
          }
        }
        VStack(alignment: .leading, spacing: 0) {
          Checkbox(label: "Add " + biz.taxLabel + " at " + Money.plain(biz.taxRate) + "%", isOn: $taxed)
          if desk.project(project)?.model == "hourly" {
            Checkbox(label: "Show time entry detail on the invoice", isOn: $detail)
            Text("Lists dates and descriptions under the line item").font(Typo.supporting).foregroundStyle(P.muted)
              .padding(.leading, 30).padding(.top, -8)
          }
        }
      }
      Rule().padding(.vertical, 20)
      PaperTextArea(label: "Note to the client", placeholder: "Optional. Appears above the payment details", text: $note)
    }
  }

  private func contactCard() -> some View {
    Card(padding: 20) {
      CardTitle("Contact person").padding(.bottom, 4)
      Text("Who the client asks about this invoice. Anyone in " + (desk.team?.name ?? "the company") + "; the project\u{2019}s owner unless you pick someone else.")
        .font(Typo.body).foregroundStyle(P.secondary).padding(.bottom, 14)
      ContactPicker(contact: desk.person(contact).map { InvoiceContact(id: $0.id, name: $0.name, title: $0.title, email: $0.email, phone: $0.phone) }) {
        contact = $0.id
      }
    }
  }

  private func summaryCard(_ sums: (lines: [InvoiceRow.Line], subtotal: Double, tax: Double, total: Double)?, blocked: Bool) -> some View {
    let code = currency
    return Card(padding: 20) {
      CardLabel("This invoice").padding(.bottom, 14)
      ForEach(Array((sums?.lines ?? []).enumerated()), id: \.offset) { _, l in
        VStack(alignment: .leading, spacing: 2) {
          Text(l.description).font(Typo.sans(13)).foregroundStyle(P.ink)
          Text(l.detail).font(Typo.supporting).foregroundStyle(P.muted)
          HStack(alignment: .firstTextBaseline) {
            Text(l.quantity.map { $0 + "h × " + Money.text(l.rate ?? 0, code) } ?? "Fixed amount")
              .font(Typo.supporting).monospacedDigit().foregroundStyle(P.secondary)
            Spacer()
            Text(Money.text(l.amount, code)).font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink)
          }
          .padding(.top, 6)
        }
        .padding(.bottom, 12)
        .overlay(alignment: .bottom) { Rectangle().fill(P.hairline).frame(height: 1) }
        .padding(.bottom, 12)
      }
      VStack(spacing: 0) {
        sum("Subtotal", Money.text(sums?.subtotal ?? 0, code))
        sum(desk.business.taxLabel + (taxed ? " (" + Money.plain(desk.business.taxRate) + "%)" : ""), Money.text(sums?.tax ?? 0, code))
        HStack(alignment: .firstTextBaseline) {
          Text("Total").font(Typo.sans(11, medium: true)).textCase(.uppercase).tracking(0.66).foregroundStyle(P.secondary)
          Spacer()
          MoneyText(Money.text(sums?.total ?? 0, code), size: 24)
        }
        .padding(.top, 14)
        .overlay(alignment: .top) { Rectangle().fill(P.strong).frame(height: 1) }
        .padding(.top, 8)
      }
      PaperButton("Review invoice", icon: "receipt-text", fill: true) { review() }
        .disabled(blocked)
        .padding(.top, 20)
    }
  }

  private func sum(_ a: String, _ b: String) -> some View {
    HStack {
      Text(a); Spacer(); Text(b).monospacedDigit()
    }
    .font(Typo.body).foregroundStyle(P.secondary)
    .padding(.vertical, 6)
  }

  // MARK: the data

  /* the client's currency first, the business's, then the usual ones */
  private var currencies: [String] {
    let p = desk.project(project)
    var out: [String] = []
    for c in [Involets.present(desk.client(p?.clientId)?.currency), desk.business.code, currency] + ["USD", "EUR", "GBP", "CAD", "AUD", "INR", "JPY", "CHF", "SGD", "AED", "BDT"] {
      if let c, !c.isEmpty, !out.contains(c) { out.append(c) }
    }
    return out
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    number = desk.nextNumber()
    issued = Clock.localFormatter.date(from: Clock.localDay) ?? Date()
    let terms = DeskStore.days(fromTerms: desk.business.paymentTerms)
    due = Calendar.current.date(byAdding: .day, value: terms > 0 ? terms : 14, to: issued) ?? issued
    currency = desk.business.code
    contact = desk.me?.id ?? desk.people.first?.id ?? ""
    let start = projectID.flatMap { id in billable.first { $0.id == id } }
      ?? billable.max { desk.unbilledValue($0) < desk.unbilledValue($1) }
    project = start?.id ?? ""
    pickDefaults()
  }

  private func pickDefaults() {
    guard let p = desk.project(project) else { return }
    chosen = Set(desk.unbilledEntries(p).map(\.id))
    switch p.model {
    case "fixed": amount = String(format: "%.2f", max(0, p.price - p.billed))
    case "recurring": amount = String(format: "%.2f", p.price)
    default: amount = ""
    }
    if let c = Involets.present(desk.client(p.clientId)?.currency) { currency = c }
    /* a company invoice names the project's owner, as IVTEAM.contactFor does */
    if desk.inCompany, let owner = p.owner, desk.person(owner) != nil { contact = owner }
  }

  private func makeSpec(_ p: ProjectRow) -> DeskStore.NewInvoice {
    var c: InvoiceContact?
    if let person = desk.person(contact) {
      c = InvoiceContact(id: person.id, name: person.name, title: person.title, email: person.email, phone: person.phone)
    }
    let n = number.trimmingCharacters(in: .whitespaces)
    return DeskStore.NewInvoice(project: p, number: n.isEmpty || desk.invoice(n) != nil ? desk.nextNumber() : n,
                                issued: Clock.localFormatter.string(from: issued), due: Clock.localFormatter.string(from: due),
                                entryIDs: Array(chosen), amount: Money.parse(amount), detail: detail,
                                tax: taxed && desk.business.taxRate > 0, notes: note, contact: c, currency: currency)
  }

  private func make() -> InvoiceRow? {
    guard let p = desk.project(project) else { return nil }
    return desk.createInvoice(makeSpec(p))
  }

  private func review() {
    guard let inv = make() else { return }
    overlay.dismissSheet()
    nav.show(.invoice(inv.id))
  }

  private func saveDraft() {
    guard let inv = make() else { return }
    overlay.dismissSheet()
    overlay.say(inv.id + " saved as a draft")
  }
}
