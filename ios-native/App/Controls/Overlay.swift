import SwiftUI

/* Everything that floats over a screen, drawn the web's way rather than the
 * system's glass: menus (an action sheet on iPhone, a panel under its button
 * on iPad), bottom sheets (the web's dialogs on phone), alerts and toasts.
 * One host at the root draws them; any view asks through the environment. */
@Observable
final class Overlay {
  struct MenuItem: Identifiable {
    let id = UUID()
    var title: String
    var icon: String?
    var danger = false
    var checked = false
    var divider = false
    var action: () -> Void = {}

    static func divider() -> MenuItem { MenuItem(title: "", divider: true) }
  }

  struct Menu: Identifiable {
    let id = UUID()
    var title: String?
    var items: [MenuItem]
    /* where it hangs: under the phone bar (full width) or as an action sheet */
    var fromBar = false
  }

  struct Sheet: Identifiable {
    let id = UUID()
    var content: AnyView
  }

  struct Alert: Identifiable {
    let id = UUID()
    var title: String
    var message: String?
    var confirm: String
    var danger = false
    var action: () -> Void
  }

  struct Toast: Identifiable, Equatable {
    let id = UUID()
    var text: String
    var icon: String = "circle-check"
    static func == (a: Toast, b: Toast) -> Bool { a.id == b.id }
  }

  var menu: Menu?
  var sheets: [Sheet] = []
  var alert: Alert?
  var toast: Toast?

  func showMenu(_ items: [MenuItem], title: String? = nil, fromBar: Bool = false) {
    menu = Menu(title: title, items: items, fromBar: fromBar)
  }

  func present<V: View>(@ViewBuilder _ view: () -> V) {
    sheets.append(Sheet(content: AnyView(view())))
  }

  func dismissSheet() { if !sheets.isEmpty { sheets.removeLast() } }

  func confirm(_ title: String, message: String? = nil, confirm: String, danger: Bool = true, action: @escaping () -> Void) {
    alert = Alert(title: title, message: message, confirm: confirm, danger: danger, action: action)
  }

  func say(_ text: String, icon: String = "circle-check") {
    toast = Toast(text: text, icon: icon)
  }
}

/* The host: put once over the app's root. */
struct OverlayHost: ViewModifier {
  @Environment(Overlay.self) private var overlay

  func body(content: Content) -> some View {
    @Bindable var overlay = overlay
    content
      .overlay {
        ZStack {
          ForEach(Array(overlay.sheets.enumerated()), id: \.element.id) { index, sheet in
            BottomSheetFrame(isTop: index == overlay.sheets.count - 1, onDismiss: { overlay.dismissSheet() }) {
              sheet.content
            }
            .zIndex(Double(index))
          }
          if let menu = overlay.menu {
            MenuSheet(menu: menu, onDismiss: { overlay.menu = nil }).zIndex(100)
          }
          if let alert = overlay.alert {
            AlertCard(alert: alert, onDismiss: { overlay.alert = nil }).zIndex(200)
          }
        }
        .animation(.spring(response: 0.34, dampingFraction: 0.92), value: overlay.sheets.count)
        .animation(.easeOut(duration: 0.18), value: overlay.menu?.id)
        .animation(.easeOut(duration: 0.18), value: overlay.alert?.id)
      }
      .overlay(alignment: .bottom) {
        if let toast = overlay.toast {
          ToastView(toast: toast)
            .padding(.horizontal, 12).padding(.bottom, 16)
            .transition(.move(edge: .bottom).combined(with: .opacity))
            .task(id: toast.id) {
              try? await Task.sleep(for: .seconds(3))
              if overlay.toast == toast { overlay.toast = nil }
            }
        }
      }
      .animation(.spring(response: 0.3, dampingFraction: 0.9), value: overlay.toast)
  }
}

extension View {
  func overlayHost() -> some View { modifier(OverlayHost()) }
}

/* A dialog on phone: a white sheet rising from the bottom, radius 18 on top,
   the scrim behind it (black at 30%); drag down or tap outside to close. */
private struct BottomSheetFrame<Content: View>: View {
  var isTop: Bool
  var onDismiss: () -> Void
  @ViewBuilder var content: Content
  @State private var drag: CGFloat = 0
  @State private var shown = false

  var body: some View {
    ZStack(alignment: .bottom) {
      Color.black.opacity(isTop && shown ? 0.30 : 0)
        .ignoresSafeArea()
        .onTapGesture(perform: onDismiss)
        .accessibilityAddTraits(.isButton)
        .accessibilityLabel("Close")
      VStack(spacing: 0) {
        Capsule().fill(P.grey2).frame(width: 36, height: 5).padding(.top, 8).padding(.bottom, 4)
          .accessibilityHidden(true)
        ScrollView { content.frame(maxWidth: .infinity, alignment: .leading) }
          .scrollBounceBehavior(.basedOnSize)
      }
      .frame(maxWidth: 640)
      .frame(maxHeight: UIScreen.main.bounds.height * 0.88, alignment: .top)
      .fixedSize(horizontal: false, vertical: true)
      .background(Color.white, in: UnevenRoundedRectangle(topLeadingRadius: Radius.xl, topTrailingRadius: Radius.xl, style: .continuous))
      .elevation(.float)
      .offset(y: shown ? max(0, drag) : 600)
      .gesture(DragGesture(minimumDistance: 8)
        .onChanged { drag = $0.translation.height }
        .onEnded { v in
          if v.translation.height + v.predictedEndTranslation.height * 0.2 > 140 { onDismiss() }
          withAnimation(.spring(response: 0.3, dampingFraction: 0.85)) { drag = 0 }
        })
    }
    .ignoresSafeArea(.container, edges: .bottom)
    .onAppear { withAnimation(.spring(response: 0.34, dampingFraction: 0.92)) { shown = true } }
    .accessibilityAddTraits(.isModal)
  }
}

/* A menu as the web draws it on phone: an action sheet of 46-tall rows on a
   white panel 8 from the sides, and Cancel. From the phone bar it hangs under
   the bar instead. */
private struct MenuSheet: View {
  var menu: Overlay.Menu
  var onDismiss: () -> Void

  var body: some View {
    ZStack(alignment: menu.fromBar ? .top : .bottom) {
      Color.black.opacity(menu.fromBar ? 0.08 : 0.25).ignoresSafeArea().onTapGesture(perform: onDismiss)
      VStack(spacing: 8) {
        VStack(alignment: .leading, spacing: 0) {
          if let title = menu.title {
            Text(title).eyebrow().padding(.horizontal, 14).padding(.top, 10).padding(.bottom, 6)
          }
          ForEach(menu.items) { item in
            if item.divider {
              Rule().padding(.vertical, 5).padding(.horizontal, 8)
            } else {
              Button {
                onDismiss()
                item.action()
              } label: {
                HStack(spacing: 10) {
                  if let icon = item.icon { Icon(icon, size: 16).foregroundStyle(item.danger ? P.redInk : P.muted) }
                  Text(item.title).font(Typo.sans(15)).foregroundStyle(item.danger ? P.redInk : P.ink)
                  Spacer()
                  if item.checked { Icon("check", size: 16).foregroundStyle(P.ink) }
                }
                .padding(.horizontal, 14)
                .frame(minHeight: 46)
                .contentShape(.rect)
              }
              .buttonStyle(MenuRowStyle())
            }
          }
        }
        .padding(6)
        .paper(Radius.md + 4, elevation: .float, edge: P.subtle)
        if !menu.fromBar {
          Button(action: onDismiss) {
            Text("Cancel").font(Typo.sans(15, medium: true)).foregroundStyle(P.ink)
              .frame(maxWidth: .infinity, minHeight: 52)
          }
          .buttonStyle(.plain)
          .paper(Radius.md + 4, elevation: .float, edge: P.subtle)
        }
      }
      .padding(.horizontal, 8)
      .padding(menu.fromBar ? .top : .bottom, menu.fromBar ? 72 : 8)
      .frame(maxWidth: 520)
      .transition(.move(edge: menu.fromBar ? .top : .bottom).combined(with: .opacity))
    }
  }
}

private struct MenuRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? P.blue.opacity(0.16) : .clear, in: RoundedRectangle(cornerRadius: Radius.xs + 4, style: .continuous))
  }
}

/* A confirmation, the web's small dialog: title, a line, Cancel and the act. */
private struct AlertCard: View {
  var alert: Overlay.Alert
  var onDismiss: () -> Void

  var body: some View {
    ZStack {
      Color.black.opacity(0.30).ignoresSafeArea().onTapGesture(perform: onDismiss)
      VStack(alignment: .leading, spacing: 10) {
        Text(alert.title).font(Typo.display(22)).foregroundStyle(P.ink)
        if let m = alert.message { Text(m).font(Typo.body).foregroundStyle(P.secondary) }
        HStack(spacing: 10) {
          PaperButton("Cancel", kind: .secondary, fill: true, action: onDismiss)
          PaperButton(alert.confirm, kind: alert.danger ? .danger : .primary, fill: true) {
            onDismiss()
            alert.action()
          }
        }
        .padding(.top, 8)
      }
      .padding(22)
      .frame(maxWidth: 400)
      .paper(Radius.xl, elevation: .float)
      .padding(24)
      .transition(.scale(scale: 0.96).combined(with: .opacity))
    }
    .accessibilityAddTraits(.isModal)
  }
}

private struct ToastView: View {
  var toast: Overlay.Toast
  var body: some View {
    HStack(spacing: 10) {
      Icon(toast.icon, size: 16).foregroundStyle(.white)
      Text(toast.text).font(Typo.bodyMedium).foregroundStyle(.white)
      Spacer(minLength: 0)
    }
    .padding(.leading, 15).padding(.trailing, 12).padding(.vertical, 11)
    .frame(maxWidth: 480)
    .background(Color.black, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    .elevation(.float)
    .accessibilityAddTraits(.isStaticText)
  }
}
