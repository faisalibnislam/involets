import SwiftUI

/* The panels that hang from the desk's chrome (C.BarMenu and the dock's
 * menus in involets-chrome.jsx): a white panel, radius 14, under the control
 * that opened it (above it, from the dock), right-aligned on the bar's right
 * half. A tap anywhere else closes it. */
struct DeskPopoverLayer: View {
  @Environment(DeskChrome.self) private var chrome
  var bounds: CGSize

  var body: some View {
    ZStack(alignment: .topLeading) {
      if let panel = chrome.panel {
        Color.black.opacity(0.001)
          .ignoresSafeArea()
          .onTapGesture { chrome.panel = nil }
          .accessibilityAddTraits(.isButton)
          .accessibilityLabel("Close")
        content(panel)
          .frame(width: panel.width)
          .background(Color.white, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(P.hairline, lineWidth: 1))
          .elevation(.float)
          .fixedSize(horizontal: false, vertical: true)
          .alignmentGuide(.leading) { _ in -x(panel) }
          .alignmentGuide(.top) { d in -(panel.edge == .below ? panel.anchor.maxY + 6 : panel.anchor.minY - 8 - d.height) }
          .transition(.opacity.combined(with: .scale(scale: 0.97, anchor: panel.edge == .below ? .top : .bottom)))
          .id(panel.id)
          .accessibilityAddTraits(.isModal)
      }
    }
    .frame(width: bounds.width, height: bounds.height, alignment: .topLeading)
    .animation(.easeOut(duration: 0.14), value: chrome.panel?.id)
  }

  private func x(_ p: DeskPanel) -> CGFloat {
    let raw = p.alignRight ? p.anchor.maxX - p.width : p.anchor.minX
    return min(max(8, raw), bounds.width - p.width - 8)
  }

  @ViewBuilder private func content(_ panel: DeskPanel) -> some View {
    switch panel.kind {
    case .menu(let items, let title):
      DeskMenuItems(items: items, title: title) { chrome.panel = nil }
    case .timer:
      DeskTimerPanel(compact: false) { chrome.panel = nil }
        .padding(12)
    }
  }
}

/* A menu's rows as the desk draws them (C.MenuItems): 32 tall at 14, the
   icon muted, a check on the chosen one, red for what removes something. */
struct DeskMenuItems: View {
  var items: [Overlay.MenuItem]
  var title: String?
  var dismiss: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      if let title {
        Text(title).eyebrow().lineLimit(1).padding(.horizontal, 10).padding(.top, 6).padding(.bottom, 4)
      }
      ForEach(items) { item in
        if item.divider {
          Rule().padding(.vertical, 4).padding(.horizontal, 4)
        } else {
          Button {
            dismiss()
            item.action()
          } label: {
            HStack(spacing: 10) {
              if let icon = item.icon { Icon(icon, size: 15).foregroundStyle(item.danger ? P.redInk : P.muted) }
              Text(item.title).font(Typo.body).foregroundStyle(item.danger ? P.redInk : P.ink).lineLimit(1)
              Spacer(minLength: 8)
              if item.checked { Icon("check", size: 15).foregroundStyle(P.ink) }
            }
            .padding(.horizontal, 10)
            .frame(minHeight: 34)
            .contentShape(.rect)
          }
          .buttonStyle(DeskRowStyle())
          .hoverEffect(.highlight)
        }
      }
    }
    .padding(6)
  }
}

/* a row answers the finger or the pointer with the palest blue */
struct DeskRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? P.blue.opacity(0.22) : .clear, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
  }
}

/* A control's frame in the desk's coordinates, for a panel to hang from. */
struct AnchorReader: ViewModifier {
  @Binding var frame: CGRect
  func body(content: Content) -> some View {
    content.onGeometryChange(for: CGRect.self) { $0.frame(in: .named(DeskSpace.name)) } action: { frame = $0 }
  }
}

enum DeskSpace { static let name = "iv-desk" }

extension View {
  func deskAnchor(_ frame: Binding<CGRect>) -> some View { modifier(AnchorReader(frame: frame)) }
}

/* the menu bar's own button: a 28-tall grey pill under the finger or the
   pointer (skin.css, the menu bar's items) */
struct BarItemStyle: ButtonStyle {
  var on = false
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .padding(.horizontal, 10)
      .frame(height: 28)
      .background(configuration.isPressed || on ? P.grey1 : .clear, in: Capsule())
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
      .contentShape(Capsule())
      .hoverEffect(.highlight)
  }
}
