import UIKit

/* The invoice as a PDF, drawn on the phone: an A4 page with the business's
 * letterhead, who it bills, the lines, the sums, the notes and how to pay.
 * The desk's own exporter (IVPDF) runs in a browser; this follows its order
 * and its words, in Inter, with the business's accent as the one colour. */
enum InvoicePDF {
  @MainActor
  static func file(_ inv: InvoiceRow, desk: Desk) -> URL? {
    let data = render(inv, desk: desk)
    let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName(inv))
    do { try data.write(to: url); return url } catch { return nil }
  }

  /* "Project name - Date - Invoice ID.pdf", as the desk names it
     (IVPDF.fileName): the day it was issued, characters a file system
     refuses left out. */
  static func fileName(_ inv: InvoiceRow) -> String {
    let bad = CharacterSet(charactersIn: "/\\:*?\"<>|")
    let parts = [inv.project, inv.issued ?? "", inv.id.isEmpty ? "invoice" : inv.id].map { part in
      part.components(separatedBy: bad).joined(separator: " ")
        .split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }.filter { !$0.isEmpty }
    return (parts.isEmpty ? "invoice" : parts.joined(separator: " - ")) + ".pdf"
  }

  @MainActor
  static func render(_ inv: InvoiceRow, desk: Desk) -> Data {
    let page = CGRect(x: 0, y: 0, width: 595.28, height: 841.89)
    let biz = desk.business
    let client = desk.client(inv.clientId)
    let brand = desk.brand
    let custom = brand["mode"]?.string == "custom"
    let accent = UIColor(hexString: (custom ? brand["primary"]?.string : nil) ?? biz.accent) ?? .black
    let margin: CGFloat = 48
    let width = page.width - margin * 2

    Face.register()
    let ink = UIColor.black
    let muted = UIColor(white: 0.38, alpha: 1)

    let format = UIGraphicsPDFRendererFormat()
    format.documentInfo = [kCGPDFContextTitle as String: inv.id, kCGPDFContextCreator as String: "Involets"]
    let renderer = UIGraphicsPDFRenderer(bounds: page, format: format)

    return renderer.pdfData { ctx in
      ctx.beginPage()
      var y: CGFloat = margin

      @discardableResult
      func text(_ s: String, _ f: UIFont, _ color: UIColor = ink, x: CGFloat = margin, w: CGFloat = width, align: NSTextAlignment = .left, at top: CGFloat? = nil) -> CGFloat {
        let p = NSMutableParagraphStyle(); p.alignment = align; p.lineBreakMode = .byWordWrapping
        let attr = NSAttributedString(string: s, attributes: [.font: f, .foregroundColor: color, .paragraphStyle: p])
        let r = attr.boundingRect(with: CGSize(width: w, height: .greatestFiniteMagnitude), options: [.usesLineFragmentOrigin], context: nil)
        attr.draw(with: CGRect(x: x, y: top ?? y, width: w, height: ceil(r.height)), options: [.usesLineFragmentOrigin], context: nil)
        return ceil(r.height)
      }
      func newPageIfNeeded(_ need: CGFloat) {
        if y + need > page.height - margin { ctx.beginPage(); y = margin }
      }

      /* the letterhead */
      accent.setFill()
      UIRectFill(CGRect(x: 0, y: 0, width: page.width, height: 6))
      let left = width * 0.55
      var ly = y
      if brand["logo"]?.string == "uploaded", let logo = DataImage.image(brand["logoFile"]?.string) {
        logo.draw(in: CGRect(x: margin, y: ly, width: 44, height: 44))
        ly += 52
      }
      ly += text(biz.name.isEmpty ? biz.ownerName : biz.name, font(17, "_Medium"), w: left, at: ly) + 2
      let contactLine = biz.contactName.isEmpty ? "" : biz.contactName + (biz.contactTitle.isEmpty ? "" : ", " + biz.contactTitle)
      for s in [contactLine, biz.address, biz.email, biz.phone, biz.website ?? "", biz.taxId.map { "Tax ID " + $0 } ?? "", biz.regNumber.map { "Reg. " + $0 } ?? ""] where !s.isEmpty {
        ly += text(s, font(9.5), muted, w: left, at: ly) + 1
      }
      var ry = y
      ry += text("Invoice", figure(28), x: margin + left, w: width - left, align: .right, at: ry) + 4
      ry += text(inv.id, font(11, "_Medium"), x: margin + left, w: width - left, align: .right, at: ry) + 8
      ry += text("Issued " + Clock.long(inv.issued), font(9.5), muted, x: margin + left, w: width - left, align: .right, at: ry) + 1
      ry += text("Due " + Clock.long(inv.due), font(9.5), muted, x: margin + left, w: width - left, align: .right, at: ry) + 1
      if inv.status == "paid" { ry += text("Paid", font(10, "_Medium"), x: margin + left, w: width - left, align: .right, at: ry) }
      y = max(ly, ry) + 26

      /* who it bills */
      text("BILL TO", font(8.5, "_Medium"), muted)
      y += 14
      y += text(client?.name ?? "—", font(12, "_Medium")) + 2
      for s in [client?.contact ?? "", client?.address ?? "", client?.email ?? "", client?.phone ?? "", client?.website ?? ""] where !s.isEmpty {
        y += text(s, font(9.5), muted) + 1
      }
      if let c = inv.contact {
        y += 8
        y += text("Your contact: " + c.name + (c.title.isEmpty ? "" : ", " + c.title) + (c.email.isEmpty ? "" : " · " + c.email), font(9.5), muted)
      }
      y += 10
      text(inv.project, font(9.5), muted)
      y += 24

      /* the lines */
      let qx = margin + width * 0.56, rx = margin + width * 0.70, ax = margin + width * 0.84
      func headRow() {
        text("ITEM", font(8.5, "_Medium"), muted, w: width * 0.5)
        text("HOURS", font(8.5, "_Medium"), muted, x: qx, w: width * 0.13, align: .right)
        text("RATE", font(8.5, "_Medium"), muted, x: rx, w: width * 0.13, align: .right)
        text("AMOUNT", font(8.5, "_Medium"), muted, x: ax, w: width * 0.16, align: .right)
        y += 16
        UIColor(white: 0, alpha: 0.12).setFill(); UIRectFill(CGRect(x: margin, y: y, width: width, height: 0.6)); y += 8
      }
      headRow()
      for l in inv.lineItems {
        newPageIfNeeded(40)
        let top = y
        var h = text(l.description, font(10, "_Medium"), w: width * 0.52)
        if !l.detail.isEmpty { h += text(l.detail, font(9), muted, w: width * 0.52, at: top + h + 1) + 1 }
        if let q = l.quantity { text(q, font(10), x: qx, w: width * 0.13, align: .right, at: top) }
        if let r = l.rate { text(Money.text(r, inv.currency), font(10), x: rx, w: width * 0.13, align: .right, at: top) }
        text(Money.text(l.amount, inv.currency), font(10), x: ax, w: width * 0.16, align: .right, at: top)
        y = top + h + 9
        UIColor(white: 0, alpha: 0.07).setFill(); UIRectFill(CGRect(x: margin, y: y - 4, width: width, height: 0.5))
      }

      /* the sums */
      newPageIfNeeded(90)
      y += 8
      let sx = margin + width * 0.55, sw = width * 0.45
      func sum(_ a: String, _ b: String, _ f: UIFont) {
        let h = text(a, font(10), muted, x: sx, w: sw * 0.5, at: y)
        text(b, f, x: sx + sw * 0.5, w: sw * 0.5, align: .right, at: y)
        y += max(h, f.lineHeight) + 5
      }
      sum("Subtotal", Money.text(inv.subtotal, inv.currency), font(10))
      let rate = inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : biz.taxRate
      sum(biz.taxLabel + " · " + Money.plain((rate * 100).rounded() / 100) + "%", Money.text(inv.tax, inv.currency), font(10))
      ink.setFill(); UIRectFill(CGRect(x: sx, y: y, width: sw, height: 0.8)); y += 8
      let th = text("Total", font(11, "_Medium"), x: sx, w: sw * 0.4, at: y + 6)
      text(Money.text(inv.total, inv.currency), figure(22), x: sx + sw * 0.3, w: sw * 0.7, align: .right, at: y)
      y += max(th + 6, 28) + 22

      /* notes, and how to pay */
      if let n = inv.notes, !n.isEmpty {
        newPageIfNeeded(60)
        text("NOTES", font(8.5, "_Medium"), muted); y += 14
        y += text(n, font(10)) + 16
      }
      let methods = inv.pay.array ?? []
      if !methods.isEmpty || !biz.payment.isEmpty {
        newPageIfNeeded(70)
        text("HOW TO PAY", font(8.5, "_Medium"), muted); y += 14
        for m in methods {
          newPageIfNeeded(50)
          y += text(PayMethod.title(m), font(10, "_Medium")) + 1
          for line in PayMethod.lines(m) { y += text(line, font(9.5), muted) + 1 }
          y += 8
        }
        if !biz.payment.isEmpty { y += text(biz.payment, font(9.5), muted) + 8 }
      }
      if !biz.footer.isEmpty {
        text(biz.footer, font(8.5), muted, align: .center, at: page.height - margin + 10)
      }
    }
  }
}

nonisolated private func font(_ size: CGFloat, _ weight: String = "") -> UIFont {
  UIFont(name: "Inter-Regular" + weight, size: size) ?? .systemFont(ofSize: size, weight: weight.isEmpty ? .regular : .medium)
}
nonisolated private func figure(_ size: CGFloat) -> UIFont { UIFont(name: "InterTight-Regular", size: size) ?? .systemFont(ofSize: size) }

/* A saved payment method (IVPAY's TYPES): its name and what it prints. */
enum PayMethod {
  static let types: [(String, String)] = [("bank", "Bank transfer"), ("payoneer", "Payoneer"), ("stripe", "Stripe"), ("paypal", "PayPal"), ("wise", "Wise"), ("other", "Other")]
  static let bankFields: [(String, String)] = [("bank", "Bank name"), ("holder", "Account holder"), ("number", "Account number"), ("iban", "IBAN"),
                                               ("swift", "SWIFT / BIC"), ("routing", "Routing number"), ("sort", "Sort code"), ("branch", "Branch")]

  static func title(_ m: JSON) -> String {
    let t = m["type"]?.string ?? "other"
    if t == "other" { return m["name"]?.string ?? "Other" }
    return types.first { $0.0 == t }?.1 ?? "Payment"
  }

  static func lines(_ m: JSON) -> [String] {
    var out: [String] = []
    for (k, label) in bankFields { if let v = m[k]?.string, !v.isEmpty { out.append(label + ": " + v) } }
    if let l = m["link"]?.string, !l.isEmpty { out.append(l.replacingOccurrences(of: "https://", with: "")) }
    if let e = m["email"]?.string, !e.isEmpty { out.append(e) }
    for k in ["details", "instructions", "text", "note"] { if let v = m[k]?.string, !v.isEmpty { out.append(v) } }
    return out
  }

  static func summary(_ m: JSON) -> String {
    let t = m["type"]?.string ?? "other"
    if t == "bank" {
      let n = m["number"]?.string ?? ""
      return [m["bank"]?.string ?? "", n.isEmpty ? (m["iban"]?.string ?? "") : "•••• " + String(n.suffix(4))].filter { !$0.isEmpty }.joined(separator: " · ")
    }
    if t == "other" { return m["name"]?.string ?? "Custom" }
    return (m["link"]?.string ?? m["email"]?.string ?? "").replacingOccurrences(of: "https://", with: "")
  }
}

extension UIColor {
  convenience init?(hexString: String) {
    var s = hexString.trimmingCharacters(in: .whitespaces)
    if s.hasPrefix("#") { s.removeFirst() }
    guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
    self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
  }
}
