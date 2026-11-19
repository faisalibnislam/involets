import SwiftUI

/* Invoices: the list, an invoice's page, and New invoice. An invoice bills
 * one project, as on the desk: chosen unbilled time on an hourly project, or
 * a part of a fixed price. Draft, sent, paid, each with its way back; roll
 * back undoes the billing, delete removes only the document. Nothing is
 * emailed: Share PDF hands the document to whatever the person sends it
 * with. On a wide screen the list and the open invoice sit side by side. */
struct InvoicesApp: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  @Environment(\.horizontalSizeClass) private var width
  @State private var filter = "all"
  @State private var client = "all"

  var body: some View {
    AppScreen(title: "Invoices", refresh: { await desk.refresh() }, trailing: {
      if !desk.readOnly {
        IconButton(icon: "plus", label: "New invoice") { router.sheet = .newInvoice(project: nil) }
      }
    }) {
      figures
      if width == .regular {
        HStack(alignment: .top, spacing: 14) {
          VStack(alignment: .leading, spacing: 12) {
            filters
            ListCard { listBody(split: true) }
          }
          .frame(width: 380)
          Group {
            if let id = focused, desk.invoice(id) != nil {
              InvoiceBody(invoiceID: id, inSplit: true).id(id)
            } else {
              CardBox { EmptyNote(icon: "receipt-text", title: "No invoice open", text: "Choose one from the list.") }
            }
          }
          .frame(maxWidth: .infinity, alignment: .top)
        }
      } else {
        filters
        ListCard { listBody(split: false) }
      }
    }
    .onAppear { client = ClientFilter.read(desk.space) }
    .onChange(of: client) { _, v in ClientFilter.write(desk.space, v) }
    .onChange(of: desk.space) { _, s in client = ClientFilter.read(s) }
  }

  /* the invoice open beside the list: the one last chosen, else the first */
  private var focused: String? {
    if let f = router.invoiceFocus, shown.contains(where: { $0.id == f }) { return f }
    return shown.first?.id
  }

  private var shown: [InvoiceRow] {
    desk.liveInvoices.filter { i in
      guard desk.inScope(i) else { return false }
      let archived = desk.invoiceArchived(i)
      if filter == "archived" { if !archived { return false } } else if archived { return false }
      switch filter {
      case "draft": if i.status != "draft" { return false }
      case "sent": if desk.status(i) != "sent" { return false }
      case "overdue": if desk.status(i) != "overdue" { return false }
      case "paid": if i.status != "paid" { return false }
      default: break
      }
      if client == "none" { return i.clientId == nil || desk.client(i.clientId) == nil }
      if client != "all" { return i.clientId == client }
      return true
    }
    /* newest first: by the day issued, then by number */
    .sorted { ($0.issued ?? "", $0.id) > ($1.issued ?? "", $1.id) }
  }

  private var figures: some View {
    let open = desk.openInvoices
    let late = desk.overdue
    let month = String(Clock.localDay.prefix(7))
    let paid = open.filter { $0.status == "paid" && $0.paidAt.map { Clock.localDay($0).hasPrefix(month) } == true }
    return HStack(spacing: 10) {
      Figure(label: "Outstanding", value: desk.money(desk.outstanding))
      Figure(label: "Overdue", value: desk.money(late.reduce(0) { $0 + $1.total }),
             fill: late.isEmpty ? Paper.raised : Paper.redSurface, ink: late.isEmpty ? Paper.title : Paper.coral)
      Figure(label: "Paid this month", value: desk.money(paid.reduce(0) { $0 + $1.total }))
    }
  }

  private var filters: some View {
    let archivedClients = desk.clients.contains(where: \.isArchived)
    return VStack(alignment: .leading, spacing: 10) {
      Chips(options: [("all", "All"), ("draft", "Drafts"), ("sent", "Sent"), ("overdue", "Overdue"), ("paid", "Paid")]
              + (archivedClients ? [("archived", "Archived")] : []), value: $filter)
      HStack(spacing: 10) {
      PaperMenu(items: {
        [MenuEntry(title: "All clients", checked: client == "all") { client = "all" }]
          + desk.clients.filter { filter == "archived" ? $0.isArchived : !$0.isArchived }
              .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
              .map { c in MenuEntry(title: c.name, checked: client == c.id) { client = c.id } }
          + [MenuEntry(title: "No client", checked: client == "none") { client = "none" }]
      }) {
        HStack(spacing: 6) {
          Text(client == "all" ? "All clients" : (client == "none" ? "No client" : desk.clientName(client))).font(Face.sans(14)).lineLimit(1)
          Glyph(name: "chevron-down", size: 13, color: Paper.secondary)
        }
        .foregroundStyle(Paper.title)
        .padding(.horizontal, 14).frame(height: 36)
        .background(Capsule().fill(Paper.raised)).overlay(Capsule().strokeBorder(Paper.border))
        .reach(36)
      }
      MemberPicker()
      }
    }
  }

  @ViewBuilder private func listBody(split: Bool) -> some View {
    let list = shown
    if list.isEmpty {
      if desk.scoped && !desk.liveInvoices.isEmpty && !desk.liveInvoices.contains(where: { desk.inScope($0) }) {
        MemberEmpty(what: "invoices")
      } else if desk.liveInvoices.isEmpty {
        EmptyNote(icon: "receipt-text", title: "No invoices yet", text: "Bill a project and the invoice shows up here.",
                  action: desk.readOnly ? nil : ("New invoice", { router.sheet = .newInvoice(project: nil) }))
      } else {
        EmptyNote(icon: "receipt-text", title: "Nothing here", text: "No invoices match.")
      }
    } else {
      VStack(spacing: 0) {
        ForEach(Array(list.enumerated()), id: \.element.id) { i, inv in
          if i > 0 { Hairline() }
          Button {
            if split { router.invoiceFocus = inv.id } else { router.go(.invoice(inv.id)) }
          } label: {
            InvoiceRowView(invoice: inv, selected: split && focused == inv.id)
          }
          .buttonStyle(Press())
          .holdMenu { Menus.invoice(inv, desk: desk, router: router) }
        }
      }
    }
  }
}

/* The client filter, remembered per space on this device, as the desk keeps
   it in involet.invclient.v1. */
enum ClientFilter {
  private static let key = "involet.invclient.v1"
  static func read(_ space: String) -> String {
    (UserDefaults.standard.dictionary(forKey: key)?[space.isEmpty ? "personal" : space] as? String) ?? "all"
  }
  static func write(_ space: String, _ value: String) {
    var all = UserDefaults.standard.dictionary(forKey: key) ?? [:]
    all[space.isEmpty ? "personal" : space] = value
    UserDefaults.standard.set(all, forKey: key)
  }
}

struct InvoiceRowView: View {
  @Environment(DeskStore.self) private var desk
  var invoice: InvoiceRow
  var selected = false

  var body: some View {
    let i = invoice
    let st = desk.status(i)
    HStack(spacing: 12) {
      VStack(alignment: .leading, spacing: 2) {
        Text(desk.clientName(i.clientId).isEmpty ? (i.project.isEmpty ? i.id : i.project) : desk.clientName(i.clientId))
          .font(Face.sans(15, .medium)).foregroundStyle(Paper.title).lineLimit(1)
        Text(sub(i, st)).font(Face.sans(13)).foregroundStyle(st == "overdue" ? Paper.coral : Paper.muted).lineLimit(1)
      }
      Spacer(minLength: 6)
      VStack(alignment: .trailing, spacing: 4) {
        Text(desk.money(i.total, i.currency)).font(Face.figure(15, .medium)).foregroundStyle(Paper.title)
        Badge.invoice(st)
      }
    }
    .padding(.vertical, 12)
    .padding(.horizontal, selected ? 10 : 0)
    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(selected ? Paper.accentSurface : .clear))
    .contentShape(Rectangle())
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

/* An invoice's own page. */
struct InvoiceDetail: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  var invoiceID: String

  var body: some View {
    if let inv = desk.invoice(invoiceID) {
      AppScreen(title: inv.id, refresh: { await desk.refresh() }, trailing: {
        ShareButton(invoice: inv)
        MoreButton(label: "Invoice actions") { Menus.invoice(inv, desk: desk, router: router) }
      }) {
        InvoiceBody(invoiceID: invoiceID, inSplit: false)
      }
    } else {
      AppScreen(title: "Invoice") {
        EmptyNote(icon: "receipt-text", title: "This invoice is gone", text: "It may be in the trash.")
      }
    }
  }
}

/* Share PDF: draws the document (fetching the brand's faces the first time)
   and hands it to the share sheet. */
struct ShareButton: View {
  @Environment(DeskStore.self) private var desk
  var invoice: InvoiceRow
  var asPill = false
  @State private var pdf: URL?
  @State private var busy = false

  var body: some View {
    Group {
      if asPill {
        PillButton(title: "Share PDF", icon: "share", full: true, busy: busy) { make() }
      } else {
        Button { make() } label: {
          Group {
            if busy { ProgressView().tint(Paper.title) } else { Glyph(name: "share", size: 19) }
          }
          .frame(width: 40, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(Press())
        .accessibilityLabel("Share the PDF")
      }
    }
    .sheet(item: Binding(get: { pdf.map(ShareItem.init) }, set: { if $0 == nil { pdf = nil } })) { item in
      ShareSheet(items: [item.url])
    }
  }

  private func make() {
    guard !busy else { return }
    busy = true
    Task {
      let inv = desk.invoice(invoice.id) ?? invoice
      pdf = await InvoicePDF.file(inv, desk: desk)
      busy = false
    }
  }
}

/* The document: who it bills, the dates, the lines and the sums, and what
   can be done with it. A draft is edited here; a sent one is a record. */
struct InvoiceBody: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  var invoiceID: String
  var inSplit: Bool

  /* the line being edited: its place in the list, or nil for a new one */
  struct Editing: Identifiable { var id = UUID(); var index: Int?; var line: InvoiceRow.Line }
  @State private var editing: Editing?
  @State private var notes = ""

  var body: some View {
    let inv = desk.invoice(invoiceID) ?? InvoiceRow(id: invoiceID)
    let draft = inv.status == "draft" && !desk.readOnly
    VStack(alignment: .leading, spacing: 14) {
      if inSplit {
        HStack(spacing: 10) {
          Text(inv.id).font(Face.figure(24))
          Badge.invoice(desk.status(inv))
          Spacer()
          ShareButton(invoice: inv)
          MoreButton(label: "Invoice actions") { Menus.invoice(inv, desk: desk, router: router) }
        }
      }
      head(inv, draft)
      lines(inv, draft)
      if draft || !(inv.notes ?? "").isEmpty { notesBox(inv, draft) }
      if desk.inCompany { contactBox(inv, draft) }
      actions(inv)
    }
    .sheet(item: $editing) { e in
      LineSheet(line: e.line, isNew: e.index == nil) { updated in
        var items = (desk.invoice(invoiceID) ?? inv).lineItems
        if let at = e.index, items.indices.contains(at) {
          if let u = updated { items[at] = u } else { items.remove(at: at) }
        } else if let u = updated { items.append(u) }
        desk.setLines(invoiceID, items)
      }
    }
    .onAppear { notes = inv.notes ?? "" }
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
          dateField("Issued", inv.issued, draft) { v in if var x = desk.invoice(inv.id) { x.issued = v; desk.saveInvoice(x) } }
          dateField("Due", inv.due, draft) { v in if var x = desk.invoice(inv.id) { x.due = v; desk.saveInvoice(x) } }
        }
        if inv.status != "draft" {
          Text([inv.sentAt.map { "Sent " + Clock.long(Clock.localDay($0)) }, inv.paidAt.map { "Paid " + Clock.long(Clock.localDay($0)) }]
            .compactMap { $0 }.joined(separator: " · ")).font(Face.sans(13)).foregroundStyle(Paper.muted)
        }
      }
    }
  }

  @ViewBuilder private func dateField(_ label: String, _ iso: String?, _ editable: Bool, _ set: @escaping (String) -> Void) -> some View {
    VStack(alignment: .leading, spacing: 4) {
      Text(label).font(Face.sans(13)).foregroundStyle(Paper.muted)
      if editable {
        DateField(date: Binding(get: { Clock.date(iso ?? "") ?? Date() }, set: { set(Clock.iso($0)) }), utc: true)
      } else {
        Text(Clock.long(iso)).font(Face.sans(15))
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func lines(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox(padding: 18) {
      VStack(alignment: .leading, spacing: 0) {
        ForEach(Array(inv.lineItems.enumerated()), id: \.offset) { at, l in
          Button { if draft { editing = Editing(index: at, line: l) } } label: {
            HStack(alignment: .top, spacing: 10) {
              VStack(alignment: .leading, spacing: 2) {
                Text(l.description).font(Face.sans(15, .medium)).foregroundStyle(Paper.title).multilineTextAlignment(.leading)
                let sub = [l.detail, l.quantity.map { q in q + " h × " + desk.money(l.rate ?? 0, inv.currency) } ?? ""].filter { !$0.isEmpty }
                if !sub.isEmpty { Text(sub.joined(separator: " · ")).font(Face.sans(13)).foregroundStyle(Paper.muted) }
              }
              Spacer()
              Text(desk.money(l.amount, inv.currency)).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            }
            .padding(.vertical, 12)
            .contentShape(Rectangle())
          }
          .buttonStyle(Press())
          .disabled(!draft)
          Hairline()
        }
        if draft {
          Button { editing = Editing(index: nil, line: InvoiceRow.Line()) } label: {
            HStack(spacing: 6) { Glyph(name: "plus", size: 15); Text("Add a line").font(Face.sans(15)) }
              .foregroundStyle(Paper.title)
              .frame(maxWidth: .infinity, minHeight: 44)
              .overlay(Capsule().strokeBorder(Color.black.opacity(0.25), style: StrokeStyle(lineWidth: 1, dash: [5, 4])))
              .contentShape(Capsule())
          }
          .buttonStyle(Press()).padding(.vertical, 12)
        }
        row("Subtotal", desk.money(inv.subtotal, inv.currency))
        row(desk.business.taxLabel + " · " + Money.plain(((inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : desk.business.taxRate) * 100).rounded() / 100) + "%",
            desk.money(inv.tax, inv.currency))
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
            .onChange(of: notes) { _, _ in saveNotes() }
        } else {
          Text(inv.notes ?? "").font(Face.sans(15)).foregroundStyle(Paper.secondary)
        }
      }
    }
  }

  private func saveNotes() {
    guard var x = desk.invoice(invoiceID) else { return }
    let n = present(notes)
    guard n != x.notes else { return }
    x.notes = n
    desk.saveInvoice(x)
  }

  private func contactBox(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    CardBox {
      HStack {
        VStack(alignment: .leading, spacing: 2) {
          Text("Contact person").font(Face.sans(13)).foregroundStyle(Paper.muted)
          Text(inv.contact?.name ?? "Nobody named").font(Face.sans(15, .medium))
        }
        Spacer()
        if draft && !desk.people.isEmpty {
          PaperMenu(items: {
            desk.people.map { p in
              MenuEntry(title: p.name, checked: inv.contact?.id == p.id) {
                guard var x = desk.invoice(invoiceID) else { return }
                x.contact = InvoiceContact(id: p.id, name: p.name, title: p.title, email: p.email, phone: p.phone)
                desk.saveInvoice(x)
              }
            }
          }) {
            Text("Change").font(Face.sans(14)).foregroundStyle(Paper.title)
              .padding(.horizontal, 14).frame(height: 36).overlay(Capsule().strokeBorder(Paper.border))
              .reach(36)
          }
        }
      }
    }
  }

  @ViewBuilder private func actions(_ inv: InvoiceRow) -> some View {
    let st = desk.status(inv)
    VStack(spacing: 10) {
      if !desk.readOnly {
        if inv.status == "draft" {
          PillButton(title: "Mark as sent", icon: "send", style: .primary, full: true) { desk.markSent(inv.id) }
        } else if st != "paid" {
          PillButton(title: "Mark as paid", icon: "circle-check", style: .primary, full: true) { desk.markPaid(inv.id) }
        }
      }
      HStack(spacing: 10) {
        ShareButton(invoice: inv, asPill: true)
        if inv.status == "draft" && !desk.readOnly {
          PillButton(title: "Mark as paid", icon: "circle-check", full: true) { desk.markPaid(inv.id) }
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
  var isNew: Bool
  var done: (InvoiceRow.Line?) -> Void

  @State private var description = ""
  @State private var detail = ""
  @State private var hourly = true
  @State private var hours = ""
  @State private var rate = ""
  @State private var amount = ""

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: isNew ? "Add a line" : "Edit line", canDone: !description.trimmingCharacters(in: .whitespaces).isEmpty, onCancel: { dismiss() }) {
        var l = line
        l.description = description.trimmingCharacters(in: .whitespaces)
        l.detail = detail.trimmingCharacters(in: .whitespaces)
        if hourly {
          let h = Double(hours.replacingOccurrences(of: ",", with: ".")) ?? 0
          let r = Money.parse(rate)
          l.quantity = String(format: "%.2f", h); l.rate = r; l.amount = (h * r * 100).rounded() / 100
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
          if !isNew {
            PillButton(title: "Remove this line", icon: "trash-2", style: .danger) { done(nil); dismiss() }
          }
        }
        .padding(18)
      }
      .noEdgeGlass()
    }
    .background(Paper.page)
    .paperSheet()
    .onAppear {
      description = line.description; detail = line.detail
      hourly = line.quantity != nil || isNew
      hours = line.quantity ?? ""; rate = line.rate.map { Money.plain($0) } ?? ""; amount = line.amount > 0 ? Money.plain(line.amount) : ""
    }
  }
}

/* New invoice: choose the project, then the time or the amount. */
struct NewInvoiceSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Router.self) private var router
  @Environment(\.dismiss) private var dismiss
  @Environment(\.horizontalSizeClass) private var width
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
      SheetHeader(title: "New invoice", done: "Create the draft", canDone: (sums?.subtotal ?? 0) > 0 && !over && !desk.readOnly,
                  onCancel: { dismiss() }) {
        guard let s = spec else { return }
        let inv = desk.createInvoice(s)
        dismiss()
        router.invoiceFocus = inv.id
        router.open(.invoices, width == .regular ? nil : .invoice(inv.id))
      }
      if billable.isEmpty {
        EmptyNote(icon: "folder-plus", title: "Nothing to invoice yet", text: "An invoice bills a project. Make one, track time on it, and it turns up here ready to bill.")
          .padding(18)
        Spacer()
      } else {
        ScrollView {
          VStack(alignment: .leading, spacing: 16) {
            FormPicker(label: "Project", options: billable.map { ($0.id, $0.name + (desk.clientName($0.clientId).isEmpty ? "" : " · " + desk.clientName($0.clientId))) },
                       value: $project)
            if let p {
              if p.model == "hourly" { timePicker(p) } else { amountField(p, over) }
              HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                  Text("Issued").font(Face.sans(13, .medium))
                  DateField(date: $issued)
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
                  HStack { Text("Subtotal").font(Face.sans(14)).foregroundStyle(Paper.secondary); Spacer(); Text(desk.money(s.subtotal, spec?.currency)).font(Face.sans(14)) }
                  if s.tax > 0 { HStack { Text(desk.business.taxLabel).font(Face.sans(14)).foregroundStyle(Paper.secondary); Spacer(); Text(desk.money(s.tax, spec?.currency)).font(Face.sans(14)) } }
                  HStack(alignment: .firstTextBaseline) { Text("Total").font(Face.sans(15, .medium)); Spacer(); Text(desk.money(s.total, spec?.currency)).font(Face.figure(28)) }
                }
                .padding(.top, 6)
              }
            }
          }
          .padding(18)
        }
        .scrollDismissesKeyboard(.interactively)
        .noEdgeGlass()
      }
    }
    .background(Paper.page)
    .paperSheet()
    .onAppear(perform: seed)
    .onChange(of: project) { _, _ in pickDefaults() }
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    number = desk.nextNumber()
    terms = DeskStore.days(fromTerms: desk.business.paymentTerms)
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
    /* a company invoice names the project's owner, as IVTEAM.contactFor does */
    if desk.inCompany, let owner = p.owner, desk.person(owner) != nil { contact = owner }
  }

  private func makeSpec(_ p: ProjectRow) -> DeskStore.NewInvoice {
    var c: InvoiceContact?
    if let person = desk.person(contact) { c = InvoiceContact(id: person.id, name: person.name, title: person.title, email: person.email, phone: person.phone) }
    let issuedISO = Clock.localFormatter.string(from: issued)
    let n = number.trimmingCharacters(in: .whitespaces)
    return DeskStore.NewInvoice(project: p, number: n.isEmpty || desk.invoice(n) != nil ? desk.nextNumber() : n,
                                issued: issuedISO, due: Clock.addDays(issuedISO, terms), entryIDs: Array(chosen),
                                amount: Money.parse(amount), detail: detail, tax: taxed && desk.business.taxRate > 0, notes: notes,
                                contact: c, currency: present(desk.client(p.clientId)?.currency) ?? desk.business.code)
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
                Check(on: chosen.contains(e.id))
                VStack(alignment: .leading, spacing: 2) {
                  Text(e.description.isEmpty ? p.name : e.description).font(Face.sans(15)).foregroundStyle(Paper.title).lineLimit(1)
                  Text(Clock.short(e.date) + " · " + duration(e.minutes)).font(Face.sans(13)).foregroundStyle(Paper.muted)
                }
                Spacer()
                Text(desk.money(e.minutes / 60 * p.rate)).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
              }
              .padding(.vertical, 11).contentShape(Rectangle())
            }
            .buttonStyle(Press())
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
        PillButton(title: "Bill the rest") { amount = String(format: "%.2f", left) }
        PillButton(title: "Half") { amount = String(format: "%.2f", left / 2) }
      }
    }
  }
}

/* A box to tick, drawn: black when chosen. */
struct Check: View {
  var on: Bool
  var body: some View {
    RoundedRectangle(cornerRadius: 5, style: .continuous)
      .fill(on ? Paper.title : Paper.raised)
      .overlay(RoundedRectangle(cornerRadius: 5, style: .continuous).strokeBorder(on ? Paper.title : Color.black.opacity(0.3), lineWidth: 1.5))
      .overlay { if on { Glyph(name: "check", size: 14, color: .white) } }
      .frame(width: 22, height: 22)
      .accessibilityLabel(on ? "Chosen" : "Not chosen")
  }
}

struct ShareItem: Identifiable { var url: URL; var id: String { url.path } }

struct ShareSheet: UIViewControllerRepresentable {
  var items: [Any]
  func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: items, applicationActivities: nil) }
  func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}
