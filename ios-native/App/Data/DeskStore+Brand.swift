import SwiftUI

/* The invoice branding, written where the desk writes it (involets-desktop.jsx,
 * setBrandNow): the personal space's in the desk's own state (desk:saveState,
 * key `brand`), a company's on its business row (saved with the records by
 * desk:save), by its owner and admins only. */
extension DeskStore {
  /* the desk's choices (involets-brand.jsx) */
  static let headingFonts: [(String, String)] = [
    ("Recoleta", "Recoleta, the Involets serif"), ("Playfair Display", "Playfair Display"), ("Lora", "Lora"),
    ("Spectral", "Spectral"), ("Libre Baskerville", "Libre Baskerville"), ("DM Serif Display", "DM Serif Display"),
    ("Instrument Serif", "Instrument Serif"), ("Bricolage Grotesque", "Bricolage Grotesque"),
  ]
  static let bodyFonts: [(String, String)] = [
    ("Public Sans", "Public Sans, the Involets sans"), ("Work Sans", "Work Sans"), ("Manrope", "Manrope"), ("Karla", "Karla"),
    ("Source Sans 3", "Source Sans 3"), ("IBM Plex Sans", "IBM Plex Sans"), ("Figtree", "Figtree"),
  ]
  static let brandInks = ["#4F5CB2", "#3B6E96", "#4C7749", "#A45C37", "#A64D47", "#8E7020", "#35312B"]
  static let brandGrounds = ["#FFFFFF", "#FAF7F1", "#F5F2EA", "#FBF3EC", "#F1F5F4", "#F4F2F8", "#EEF4FA"]

  /* a company's whole business row is 1 MB at most, and a logo is most of it */
  static let companyLogoMax = 600_000

  enum BrandRefusal: Error { case notYours, tooBig }

  /* The branding, written. Returns why not, or nil. */
  @discardableResult
  func saveBrand(_ next: JSON, done: ((Bool) -> Void)? = nil) -> BrandRefusal? {
    guard canEditBusiness else { return .notYours }
    if inCompany {
      if (next["logoFile"]?.string ?? "").count > Self.companyLogoMax { return .tooBig }
      var b = business
      b.brand = next
      saveBusiness(b)
      done?(true)
    } else {
      patchState({ $0["brand"] = next }, then: done)
    }
    return nil
  }

  /* Reset to Involets: the desk's defaults, the logo dropped. */
  func resetBrand() {
    var b = Self.brandDefault
    b["logoFile"] = .string("")
    saveBrand(b)
  }

  /* THE INVOICE'S PAPER (IV.paperOf): a custom brand's background, mixed
     toward white until it is very light; nil when there is none. */
  static func paperOf(_ brand: JSON) -> String? {
    guard brand["mode"]?.string == "custom", let raw = brand["paper"]?.string else { return nil }
    var hex = raw.trimmingCharacters(in: .whitespaces)
    if hex.hasPrefix("#") { hex.removeFirst() }
    guard hex.count == 6, let n = Int(hex, radix: 16) else { return nil }
    var c = [Double((n >> 16) & 255), Double((n >> 8) & 255), Double(n & 255)]
    func lum(_ v: [Double]) -> Double {
      let l = v.map { x -> Double in let x = x / 255; return x <= 0.03928 ? x / 12.92 : pow((x + 0.055) / 1.055, 2.4) }
      return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]
    }
    var i = 0
    while i < 20 && lum(c) < 0.88 { c = c.map { ($0 + (255 - $0) * 0.15).rounded() }; i += 1 }
    return "#" + c.map { String(format: "%02X", Int($0)) }.joined()
  }
}
