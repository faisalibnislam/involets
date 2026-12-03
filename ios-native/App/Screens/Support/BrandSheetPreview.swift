import SwiftUI

/* The invoice sheet the Brand screen previews (the design system's
 * InvoicePreview at 0.44): an A4-wide page, 794 points across, drawn at full
 * size in the brand's faces and colour and scaled to the card, which shows
 * its top 416 points. Its words come from the first invoice, or from the
 * desk's made-up one on an empty account. */
struct BrandSheetPreview: View {
  var brand: JSON
  var fonts: BrandFonts.Set?

  @Environment(DeskStore.self) private var desk

  private let sheetWidth: CGFloat = 794
  private let height: CGFloat = 416

  private var custom: Bool { brand["mode"]?.string == "custom" }
  private var accent: Color {
    Color(uiColor: UIColor(hexString: (custom ? brand["primary"]?.string : nil) ?? "#4F5CB2") ?? .black)
  }
  private var paper: Color {
    DeskStore.paperOf(brand).flatMap { UIColor(hexString: $0) }.map { Color(uiColor: $0) } ?? Color(hex: 0xFFFDF9)
  }
  private func head(_ s: CGFloat) -> Font { fonts.map { Font($0.head(s) as CTFont) } ?? Typo.display(s, medium: false) }
  private func body(_ s: CGFloat) -> Font { fonts.map { Font($0.body(s) as CTFont) } ?? Typo.sans(s) }
  private func bold(_ s: CGFloat) -> Font { fonts.map { Font($0.bodyBold(s) as CTFont) } ?? Typo.sans(s, medium: true) }

  private let warm950 = Color(hex: 0x1F1B16), warm700 = Color(hex: 0x4A433B), warm600 = Color(hex: 0x5F574D), warm500 = Color(hex: 0x7A7166)

  var body: some View {
    GeometryReader { g in
      let scale = min(1, g.size.width / sheetWidth)
      sheet
        .frame(width: sheetWidth, alignment: .topLeading)
        .scaleEffect(scale, anchor: .topLeading)
        .frame(width: sheetWidth * scale, height: height, alignment: .topLeading)
        .frame(maxWidth: .infinity)
        .clipped()
    }
    .frame(height: height)
    .clipShape(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Invoice preview")
  }

  /* the words: the business with its contact person and letterhead lines,
     the first invoice and its client, or the desk's sample */
  private var sheet: some View {
    let biz = desk.business
    let who = [biz.contactName, biz.contactTitle].filter { !$0.isEmpty }.joined(separator: " · ")
    let ids = [biz.taxId.map { "Tax ID " + $0 } ?? "", biz.regNumber.map { "Reg. no. " + $0 } ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")
    let address = [who, biz.address, biz.website ?? "", ids].filter { !$0.isEmpty }.joined(separator: "\n")
    let name = !biz.name.isEmpty ? biz.name : (!biz.ownerName.isEmpty ? biz.ownerName : "Your business")
    let inv = desk.invoices.first { !$0.lineItems.isEmpty }
    let lines: [InvoiceRow.Line] = inv?.lineItems ?? [
      .init(description: "Writing & editing", detail: "18 entries · 1–26 August", quantity: "24", rate: 75, amount: 1800),
      .init(description: "Research call", detail: "", quantity: "2", rate: 75, amount: 150),
    ]
    let subtotal = inv?.subtotal ?? 1950, tax = inv?.tax ?? 0, total = inv?.total ?? 1950
    let client = desk.client(inv?.clientId) ?? desk.clients.first
    let logo = brand["logo"]?.string == "uploaded" ? Pictures.image(brand["logoFile"]?.string) : nil

    return VStack(alignment: .leading, spacing: 0) {
      Rectangle().fill(accent).frame(height: 5)
      VStack(alignment: .leading, spacing: 0) {
        HStack(alignment: .top, spacing: 32) {
          VStack(alignment: .leading, spacing: 0) {
            if let logo {
              Image(uiImage: logo).resizable().scaledToFit().frame(maxWidth: 220, maxHeight: 44, alignment: .leading).padding(.bottom, 12)
            } else {
              InitialsAvatar(name: name.isEmpty ? "Business" : name, size: 48).padding(.bottom, 12)
            }
            Text(name).font(head(22)).foregroundStyle(warm950)
            if !address.isEmpty {
              Text(address).font(body(13)).lineSpacing(7.8).foregroundStyle(warm600).padding(.top, 5)
            }
            let contact = [biz.email, biz.phone].filter { !$0.isEmpty }.joined(separator: " · ")
            if !contact.isEmpty { Text(contact).font(body(13)).foregroundStyle(warm600).padding(.top, 5) }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          VStack(alignment: .trailing, spacing: 10) {
            Text("Invoice").font(head(40)).foregroundStyle(warm950)
            Text(inv?.id ?? "INV-0142").font(bold(14)).monospacedDigit().foregroundStyle(warm700)
          }
        }
        .padding(.bottom, 40)

        HStack(alignment: .top, spacing: 40) {
          VStack(alignment: .leading, spacing: 3) {
            label("Billed to").padding(.bottom, 5)
            Text(client?.name ?? "Northgate Clinic").font(bold(16)).foregroundStyle(warm950)
            ForEach([client?.contact ?? "Ivy Chen", client?.email ?? "ivy@northgateclinic.com", client?.address ?? "14 Fernbank Road\nBristol BS6 6PT"].filter { !$0.isEmpty }, id: \.self) {
              Text($0).font(body(13)).foregroundStyle(warm600)
            }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          VStack(alignment: .trailing, spacing: 3) {
            label("Issued")
            Text(inv?.issued.map { Clock.long($0) } ?? "12 Aug 2026").font(body(13)).foregroundStyle(warm950).padding(.bottom, 10)
            label("Due")
            Text(inv?.due.map { Clock.long($0) } ?? "26 Aug 2026").font(body(13)).foregroundStyle(warm950)
          }
        }
        .padding(.bottom, 36)

        HStack {
          label("Description").frame(maxWidth: .infinity, alignment: .leading)
          label("Qty").frame(width: 70, alignment: .trailing)
          label("Rate").frame(width: 100, alignment: .trailing)
          label("Amount").frame(width: 120, alignment: .trailing)
        }
        .padding(.bottom, 10)
        .overlay(alignment: .bottom) { Rectangle().fill(warm950.opacity(0.85)).frame(height: 1.5) }
        ForEach(Array(lines.prefix(5).enumerated()), id: \.offset) { _, l in
          HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 3) {
              Text(l.description).font(bold(14)).foregroundStyle(warm950)
              if !l.detail.isEmpty { Text(l.detail).font(body(12)).foregroundStyle(warm500) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text(l.quantity ?? "").font(body(14)).monospacedDigit().frame(width: 70, alignment: .trailing)
            Text(l.rate.map { desk.money($0) } ?? "").font(body(14)).monospacedDigit().frame(width: 100, alignment: .trailing)
            Text(desk.money(l.amount)).font(body(14)).monospacedDigit().frame(width: 120, alignment: .trailing)
          }
          .foregroundStyle(warm950)
          .padding(.vertical, 14)
          .overlay(alignment: .bottom) { Rectangle().fill(Color.black.opacity(0.08)).frame(height: 1) }
        }
        VStack(alignment: .trailing, spacing: 8) {
          totalRow("Subtotal", desk.money(subtotal))
          if tax > 0 { totalRow(desk.business.taxLabel, desk.money(tax)) }
          HStack {
            Text("Total").font(bold(15)).foregroundStyle(warm950)
            Spacer()
            Text(desk.money(total)).font(head(30)).monospacedDigit().foregroundStyle(accent)
          }
          .frame(width: 300)
          .padding(.top, 6)
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
        .padding(.top, 20)
      }
      .padding(.horizontal, 52).padding(.top, 44).padding(.bottom, 52)
    }
    .background(paper)
    .overlay(RoundedRectangle(cornerRadius: Radius.sm).strokeBorder(P.hairline, lineWidth: 1))
  }

  private func label(_ s: String) -> some View {
    Text(s).font(bold(11)).textCase(.uppercase).tracking(0.7).foregroundStyle(warm500)
  }

  private func totalRow(_ k: String, _ v: String) -> some View {
    HStack {
      Text(k).font(body(14)).foregroundStyle(warm600)
      Spacer()
      Text(v).font(body(14)).monospacedDigit().foregroundStyle(warm950)
    }
    .frame(width: 300)
  }
}
