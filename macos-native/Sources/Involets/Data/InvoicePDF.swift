import AppKit
import CoreText

/* The invoice as a PDF, drawn on the Mac (ported from the iPhone app's ios/App/Data/InvoicePDF.swift): an A4 page with the business's
 * letterhead, who it bills, the lines, the sums, the notes and how to pay.
 * The desk's own exporter (IVPDF in involets-pdf.js) runs in a browser; this
 * follows its order and its words, in the brand's faces (BrandFonts), with
 * the brand's colour as the one colour. */
enum InvoicePDF {
  /* The file, in the temporary folder, to save or share. */
  static func file(_ inv: InvoiceRow, desk: DeskStore) async -> URL? {
    let fonts = await BrandFonts.load(desk.brand)
    let data = render(inv, desk: desk, fonts: fonts)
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

  static func render(_ inv: InvoiceRow, desk: DeskStore, fonts: BrandFonts.Set) -> Data {
    let page = CGRect(x: 0, y: 0, width: 595.28, height: 841.89)
    let biz = desk.business
    let client = desk.client(inv.clientId)
    let brand = desk.brand
    let custom = brand["mode"]?.string == "custom"
    let accent = NSColor(hexString: (custom ? brand["primary"]?.string : nil) ?? biz.accent) ?? .black
    let margin: CGFloat = 48
    let width = page.width - margin * 2
    let ink = NSColor.black
    let muted = NSColor(white: 0.38, alpha: 1)
    let body = { (size: CGFloat) in fonts.body(size) }
    let bold = { (size: CGFloat) in fonts.bodyBold(size) }
    let head = { (size: CGFloat) in fonts.head(size) }

    let out = NSMutableData()
    var box = page
    guard let consumer = CGDataConsumer(data: out as CFMutableData),
          let cg = CGContext(consumer: consumer, mediaBox: &box,
                             [kCGPDFContextTitle as String: inv.id, kCGPDFContextCreator as String: "Involets"] as CFDictionary)
    else { return Data() }
    let saved = NSGraphicsContext.current
    defer { NSGraphicsContext.current = saved }
    /* the page drawn top down, as UIKit's renderer drew it */
    func beginPage() {
      cg.beginPDFPage(nil)
      cg.translateBy(x: 0, y: page.height)
      cg.scaleBy(x: 1, y: -1)
      NSGraphicsContext.current = NSGraphicsContext(cgContext: cg, flipped: true)
    }
    func endPage() { cg.endPDFPage() }
    func UIRectFill(_ r: CGRect) { NSBezierPath(rect: r).fill() }
    do {
      beginPage()
      var y: CGFloat = margin

      @discardableResult
      func text(_ s: String, _ f: NSFont, _ color: NSColor = ink, x: CGFloat = margin, w: CGFloat = width, align: NSTextAlignment = .left, at top: CGFloat? = nil) -> CGFloat {
        let p = NSMutableParagraphStyle(); p.alignment = align; p.lineBreakMode = .byWordWrapping
        let attr = NSAttributedString(string: s, attributes: [.font: f, .foregroundColor: color, .paragraphStyle: p])
        let r = attr.boundingRect(with: CGSize(width: w, height: .greatestFiniteMagnitude), options: [.usesLineFragmentOrigin], context: nil)
        attr.draw(with: CGRect(x: x, y: top ?? y, width: w, height: ceil(r.height)), options: [.usesLineFragmentOrigin], context: nil)
        return ceil(r.height)
      }
      func newPageIfNeeded(_ need: CGFloat) {
        if y + need > page.height - margin { endPage(); beginPage(); y = margin }
      }

      /* the letterhead */
      accent.setFill()
      UIRectFill(CGRect(x: 0, y: 0, width: page.width, height: 6))
      let left = width * 0.55
      var ly = y
      if brand["logo"]?.string == "uploaded", let logo = DataImage.image(brand["logoFile"]?.string) {
        let side: CGFloat = 44
        let scale = min(side * 3 / max(logo.size.width, 1), side / max(logo.size.height, 1))
        logo.draw(in: CGRect(x: margin, y: ly, width: logo.size.width * scale, height: logo.size.height * scale),
                  from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: true, hints: nil)
        ly += side + 8
      }
      ly += text(biz.name.isEmpty ? biz.ownerName : biz.name, head(18), w: left, at: ly) + 2
      let contactLine = biz.contactName.isEmpty ? "" : biz.contactName + (biz.contactTitle.isEmpty ? "" : ", " + biz.contactTitle)
      for s in [contactLine, biz.address, biz.email, biz.phone, biz.website ?? "", biz.taxId.map { "Tax ID " + $0 } ?? "", biz.regNumber.map { "Reg. " + $0 } ?? ""] where !s.isEmpty {
        ly += text(s, body(9.5), muted, w: left, at: ly) + 1
      }
      var ry = y
      ry += text("Invoice", head(28), x: margin + left, w: width - left, align: .right, at: ry) + 4
      ry += text(inv.id, bold(11), x: margin + left, w: width - left, align: .right, at: ry) + 8
      ry += text("Issued " + Clock.long(inv.issued), body(9.5), muted, x: margin + left, w: width - left, align: .right, at: ry) + 1
      ry += text("Due " + Clock.long(inv.due), body(9.5), muted, x: margin + left, w: width - left, align: .right, at: ry) + 1
      if inv.status == "paid" { ry += text("Paid", bold(10), x: margin + left, w: width - left, align: .right, at: ry) }
      y = max(ly, ry) + 26

      /* who it bills */
      text("BILL TO", bold(8.5), muted)
      y += 14
      y += text(client?.name ?? "No client", bold(12)) + 2
      for s in [client?.contact ?? "", client?.address ?? "", client?.email ?? "", client?.phone ?? "", client?.website ?? ""] where !s.isEmpty {
        y += text(s, body(9.5), muted) + 1
      }
      if let c = inv.contact {
        y += 8
        y += text("Your contact: " + c.name + (c.title.isEmpty ? "" : ", " + c.title) + (c.email.isEmpty ? "" : " · " + c.email), body(9.5), muted)
      }
      y += 10
      text(inv.project, body(9.5), muted)
      y += 24

      /* the lines */
      let qx = margin + width * 0.56, rx = margin + width * 0.70, ax = margin + width * 0.84
      func headRow() {
        text("ITEM", bold(8.5), muted, w: width * 0.5)
        text("HOURS", bold(8.5), muted, x: qx, w: width * 0.13, align: .right)
        text("RATE", bold(8.5), muted, x: rx, w: width * 0.13, align: .right)
        text("AMOUNT", bold(8.5), muted, x: ax, w: width * 0.16, align: .right)
        y += 16
        NSColor(white: 0, alpha: 0.12).setFill(); UIRectFill(CGRect(x: margin, y: y, width: width, height: 0.6)); y += 8
      }
      headRow()
      for l in inv.lineItems {
        newPageIfNeeded(40)
        let top = y
        var h = text(l.description, bold(10), w: width * 0.52)
        if !l.detail.isEmpty { h += text(l.detail, body(9), muted, w: width * 0.52, at: top + h + 1) + 1 }
        if let q = l.quantity { text(q, body(10), x: qx, w: width * 0.13, align: .right, at: top) }
        if let r = l.rate { text(Money.text(r, inv.currency), body(10), x: rx, w: width * 0.13, align: .right, at: top) }
        text(Money.text(l.amount, inv.currency), body(10), x: ax, w: width * 0.16, align: .right, at: top)
        y = top + h + 9
        NSColor(white: 0, alpha: 0.07).setFill(); UIRectFill(CGRect(x: margin, y: y - 4, width: width, height: 0.5))
      }

      /* the sums */
      newPageIfNeeded(90)
      y += 8
      let sx = margin + width * 0.55, sw = width * 0.45
      func sum(_ a: String, _ b: String, _ f: NSFont) {
        let h = text(a, body(10), muted, x: sx, w: sw * 0.5, at: y)
        text(b, f, x: sx + sw * 0.5, w: sw * 0.5, align: .right, at: y)
        y += max(h, ceil(f.ascender - f.descender + f.leading)) + 5
      }
      sum("Subtotal", Money.text(inv.subtotal, inv.currency), body(10))
      let rate = inv.subtotal > 0 ? inv.tax / inv.subtotal * 100 : biz.taxRate
      sum(biz.taxLabel + " · " + Money.plain((rate * 100).rounded() / 100) + "%", Money.text(inv.tax, inv.currency), body(10))
      ink.setFill(); UIRectFill(CGRect(x: sx, y: y, width: sw, height: 0.8)); y += 8
      let th = text("Total", bold(11), x: sx, w: sw * 0.4, at: y + 6)
      text(Money.text(inv.total, inv.currency), head(22), x: sx + sw * 0.3, w: sw * 0.7, align: .right, at: y)
      y += max(th + 6, 28) + 22

      /* notes, and how to pay */
      if let n = inv.notes, !n.isEmpty {
        newPageIfNeeded(60)
        text("NOTES", bold(8.5), muted); y += 14
        y += text(n, body(10)) + 16
      }
      let methods = inv.pay.array ?? []
      if !methods.isEmpty || !biz.payment.isEmpty {
        newPageIfNeeded(70)
        text("HOW TO PAY", bold(8.5), muted); y += 14
        for m in methods {
          newPageIfNeeded(50)
          y += text(PayMethod.title(m), bold(10)) + 1
          for line in PayMethod.lines(m) { y += text(line, body(9.5), muted) + 1 }
          y += 8
        }
        if !biz.payment.isEmpty { y += text(biz.payment, body(9.5), muted) + 8 }
      }
      if !biz.footer.isEmpty {
        text(biz.footer, body(8.5), muted, align: .center, at: page.height - margin + 10)
      }
      endPage()
    }
    cg.closePDF()
    return out as Data
  }
}

/* The faces an invoice is set in, as the desk chooses them (IVPDF): the
 * brand's heading and body families when the brand is custom, Recoleta and
 * Public Sans otherwise. Recoleta comes from the site (the design system's
 * own file); every other family from Fontsource, the same source the desk
 * uses. Each face is fetched once and kept in Caches, so a second export
 * works offline. A face that will not arrive falls back to Inter, which is
 * in the app: an invoice in a plainer face beats no invoice. */
enum BrandFonts {
  struct Set {
    var head: (CGFloat) -> NSFont
    var body: (CGFloat) -> NSFont
    var bodyBold: (CGFloat) -> NSFont
  }

  static func load(_ brand: JSON) async -> Set {
    Face.register()
    let custom = brand["mode"]?.string == "custom"
    let headFamily = (custom ? brand["heading"]?.string : nil).flatMap { $0.isEmpty ? nil : $0 } ?? "Recoleta"
    let bodyFamily = (custom ? brand["body"]?.string : nil).flatMap { $0.isEmpty ? nil : $0 } ?? "Public Sans"
    /* one after the other: after the first export they come from Caches */
    let head = await descriptor(headFamily, [400])
    let body = await descriptor(bodyFamily, [400])
    let bodyBold = await descriptor(bodyFamily, [600, 700, 500, 400])
    return Set(
      head: { size in head.flatMap { NSFont(descriptor: $0 as NSFontDescriptor, size: size) } ?? NSFont(name: "InterTight-Regular", size: size) ?? .systemFont(ofSize: size) },
      body: { size in body.flatMap { NSFont(descriptor: $0 as NSFontDescriptor, size: size) } ?? NSFont(name: "Inter-Regular", size: size) ?? .systemFont(ofSize: size) },
      bodyBold: { size in bodyBold.flatMap { NSFont(descriptor: $0 as NSFontDescriptor, size: size) } ?? NSFont(name: "Inter-Regular_Medium", size: size) ?? .systemFont(ofSize: size, weight: .medium) }
    )
  }

  /* "Source Sans 3" -> "source-sans-3": the Fontsource package and file stem. */
  static func slug(_ family: String) -> String {
    family.lowercased().split(whereSeparator: \.isWhitespace).joined(separator: "-")
  }

  static func sources(_ family: String, _ weight: Int) -> URL? {
    if family == "Recoleta" {
      let file = weight >= 600 ? "Recoleta-SemiBold.ttf" : "Recoleta-Regular.ttf"
      return Client.siteURL("/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/fonts/" + file)
    }
    let s = slug(family)
    guard !s.isEmpty, s.allSatisfy({ $0.isLetter || $0.isNumber || $0 == "-" }) else { return nil }
    return URL(string: "https://cdn.jsdelivr.net/npm/@fontsource/\(s)@5/files/\(s)-latin-\(weight)-normal.woff2")
  }

  /* The first weight that arrives and that Core Text can read. */
  private static func descriptor(_ family: String, _ weights: [Int]) async -> CTFontDescriptor? {
    for w in weights {
      if let data = await bytes(family, w), let d = CTFontManagerCreateFontDescriptorFromData(data as CFData) { return d }
    }
    return nil
  }

  private static func bytes(_ family: String, _ weight: Int) async -> Data? {
    let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("brand-fonts", isDirectory: true)
    let file = dir.appendingPathComponent(slug(family) + "-\(weight)")
    if let cached = try? Data(contentsOf: file) { return cached }
    guard let url = sources(family, weight) else { return nil }
    do {
      let (data, response) = try await URLSession.shared.data(from: url)
      guard (response as? HTTPURLResponse)?.statusCode == 200, data.count > 1000 else { return nil }
      try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      try? data.write(to: file)
      return data
    } catch {
      return nil
    }
  }
}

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
    for k in ["details", "instructions", "text", "note", "extra"] { if let v = m[k]?.string, !v.isEmpty { out.append(v) } }
    return out
  }
}

extension NSColor {
  convenience init?(hexString: String) {
    var s = hexString.trimmingCharacters(in: .whitespaces)
    if s.hasPrefix("#") { s.removeFirst() }
    guard s.count == 6, let v = UInt32(s, radix: 16) else { return nil }
    self.init(srgbRed: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
  }
}

/* A picture the account keeps as a data URL (a logo, a photo). */
enum DataImage {
  static func image(_ dataURL: String?) -> NSImage? {
    guard let s = dataURL, let comma = s.firstIndex(of: ","), s.hasPrefix("data:") else { return nil }
    let meta = s[..<comma], payload = String(s[s.index(after: comma)...])
    guard meta.contains(";base64"), let data = Data(base64Encoded: payload, options: .ignoreUnknownCharacters) else { return nil }
    return NSImage(data: data)
  }
}
