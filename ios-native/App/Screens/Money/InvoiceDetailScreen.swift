import SwiftUI

/* An invoice, as the web's InvoicePreviewScreen: the zoom (50%, Fit, 100%),
 * the ⋯ menu and the button for whatever comes next (Mark as sent, Mark as
 * paid, Mark as unpaid); the status, what has happened to it and the total;
 * the document itself on the deep page; then the rail: how late it is, its
 * notes, a draft's lines, the contact person in a company, and who it bills
 * with Export PDF. On a phone the rail comes under the document. */
struct InvoiceDetailScreen: View {
  var id: String
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav
  @Environment(Overlay.self) private var overlay
  @Environment(\.phone) private var phone

  @State private var zoom = "Fit"
  @State private var notes = ""
  @State private var area: CGFloat = 0
  @State private var docHeight: CGFloat = InvoiceDocument.height

  var body: some View {
    if let inv = desk.invoice(id) {
      ScreenScroll {
        head(inv)
        document(inv)
        if phone {
          rail(inv)
        }
      }
      .onAppear { notes = inv.notes ?? "" }
      .onChange(of: id) { _, _ in notes = desk.invoice(id)?.notes ?? "" }
      .sensoryFeedback(.success, trigger: inv.status)
      .userActivity("app.involets.open") { a in
        a.title = inv.id
        a.userInfo = ["id": "invoice:" + inv.id]
      }
    } else {
      ScreenScroll {
        EmptyState(icon: "file-text", title: "This invoice is gone", text: "It may be in the trash.")
      }
    }
  }

  // MARK: the head

  @ViewBuilder private func head(_ inv: InvoiceRow) -> some View {
    let st = desk.status(inv)
    ScreenHeader(title: inv.id) {
      Segmented(options: ["50%", "Fit", "100%"].map { ($0, $0) }, selection: $zoom, small: true)
      IconButton("ellipsis", label: "Invoice actions") {
        overlay.showMenu(InvoiceMenu.items(inv, desk: desk, overlay: overlay, onGone: gone), title: inv.id)
      }
      if !desk.readOnly { nextAct(inv) }
    }
    FlowRow(spacing: 14) {
      StatusBadge(st)
      Text(history(inv)).font(Typo.body).foregroundStyle(P.secondary)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: phone ? 360 : 520, alignment: .leading)
      Text(desk.money(inv.total, inv.currency))
        .font(Typo.moneyMd).monospacedDigit()
        .foregroundStyle(st == "overdue" ? P.redInk : P.ink)
    }
  }

  /* the button is whatever comes next */
  @ViewBuilder private func nextAct(_ inv: InvoiceRow) -> some View {
    if inv.status == "draft" {
      PaperButton("Mark as sent", icon: "send", size: .sm) { desk.markSent(inv.id); overlay.say(inv.id + " marked as sent") }
    } else if inv.status == "paid" {
      PaperButton("Mark as unpaid", icon: "rotate-ccw", kind: .secondary, size: .sm) {
        desk.unmarkPaid(inv.id)
        overlay.say(inv.id + (desk.invoice(inv.id)?.status == "draft" ? " is a draft again" : " is outstanding again"))
      }
    } else {
      PaperButton("Mark as paid", icon: "circle-check", size: .sm) { desk.markPaid(inv.id); overlay.say(inv.id + " marked as paid") }
    }
  }

  /* what has happened to it, in the order it happened */
  private func history(_ inv: InvoiceRow) -> String {
    let who = desk.clientName(inv.clientId)
    var s = (who.isEmpty ? "No client" : who) + " · issued " + Clock.short(inv.issued ?? "")
    if let sent = inv.sentAt { s += ", sent " + Clock.short(Clock.localDay(sent)) }
    if inv.status == "paid" {
      s += inv.paidAt.map { ", paid " + Clock.short(Clock.localDay($0)) } ?? ", paid"
    } else {
      s += ", due " + Clock.short(inv.due ?? "")
    }
    return s
  }

  private func gone() { nav.back() }

  // MARK: the document

  private var scale: CGFloat {
    let fit = area > 0 ? min(phone ? area / InvoiceDocument.width : 0.72, area / InvoiceDocument.width) : 0.42
    switch zoom {
    case "50%": return 0.5
    case "100%": return 1
    default: return fit
    }
  }

  @ViewBuilder private func document(_ inv: InvoiceRow) -> some View {
    let s = scale
    let doc = InvoiceDocument(invoice: inv)
      .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { docHeight = $0 }
      .scaleEffect(s, anchor: .topLeading)
      .frame(width: InvoiceDocument.width * s, height: docHeight * s, alignment: .topLeading)
    HStack(alignment: .top, spacing: 24) {
      Group {
        if InvoiceDocument.width * s > area + 0.5 {
          ScrollView(.horizontal, showsIndicators: true) { doc.padding(.bottom, 6) }
        } else {
          doc.frame(maxWidth: .infinity)
        }
      }
      .frame(maxWidth: .infinity)
      .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { area = $0 }
      .padding(phone ? 12 : 32)
      .background(P.pageDeep, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
      .animation(.snappy(duration: 0.25), value: zoom)
      if !phone {
        VStack(alignment: .leading, spacing: 16) { rail(inv) }.frame(width: 300)
      }
    }
  }

  // MARK: the rail

  @ViewBuilder private func rail(_ inv: InvoiceRow) -> some View {
    let draft = inv.status == "draft" && !desk.readOnly
    if desk.status(inv) == "overdue" {
      Notice(tone: .warning, title: "\(desk.daysOverdue(inv)) days late",
             text: "Export the PDF again and follow up with your client the way you usually do.")
    }

    Card(padding: 16) {
      CardLabel("Notes").padding(.bottom, 10)
      if desk.readOnly {
        Text((inv.notes ?? "").isEmpty ? "None" : (inv.notes ?? "")).font(Typo.body).foregroundStyle(P.secondary)
      } else {
        PaperTextArea(placeholder: "Anything the client should read with this invoice", text: $notes)
          .onChange(of: notes) { _, v in
            guard var x = desk.invoice(id), (x.notes ?? "") != v else { return }
            x.notes = v.isEmpty ? nil : v
            desk.saveInvoice(x)
          }
      }
      Text(notes.isEmpty ? "If you leave it empty, the invoice doesn't show this block." : "Printed on the invoice and in the PDF.")
        .font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 8)
    }

    if draft { linesCard(inv) }

    if desk.inCompany { contactCard(inv, draft: draft) }

    Card(padding: 16) {
      CardLabel("Billed to").padding(.bottom, 12)
      let c = desk.client(inv.clientId)
      VStack(alignment: .leading, spacing: 2) {
        Text(c?.contact.isEmpty == false ? c!.contact : (c?.name ?? "No client")).font(Typo.body).foregroundStyle(P.ink)
        if let e = c?.email, !e.isEmpty { Text(e).font(Typo.body).foregroundStyle(P.muted) }
      }
      Rule().padding(.vertical, 14)
      PaperButton("Export PDF", icon: "download", size: .sm, fill: true) {
        InvoiceMenu.sharePDF(inv, desk: desk, overlay: overlay)
      }
      Text("We don't email invoices for you. Send the PDF the way you usually write to your clients.")
        .font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 8)
    }
  }

  /* a draft's lines, each opening the line editor */
  private func linesCard(_ inv: InvoiceRow) -> some View {
    Card(padding: 16) {
      CardLabel("Lines").padding(.bottom, 6)
      let items = inv.lineItems
      ForEach(Array(items.enumerated()), id: \.offset) { at, l in
        Button { editLine(inv, at: at, l) } label: {
          HStack(alignment: .firstTextBaseline, spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
              Text(l.description.isEmpty ? "Untitled line" : l.description).font(Typo.body).foregroundStyle(P.ink)
              let sub = [l.detail, l.quantity.map { $0 + "h × " + desk.money(l.rate ?? 0, inv.currency) } ?? ""].filter { !$0.isEmpty }
              if !sub.isEmpty { Text(sub.joined(separator: " · ")).font(Typo.supporting).foregroundStyle(P.muted) }
            }
            Spacer(minLength: 6)
            Text(desk.money(l.amount, inv.currency)).font(Typo.body).monospacedDigit().foregroundStyle(P.ink)
          }
          .padding(.vertical, 10)
          .contentShape(.rect)
        }
        .buttonStyle(RowPress())
        .accessibilityHint("Edit this line")
        Rule()
      }
      PaperButton("Add a line", icon: "plus", kind: .secondary, size: .sm) { editLine(inv, at: nil, InvoiceRow.Line()) }
        .padding(.top, 12)
    }
  }

  private func editLine(_ inv: InvoiceRow, at: Int?, _ line: InvoiceRow.Line) {
    let invoiceID = inv.id
    overlay.present {
      LineEditorSheet(line: line, isNew: at == nil) { result in
        guard let cur = desk.invoice(invoiceID) else { return }
        var items = cur.lineItems
        if let at, at < items.count {
          if let r = result { items[at] = r } else { items.remove(at: at) }
        } else if let r = result {
          items.append(r)
        }
        desk.setLines(invoiceID, items)
      }
    }
  }

  /* the contact person: changeable while it is a draft; once sent it says
     what the client was sent */
  private func contactCard(_ inv: InvoiceRow, draft: Bool) -> some View {
    let owner = desk.project(inv.projectId)?.owner
    let shown = inv.contact ?? owner.flatMap { desk.person($0) }.map { InvoiceContact(id: $0.id, name: $0.name, title: $0.title, email: $0.email, phone: $0.phone) }
    let hint: String? = inv.contact != nil
      ? (inv.status != "draft" ? "Fixed once the invoice is sent." : nil)
      : shown != nil
        ? (inv.status != "draft"
           ? "The project\u{2019}s owner. This invoice was made before invoices named a contact person, so none prints on it."
           : "The project\u{2019}s owner, until you pick someone. It prints once picked.")
        : (inv.status != "draft" ? "Fixed once the invoice is sent." : "Nobody is named yet. Pick who the client should ask.")
    return Card(padding: 16) {
      CardLabel("Contact person").padding(.bottom, 10)
      ContactPicker(contact: shown, readOnly: !draft) { c in
        guard var x = desk.invoice(id) else { return }
        x.contact = c
        desk.saveInvoice(x)
      }
      if let hint { Text(hint).font(Typo.supporting).foregroundStyle(P.muted).padding(.top, 8) }
    }
  }
}

/* IVTEAM.ContactPicker: every person in the company, and under it exactly
   what the invoice will print. Read-only shows the printed lines alone. */
struct ContactPicker: View {
  var contact: InvoiceContact?
  var readOnly = false
  var onPick: (InvoiceContact) -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      if !readOnly {
        Button {
          overlay.showMenu(desk.people.map { p in
            Overlay.MenuItem(title: p.name + (p.title.isEmpty ? "" : " · " + p.title), checked: p.id == contact?.id) {
              onPick(InvoiceContact(id: p.id, name: p.name, title: p.title, email: p.email, phone: p.phone))
            }
          }, title: "Contact person")
        } label: {
          HStack(spacing: 9) {
            if let contact { InitialFace(name: contact.name, size: 22) }
            Text(contact?.name ?? "Pick someone").font(Typo.input).foregroundStyle(contact == nil ? P.muted : P.ink).lineLimit(1)
            Spacer(minLength: 6)
            Icon("chevron-down", size: 16).foregroundStyle(P.muted)
          }
          .padding(.horizontal, 14).frame(height: 44)
          .background(Color.white, in: Capsule())
          .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
          .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Contact person")
        .accessibilityValue(contact?.name ?? "Nobody")
      }
      if let c = contact {
        VStack(alignment: .leading, spacing: 2) {
          ForEach([[c.name, c.title], [c.email, c.phone]].map { $0.filter { !$0.isEmpty }.joined(separator: " · ") }.filter { !$0.isEmpty }, id: \.self) {
            Text($0).font(Typo.supporting).foregroundStyle(P.secondary)
          }
        }
      } else if readOnly {
        Text("Nobody named").font(Typo.body).foregroundStyle(P.secondary)
      }
    }
  }
}

/* One line of a draft (the old LineEditor, as the web's bottom sheet): the
   words, and hours at a rate or an amount. */
struct LineEditorSheet: View {
  var line: InvoiceRow.Line
  var isNew: Bool
  var done: (InvoiceRow.Line?) -> Void
  @Environment(Overlay.self) private var overlay

  @State private var description = ""
  @State private var detail = ""
  @State private var hourly = true
  @State private var hours = ""
  @State private var rate = ""
  @State private var amount = ""
  @State private var ready = false

  var body: some View {
    SheetLayout(title: isNew ? "Add a line" : "Edit line", primary: "Save",
                primaryDisabled: description.trimmingCharacters(in: .whitespaces).isEmpty, onPrimary: save) {
      PillField("Description", placeholder: "Design review", text: $description)
      PillField("Detail", placeholder: "23 Oct", text: $detail)
      Segmented(options: [(true, "Hours × rate"), (false, "Amount")], selection: $hourly)
      if hourly {
        HStack(spacing: 12) {
          PillField("Hours", placeholder: "1.50", text: $hours, keyboard: .decimalPad)
          PillField("Rate", placeholder: "95", text: $rate, keyboard: .decimalPad)
        }
      } else {
        PillField("Amount", placeholder: "250", text: $amount, keyboard: .decimalPad)
      }
      if !isNew {
        PaperButton("Remove this line", icon: "trash-2", kind: .danger, size: .sm) { done(nil); overlay.dismissSheet() }
      }
    }
    .onAppear {
      guard !ready else { return }
      ready = true
      description = line.description; detail = line.detail
      hourly = line.quantity != nil || isNew
      hours = line.quantity ?? ""; rate = line.rate.map { Money.plain($0) } ?? ""
      amount = line.amount > 0 ? Money.plain(line.amount) : ""
    }
  }

  private func save() {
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
    done(l)
    overlay.dismissSheet()
  }
}
