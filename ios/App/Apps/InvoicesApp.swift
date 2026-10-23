import SwiftUI

/* Invoices: the list, an invoice's page, and New invoice. An invoice bills
 * one project, as on the desk: chosen unbilled time on an hourly project, or
 * a part of a fixed price. Draft, sent, paid, each with its way back; roll
 * back undoes the billing, delete removes only the document. Nothing is
 * emailed: Share PDF hands the document to whatever the person sends it
 * with. On a tablet the list and the open invoice sit side by side. */
struct InvoicesApp: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @ObservedObject private var members = Members.shared
  @State private var filter = "all"
  @State private var client = "all"
  @State private var selected: String?

  var body: some View {
    if UIDeviceShim.isPad {
      VStack(spacing: 0) {
      WindowBar(title: "Invoices") {
        PillButton(title: "New invoice", icon: "plus", style: .primary) { nav.sheet = .newInvoice(project: nil) }
      }
      VStack(spacing: 14) {
        figures
        HStack(alignment: .top, spacing: 14) {
          VStack(alignment: .leading, spacing: 12) {
            filters
            ScrollView { listBody(onOpen: { selected = $0 }) }
          }
          .padding(14)
          .frame(width: 400)
          .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
          Group {
            if let id = selected ?? shown.first?.id, desk.invoice(id) != nil {
              InvoiceBody(invoiceID: id, inSplit: true).id(id)
            } else {
              EmptyNote(icon: "receipt-text", title: "No invoice open", text: "Choose one from the list.")
            }
          }
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
          .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.05), radius: 5, y: 2))
        }
      }
      .padding(.horizontal, 28).padding(.top, 18).padding(.bottom, 16)
      }
      .background(Paper.page)
      .toolbar(.hidden, for: .navigationBar)
    } else {
      AppScreen(title: "Invoices", refresh: { await desk.refresh() }) {
        Button { nav.sheet = .newInvoice(project: nil) } label: { Glyph(name: "plus", size: 21).frame(width: 44, height: 44).contentShape(Rectangle()) }
          .buttonStyle(Press()).accessibilityLabel("New invoice")
      } content: {
        figures
        filters
        ListCard { listBody(onOpen: { nav.go(.invoice($0)) }) }
      }
    }
  }

  private var base: [InvoiceRow] { desk.liveInvoices.filter { desk.inScope($0) } }

  private var shown: [InvoiceRow] {
    base.filter { i in
      let archived = desk.invoiceArchived(i)
      if filter == "archived" { if !archived { return false } } else if archived { return false }
      switch filter {
      case "draft": if i.status != "draft" { return false }
      case "sent": if desk.status(i) != "sent" { return false }
      case "overdue": if desk.status(i) != "overdue" { return false }
      case "paid": if i.status != "paid" { return false }
      default: break
      }
      if client == "none" { return i.clientId == nil }
      if client != "all" { return i.clientId == client }
      return true
    }
    /* newest first: by the day issued, then by number */
    .sorted { ($0.issued ?? "", $0.id) > ($1.issued ?? "", $1.id) }
  }

  private var figures: some View {
    let open = base.filter { !desk.invoiceArchived($0) }
    let late = open.filter { desk.status($0) == "overdue" }
    let month = String(Clock.localDay.prefix(7))
    let paid = open.filter { $0.status == "paid" && $0.paidAt.map { Clock.localDay($0).hasPrefix(month) } == true }
    return HStack(spacing: 10) {
      Figure(label: "Outstanding", value: desk.money(open.filter { ["sent", "overdue"].contains(desk.status($0)) }.reduce(0) { $0 + $1.total }))
      Figure(label: "Overdue", value: desk.money(late.reduce(0) { $0 + $1.total }), fill: late.isEmpty ? Paper.raised : Color(hex: 0xFDECEB), ink: late.isEmpty ? Paper.title : Paper.coral)
      Figure(label: "Paid this month", value: desk.money(paid.reduce(0) { $0 + $1.total }))
    }
  }

  private var filters: some View {
    VStack(alignment: .leading, spacing: 10) {
      Chips(options: [("all", "All"), ("draft", "Drafts"), ("sent", "Sent"), ("overdue", "Overdue"), ("paid", "Paid")]
              + (desk.clients.contains(where: \.isArchived) ? [("archived", "Archived")] : []), value: $filter)
      HStack(spacing: 10) {
        Menu {
          Button("All clients") { client = "all" }
          ForEach(desk.clients.filter { filter == "archived" ? $0.isArchived : !$0.isArchived }) { c in Button(c.name) { client = c.id } }
          Button("No client") { client = "none" }
        } label: {
          HStack(spacing: 6) {
            Text(client == "all" ? "All clients" : (client == "none" ? "No client" : desk.clientName(client))).font(Face.sans(14)).lineLimit(1)
            Glyph(name: "chevron-down", size: 13, color: Paper.secondary)
          }
          .foregroundStyle(Paper.title)
          .padding(.horizontal, 14).frame(height: 36)
          .background(Capsule().fill(Paper.raised)).overlay(Capsule().strokeBorder(Paper.border))
        }
        MemberPicker()
      }
    }
  }

  @ViewBuilder private func listBody(onOpen: @escaping (String) -> Void) -> some View {
    let list = shown
    if list.isEmpty {
      if desk.scoped && !desk.liveInvoices.isEmpty && base.isEmpty {
        MemberEmpty(what: "invoices")
      } else if desk.liveInvoices.isEmpty {
        EmptyNote(icon: "receipt-text", title: "No invoices yet", text: "Bill a project and the invoice shows up here.",
                  action: ("New invoice", { nav.sheet = .newInvoice(project: nil) }))
      } else {
        EmptyNote(icon: "receipt-text", title: "Nothing here", text: "No invoices match.")
      }
    } else {
      VStack(spacing: 0) {
        ForEach(Array(list.enumerated()), id: \.element.id) { i, inv in
          if i > 0 { Hairline() }
          InvoiceRowView(invoice: inv, selected: UIDeviceShim.isPad && (selected ?? list.first?.id) == inv.id)
            .contentShape(Rectangle())
            .onTapGesture { onOpen(inv.id) }
            .contextMenu { InvoiceMenu(invoice: inv) }
        }
      }
    }
  }
}

struct InvoiceRowView: View {
  @EnvironmentObject var desk: Desk
  var invoice: InvoiceRow
  var selected = false

  var body: some View {
    let i = invoice
    let st = desk.status(i)
    HStack(spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        Text(desk.clientName(i.clientId).isEmpty ? (i.project.isEmpty ? i.id : i.project) : desk.clientName(i.clientId))
          .font(Face.sans(16, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        Text(sub(i, st)).font(Face.sans(13)).foregroundStyle(st == "overdue" ? Paper.coral : Paper.muted).lineLimit(1)
      }
      Spacer(minLength: 6)
      VStack(alignment: .trailing, spacing: 4) {
        Text(desk.money(i.total, i.currency)).font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
        Badge.invoice(st)
      }
    }
    .padding(.vertical, 13)
    .padding(.horizontal, selected ? 12 : 0)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(selected ? Paper.accentSurface : .clear))
  }

  private func sub(_ i: InvoiceRow, _ st: String) -> String {
    switch st {
    case "draft": return i.id + " · not sent yet"
    case "overdue": let d = desk.daysOverdue(i); return i.id + " · \(d) \(d == 1 ? "day" : "days") late"
    case "paid": return i.id + (i.paidAt.map { " · paid " + Clock.short(Clock.localDay($0)) } ?? " · paid")
    default: return i.id + (i.due.map { " · due " + Clock.short($0) } ?? "")
    }
  }
}

struct InvoiceMenu: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var invoice: InvoiceRow

  var body: some View {
    let st = desk.status(invoice)
    if invoice.status == "draft" {
      Button { desk.markSent(invoice.id) } label: { Label("Mark as sent", systemImage: "paperplane") }
    } else if st != "paid" {
      Button { desk.unmarkSent(invoice.id) } label: { Label("Unmark sent", systemImage: "arrow.uturn.backward") }
    }
    if invoice.status == "paid" {
      Button { desk.unmarkPaid(invoice.id) } label: { Label("Mark as unpaid", systemImage: "arrow.counterclockwise") }
    } else {
      Button { desk.markPaid(invoice.id) } label: { Label("Mark as paid", systemImage: "checkmark.circle") }
    }
    Divider()
    Button {
      nav.confirm = Confirm(title: "Roll back " + invoice.id + "?",
                            message: "The time it billed goes back to unbilled and the project gets its value back, so the work can be invoiced again. The invoice moves to the trash.",
                            action: "Roll back", danger: false) {
        desk.rollback(invoice.id)
        if nav.path.last == .invoice(invoice.id) { nav.back() }
      }
    } label: { Label("Roll back invoice", systemImage: "arrow.uturn.backward.circle") }
    Button(role: .destructive) {
      nav.confirm = Confirm(title: "Delete " + invoice.id + "?",
                            message: "The document moves to the trash. The time it billed stays billed; roll it back instead to bill that time again.",
                            action: "Delete invoice") {
        desk.deleteInvoice(invoice.id)
        if nav.path.last == .invoice(invoice.id) { nav.back() }
      }
    } label: { Label("Delete invoice", systemImage: "trash") }
  }
}

/* An invoice's own page, on a phone. */
struct InvoiceDetail: View {
  @EnvironmentObject var desk: Desk
  var invoiceID: String

  var body: some View {
    if desk.invoice(invoiceID) != nil {
      VStack(spacing: 0) {
        InvoiceBody(invoiceID: invoiceID, inSplit: false)
      }
      .background(Paper.page)
      .toolbar(.hidden, for: .navigationBar)
    } else {
      AppScreen(title: "Invoice") {
        EmptyNote(icon: "receipt-text", title: "This invoice is gone", text: "It may be in the trash.")
      }
    }
  }
}

/* The document: who it bills, the dates, the lines and the sums, and what
   can be done with it. A draft is edited here; a sent one is a record. */
struct InvoiceBody: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  var invoiceID: String
  var inSplit: Bool

  @State private var editing: InvoiceRow.Line?
  @State private var notes = ""
  @State private var pdf: URL?
  @State private var confirm: String?

  var body: some View {
    let inv = desk.invoice(invoiceID) ?? InvoiceRow(id: invoiceID)
    let draft = inv.status == "draft"
    VStack(spacing: 0) {
      ScrollView {
        VStack(alignment: .leading, spacing: 14) {
          if inSplit {
            HStack(spacing: 10) {
              Text(inv.id).font(Face.figure(26))
              Badge.invoice(desk.status(inv))
              Spacer()
              shareButton(inv)
              Menu { InvoiceMenu(invoice: inv) } label: { Glyph(name: "ellipsis", size: 20).frame(width: 40, height: 44).contentShape(Rectangle()) }
            }
          }
          head(inv, draft)
          lines(inv, draft)
          if draft || inv.notes != nil { notesBox(inv, draft) }
          if desk.inCompany { contactBox(inv, draft) }
          actions(inv)
        }
        .padding(inSplit ? 22 : 16)
        .frame(maxWidth: 760, alignment: .leading)
        .frame(maxWidth: .infinity)
      }
      /* scrolls under its header, as every screen does */
      .safeAreaInset(edge: .top, spacing: 0) {
        if !inSplit {
          AppHeader(title: inv.id) {
            shareButton(inv)
            Menu { InvoiceMenu(invoice: inv) } label: { Glyph(name: "ellipsis", size: 20).frame(width: 40, height: 44).contentShape(Rectangle()) }
          }
          .padding(.horizontal, 12).padding(.top, UIDeviceShim.isPad ? 12 : 6).padding(.bottom, 14)
          .background(Fade())
        }
      }
    }
    .sheet(item: $editing) { line in
      LineSheet(line: line) { updated in
        var items = (desk.invoice(invoiceID) ?? inv).lineItems
        if let at = items.firstIndex(where: { $0.id == line.id }) {
          if let u = updated { items[at] = u } else { items.remove(at: at) }
        } else if let u = updated { items.append(u) }
        desk.setLines(invoiceID, items)
      }
    }
    .onAppear { notes = inv.notes ?? "" }
  }

  private func shareButton(_ inv: InvoiceRow) -> some View {
    Button {
      pdf = InvoicePDF.file(inv, desk: desk)
    } label: { Glyph(name: "share", size: 19).frame(width: 40, height: 44).contentShape(Rectangle()) }
    .buttonStyle(Press())
    .accessibilityLabel("Share the PDF")
    .sheet(item: Binding(get: { pdf.map(ShareItem.init) }, set: { if $0 == nil { pdf = nil } })) { item in
      ShareSheet(items: [item.url])
    }
  }

  private func head(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox(padding: 18) {
      VStack(alignment: .leading, spacing: 14) {
        HStack(alignment: .top) {
          VStack(alignment: .leading, spacing: 2) {
            Text("Bill to").font(Face.sans(13)).foregroundStyle(Paper.muted)
            Text(desk.clientName(inv.clientId).isEmpty ? "No client" : desk.clientName(inv.clientId)).font(Face.sans(17, .medium))
            if let c = desk.client(inv.clientId), !c.contact.isEmpty { Text(c.contact).font(Face.sans(14)).foregroundStyle(Paper.secondary) }
            Text(inv.project).font(Face.sans(13)).foregroundStyle(Paper.muted)
          }
          Spacer()
          if !inSplit { Badge.invoice(desk.status(inv)) }
        }
        HStack(alignment: .top, spacing: 12) {
          dateField("Issued", inv.issued, draft) { v in var x = inv; x.issued = v; desk.saveInvoice(x) }
          dateField("Due", inv.due, draft) { v in var x = inv; x.due = v; desk.saveInvoice(x) }
        }
        if inv.status != "draft" {
          Text([inv.sentAt.map { "Sent " + Clock.long(Clock.localDay($0)) }, inv.paidAt.map { "Paid " + Clock.long(Clock.localDay($0)) }]
            .compactMap { $0 }.joined(separator: " · ")).font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
      }
    }
  }

  @ViewBuilder private func dateField(_ label: String, _ iso: String?, _ editable: Bool, _ set: @escaping (String) -> Void) -> some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label).font(Face.sans(13)).foregroundStyle(Paper.muted)
      if editable {
        DatePicker(label, selection: Binding(get: { Clock.date(iso ?? "") ?? Date() }, set: { set(Clock.iso($0)) }), displayedComponents: .date)
          .labelsHidden().environment(\.timeZone, TimeZone(identifier: "UTC")!)
      } else {
        Text(Clock.long(iso)).font(Face.sans(15))
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func lines(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox(padding: 18) {
      VStack(alignment: .leading, spacing: 0) {
        ForEach(inv.lineItems) { l in
          Button { if draft { editing = l } } label: {
            HStack(alignment: .top, spacing: 10) {
              VStack(alignment: .leading, spacing: 2) {
                Text(l.description).font(Face.sans(15, .medium)).foregroundStyle(Paper.title).multilineTextAlignment(.leading)
                Text([l.detail, l.quantity.map { q in "\(q) h × " + desk.money(l.rate ?? 0, inv.currency) } ?? ""].filter { !$0.isEmpty }.joined(separator: " · "))
                  .font(Face.sans(13)).foregroundStyle(Paper.muted)
              }
              Spacer()
              Text(desk.money(l.amount, inv.currency)).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            }
            .padding(.vertical, 12)
            .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          Hairline()
        }
        if draft {
          Button { editing = InvoiceRow.Line() } label: {
            HStack(spacing: 6) { Glyph(name: "plus", size: 15); Text("Add a line").font(Face.sans(15)) }
              .frame(maxWidth: .infinity, minHeight: 44)
              .overlay(Capsule().strokeBorder(Color.black.opacity(0.25), style: StrokeStyle(lineWidth: 1, dash: [5, 4])))
          }
          .buttonStyle(Press()).padding(.vertical, 12)
        }
        row("Subtotal", desk.money(inv.subtotal, inv.currency))
        row(desk.business.taxLabel + " · " + Money.plain(inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : desk.business.taxRate) + "%", desk.money(inv.tax, inv.currency))
        Paper.title.frame(height: 1).padding(.vertical, 4)
        HStack(alignment: .firstTextBaseline) {
          Text("Total").font(Face.sans(15, .medium))
          Spacer()
          Text(desk.money(inv.total, inv.currency)).font(Face.figure(28))
        }
        .padding(.top, 8)
      }
    }
  }

  private func row(_ a: String, _ b: String) -> some View {
    HStack { Text(a).font(Face.sans(14)).foregroundStyle(Paper.secondary); Spacer(); Text(b).font(Face.sans(14)) }.padding(.vertical, 6)
  }

  private func notesBox(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox {
      VStack(alignment: .leading, spacing: 8) {
        Text("Notes").font(Face.sans(15, .medium))
        if draft {
          TextField("A line for your client: what the work covered, a reference, a thank-you.", text: $notes, axis: .vertical)
            .lineLimit(2...6).font(Face.sans(15))
            .onSubmit { save(inv) }
            .onChange(of: notes) { _, _ in save(inv) }
        } else {
          Text(inv.notes ?? "").font(Face.sans(15)).foregroundStyle(Paper.secondary)
        }
      }
    }
  }

  private func save(_ inv: InvoiceRow) {
    var x = desk.invoice(inv.id) ?? inv
    x.notes = present(notes)
    if x.notes != desk.invoice(inv.id)?.notes { desk.saveInvoice(x) }
  }

  private func contactBox(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox {
      HStack {
        VStack(alignment: .leading, spacing: 2) {
          Text("Contact person").font(Face.sans(13)).foregroundStyle(Paper.muted)
          Text(inv.contact?.name ?? "Nobody named").font(Face.sans(15, .medium))
        }
        Spacer()
        if draft {
          Menu {
            ForEach(desk.people) { p in
              Button(p.name) {
                var x = inv
                x.contact = InvoiceContact(id: p.id, name: p.name, title: p.title, email: p.email, phone: p.phone)
                desk.saveInvoice(x)
              }
            }
          } label: { Text("Change").font(Face.sans(14)).foregroundStyle(Paper.title).underline() }
        }
      }
    }
  }

  @ViewBuilder private func actions(_ inv: InvoiceRow) -> some View {
    let st = desk.status(inv)
    VStack(spacing: 10) {
      if inv.status == "draft" {
        PillButton(title: "Mark as sent", icon: "send", style: .primary, full: true) { desk.markSent(inv.id) }
      } else if st != "paid" {
        PillButton(title: "Mark as paid", icon: "circle-check", style: .primary, full: true) { desk.markPaid(inv.id) }
      }
      HStack(spacing: 10) {
        PillButton(title: "Share PDF", icon: "share", style: .secondary, full: true) { pdf = InvoicePDF.file(inv, desk: desk) }
        if inv.status == "draft" {
          PillButton(title: "Mark as paid", icon: "circle-check", style: .secondary, full: true) { desk.markPaid(inv.id) }
        }
      }
    }
    .padding(.top, 4)
  }
}

/* One line of a draft: the words, and hours at a rate or an amount. */
struct LineSheet: View {
  @Environment(\.dismiss) private var dismiss
  var line: InvoiceRow.Line
  var done: (InvoiceRow.Line?) -> Void

  @State private var description = ""
  @State private var detail = ""
  @State private var hourly = true
  @State private var hours = ""
  @State private var rate = ""
  @State private var amount = ""

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: line.description.isEmpty && line.amount == 0 ? "Add a line" : "Edit line", canDone: !description.isEmpty, onCancel: { dismiss() }) {
        var l = line
        l.description = description; l.detail = detail
        if hourly {
          let h = Double(hours.replacingOccurrences(of: ",", with: ".")) ?? 0
          let r = Money.parse(rate)
          l.quantity = String(format: "%.2f", h); l.rate = r; l.amount = h * r
        } else {
          l.quantity = nil; l.rate = nil; l.amount = Money.parse(amount)
        }
        done(l); dismiss()
      }
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          FormField(label: "Description", text: $description, placeholder: "Design review")
          FormField(label: "Detail", text: $detail, placeholder: "23 Oct")
          Segments(options: [(true, "Hours × rate"), (false, "Amount")], value: $hourly)
          if hourly {
            HStack(spacing: 12) {
              FormField(label: "Hours", text: $hours, placeholder: "1.50", keyboard: .decimalPad)
              FormField(label: "Rate", text: $rate, placeholder: "95", keyboard: .decimalPad)
            }
          } else {
            FormField(label: "Amount", text: $amount, placeholder: "250", keyboard: .decimalPad)
          }
          if !(line.description.isEmpty && line.amount == 0) {
            PillButton(title: "Remove this line", icon: "trash-2", style: .danger) { done(nil); dismiss() }
          }
        }
        .padding(18)
      }
    }
    .background(Paper.page)
    .presentationDetents([.medium, .large])
    .onAppear {
      description = line.description; detail = line.detail
      hourly = line.quantity != nil || (line.description.isEmpty && line.amount == 0)
      hours = line.quantity ?? ""; rate = line.rate.map { Money.plain($0) } ?? ""; amount = line.amount > 0 ? Money.plain(line.amount) : ""
    }
  }
}

/* New invoice: choose the project, then the time or the amount. */
struct NewInvoiceSheet: View {
  @EnvironmentObject var desk: Desk
  @EnvironmentObject var nav: Nav
  @Environment(\.dismiss) private var dismiss
  var projectID: String?

  @State private var project = ""
  @State private var chosen: Set<String> = []
  @State private var amount = ""
  @State private var issued = Date()
  @State private var terms = 14
  @State private var detail = true
  @State private var taxed = true
  @State private var notes = ""
  @State private var contact = ""
  @State private var number = ""
  @State private var ready = false

  private var billable: [ProjectRow] { desk.activeProjects.filter { $0.model != "recurring" } }

  var body: some View {
    let p = desk.project(project)
    let spec = p.map(makeSpec)
    let sums = spec.map { desk.draft($0) }
    let over = p.map { $0.model == "fixed" && Money.parse(amount) > max(0, $0.price - $0.billed) + 0.005 } ?? false
    VStack(spacing: 0) {
      SheetHeader(title: "New invoice", done: "Create the draft", canDone: (sums?.subtotal ?? 0) > 0 && !over,
                  onCancel: { dismiss() }) {
        guard let s = spec else { return }
        let inv = desk.createInvoice(s)
        dismiss()
        nav.open(.invoices, UIDeviceShim.isPad ? nil : .invoice(inv.id))
      }
      if billable.isEmpty {
        EmptyNote(icon: "folder-plus", title: "Nothing to invoice yet", text: "An invoice bills a project. Make one, track time on it, and it turns up here ready to bill.")
        Spacer()
      } else {
        ScrollView {
          VStack(alignment: .leading, spacing: 16) {
            FormPicker(label: "Project", options: billable.map { ($0.id, $0.name + (desk.clientName($0.clientId).isEmpty ? "" : " · " + desk.clientName($0.clientId))) },
                       value: $project)
            if let p = p {
              if p.model == "hourly" { timePicker(p) } else { amountField(p, over) }
              HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                  Text("Issued").font(Face.sans(13, .medium))
                  DatePicker("Issued", selection: $issued, displayedComponents: .date).labelsHidden()
                }
                FormPicker(label: "Payment terms", options: [(0, "On receipt"), (7, "7 days"), (14, "14 days"), (30, "30 days"), (60, "60 days")], value: $terms)
              }
              FormField(label: "Number", text: $number)
              if p.model == "hourly" { FormToggle(label: "Show time entry detail", detail: "A line per entry with its date; off, one line for the project.", on: $detail) }
              if desk.business.taxRate > 0 { FormToggle(label: "Add " + desk.business.taxLabel + " at " + Money.plain(desk.business.taxRate) + "%", on: $taxed) }
              if desk.inCompany, !desk.people.isEmpty {
                FormPicker(label: "Contact person", options: desk.people.map { ($0.id, $0.name) }, value: $contact)
              }
              FormArea(label: "Notes", text: $notes, placeholder: "What the work covered, a reference, a thank-you.")
              if let s = sums {
                VStack(spacing: 6) {
                  HStack { Text("Subtotal").font(Face.sans(14)).foregroundStyle(Paper.secondary); Spacer(); Text(desk.money(s.subtotal)).font(Face.sans(14)) }
                  if s.tax > 0 { HStack { Text(desk.business.taxLabel).font(Face.sans(14)).foregroundStyle(Paper.secondary); Spacer(); Text(desk.money(s.tax)).font(Face.sans(14)) } }
                  HStack(alignment: .firstTextBaseline) { Text("Total").font(Face.sans(15, .medium)); Spacer(); Text(desk.money(s.total)).font(Face.figure(28)) }
                }
                .padding(.top, 6)
              }
            }
          }
          .padding(18)
        }
      }
    }
    .background(Paper.page)
    .onAppear(perform: seed)
    .onChange(of: project) { _, _ in pickDefaults() }
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    number = desk.nextNumber()
    terms = Desk.days(fromTerms: desk.business.paymentTerms)
    if ![0, 7, 14, 30, 60].contains(terms) { terms = 14 }
    contact = desk.me?.id ?? desk.people.first?.id ?? ""
    let start = projectID.flatMap { id in billable.first { $0.id == id } }
      ?? billable.max { desk.unbilledValue($0) < desk.unbilledValue($1) }
    project = start?.id ?? ""
    pickDefaults()
  }

  private func pickDefaults() {
    guard let p = desk.project(project) else { return }
    chosen = Set(desk.unbilledEntries(p).map(\.id))
    amount = p.model == "fixed" ? String(format: "%.2f", max(0, p.price - p.billed)) : ""
    if desk.inCompany, let owner = p.owner { contact = owner }
  }

  private func makeSpec(_ p: ProjectRow) -> Desk.NewInvoice {
    var c: InvoiceContact?
    if let person = desk.person(contact) { c = InvoiceContact(id: person.id, name: person.name, title: person.title, email: person.email, phone: person.phone) }
    let issuedISO = Clock.localFormatter.string(from: issued)
    return Desk.NewInvoice(project: p, number: number.trimmingCharacters(in: .whitespaces).isEmpty ? desk.nextNumber() : number,
                           issued: issuedISO, due: Clock.addDays(issuedISO, terms), entryIDs: Array(chosen),
                           amount: Money.parse(amount), detail: detail, tax: taxed && desk.business.taxRate > 0, notes: notes,
                           contact: c, currency: desk.client(p.clientId)?.currency ?? desk.business.code)
  }

  @ViewBuilder private func timePicker(_ p: ProjectRow) -> some View {
    let time = desk.unbilledEntries(p)
    VStack(alignment: .leading, spacing: 8) {
      HStack {
        Text("Unbilled time").font(Face.sans(13, .medium))
        Spacer()
        if !time.isEmpty {
          Button(chosen.count == time.count ? "Clear all" : "Bill the rest") {
            chosen = chosen.count == time.count ? [] : Set(time.map(\.id))
          }
          .font(Face.sans(14)).foregroundStyle(Paper.title).underline()
        }
      }
      if time.isEmpty {
        CardBox { Text("Everything on this project is billed.").font(Face.sans(14)).foregroundStyle(Paper.muted) }
      } else {
        ListCard {
          ForEach(Array(time.enumerated()), id: \.element.id) { i, e in
            if i > 0 { Hairline() }
            Button {
              if chosen.contains(e.id) { chosen.remove(e.id) } else { chosen.insert(e.id) }
            } label: {
              HStack(spacing: 12) {
                Image(systemName: chosen.contains(e.id) ? "checkmark.square.fill" : "square").font(.system(size: 20)).foregroundStyle(Paper.title)
                VStack(alignment: .leading, spacing: 2) {
                  Text(e.description.isEmpty ? p.name : e.description).font(Face.sans(15)).foregroundStyle(Paper.title).lineLimit(1)
                  Text(Clock.short(e.date) + " · " + duration(e.minutes)).font(Face.sans(13)).foregroundStyle(Paper.muted)
                }
                Spacer()
                Text(desk.money(e.minutes / 60 * p.rate)).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
              }
              .padding(.vertical, 11).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
      }
    }
  }

  @ViewBuilder private func amountField(_ p: ProjectRow, _ over: Bool) -> some View {
    let left = max(0, p.price - p.billed)
    VStack(alignment: .leading, spacing: 8) {
      Text(desk.money(p.billed) + " of " + desk.money(p.price) + " is already billed.").font(Face.sans(14)).foregroundStyle(Paper.secondary)
      FormField(label: "Amount to bill", text: $amount, keyboard: .decimalPad)
      if over { Text("More than the remaining value").font(Face.sans(13)).foregroundStyle(Paper.coral) }
      HStack(spacing: 8) {
        PillButton(title: "Bill the rest", style: .secondary) { amount = String(format: "%.2f", left) }
        PillButton(title: "Half", style: .secondary) { amount = String(format: "%.2f", left / 2) }
      }
    }
  }
}

struct ShareItem: Identifiable { var url: URL; var id: String { url.path } }

struct ShareSheet: UIViewControllerRepresentable {
  var items: [Any]
  func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: items, applicationActivities: nil) }
  func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}
