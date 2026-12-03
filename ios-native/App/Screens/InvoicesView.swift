import SwiftUI
import QuickLook

/* Invoices: a list with the desk's filters (status, client, archived) and
 * an invoice's page. A draft is edited in place (dates, lines, notes, the
 * contact person); a sent one is a record with Mark as paid, Unmark, Roll
 * back and Delete. The PDF is drawn on the device (InvoicePDF), previewed
 * with Quick Look and shared with the share sheet. */
struct InvoicesSplit: View {
  @Environment(Navigator.self) private var nav

  var body: some View {
    @Bindable var nav = nav
    NavigationSplitView {
      InvoicesList(selection: $nav.invoice).homeButton()
    } detail: {
      NavigationStack(path: $nav.invoicePath) {
        if let id = nav.invoice {
          InvoiceDetail(id: id).id(id).routes()
        } else {
          ContentUnavailableView("Choose an invoice", systemImage: "doc.text",
                                 description: Text("Its lines, dates and PDF show here."))
        }
      }
    }
  }
}

enum InvoiceFilter: String, CaseIterable, Identifiable {
  case all, draft, sent, overdue, paid, archived
  var id: String { rawValue }
  var title: String {
    switch self {
    case .all: "All"
    case .draft: "Drafts"
    case .sent: "Sent"
    case .overdue: "Overdue"
    case .paid: "Paid"
    case .archived: "Archived"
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

private struct InvoicesList: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Navigator.self) private var nav
  @Binding var selection: String?
  @State private var filter: InvoiceFilter = .all
  @State private var client = "all"
  @State private var query = ""

  var body: some View {
    let list = shown
    List(selection: $selection) {
      Section {
        HStack(alignment: .top) {
          Figure(label: "Outstanding", value: desk.money(desk.outstanding))
          Figure(label: "Overdue", value: desk.money(desk.overdue.reduce(0) { $0 + $1.total }),
                 tone: desk.overdue.isEmpty ? nil : Brand.red)
        }
        .padding(.vertical, 4)
      }
      if desk.inCompany { MemberPickerRow() }
      if desk.readOnly { ReadOnlyRow() }
      Section {
        ForEach(list) { inv in
          InvoiceRowView(invoice: inv)
            .tag(inv.id)
            .contextMenu { InvoiceActions(invoice: inv) }
            .swipeActions(edge: .leading) {
              if !desk.readOnly {
                if inv.status == "draft" {
                  Button("Sent", systemImage: "paperplane") { desk.markSent(inv.id) }.tint(.blue)
                } else if inv.status != "paid" {
                  Button("Paid", systemImage: "checkmark.circle") { desk.markPaid(inv.id) }.tint(.green)
                }
              }
            }
        }
      }
    }
    .overlay {
      if desk.loaded && list.isEmpty {
        if !query.isEmpty {
          ContentUnavailableView.search(text: query)
        } else if desk.scoped && !desk.liveInvoices.isEmpty && !desk.liveInvoices.contains(where: { desk.inScope($0) }) {
          MemberEmptyView(what: "invoices")
        } else if desk.liveInvoices.isEmpty {
          ContentUnavailableView {
            Label("No invoices yet", systemImage: "doc.text")
          } description: {
            Text("Bill a project and the invoice shows up here.")
          } actions: {
            Button("New invoice") { nav.newInvoiceFor = .some(nil) }
              .buttonStyle(.borderedProminent)
              .disabled(desk.readOnly)
          }
        } else {
          ContentUnavailableView("Nothing here", systemImage: "line.3.horizontal.decrease.circle",
                                 description: Text("No invoices match these filters."))
        }
      }
    }
    .navigationTitle(filter == .all ? "Invoices" : filter.title)
    .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Numbers, clients or projects")
    .refreshable { await session.refresh() }
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        Menu("Filter", systemImage: filter == .all && client == "all"
             ? "line.3.horizontal.decrease" : "line.3.horizontal.decrease.circle.fill") {
          Picker("Status", selection: $filter) {
            ForEach(InvoiceFilter.allCases) { f in
              if f != .archived || desk.clients.contains(where: \.isArchived) { Text(f.title).tag(f) }
            }
          }
          Picker("Client", selection: $client) {
            Text("All clients").tag("all")
            ForEach(desk.clients.filter { filter == .archived ? $0.isArchived : !$0.isArchived }
              .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }) { c in
              Text(c.name).tag(c.id)
            }
            Text("No client").tag("none")
          }
          .pickerStyle(.menu)
        }
      }
      ToolbarSpacer(.fixed, placement: .topBarTrailing)
      ToolbarItem(placement: .topBarTrailing) {
        Button("New invoice", systemImage: "plus") { nav.newInvoiceFor = .some(nil) }
          .disabled(desk.readOnly)
      }
    }
    .onAppear { client = ClientFilter.read(desk.space) }
    .onChange(of: client) { _, v in ClientFilter.write(desk.space, v) }
    .onChange(of: desk.space) { _, s in client = ClientFilter.read(s) }
  }

  private var shown: [InvoiceRow] {
    let q = query.trimmingCharacters(in: .whitespaces).lowercased()
    return desk.liveInvoices.filter { i in
      guard desk.inScope(i) else { return false }
      let archived = desk.invoiceArchived(i)
      if filter == .archived { if !archived { return false } } else if archived { return false }
      switch filter {
      case .draft: if i.status != "draft" { return false }
      case .sent: if desk.status(i) != "sent" { return false }
      case .overdue: if desk.status(i) != "overdue" { return false }
      case .paid: if i.status != "paid" { return false }
      default: break
      }
      if client == "none", !(i.clientId == nil || desk.client(i.clientId) == nil) { return false }
      if client != "all", client != "none", i.clientId != client { return false }
      if !q.isEmpty {
        let hay = [i.id, desk.clientName(i.clientId), i.project].joined(separator: " ").lowercased()
        if !hay.contains(q) { return false }
      }
      return true
    }
    /* newest first: by the day issued, then by number */
    .sorted { ($0.issued ?? "", $0.id) > ($1.issued ?? "", $1.id) }
  }
}

/* An invoice in a list: who it bills, its number and state, the total. */
struct InvoiceRowView: View {
  @Environment(DeskStore.self) private var desk
  var invoice: InvoiceRow

  var body: some View {
    let i = invoice
    let st = desk.status(i)
    HStack(spacing: 12) {
      ClientLogo(client: desk.client(i.clientId), size: 36)
      VStack(alignment: .leading, spacing: 2) {
        Text(desk.clientName(i.clientId).isEmpty ? (i.project.isEmpty ? i.id : i.project) : desk.clientName(i.clientId))
          .font(.body.weight(.medium)).lineLimit(1)
        Text(sub(i, st)).font(.subheadline)
          .foregroundStyle(st == "overdue" ? Brand.red : .secondary).lineLimit(1)
      }
      Spacer(minLength: 6)
      VStack(alignment: .trailing, spacing: 4) {
        Text(desk.money(i.total, i.currency)).font(.body.weight(.medium)).monospacedDigit()
        StatusBadge(status: st)
      }
    }
    .padding(.vertical, 2)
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

/* What an invoice offers: the desk's own list. */
struct InvoiceActions: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav
  var invoice: InvoiceRow

  var body: some View {
    let i = invoice
    let st = desk.status(i)
    if desk.readOnly {
      Text("This company is read-only")
    } else {
      if i.status == "draft" {
        Button("Mark as sent", systemImage: "paperplane") { desk.markSent(i.id) }
      } else if st != "paid" {
        Button("Unmark sent", systemImage: "arrow.uturn.backward") { desk.unmarkSent(i.id) }
      }
      if i.status == "paid" {
        Button("Mark as unpaid", systemImage: "arrow.counterclockwise") { desk.unmarkPaid(i.id) }
      } else {
        Button("Mark as paid", systemImage: "checkmark.circle") { desk.markPaid(i.id) }
      }
      Divider()
      Button("Roll back invoice", systemImage: "arrow.uturn.backward.circle") {
        desk.rollback(i.id)
        if nav.invoice == i.id { nav.invoice = nil }
      }
      Button("Delete invoice", systemImage: "trash", role: .destructive) {
        desk.deleteInvoice(i.id)
        if nav.invoice == i.id { nav.invoice = nil }
      }
    }
  }
}

/* An invoice's own page. */
struct InvoiceDetail: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Navigator.self) private var nav
  var id: String

  @State private var notes = ""
  @State private var editingLine: LineEdit?
  @State private var pdf: URL?
  @State private var preview: URL?

  struct LineEdit: Identifiable { var id = UUID(); var index: Int?; var line: InvoiceRow.Line }

  var body: some View {
    if let inv = desk.invoice(id) {
      let draft = inv.status == "draft" && !desk.readOnly
      let st = desk.status(inv)
      List {
        Section {
          HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 4) {
              Text(desk.clientName(inv.clientId).isEmpty ? "No client" : desk.clientName(inv.clientId)).font(.headline)
              if !inv.project.isEmpty { Text(inv.project).font(.subheadline).foregroundStyle(.secondary) }
            }
            Spacer()
            StatusBadge(status: st)
          }
          Text(desk.money(inv.total, inv.currency))
            .font(.system(size: 40, weight: .semibold, design: .rounded)).monospacedDigit()
            .contentTransition(.numericText())
          dateRow("Issued", inv.issued, editable: draft) { v in if var x = desk.invoice(id) { x.issued = v; desk.saveInvoice(x) } }
          dateRow("Due", inv.due, editable: draft) { v in if var x = desk.invoice(id) { x.due = v; desk.saveInvoice(x) } }
          if st == "overdue" {
            Label("\(desk.daysOverdue(inv)) days overdue", systemImage: "exclamationmark.triangle.fill")
              .foregroundStyle(Brand.red)
          }
        }

        if !desk.readOnly { actions(inv, st) }

        Section("Lines") {
          ForEach(Array(inv.lineItems.enumerated()), id: \.offset) { at, l in
            Button { if draft { editingLine = LineEdit(index: at, line: l) } } label: {
              HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 2) {
                  Text(l.description).foregroundStyle(.primary)
                  let sub = [l.detail, l.quantity.map { q in q + " h × " + desk.money(l.rate ?? 0, inv.currency) } ?? ""].filter { !$0.isEmpty }
                  if !sub.isEmpty { Text(sub.joined(separator: " · ")).font(.subheadline).foregroundStyle(.secondary) }
                }
                Spacer()
                Text(desk.money(l.amount, inv.currency)).monospacedDigit().foregroundStyle(.primary)
              }
            }
            .disabled(!draft)
            .deleteDisabled(!draft)
          }
          .onDelete { offsets in
            var items = inv.lineItems
            items.remove(atOffsets: offsets)
            desk.setLines(id, items)
          }
          if draft {
            Button("Add a line", systemImage: "plus") { editingLine = LineEdit(index: nil, line: InvoiceRow.Line()) }
          }
          LabeledContent("Subtotal", value: desk.money(inv.subtotal, inv.currency))
          LabeledContent(desk.business.taxLabel + " · " + Money.plain(((inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : desk.business.taxRate) * 100).rounded() / 100) + "%",
                         value: desk.money(inv.tax, inv.currency))
          LabeledContent {
            Text(desk.money(inv.total, inv.currency)).font(.headline).monospacedDigit()
          } label: {
            Text("Total").font(.headline)
          }
        }

        if desk.inCompany { contactSection(inv, draft) }

        Section("Notes") {
          if draft {
            TextField("What the work covered, a reference, a thank-you.", text: $notes, axis: .vertical)
              .lineLimit(2...8)
              .onChange(of: notes) { _, _ in saveNotes() }
          } else {
            Text((inv.notes ?? "").isEmpty ? "None" : (inv.notes ?? "")).foregroundStyle(.secondary)
          }
        }
      }
      .navigationTitle(inv.id)
      .navigationBarTitleDisplayMode(.inline)
      .refreshable { await session.refresh() }
      .toolbar {
        ToolbarItem(placement: .topBarTrailing) {
          if let pdf {
            ShareLink(item: pdf, preview: SharePreview(inv.id + ".pdf", image: Image(systemName: "doc.richtext")))
          } else {
            ProgressView()
          }
        }
        ToolbarSpacer(.fixed, placement: .topBarTrailing)
        ToolbarItem(placement: .topBarTrailing) {
          Menu("Invoice actions", systemImage: "ellipsis") {
            Button("Preview PDF", systemImage: "doc.viewfinder") { preview = pdf }.disabled(pdf == nil)
            InvoiceActions(invoice: inv)
          }
        }
      }
      .quickLookPreview($preview)
      .sheet(item: $editingLine) { edit in
        LineEditor(line: edit.line, isNew: edit.index == nil) { result in
          var items = inv.lineItems
          if let i = edit.index {
            if let r = result { items[i] = r } else { items.remove(at: i) }
          } else if let r = result {
            items.append(r)
          }
          desk.setLines(id, items)
        }
      }
      .task(id: Wire.fingerprint(inv)) {
        /* the PDF follows the invoice: drawn again after every change */
        try? await Task.sleep(for: .milliseconds(300))
        pdf = await InvoicePDF.file(desk.invoice(id) ?? inv, desk: desk)
      }
      .onAppear { notes = inv.notes ?? "" }
      .userActivity("app.involets.open") { a in
        a.title = inv.id
        a.userInfo = ["id": "invoice:" + inv.id]
      }
    } else {
      ContentUnavailableView("This invoice is gone", systemImage: "doc.text",
                             description: Text("It may be in the trash."))
    }
  }

  @ViewBuilder private func actions(_ inv: InvoiceRow, _ st: String) -> some View {
    Section {
      HStack(spacing: 10) {
        if inv.status == "draft" {
          Button { desk.markSent(inv.id) } label: {
            Label("Mark as sent", systemImage: "paperplane").frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          Button { desk.markPaid(inv.id) } label: {
            Label("Paid", systemImage: "checkmark.circle").frame(maxWidth: .infinity)
          }
          .buttonStyle(.bordered)
        } else if st != "paid" {
          Button { desk.markPaid(inv.id) } label: {
            Label("Mark as paid", systemImage: "checkmark.circle").frame(maxWidth: .infinity)
          }
          .buttonStyle(.borderedProminent)
          .tint(.green)
        } else {
          Label(inv.paidAt.map { "Paid " + Clock.long(Clock.localDay($0)) } ?? "Paid", systemImage: "checkmark.circle.fill")
            .foregroundStyle(.green)
            .frame(maxWidth: .infinity)
        }
      }
      .controlSize(.large)
      .listRowBackground(Color.clear)
      .listRowInsets(EdgeInsets())
      .sensoryFeedback(.success, trigger: inv.status)
    }
  }

  @ViewBuilder private func dateRow(_ label: String, _ iso: String?, editable: Bool, _ set: @escaping (String) -> Void) -> some View {
    if editable {
      DatePicker(label, selection: Binding(get: { Clock.date(iso ?? "") ?? Date() },
                                           set: { set(Clock.localFormatter.string(from: $0)) }),
                 displayedComponents: .date)
    } else {
      LabeledContent(label, value: iso.map { Clock.long($0) } ?? "None")
    }
  }

  @ViewBuilder private func contactSection(_ inv: InvoiceRow, _ draft: Bool) -> some View {
    Section {
      if draft && !desk.people.isEmpty {
        Picker("Contact person", selection: Binding(get: { inv.contact?.id ?? "" }, set: { pid in
          guard var x = desk.invoice(id), let p = desk.person(pid) else { return }
          x.contact = InvoiceContact(id: p.id, name: p.name, title: p.title, email: p.email, phone: p.phone)
          desk.saveInvoice(x)
        })) {
          if inv.contact == nil { Text("Nobody named").tag("") }
          ForEach(desk.people) { p in Text(p.name).tag(p.id) }
        }
      } else {
        LabeledContent("Contact person", value: inv.contact?.name ?? "Nobody named")
      }
    } footer: {
      Text("The person named on the invoice, with their email and phone.")
    }
  }

  private func saveNotes() {
    guard var x = desk.invoice(id) else { return }
    let n = present(notes)
    guard n != x.notes else { return }
    x.notes = n
    desk.saveInvoice(x)
  }
}

/* One line of a draft: the words, and hours at a rate or an amount. */
struct LineEditor: View {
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
    NavigationStack {
      Form {
        Section {
          TextField("Description", text: $description, prompt: Text("Design review"))
          TextField("Detail", text: $detail, prompt: Text("23 Oct"))
        }
        Section {
          Picker("Charge", selection: $hourly) {
            Text("Hours × rate").tag(true)
            Text("Amount").tag(false)
          }
          .pickerStyle(.segmented)
          .listRowBackground(Color.clear)
          .listRowInsets(EdgeInsets())
          if hourly {
            LabeledContent("Hours") { TextField("1.50", text: $hours).keyboardType(.decimalPad).multilineTextAlignment(.trailing) }
            LabeledContent("Rate") { TextField("95", text: $rate).keyboardType(.decimalPad).multilineTextAlignment(.trailing) }
          } else {
            LabeledContent("Amount") { TextField("250", text: $amount).keyboardType(.decimalPad).multilineTextAlignment(.trailing) }
          }
        }
        if !isNew {
          Section { Button("Remove this line", role: .destructive) { done(nil); dismiss() } }
        }
      }
      .navigationTitle(isNew ? "Add a line" : "Edit line")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button("Save", systemImage: "checkmark") {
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
          .disabled(description.trimmingCharacters(in: .whitespaces).isEmpty)
        }
      }
      .onAppear {
        description = line.description; detail = line.detail
        hourly = line.quantity != nil || isNew
        hours = line.quantity ?? ""; rate = line.rate.map { Money.plain($0) } ?? ""
        amount = line.amount > 0 ? Money.plain(line.amount) : ""
      }
    }
    .presentationDetents([.medium, .large])
  }
}

/* New invoice: the project, then its time or an amount, the dates and the
   sums, in the system's form. */
struct NewInvoiceSheet: View {
  @Environment(DeskStore.self) private var desk
  @Environment(Navigator.self) private var nav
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
    NavigationStack {
      Group {
        if billable.isEmpty {
          ContentUnavailableView("Nothing to invoice yet", systemImage: "folder.badge.plus",
                                 description: Text("An invoice bills a project. Make one, track time on it, and it turns up here ready to bill."))
        } else {
          Form {
            Section {
              Picker("Project", selection: $project) {
                ForEach(billable) { b in
                  Text(b.name + (desk.clientName(b.clientId).isEmpty ? "" : " · " + desk.clientName(b.clientId))).tag(b.id)
                }
              }
              .pickerStyle(.navigationLink)
            }
            if let p {
              if p.model == "hourly" { timeSection(p) } else { amountSection(p, over) }
              Section {
                DatePicker("Issued", selection: $issued, displayedComponents: .date)
                Picker("Payment terms", selection: $terms) {
                  Text("On receipt").tag(0)
                  Text("7 days").tag(7)
                  Text("14 days").tag(14)
                  Text("30 days").tag(30)
                  Text("60 days").tag(60)
                }
                LabeledContent("Number") {
                  TextField("Number", text: $number).multilineTextAlignment(.trailing)
                    .textInputAutocapitalization(.characters).autocorrectionDisabled()
                }
                if p.model == "hourly" {
                  Toggle(isOn: $detail) {
                    Text("Show each entry")
                    Text("A line per entry with its date; off, one line for the project.")
                  }
                }
                if desk.business.taxRate > 0 {
                  Toggle("Add \(desk.business.taxLabel) at \(Money.plain(desk.business.taxRate))%", isOn: $taxed)
                }
                if desk.inCompany, !desk.people.isEmpty {
                  Picker("Contact person", selection: $contact) {
                    ForEach(desk.people) { person in Text(person.name).tag(person.id) }
                  }
                }
              }
              Section("Notes") {
                TextField("What the work covered, a reference, a thank-you.", text: $notes, axis: .vertical)
                  .lineLimit(2...6)
              }
              if let s = sums {
                Section {
                  LabeledContent("Subtotal", value: desk.money(s.subtotal, spec?.currency))
                  if s.tax > 0 { LabeledContent(desk.business.taxLabel, value: desk.money(s.tax, spec?.currency)) }
                  LabeledContent {
                    Text(desk.money(s.total, spec?.currency)).font(.title3.weight(.semibold)).monospacedDigit()
                  } label: {
                    Text("Total").font(.headline)
                  }
                }
              }
            }
          }
          .scrollDismissesKeyboard(.interactively)
        }
      }
      .navigationTitle("New invoice")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        ToolbarItem(placement: .cancellationAction) {
          Button("Cancel", systemImage: "xmark", role: .cancel) { dismiss() }
        }
        ToolbarItem(placement: .confirmationAction) {
          Button("Create the draft", systemImage: "checkmark") {
            guard let s = spec else { return }
            let inv = desk.createInvoice(s)
            dismiss()
            nav.show(.invoice(inv.id))
          }
          .disabled((sums?.subtotal ?? 0) <= 0 || over || desk.readOnly)
        }
      }
      .onAppear(perform: seed)
      .onChange(of: project) { _, _ in pickDefaults() }
    }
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

  @ViewBuilder private func timeSection(_ p: ProjectRow) -> some View {
    let time = desk.unbilledEntries(p)
    Section {
      if time.isEmpty {
        Text("Everything on this project is billed.").foregroundStyle(.secondary)
      } else {
        ForEach(time) { e in
          Button {
            if chosen.contains(e.id) { chosen.remove(e.id) } else { chosen.insert(e.id) }
          } label: {
            HStack(spacing: 12) {
              Image(systemName: chosen.contains(e.id) ? "checkmark.circle.fill" : "circle")
                .font(.title3).foregroundStyle(chosen.contains(e.id) ? Color.accentColor : Color.secondary)
                .contentTransition(.symbolEffect(.replace))
              VStack(alignment: .leading, spacing: 2) {
                Text(e.description.isEmpty ? p.name : e.description).foregroundStyle(.primary).lineLimit(1)
                Text(Clock.short(e.date) + " · " + duration(Double(e.minutes))).font(.subheadline).foregroundStyle(.secondary)
              }
              Spacer()
              Text(desk.money(e.minutes / 60 * p.rate)).monospacedDigit().foregroundStyle(.primary)
            }
          }
          .sensoryFeedback(.selection, trigger: chosen.contains(e.id))
        }
      }
    } header: {
      HStack {
        Text("Unbilled time")
        Spacer()
        if !time.isEmpty {
          Button(chosen.count == time.count ? "Clear all" : "Select all") {
            chosen = chosen.count == time.count ? [] : Set(time.map(\.id))
          }
          .font(.subheadline).textCase(nil)
        }
      }
    }
  }

  @ViewBuilder private func amountSection(_ p: ProjectRow, _ over: Bool) -> some View {
    let left = max(0, p.price - p.billed)
    Section {
      LabeledContent("Amount to bill") {
        TextField("Amount", text: $amount).keyboardType(.decimalPad).multilineTextAlignment(.trailing)
      }
      HStack {
        Button("The rest") { amount = String(format: "%.2f", left) }
        Button("Half") { amount = String(format: "%.2f", left / 2) }
      }
      .buttonStyle(.bordered)
    } footer: {
      if over {
        Text("More than the remaining value.").foregroundStyle(Brand.red)
      } else {
        Text("\(desk.money(p.billed)) of \(desk.money(p.price)) is already billed.")
      }
    }
  }
}
