import SwiftUI
import PhotosUI
import UniformTypeIdentifiers

/* Brand (involets-brand.jsx): the invoice's logo, colours and type, and the
 * invoice itself beside them, live. Two modes and nothing in between: the
 * Involets stationery, or your own; any change makes it your own. In a
 * company's space it is the company's branding, changed by its owner and
 * admins; a member sees it read-only. */
struct BrandScreen: View {
  @Environment(\.phone) private var phone
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  /* what is on screen while a change waits to be written */
  @State private var draft: JSON?
  @State private var saveTask: Task<Void, Never>?
  @State private var fonts: BrandFonts.Set?
  @State private var picking = false
  @State private var pick: PhotosPickerItem?

  private var b: JSON { draft ?? desk.brand }
  private var isDefault: Bool { b["mode"]?.string != "custom" }
  private var canEdit: Bool { desk.canEditBusiness && !desk.readOnly }
  private var primary: String { b["primary"]?.string ?? "#4F5CB2" }
  private var heading: String { b["heading"]?.string ?? "Recoleta" }
  private var bodyFace: String { b["body"]?.string ?? "Public Sans" }

  var body: some View {
    ScreenScroll {
      ScreenHeader(title: "Brand", eyebrow: "Appearance") {
        ToneBadge(text: isDefault ? "Involets default" : "Your brand", fill: isDefault ? P.grey2 : .white)
          .overlay { if !isDefault { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
          .frame(minHeight: Space.touch)
        PaperButton("Reset to Involets", icon: "rotate-ccw", kind: .secondary, size: .sm) { reset() }
          .disabled(isDefault || !canEdit)
      }

      if !desk.canEditBusiness {
        Notice(tone: .info, title: "Only \(desk.team?.name ?? "the company")'s owner and admins can change this.",
               text: "This is the company's branding, on every invoice it sends.")
      }

      if phone {
        VStack(alignment: .leading, spacing: 20) { controls; previewCard }
      } else {
        HStack(alignment: .top, spacing: 24) {
          VStack(alignment: .leading, spacing: 20) { controls }.frame(minWidth: 320, maxWidth: .infinity)
          previewCard.frame(minWidth: 320, maxWidth: .infinity)
        }
      }
    }
    .task(id: "\(isDefault)|\(heading)|\(bodyFace)") { fonts = await BrandFonts.load(b) }
    .photosPicker(isPresented: $picking, selection: $pick, matching: .images)
    .onChange(of: pick) { _, item in
      guard let item else { return }
      Task { await takeLogo(item); pick = nil }
    }
  }

  // MARK: - the controls

  @ViewBuilder private var controls: some View {
    Group {
      card {
        cardTitle("Logo").padding(.bottom, 4)
        Text("Sits at the top left of every invoice. Your business name is there either way.")
          .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
          .padding(.bottom, 18)
        logoWell
      }

      card {
        cardTitle("Colours").padding(.bottom, 18)
        VStack(alignment: .leading, spacing: 20) {
          swatches("Primary", hint: "Headings, figures and the band at the top", value: primary, options: DeskStore.brandInks) { set("primary", $0) }
          swatches("Background", hint: "Behind the whole invoice and its PDF, always very light", value: b["paper"]?.string ?? "#FFFFFF",
                   options: DeskStore.brandGrounds) { set("paper", $0) }
        }
      }

      card {
        cardTitle("Type").padding(.bottom, 18)
        VStack(alignment: .leading, spacing: 16) {
          PickerField(label: "Headings and figures", options: DeskStore.headingFonts,
                      selection: Binding(get: { heading }, set: { set("heading", $0) }))
          PickerField(label: "Everything else", options: DeskStore.bodyFonts,
                      selection: Binding(get: { bodyFace }, set: { set("body", $0) }))
        }
        typeSample.padding(.top, 20)
      }
    }
    .disabled(!canEdit)
  }

  private var logoWell: some View {
    let file = b["logoFile"]?.string ?? ""
    let name = b["logoName"]?.string ?? ""
    return HStack(spacing: 12) {
      if let img = Pictures.image(file) {
        Image(uiImage: img).resizable().scaledToFit().frame(maxWidth: 110, maxHeight: 32)
      } else {
        Icon("upload", size: 18).foregroundStyle(P.muted)
      }
      Text(name.isEmpty ? "No logo, so your business name is used on its own" : name)
        .font(Typo.supporting).foregroundStyle(P.secondary)
        .frame(maxWidth: .infinity, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
      PaperButton("Choose a file", kind: .secondary, size: .sm) { picking = true }
      if !name.isEmpty {
        IconButton("trash-2", label: "Remove logo", size: 30, kind: .ghost) {
          var n = b; n["logoName"] = .string(""); n["logoFile"] = .string(""); apply(n)
        }
      }
    }
    .padding(14)
    .background(P.sunken, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous)
      .strokeBorder(Color.black.opacity(0.22), style: StrokeStyle(lineWidth: 1, dash: [4, 3])))
  }

  /* the sample line in the chosen faces, in the primary colour */
  private var typeSample: some View {
    let ink = Color(uiColor: UIColor(hexString: primary) ?? .black)
    return VStack(alignment: .leading, spacing: 0) {
      Text("Website Rewrite").font(head(30)).foregroundStyle(ink).padding(.bottom, 8)
      Text("Northgate Clinic · invoice INV-0142").font(bodyFont(15)).foregroundStyle(P.secondary).padding(.bottom, 12)
      FlowRow(spacing: 16) {
        Text("$2,320.50").font(head(34)).monospacedDigit().foregroundStyle(ink)
        Text("24h 15m tracked").font(boldFont(15)).monospacedDigit().foregroundStyle(ink)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 18).padding(.top, 18).padding(.bottom, 20)
    .background(P.paper, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(P.hairline, lineWidth: 1))
  }

  private var previewCard: some View {
    Card(padding: 14) {
      HStack(spacing: 8) {
        Text("Invoice preview").eyebrow().frame(maxWidth: .infinity, alignment: .leading)
        ToneBadge(text: isDefault ? "Involets" : "Yours", fill: isDefault ? P.grey2 : .white)
          .overlay { if !isDefault { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
      }
      .padding(.bottom, 12)
      BrandSheetPreview(brand: b, fonts: fonts)
    }
  }

  // MARK: - pieces

  private func card<C: View>(@ViewBuilder _ content: () -> C) -> some View {
    Card(padding: phone ? 20 : 28) { content() }
  }

  private func cardTitle(_ s: String) -> some View {
    Text(s).font(Typo.display(20, medium: false)).foregroundStyle(P.ink)
  }

  /* Swatches: the label and hint, seven colours, and the hex typed in */
  private func swatches(_ label: String, hint: String, value: String, options: [String], onChange: @escaping (String) -> Void) -> some View {
    VStack(alignment: .leading, spacing: 8) {
      (Text(label).font(Typo.bodyMedium).foregroundColor(P.ink) + Text("  ") + Text(hint).font(Typo.supporting).foregroundColor(P.muted))
        .fixedSize(horizontal: false, vertical: true)
      FlowRow(spacing: 8) {
        ForEach(options, id: \.self) { c in
          let on = value.lowercased() == c.lowercased()
          Button { onChange(c) } label: {
            RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
              .fill(Color(uiColor: UIColor(hexString: c) ?? .white))
              .frame(width: 34, height: 34)
              .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous)
                .strokeBorder(on ? Color.black : Color.black.opacity(0.12), lineWidth: 2))
              .elevation(.xs)
              .frame(minWidth: Space.touch, minHeight: Space.touch)
              .contentShape(.rect)
          }
          .buttonStyle(PressScale())
          .accessibilityLabel("\(label) \(c)")
          .accessibilityAddTraits(on ? .isSelected : [])
        }
        PillField(placeholder: "#FFFFFF", text: Binding(get: { value }, set: { onChange($0) }), height: 36)
          .frame(width: 116)
          .padding(.leading, 4)
          .accessibilityLabel("\(label) color")
      }
    }
    .sensoryFeedback(.selection, trigger: value)
  }

  private func head(_ s: CGFloat) -> Font { fonts.map { Font($0.head(s) as CTFont) } ?? Typo.display(s, medium: false) }
  private func bodyFont(_ s: CGFloat) -> Font { fonts.map { Font($0.body(s) as CTFont) } ?? Typo.sans(s) }
  private func boldFont(_ s: CGFloat) -> Font { fonts.map { Font($0.bodyBold(s) as CTFont) } ?? Typo.sans(s, medium: true) }

  // MARK: - writing

  /* Editing IS choosing: any change makes the brand your own. */
  private func set(_ key: String, _ value: String) {
    var n = b
    n["mode"] = .string("custom")
    n[key] = .string(value)
    apply(n)
  }

  /* On screen at once; written once the changes stop for a moment, so a hex
     typed a letter at a time is one save. */
  private func apply(_ n: JSON) {
    guard canEdit else { refuse(); return }
    draft = n
    saveTask?.cancel()
    saveTask = Task {
      try? await Task.sleep(for: .milliseconds(600))
      if Task.isCancelled { return }
      write(n)
    }
  }

  private func write(_ n: JSON) {
    let refusal = desk.saveBrand(n) { ok in
      if !ok, !sample { overlay.say("We couldn't save that. Try again.", icon: "triangle-alert") }
      draft = nil
    }
    switch refusal {
    case .notYours?: refuse(); draft = nil
    case .tooBig?: overlay.say("Keep a company logo under 400KB", icon: "triangle-alert"); draft = nil
    case nil: break
    }
  }

  private func reset() {
    guard canEdit else { refuse(); return }
    saveTask?.cancel()
    /* the desk's reset: the defaults over what was there, the logo dropped */
    var n = b
    for (k, v) in DeskStore.brandDefault.object ?? [:] { n[k] = v }
    n["logoFile"] = .string("")
    draft = n
    write(n)
    overlay.say("Back to the Involets branding")
  }

  private func refuse() {
    overlay.say("Only \(desk.team?.name ?? "the company")'s owner and admins can change this.", icon: "lock")
  }

  /* A logo from Photos, as the desk's file input takes one: PNG, JPEG or
     WebP kept as it is under 500 KB; a photo (HEIC, or larger) made a PNG or
     JPEG at most 1200 points across that fits. */
  private func takeLogo(_ item: PhotosPickerItem) async {
    guard let data = try? await item.loadTransferable(type: Data.self) else {
      overlay.say("We couldn't read that picture", icon: "triangle-alert"); return
    }
    let type = item.supportedContentTypes.first
    let mime = type?.preferredMIMEType ?? ""
    var out: (Data, String, String)?
    if ["image/png", "image/jpeg", "image/webp"].contains(mime), data.count <= SupportStore.logoMax {
      out = (data, mime, type?.preferredFilenameExtension ?? "png")
    } else if let png = UIImage(data: data).flatMap({ fit($0, 1200) })?.pngData(), png.count <= SupportStore.logoMax {
      out = (png, "image/png", "png")
    } else if let jpeg = SupportStore.shrink(data, under: SupportStore.logoMax, start: 1200) {
      out = (jpeg, "image/jpeg", "jpg")
    }
    guard let (bytes, m, ext) = out else { overlay.say("Keep the logo under 500 KB", icon: "triangle-alert"); return }
    var n = b
    n["mode"] = .string("custom")
    n["logo"] = .string("uploaded")
    n["logoName"] = .string("logo.\(ext)")
    n["logoFile"] = .string("data:\(m);base64," + bytes.base64EncodedString())
    apply(n)
    overlay.say("Logo added")
  }

  private func fit(_ img: UIImage, _ side: CGFloat) -> UIImage {
    let scale = min(1, side / max(img.size.width, img.size.height))
    guard scale < 1 else { return img }
    let size = CGSize(width: (img.size.width * scale).rounded(), height: (img.size.height * scale).rounded())
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: size, format: format).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
  }

  private var sample: Bool {
    #if DEBUG
    return SessionModel.sample
    #else
    return false
    #endif
  }
}
