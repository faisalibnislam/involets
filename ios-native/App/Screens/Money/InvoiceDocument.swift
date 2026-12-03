import SwiftUI
import UIKit

/* The finished document, as the design system's InvoicePreview draws it on
 * the desk: a fixed 794-point page (A4 at 96 dpi) on white paper, the brand
 * colour's band along the top, the letterhead (logo, the business, its
 * contact lines, address, website and ids) and "Invoice" with the number and
 * status, Billed to with the client's address, phone and website, and the
 * dates and currency, the lines table, the sums, the notes, how to pay and
 * the footer. A paid invoice carries the PAID stamp. The screen scales it. */
struct InvoiceDocument: View {
  var invoice: InvoiceRow
  @Environment(DeskStore.self) private var desk

  static let width: CGFloat = 794
  static let height: CGFloat = 1123

  // the sheet's warm greys, as skin.css re-points them at black over grey 2
  private static let w300 = Color(hex: 0xC3C6C8)
  private static let w500 = Color(hex: 0x808284)
  private static let w600 = Color(hex: 0x616364)
  private static let w700 = Color(hex: 0x424445)
  private static let w800 = Color(hex: 0x232424)

  var body: some View {
    let inv = invoice
    let biz = desk.business
    let brand = desk.brand
    let custom = brand["mode"]?.string == "custom"
    let accentHex = (custom ? brand["primary"]?.string : nil) ?? biz.accent
    let accent = UIColor(hexString: accentHex).map { Color(uiColor: $0) } ?? Color(hex: 0x4F5CB2)
    let paper = custom ? (brand["background"]?.string).flatMap { UIColor(hexString: $0) }.map { Color(uiColor: $0) } ?? .white : .white

    VStack(alignment: .leading, spacing: 0) {
      Rectangle().fill(accent).frame(height: 5)
      VStack(alignment: .leading, spacing: 0) {
        header(inv, biz, brand).padding(.bottom, 40)
        billedTo(inv).padding(.bottom, 36)
        lines(inv).padding(.bottom, 28)
        summary(inv, biz).padding(.bottom, 36)
        if let n = inv.notes, !n.isEmpty { notes(n).padding(.bottom, 24) }
        payment(inv, biz)
        if !biz.footer.isEmpty {
          VStack(spacing: 0) {
            Rectangle().fill(P.grey2).frame(height: 1)
            Text(biz.footer).font(Typo.sans(16)).foregroundStyle(Self.w700)
              .multilineTextAlignment(.center).frame(maxWidth: .infinity).padding(.top, 20)
          }
        }
      }
      .padding(.horizontal, 52).padding(.top, 44).padding(.bottom, 52)
    }
    .frame(width: Self.width, alignment: .topLeading)
    .frame(minHeight: Self.height, alignment: .top)
    .background(paper, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
    .overlay { RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(P.hairline, lineWidth: 1) }
    .clipShape(.rect(cornerRadius: Radius.sm, style: .continuous))
    .overlay {
      if inv.status == "paid" {
        GeometryReader { geo in
          PaidStamp(date: inv.paidAt.map { Clock.long(Clock.localDay($0)) } ?? "")
            .position(x: geo.size.width * 0.54 + 70, y: geo.size.height * 0.46)
        }
      }
    }
    .elevation(.float)
    .foregroundStyle(Color(hex: 0x111216))
    .environment(\.dynamicTypeSize, .large)
    .accessibilityElement(children: .contain)
  }

  // MARK: the letterhead

  private func header(_ inv: InvoiceRow, _ biz: BusinessRow, _ brand: JSON) -> some View {
    HStack(alignment: .top, spacing: 32) {
      VStack(alignment: .leading, spacing: 0) {
        if brand["logo"]?.string == "uploaded", let logo = Pictures.image(brand["logoFile"]?.string) {
          Image(uiImage: logo).resizable().aspectRatio(contentMode: .fit)
            .frame(maxWidth: 260, maxHeight: 57, alignment: .leading)
            .padding(.bottom, 12)
        }
        Text(biz.name.isEmpty ? biz.ownerName : biz.name)
          .font(Typo.display(17)).tracking(-0.17).foregroundStyle(.black)
        let address = letterLines(inv, biz)
        if !address.isEmpty {
          Text(address.joined(separator: "\n")).font(Typo.sans(13)).lineSpacing(13 * 0.6 - 3)
            .foregroundStyle(Self.w600).padding(.top, 5)
        }
        let reach = [biz.email, biz.phone].filter { !$0.isEmpty }
        if !reach.isEmpty {
          Text(reach.joined(separator: " · ")).font(Typo.sans(13)).foregroundStyle(Self.w600).padding(.top, 5)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      VStack(alignment: .trailing, spacing: 0) {
        Text("Invoice").font(Typo.display(30)).tracking(-0.6).foregroundStyle(.black).padding(.bottom, 10)
        Text(inv.id).font(Typo.sans(14, medium: true)).monospacedDigit().foregroundStyle(Self.w700)
        StatusBadge(desk.status(inv)).padding(.top, 10)
      }
      .fixedSize()
    }
  }

  /* the contact (a company invoice's own person, else the letterhead's),
     the address, then the website and the ids, as the desk composes them */
  private func letterLines(_ inv: InvoiceRow, _ biz: BusinessRow) -> [String] {
    var out: [String] = []
    if let c = inv.contact {
      out += [[c.name, c.title].filter { !$0.isEmpty }.joined(separator: " · "),
              [c.email, c.phone].filter { !$0.isEmpty }.joined(separator: " · ")]
    } else {
      out.append([biz.contactName, biz.contactTitle].filter { !$0.isEmpty }.joined(separator: " · "))
    }
    out.append(biz.address)
    out.append((biz.website ?? "").trimmingCharacters(in: .whitespaces))
    out.append([biz.taxId.map { "Tax ID " + $0 }, biz.regNumber.map { "Reg. no. " + $0 }]
      .compactMap { $0 }.filter { !$0.hasSuffix(" ") }.joined(separator: " · "))
    return out.filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
  }

  // MARK: who it bills, and when

  private func billedTo(_ inv: InvoiceRow) -> some View {
    let c = desk.client(inv.clientId)
    let address = [c?.address ?? "", [c?.phone ?? "", c?.website ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")]
      .filter { !$0.isEmpty }.joined(separator: "\n")
    return HStack(alignment: .top, spacing: 40) {
      VStack(alignment: .leading, spacing: 3) {
        label("Billed to").padding(.bottom, 5)
        Text(c?.name ?? desk.clientName(inv.clientId)).font(Typo.sans(15, medium: true)).foregroundStyle(.black)
        if let contact = c?.contact, !contact.isEmpty { small(contact) }
        if !address.isEmpty { small(address).lineSpacing(13 * 0.6 - 3) }
        if let email = c?.email, !email.isEmpty { small(email) }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      HStack(alignment: .top, spacing: 32) {
        fact("Issued", inv.issued.map { Clock.long($0) } ?? "Not set")
        fact("Due", inv.due.map { Clock.long($0) } ?? "Not set")
        fact("Currency", inv.currency)
      }
      .fixedSize()
    }
  }

  private func fact(_ k: String, _ v: String) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      label(k)
      Text(v.isEmpty ? "Not set" : v).font(Typo.sans(14)).monospacedDigit().foregroundStyle(Self.w800)
    }
  }

  // MARK: the lines

  private func lines(_ inv: InvoiceRow) -> some View {
    VStack(spacing: 0) {
      HStack(spacing: 12) {
        label("Description").frame(maxWidth: .infinity, alignment: .leading)
        label("Hours").frame(width: 74, alignment: .trailing)
        label("Rate").frame(width: 96, alignment: .trailing)
        label("Amount").frame(width: 104, alignment: .trailing)
      }
      .padding(.bottom, 9)
      .overlay(alignment: .bottom) { Rectangle().fill(Self.w300).frame(height: 1) }
      ForEach(inv.lineItems) { l in
        HStack(alignment: .firstTextBaseline, spacing: 12) {
          VStack(alignment: .leading, spacing: 2) {
            Text(l.description).font(Typo.sans(13)).foregroundStyle(P.ink)
            if !l.detail.isEmpty { Text(l.detail).font(Typo.sans(13)).foregroundStyle(P.muted) }
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          Text(l.quantity ?? "").frame(width: 74, alignment: .trailing)
          Text(l.rate.map { Money.text($0, inv.currency) } ?? "").frame(width: 96, alignment: .trailing)
          Text(Money.text(l.amount, inv.currency)).foregroundStyle(P.ink).frame(width: 104, alignment: .trailing)
        }
        .font(Typo.sans(13)).monospacedDigit().foregroundStyle(P.secondary)
        .padding(.vertical, 11)
        .overlay(alignment: .bottom) { Rectangle().fill(P.hairline).frame(height: 1) }
      }
    }
  }

  // MARK: the sums

  private func summary(_ inv: InvoiceRow, _ biz: BusinessRow) -> some View {
    let rate = inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : biz.taxRate
    return VStack(spacing: 0) {
      sumRow("Subtotal", Money.text(inv.subtotal, inv.currency))
      sumRow(biz.taxLabel + (rate > 0 ? " (" + Money.plain((rate * 100).rounded() / 100) + "%)" : ""), Money.text(inv.tax, inv.currency))
      HStack(alignment: .firstTextBaseline, spacing: 24) {
        Text("Total").font(Typo.sans(11, medium: true)).textCase(.uppercase).tracking(0.66).foregroundStyle(P.secondary)
        Spacer(minLength: 0)
        MoneyText(Money.text(inv.total, inv.currency), size: 24)
      }
      .padding(.top, 14).padding(.top, 8)
      .overlay(alignment: .top) { Rectangle().fill(P.strong).frame(height: 1).padding(.top, 8) }
    }
    .frame(maxWidth: 320)
    .frame(maxWidth: .infinity, alignment: .trailing)
  }

  private func sumRow(_ a: String, _ b: String) -> some View {
    HStack(spacing: 24) {
      Text(a).foregroundStyle(P.secondary)
      Spacer(minLength: 0)
      Text(b).monospacedDigit().foregroundStyle(P.secondary)
    }
    .font(Typo.sans(14))
    .padding(.vertical, 6)
  }

  // MARK: notes, how to pay

  private func notes(_ n: String) -> some View {
    VStack(alignment: .leading, spacing: 7) {
      label("Notes")
      Text(n).font(Typo.sans(13)).lineSpacing(13 * 0.65 - 3).foregroundStyle(Self.w700).frame(maxWidth: 608, alignment: .leading)
    }
  }

  @ViewBuilder
  private func payment(_ inv: InvoiceRow, _ biz: BusinessRow) -> some View {
    let methods = inv.pay.array ?? []
    if !methods.isEmpty || !biz.payment.isEmpty {
      VStack(alignment: .leading, spacing: 8) {
        label("Payment")
        if methods.isEmpty {
          Text(biz.payment).font(Typo.sans(13)).lineSpacing(13 * 0.7 - 3).foregroundStyle(Self.w800)
        } else {
          VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(methods.enumerated()), id: \.offset) { _, m in
              VStack(alignment: .leading, spacing: 2) {
                Text(PayMethod.title(m)).font(Typo.sans(13, medium: true)).foregroundStyle(Self.w800)
                ForEach(PayMethod.lines(m), id: \.self) { Text($0).font(Typo.sans(13)).foregroundStyle(Self.w700) }
              }
            }
            Text("Reference: " + inv.id).font(Typo.sans(13)).foregroundStyle(Self.w600)
          }
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(18)
      .background(P.grey1, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
      .padding(.bottom, 28)
    }
  }

  private func label(_ s: String) -> some View {
    Text(s).font(Typo.sans(11, medium: true)).textCase(.uppercase).tracking(0.66).foregroundStyle(Self.w500)
  }

  private func small(_ s: String) -> some View {
    Text(s).font(Typo.sans(13)).foregroundStyle(Self.w600)
  }
}

/* The stamp a paid invoice wears: PAID and the day, in a 3-point border,
   turned 9 degrees, ink at 82% so the ruled lines show through. */
struct PaidStamp: View {
  var date: String

  var body: some View {
    VStack(spacing: 2) {
      Text("PAID").font(Typo.sans(26, medium: true)).tracking(26 * 0.14)
      if !date.isEmpty { Text(date.uppercased()).font(Typo.sans(10, medium: true)).tracking(1.2) }
    }
    .foregroundStyle(.black)
    .padding(.horizontal, 20).padding(.top, 10).padding(.bottom, 8)
    .overlay { RoundedRectangle(cornerRadius: 6).strokeBorder(.black, lineWidth: 3) }
    .opacity(0.82)
    .rotationEffect(.degrees(-9))
    .accessibilityLabel("Paid " + date)
  }
}
