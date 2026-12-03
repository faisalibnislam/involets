import SwiftUI

/* The web's Card: white, radius 14, the small shadow, padding 14/20/28. */
struct Card<Content: View>: View {
  var padding: CGFloat = 20
  var fill: Color = P.paper
  var radius: CGFloat = Radius.lg
  @ViewBuilder var content: Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) { content }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(padding)
      .paper(radius, fill: fill, elevation: .sm, edge: fill == P.paper ? nil : Color.black.opacity(0.04))
  }
}

/* A figure card (the desk's KPI): a label, a figure, a caption, on white or
   a tint paper. Money shows its cents small, as the web does ($795.83). */
struct FigureCard: View {
  var label: String
  var value: String
  var caption: String?
  var icon: String?
  var fill: Color = P.paper
  var tone: Color = P.ink
  var action: (() -> Void)?

  var body: some View {
    let card = VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 6) {
        if let icon { Icon(icon, size: 14).foregroundStyle(P.muted) }
        Text(label).font(Typo.supportingMedium).foregroundStyle(tone == P.ink ? P.secondary : tone)
      }
      MoneyText(value, size: 24)
      if let caption { Text(caption).font(Typo.supporting).foregroundStyle(tone == P.ink ? P.secondary : tone).lineLimit(2) }
    }
    .frame(maxWidth: .infinity, minHeight: 110, alignment: .topLeading)
    .padding(16)
    .paper(Radius.lg, fill: fill, elevation: .xs, edge: fill == P.paper ? P.hairline : Color.black.opacity(0.05))
    .accessibilityElement(children: .combine)
    if let action {
      Button(action: action) { card }.buttonStyle(PressScale(scale: 0.98))
    } else {
      card
    }
  }
}

/* "$5,828.75" with the cents at 60% size, as the desk sets figures. Any
   other text is drawn as it is. */
struct MoneyText: View {
  var text: String
  var size: CGFloat

  init(_ text: String, size: CGFloat = 24) { self.text = text; self.size = size }

  var body: some View {
    let parts = split(text)
    (Text(parts.0).font(Typo.display(size, medium: false)) + Text(parts.1).font(Typo.display(size * 0.6, medium: false)))
      .foregroundStyle(P.ink)
      .lineLimit(1).minimumScaleFactor(0.6)
  }

  private func split(_ s: String) -> (String, String) {
    guard let dot = s.lastIndex(of: "."), s.distance(from: dot, to: s.endIndex) == 3,
          s[s.index(after: dot)...].allSatisfy(\.isNumber) else { return (s, "") }
    return (String(s[..<dot]), String(s[dot...]))
  }
}

/* A section heading with an optional "All … →" link. */
struct SectionHead: View {
  var title: String
  var link: String?
  var action: (() -> Void)?

  var body: some View {
    HStack(alignment: .firstTextBaseline) {
      Text(title).font(Typo.section).foregroundStyle(P.ink)
      Spacer()
      if let link, let action {
        Button(action: action) {
          HStack(spacing: 4) { Text(link); Icon("arrow-right", size: 14) }
            .font(Typo.supportingMedium).foregroundStyle(P.secondary)
        }
        .buttonStyle(.plain)
        .frame(minHeight: Space.touch)
      }
    }
  }
}

/* The Alert: a tinted panel with an icon, a title and a line, and an action
   on the right. */
struct Notice: View {
  enum Tone { case warning, info, danger, success }
  var tone: Tone = .info
  var title: String
  var text: String?
  var action: String?
  var onAction: (() -> Void)?

  private var fill: Color {
    switch tone { case .warning: P.butter; case .info: P.accentWash; case .danger: P.coral; case .success: P.sage }
  }
  private var icon: String {
    switch tone { case .warning: "triangle-alert"; case .info: "info"; case .danger: "circle-x"; case .success: "circle-check" }
  }

  var body: some View {
    HStack(alignment: .top, spacing: 12) {
      Icon(icon, size: 18).foregroundStyle(tone == .danger ? P.redInk : P.ink).padding(.top, 1)
      VStack(alignment: .leading, spacing: 2) {
        Text(title).font(Typo.bodyMedium).foregroundStyle(P.ink)
        if let text { Text(text).font(Typo.supporting).foregroundStyle(P.secondary) }
      }
      Spacer(minLength: 8)
      if let action, let onAction {
        PaperButton(action, kind: .secondary, size: .sm, action: onAction)
      }
    }
    .padding(.leading, 16).padding(.trailing, 14).padding(.vertical, 14)
    .paper(Radius.md, fill: fill, elevation: .xs, edge: Color.black.opacity(0.05))
  }
}

/* The EmptyState: a round tinted icon, a title and a line, and a button. */
struct EmptyState: View {
  var icon: String
  var title: String
  var text: String
  var action: String?
  var onAction: (() -> Void)?

  var body: some View {
    VStack(spacing: 10) {
      Circle().fill(P.accentWash).frame(width: 62, height: 62)
        .overlay { Icon(icon, size: 26).foregroundStyle(P.ink) }
        .padding(.bottom, 6)
      Text(title).font(Typo.display(24)).foregroundStyle(P.ink).multilineTextAlignment(.center)
      Text(text).font(Typo.body).foregroundStyle(P.secondary).multilineTextAlignment(.center)
      if let action, let onAction {
        PaperButton(action, icon: "plus", kind: .secondary, action: onAction).padding(.top, 8)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.horizontal, 24).padding(.vertical, 56)
  }
}

/* A thin rule, the web's --rule. */
struct Rule: View {
  var body: some View { Rectangle().fill(P.rule).frame(height: 1) }
}
