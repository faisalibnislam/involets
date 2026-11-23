import SwiftUI
import UniformTypeIdentifiers

/* Invoices: the list beside the open invoice, as Mail lays out a mailbox.
 * Status chips and a client filter (remembered per space, as the desk does
 * in involet.invclient.v1); an invoice's page with its dates, lines, sums,
 * notes and contact person (a draft is edited in place, a sent one is a
 * record); Mark sent and paid and their undo, Roll back, Delete, and the
 * PDF to save or share. New invoice bills a project's unbilled time, or a
 * part of a fixed price. */
struct InvoicesView: View {
  @Environment(AppModel.self) private var model
  @State private var filter = "all"
  @State private var client = "all"
  @State private var creating = false
  @State private var query = ""

  var body: some View {
    @Bindable var model = model
    let desk = model.desk
    let list = shown
    HStack(spacing: 0) {
      VStack(spacing: 0) {
        VStack(spacing: 8) {
          Picker("Status", selection: $filter) {
            Text("All").tag("all"); Text("Drafts").tag("draft"); Text("Sent").tag("sent")
            Text("Overdue").tag("overdue"); Text("Paid").tag("paid"); Text("Archived").tag("archived")
          }
          .pickerStyle(.segmented).labelsHidden()
          Picker("Client", selection: $client) {
            Text("All clients").tag("all")
            Text("No client").tag("none")
            Divider()
            ForEach(desk.clients.filter { filter == "archived" ? $0.isArchived : !$0.isArchived }) { c in Text(c.name).tag(c.id) }
          }
          .labelsHidden()
        }
        .padding(10)
        Divider()
        if list.isEmpty {
          ContentUnavailableView {
            Label(desk.liveInvoices.isEmpty ? "No invoices yet" : "Nothing here", systemImage: "doc.text")
          } description: {
            Text(desk.liveInvoices.isEmpty ? "An invoice bills a project's time or part of its price." : "No invoices match these filters.")
          } actions: {
            if desk.liveInvoices.isEmpty { Button("New Invoice…") { creating = true }.disabled(desk.readOnly) }
          }
        } else {
          List(list, selection: $model.invoiceID) { inv in
            InvoiceListRow(invoice: inv).tag(inv.id)
              .contextMenu { InvoiceMenu(invoice: inv) }
          }
          .listStyle(.inset)
        }
      }
      .frame(width: 340)
      Divider()
      Group {
        if let id = model.invoiceID, desk.invoice(id) != nil {
          InvoicePage(invoiceID: id).id(id)
        } else {
          ContentUnavailableView("No invoice open", systemImage: "doc.text", description: Text("Choose one from the list."))
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
    .searchable(text: $query, placement: .toolbar, prompt: "Search invoices")
    .toolbar {
      ToolbarItem(placement: .secondaryAction) {
        Button { creating = true } label: { Label("New Invoice", systemImage: "doc.badge.plus") }
          .disabled(desk.readOnly)
          .help("New invoice")
      }
    }
    .sheet(isPresented: $creating) { NewInvoiceSheet(projectID: nil).environment(model) }
    .modifier(InvoiceQuestions())
    .onAppear {
      client = Self.readClient(desk.space)
      if model.invoiceID == nil || desk.invoice(model.invoiceID) == nil { model.invoiceID = shown.first?.id }
    }
    .onChange(of: client) { _, v in Self.writeClient(desk.space, v) }
    .onChange(of: desk.space) { _, s in client = Self.readClient(s) }
  }

  private var shown: [InvoiceRow] {
    let desk = model.desk
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return desk.liveInvoices.filter { i in
      guard desk.inScope(i) else { return false }
      let archived = desk.invoiceArchived(i)
      if filter == "archived" { if !archived { return false } } else if archived { return false }
      if filter != "all" && filter != "archived" && desk.status(i) != filter { return false }
      if client == "none" { if i.clientId != nil { return false } } else if client != "all" && i.clientId != client { return false }
      if !q.isEmpty && !(i.id.lowercased().contains(q) || i.project.lowercased().contains(q) || desk.clientName(i.clientId).lowercased().contains(q)) { return false }
      return true
    }
    .sorted { ($0.issued ?? "") == ($1.issued ?? "") ? $0.id > $1.id : ($0.issued ?? "") > ($1.issued ?? "") }
  }

  private static let key = "involet.invclient.v1"
  static func readClient(_ space: String) -> String {
    ((UserDefaults.standard.dictionary(forKey: key) as? [String: String]) ?? [:])[space.isEmpty ? "personal" : space] ?? "all"
  }
  static func writeClient(_ space: String, _ value: String) {
    var all = (UserDefaults.standard.dictionary(forKey: key) as? [String: String]) ?? [:]
    all[space.isEmpty ? "personal" : space] = value
    UserDefaults.standard.set(all, forKey: key)
  }
}

struct StatusBadge: View {
  var status: String
  var body: some View {
    switch status {
    case "paid": Badge(text: "Paid", fill: Ink.paidFill)
    case "overdue": Badge(text: "Overdue", fill: Ink.overdueFill)
    case "sent": Badge(text: "Sent", fill: Ink.sentFill)
    case "void": Badge(text: "Void", fill: Ink.draftFill)
    default: Badge(text: "Draft", fill: Ink.draftFill)
    }
  }
}

struct InvoiceListRow: View {
  @Environment(AppModel.self) private var model
  var invoice: InvoiceRow

  var body: some View {
    let desk = model.desk
    let st = desk.status(invoice)
    let c = desk.clientName(invoice.clientId)
    HStack(alignment: .top, spacing: 10) {
      ClientMark(client: desk.client(invoice.clientId), size: 26)
      VStack(alignment: .leading, spacing: 2) {
        HStack {
          Text(c.isEmpty ? invoice.project : c).fontWeight(.medium).lineLimit(1)
          Spacer()
          Text(desk.money(invoice.total, invoice.currency)).monospacedDigit().foregroundStyle(st == "overdue" ? Ink.red : .primary)
        }
        HStack {
          Text(invoice.id + " · " + (st == "overdue" ? "\(desk.daysOverdue(invoice)) days late" : (st == "paid" ? "paid" : "due " + Clock.short(invoice.due ?? ""))))
            .font(.callout).foregroundStyle(.secondary).lineLimit(1)
          Spacer()
          StatusBadge(status: st)
        }
      }
    }
    .padding(.vertical, 3)
  }
}

/* The invoice's actions, on its row, its page and its toolbar. */
struct InvoiceMenu: View {
  @Environment(AppModel.self) private var model
  var invoice: InvoiceRow

  var body: some View {
    let desk = model.desk
    let i = invoice
    let st = desk.status(i)
    Group {
      if i.status == "draft" {
        Button("Mark as Sent") { desk.markSent(i.id) }
      } else if st != "paid" {
        Button("Unmark Sent") { desk.unmarkSent(i.id) }
      }
      if i.status == "paid" {
        Button("Mark as Unpaid") { desk.unmarkPaid(i.id) }
      } else {
        Button("Mark as Paid") { desk.markPaid(i.id) }
      }
      Divider()
      Button("Export PDF…") { PDFExport.save(i, desk: desk) }
      Divider()
      Button("Roll Back Invoice…") { model.ask = .rollback(i.id) }
      Button("Delete Invoice…", role: .destructive) { model.ask = .deleteInvoice(i.id) }
    }
    .disabled(desk.readOnly)
  }
}

/* What the window asks before an invoice action that moves money around. */
enum WindowQuestion: Identifiable, Equatable {
  case rollback(String), deleteInvoice(String)
  var id: String {
    switch self { case .rollback(let i): "r" + i; case .deleteInvoice(let i): "d" + i }
  }
}

struct InvoiceQuestions: ViewModifier {
  @Environment(AppModel.self) private var model
  func body(content: Content) -> some View {
    @Bindable var model = model
    content.confirmationDialog(title, isPresented: Binding(get: { model.ask != nil }, set: { if !$0 { model.ask = nil } }), presenting: model.ask) { q in
      switch q {
      case .rollback(let id):
        Button("Roll Back") { model.desk.rollback(id); if model.invoiceID == id { model.invoiceID = nil } }
      case .deleteInvoice(let id):
        Button("Delete Invoice", role: .destructive) { model.desk.deleteInvoice(id); if model.invoiceID == id { model.invoiceID = nil } }
      }
    } message: { q in
      switch q {
      case .rollback: Text("The time it billed goes back to unbilled and the project gets its value back, so the work can be invoiced again. The invoice moves to the trash.")
      case .deleteInvoice: Text("The document moves to the trash. The time it billed stays billed; roll it back instead to bill that time again.")
      }
    }
  }
  private var title: String {
    switch model.ask {
    case .rollback(let id): "Roll back \(id)?"
    case .deleteInvoice(let id): "Delete \(id)?"
    case nil: ""
    }
  }
}

/* The document: who it bills, the dates, the lines and the sums. */
struct InvoicePage: View {
  @Environment(AppModel.self) private var model
  var invoiceID: String
  @State private var notes = ""
  @State private var editingLine: LineEdit?

  struct LineEdit: Identifiable { var id = UUID(); var index: Int?; var line: InvoiceRow.Line }

  var body: some View {
    let desk = model.desk
    if let inv = desk.invoice(invoiceID) {
      let draft = inv.status == "draft" && !desk.readOnly
      let st = desk.status(inv)
      let client = desk.client(inv.clientId)
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 4) {
              Text(client?.name ?? "No client").font(Face.title(26))
              if let c = client, !c.contact.isEmpty { Text(c.contact).foregroundStyle(.secondary) }
              Button(inv.project) { if let p = inv.projectId { model.openProject(p) } }.buttonStyle(.link)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
              Text(inv.id).font(Face.figure(18, .medium)).textSelection(.enabled)
              StatusBadge(status: st)
              if st == "overdue" { Text("\(desk.daysOverdue(inv)) days late").font(.callout).foregroundStyle(Ink.red) }
            }
          }
          Grid(alignment: .leading, horizontalSpacing: 18, verticalSpacing: 8) {
            GridRow {
              Text("Issued").foregroundStyle(.secondary)
              dateField(inv.issued, draft) { v in if var x = desk.invoice(inv.id) { x.issued = v; desk.saveInvoice(x) } }
              Text("Due").foregroundStyle(.secondary)
              dateField(inv.due, draft) { v in if var x = desk.invoice(inv.id) { x.due = v; desk.saveInvoice(x) } }
            }
            if let s = inv.sentAt { GridRow { Text("Sent").foregroundStyle(.secondary); Text(Clock.long(Clock.localDay(s))) } }
            if let p = inv.paidAt { GridRow { Text("Paid").foregroundStyle(.secondary); Text(Clock.long(Clock.localDay(p))) } }
          }
          lines(inv, draft)
          sums(inv)
          if desk.inCompany { contact(inv, draft) }
          VStack(alignment: .leading, spacing: 6) {
            Text("Notes").font(.headline)
            if draft {
              TextField("What the work covered, a reference, a thank-you.", text: $notes, axis: .vertical)
                .lineLimit(2...6).textFieldStyle(.roundedBorder)
                .onSubmit(saveNotes)
              if notes != (inv.notes ?? "") { Button("Save Notes", action: saveNotes).controlSize(.small) }
            } else {
              Text(inv.notes ?? "No notes.").foregroundStyle(inv.notes == nil ? .secondary : .primary).textSelection(.enabled)
            }
          }
        }
        .padding(22)
        .frame(maxWidth: 820, alignment: .leading)
      }
      .toolbar {
        ToolbarItemGroup(placement: .secondaryAction) {
          if inv.status == "draft" {
            Button { desk.markSent(inv.id) } label: { Label("Mark as Sent", systemImage: "paperplane") }.disabled(desk.readOnly)
          }
          if inv.status != "paid" {
            Button { desk.markPaid(inv.id) } label: { Label("Mark as Paid", systemImage: "checkmark.circle") }.disabled(desk.readOnly)
          }
          Button { PDFExport.save(inv, desk: desk) } label: { Label("Export PDF", systemImage: "arrow.down.doc") }
          Menu { InvoiceMenu(invoice: inv) } label: { Label("More", systemImage: "ellipsis.circle") }
        }
      }
      .onAppear { notes = inv.notes ?? "" }
      .sheet(item: $editingLine) { e in
        LineSheet(edit: e, code: inv.currency) { line in
          var items = inv.lineItems
          if let i = e.index { if let line { items[i] = line } else { items.remove(at: i) } } else if let line { items.append(line) }
          desk.setLines(invoiceID, items)
        }
      }
    }
  }

  @ViewBuilder private func dateField(_ iso: String?, _ editable: Bool, _ set: @escaping (String) -> Void) -> some View {
    if editable {
      DatePicker("", selection: Binding(get: { Clock.date(iso ?? "").map { Clock.localDateFrom(utcDay: $0) } ?? Date() },
                                        set: { set(Clock.localFormatter.string(from: $0)) }), displayedComponents: .date)
        .labelsHidden().fixedSize()
    } else {
      Text(Clock.long(iso))
    }
  }

  private func lines(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    let items = inv.lineItems
    return VStack(alignment: .leading, spacing: 0) {
      HStack {
        Text("Item").frame(maxWidth: .infinity, alignment: .leading)
        Text("Hours").frame(width: 70, alignment: .trailing)
        Text("Rate").frame(width: 100, alignment: .trailing)
        Text("Amount").frame(width: 110, alignment: .trailing)
      }
      .font(.caption.weight(.medium)).foregroundStyle(.secondary).textCase(.uppercase)
      .padding(.horizontal, 12).padding(.vertical, 8)
      Divider()
      ForEach(Array(items.enumerated()), id: \.offset) { i, l in
        HStack(alignment: .top) {
          VStack(alignment: .leading, spacing: 1) {
            Text(l.description)
            if !l.detail.isEmpty { Text(l.detail).font(.caption).foregroundStyle(.secondary) }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          Text(l.quantity ?? "").frame(width: 70, alignment: .trailing)
          Text(l.rate.map { Money.text($0, inv.currency) } ?? "").frame(width: 100, alignment: .trailing)
          Text(Money.text(l.amount, inv.currency)).frame(width: 110, alignment: .trailing)
        }
        .monospacedDigit()
        .padding(.horizontal, 12).padding(.vertical, 8)
        .contentShape(Rectangle())
        .onTapGesture(count: 2) { if draft { editingLine = LineEdit(index: i, line: l) } }
        .contextMenu {
          if draft {
            Button("Edit Line…") { editingLine = LineEdit(index: i, line: l) }
            Button("Remove Line", role: .destructive) {
              var items = inv.lineItems; items.remove(at: i); model.desk.setLines(inv.id, items)
            }
          }
        }
        Divider()
      }
      if draft {
        Button { editingLine = LineEdit(index: nil, line: InvoiceRow.Line()) } label: { Label("Add a Line", systemImage: "plus") }
          .buttonStyle(.borderless).padding(10)
      }
    }
    .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.background.secondary))
  }

  private func sums(_ inv: InvoiceRow) -> some View {
    let desk = model.desk
    return VStack(alignment: .trailing, spacing: 6) {
      HStack { Text("Subtotal").foregroundStyle(.secondary); Spacer(); Text(Money.text(inv.subtotal, inv.currency)).monospacedDigit() }
      if inv.tax > 0 { HStack { Text(desk.business.taxLabel).foregroundStyle(.secondary); Spacer(); Text(Money.text(inv.tax, inv.currency)).monospacedDigit() } }
      Divider()
      HStack(alignment: .firstTextBaseline) {
        Text("Total").font(.headline)
        Spacer()
        Text(Money.text(inv.total, inv.currency)).font(Face.figure(28, .medium)).monospacedDigit()
      }
    }
    .frame(maxWidth: 320)
    .frame(maxWidth: .infinity, alignment: .trailing)
  }

  private func contact(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    let desk = model.desk
    return HStack {
      Text("Contact person").foregroundStyle(.secondary)
      if draft {
        Picker("", selection: Binding(get: { inv.contact?.id ?? "" }, set: { id in
          guard var x = desk.invoice(inv.id), let p = desk.person(id) else { return }
          x.contact = InvoiceContact(id: p.id, name: p.name, title: p.title, email: p.email, phone: p.phone)
          desk.saveInvoice(x)
        })) {
          if inv.contact == nil { Text("Nobody named").tag("") }
          ForEach(desk.people) { p in Text(p.name).tag(p.id) }
        }
        .labelsHidden().fixedSize()
      } else {
        Text(inv.contact?.name ?? "Nobody named")
      }
    }
  }

  private func saveNotes() {
    guard var x = model.desk.invoice(invoiceID) else { return }
    x.notes = present(notes)
    model.desk.saveInvoice(x)
  }
}

/* One line of a draft: what it is, and either hours at a rate or an amount. */
struct LineSheet: View {
  @Environment(\.dismiss) private var dismiss
  var edit: InvoicePage.LineEdit
  var code: String
  var done: (InvoiceRow.Line?) -> Void
  @State private var line = InvoiceRow.Line()
  @State private var hours = ""
  @State private var rate = ""
  @State private var amount = ""

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(edit.index == nil ? "Add a line" : "Edit line").font(Face.figure(20, .medium)).padding([.horizontal, .top], 20)
      Form {
        TextField("Description", text: $line.description)
        TextField("Detail", text: $line.detail, prompt: Text("A date, a reference"))
        TextField("Hours", text: $hours, prompt: Text("Leave empty for a fixed amount"))
        if !hours.isEmpty { TextField("Rate (\(code))", text: $rate) }
        if hours.isEmpty { TextField("Amount (\(code))", text: $amount) }
      }
      .formStyle(.grouped)
      HStack {
        if edit.index != nil { Button("Remove Line", role: .destructive) { done(nil); dismiss() } }
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("Save") {
          var l = line
          if let h = Double(hours.replacingOccurrences(of: ",", with: ".")), h > 0 {
            l.quantity = String(format: "%.2f", h); l.rate = Money.parse(rate); l.amount = h * Money.parse(rate)
          } else {
            l.quantity = nil; l.rate = nil; l.amount = Money.parse(amount)
          }
          done(l); dismiss()
        }
        .buttonStyle(.pill).keyboardShortcut(.defaultAction)
        .disabled(line.description.trimmingCharacters(in: .whitespaces).isEmpty)
      }
      .padding(20)
    }
    .frame(width: 440)
    .onAppear {
      line = edit.line
      hours = edit.line.quantity ?? ""
      rate = edit.line.rate.map { Money.plain($0) } ?? ""
      amount = edit.line.amount > 0 ? Money.plain(edit.line.amount) : ""
    }
  }
}

/* New invoice: a project, its unbilled time ticked (or an amount of a fixed
   price), the dates, the number, tax and notes; it is made as a draft. */
struct NewInvoiceSheet: View {
  @Environment(AppModel.self) private var model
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

  private var billable: [ProjectRow] { model.desk.activeProjects.filter { $0.model != "recurring" } }

  var body: some View {
    let desk = model.desk
    let p = desk.project(project)
    let spec = p.map(makeSpec)
    let sums = spec.map { desk.draft($0) }
    let over = p.map { $0.model == "fixed" && Money.parse(amount) > max(0, $0.price - $0.billed) + 0.005 } ?? false
    VStack(alignment: .leading, spacing: 0) {
      Text("New invoice").font(Face.figure(20, .medium)).padding([.horizontal, .top], 20)
      if billable.isEmpty {
        ContentUnavailableView("Nothing to invoice yet", systemImage: "folder.badge.plus",
                               description: Text("An invoice bills a project. Make one, track time on it, and it turns up here ready to bill."))
          .frame(height: 220)
      } else {
        Form {
          Picker("Project", selection: $project) {
            ForEach(billable) { b in Text(b.name + (desk.clientName(b.clientId).isEmpty ? "" : " · " + desk.clientName(b.clientId))).tag(b.id) }
          }
          if let p {
            if p.model == "hourly" { timePicker(p) } else { amountField(p, over) }
            DatePicker("Issued", selection: $issued, displayedComponents: .date)
            Picker("Payment terms", selection: $terms) {
              Text("On receipt").tag(0); Text("7 days").tag(7); Text("14 days").tag(14); Text("30 days").tag(30); Text("60 days").tag(60)
            }
            TextField("Number", text: $number)
            if p.model == "hourly" {
              Toggle("Show time entry detail", isOn: $detail)
                .help("A line per entry with its date; off, one line for the project.")
            }
            if desk.business.taxRate > 0 { Toggle("Add " + desk.business.taxLabel + " at " + Money.plain(desk.business.taxRate) + "%", isOn: $taxed) }
            if desk.inCompany, !desk.people.isEmpty {
              Picker("Contact person", selection: $contact) { ForEach(desk.people) { Text($0.name).tag($0.id) } }
            }
            TextField("Notes", text: $notes, prompt: Text("What the work covered, a reference, a thank-you."), axis: .vertical).lineLimit(2...4)
            if let s = sums {
              LabeledContent("Subtotal", value: desk.money(s.subtotal, spec?.currency))
              if s.tax > 0 { LabeledContent(desk.business.taxLabel, value: desk.money(s.tax, spec?.currency)) }
              LabeledContent("Total") { Text(desk.money(s.total, spec?.currency)).font(Face.figure(22, .medium)) }
            }
          }
        }
        .formStyle(.grouped)
      }
      HStack {
        Spacer()
        Button("Cancel") { dismiss() }.keyboardShortcut(.cancelAction)
        Button("Create the Draft") {
          guard let s = spec else { return }
          let inv = desk.createInvoice(s)
          dismiss()
          model.openInvoice(inv.id)
        }
        .buttonStyle(.pill).keyboardShortcut(.defaultAction)
        .disabled((sums?.subtotal ?? 0) <= 0 || over || desk.readOnly)
      }
      .padding(20)
    }
    .frame(width: 560, height: billable.isEmpty ? 340 : 640)
    .onAppear(perform: seed)
    .onChange(of: project) { _, _ in pickDefaults() }
  }

  private func seed() {
    guard !ready else { return }
    ready = true
    let desk = model.desk
    number = desk.nextNumber()
    terms = DeskStore.days(fromTerms: desk.business.paymentTerms)
    if ![0, 7, 14, 30, 60].contains(terms) { terms = 14 }
    contact = desk.me?.id ?? desk.people.first?.id ?? ""
    let start = projectID.flatMap { id in billable.first { $0.id == id } } ?? billable.max { desk.unbilledValue($0) < desk.unbilledValue($1) }
    project = start?.id ?? ""
    pickDefaults()
  }

  private func pickDefaults() {
    let desk = model.desk
    guard let p = desk.project(project) else { return }
    chosen = Set(desk.unbilledEntries(p).map(\.id))
    amount = p.model == "fixed" ? String(format: "%.2f", max(0, p.price - p.billed)) : ""
    /* a company invoice names the project's owner, as IVTEAM.contactFor does */
    if desk.inCompany, let owner = p.owner, desk.person(owner) != nil { contact = owner }
  }

  private func makeSpec(_ p: ProjectRow) -> DeskStore.NewInvoice {
    let desk = model.desk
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
    let desk = model.desk
    let time = desk.unbilledEntries(p)
    Section {
      if time.isEmpty {
        Text("Everything on this project is billed.").foregroundStyle(.secondary)
      } else {
        ForEach(time) { e in
          Toggle(isOn: Binding(get: { chosen.contains(e.id) }, set: { on in if on { chosen.insert(e.id) } else { chosen.remove(e.id) } })) {
            HStack {
              VStack(alignment: .leading, spacing: 1) {
                Text(e.description.isEmpty ? p.name : e.description).lineLimit(1)
                Text(Clock.short(e.date) + " · " + duration(e.minutes)).font(.caption).foregroundStyle(.secondary)
              }
              Spacer()
              Text(desk.money(e.minutes / 60 * p.rate)).monospacedDigit()
            }
          }
          .toggleStyle(.checkbox)
        }
      }
    } header: {
      HStack {
        Text("Unbilled time")
        Spacer()
        if !time.isEmpty {
          Button(chosen.count == time.count ? "Clear All" : "Bill the Rest") {
            chosen = chosen.count == time.count ? [] : Set(time.map(\.id))
          }
          .buttonStyle(.link)
        }
      }
    }
  }

  @ViewBuilder private func amountField(_ p: ProjectRow, _ over: Bool) -> some View {
    let desk = model.desk
    let left = max(0, p.price - p.billed)
    Section {
      TextField("Amount to bill", text: $amount)
      if over { Text("More than the remaining value").foregroundStyle(Ink.red) }
      HStack {
        Button("Bill the Rest") { amount = String(format: "%.2f", left) }
        Button("Half") { amount = String(format: "%.2f", left / 2) }
      }
    } header: {
      Text(desk.money(p.billed) + " of " + desk.money(p.price) + " is already billed.")
    }
  }
}

/* The PDF, saved where the person chooses, then shown in the Finder. */
enum PDFExport {
  static func save(_ inv: InvoiceRow, desk: DeskStore) {
    Task {
      guard let url = await InvoicePDF.file(inv, desk: desk) else { return }
      let panel = NSSavePanel()
      panel.nameFieldStringValue = url.lastPathComponent
      panel.allowedContentTypes = [.pdf]
      panel.canCreateDirectories = true
      NSApp.activate()
      guard panel.runModal() == .OK, let dest = panel.url else { return }
      try? FileManager.default.removeItem(at: dest)
      do {
        try FileManager.default.copyItem(at: url, to: dest)
        NSWorkspace.shared.activateFileViewerSelecting([dest])
      } catch {
        AppModel.shared.trouble = "The PDF could not be saved there."
      }
    }
  }
}
