import SwiftUI

/* Menus, pickers and questions, drawn here instead of by the system.
 *
 * iOS 26 draws its menus, date pickers, switches, alerts, popovers and
 * half-height sheets in Liquid Glass, and next to our white paper and pills
 * that reads as two products in one screen. The opt-out key
 * (UIDesignRequiresCompatibility) is ignored once the app is built with the
 * iOS 27 SDK, so these are the only way. Nothing in the app reaches for a
 * system Menu, DatePicker, Toggle, contextMenu, confirmationDialog or alert;
 * it uses these. */

// MARK: - menus

struct MenuEntry: Identifiable {
  enum Kind { case action, divider, header, note }
  var id = UUID()
  var title: String
  var icon: String? = nil
  var checked = false
  var destructive = false
  var disabled = false
  var kind = Kind.action
  var action: () -> Void = {}

  static var line: MenuEntry { MenuEntry(title: "", kind: .divider) }
  static func header(_ text: String) -> MenuEntry { MenuEntry(title: text, disabled: true, kind: .header) }
  static func note(_ text: String) -> MenuEntry { MenuEntry(title: text, disabled: true, kind: .note) }

  /* What the card needs for this row, so the layer can place it before it draws. */
  var height: CGFloat {
    switch kind {
    case .divider: 11
    case .header: 30
    case .note: 36
    case .action: 46
    }
  }
}

/* The menu's card: rows on white, a hairline between groups. */
struct MenuCard: View {
  var items: [MenuEntry]
  var close: () -> Void

  static func height(_ items: [MenuEntry]) -> CGFloat { items.reduce(12) { $0 + $1.height } }

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        ForEach(items) { item in
          switch item.kind {
          case .divider:
            Hairline().padding(.vertical, 5).padding(.horizontal, 14)
          case .header:
            Text(item.title).font(Face.sans(12, .medium)).foregroundStyle(Paper.muted).lineLimit(1)
              .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 4)
          case .note:
            Text(item.title).font(Face.sans(13)).foregroundStyle(Paper.muted)
              .padding(.horizontal, 16).padding(.vertical, 8)
          case .action:
            Button {
              close()
              /* after the card has gone */
              Task { try? await Task.sleep(for: .milliseconds(120)); item.action() }
            } label: {
              HStack(spacing: 12) {
                if let icon = item.icon {
                  Glyph(name: icon, size: 17, color: item.destructive ? Paper.coral : Paper.title).frame(width: 20)
                }
                Text(item.title).font(Face.sans(16)).foregroundStyle(item.destructive ? Paper.coral : Paper.title)
                  .multilineTextAlignment(.leading)
                Spacer(minLength: 12)
                if item.checked { Glyph(name: "check", size: 16) }
              }
              .padding(.horizontal, 16).frame(minHeight: 46)
              .contentShape(Rectangle())
            }
            .buttonStyle(MenuRowStyle())
            .disabled(item.disabled)
            .opacity(item.disabled ? 0.4 : 1)
            .accessibilityAddTraits(item.checked ? .isSelected : [])
          }
        }
      }
      .padding(.vertical, 6)
    }
    .scrollBounceBehavior(.basedOnSize)
  }
}

private struct MenuRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.background(Paper.sunken.opacity(configuration.isPressed ? 1 : 0))
  }
}

// MARK: - the floating layer

/* Menus and pickers float on a layer of our own, over whatever is on
 * screen, anchored to what opened them. One layer sits over the shell and
 * one over each sheet (`.paperSheet()` installs it), because a sheet is a
 * window of its own. */
@Observable
final class Floater {
  struct Shown {
    var content: AnyView
    var anchor: CGRect
    var size: CGSize
    var matchWidth: Bool
  }
  var shown: Shown?

  func show<C: View>(_ content: C, from anchor: CGRect, size: CGSize, matchWidth: Bool = false) {
    withAnimation(.spring(response: 0.28, dampingFraction: 0.86)) {
      shown = Shown(content: AnyView(content), anchor: anchor, size: size, matchWidth: matchWidth)
    }
  }

  func close() { withAnimation(.easeOut(duration: 0.14)) { shown = nil } }

  func menu(_ items: [MenuEntry], from frame: CGRect, matchWidth: Bool = false) {
    guard !items.isEmpty else { return }
    show(MenuCard(items: items, close: { [weak self] in self?.close() }), from: frame,
         size: CGSize(width: matchWidth ? 260 : 290, height: MenuCard.height(items)), matchWidth: matchWidth)
  }
}

extension EnvironmentValues {
  @Entry var floater: Floater? = nil
}

private struct FloatingLayer: ViewModifier {
  @State private var floater = Floater()
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func body(content: Content) -> some View {
    content
      .environment(\.floater, floater)
      .overlay {
        GeometryReader { geo in
          if let s = floater.shown {
            let origin = geo.frame(in: .global).origin
            let frame = place(s, in: geo.size, origin: origin)
            ZStack(alignment: .topLeading) {
              Color.white.opacity(0.001)
                .contentShape(Rectangle())
                .onTapGesture { floater.close() }
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel("Close")
              s.content
                .environment(\.floater, floater)
                .frame(width: frame.width, height: frame.height, alignment: .top)
                .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised))
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Paper.hairline))
                .shadow(color: .black.opacity(0.16), radius: 22, y: 10)
                .offset(x: frame.minX, y: frame.minY)
                .transition(reduceMotion ? .opacity : .scale(scale: 0.94, anchor: frame.midY > s.anchor.midY - origin.y ? .top : .bottom).combined(with: .opacity))
            }
            .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
          }
        }
        .ignoresSafeArea()
      }
  }

  /* Below what opened it if it fits, else above; never off the screen. */
  private func place(_ s: Floater.Shown, in size: CGSize, origin: CGPoint) -> CGRect {
    let a = s.anchor.offsetBy(dx: -origin.x, dy: -origin.y)
    let margin: CGFloat = 12, gap: CGFloat = 8
    var w = s.matchWidth ? max(s.size.width, a.width) : s.size.width
    w = min(w, size.width - margin * 2)
    let below = size.height - a.maxY - gap - margin - 20
    let above = a.minY - gap - margin - 50
    var h = s.size.height
    let downward = below >= min(h, 260) || below >= above
    h = min(h, max(120, downward ? below : above))
    var x = s.matchWidth ? a.minX : a.midX - w / 2
    if a.midX > size.width * 0.66 && !s.matchWidth { x = a.maxX - w }
    if a.midX < size.width * 0.33 && !s.matchWidth { x = a.minX }
    x = min(max(margin, x), size.width - margin - w)
    let y = downward ? a.maxY + gap : a.minY - gap - h
    return CGRect(x: x, y: y, width: w, height: h)
  }
}

extension View {
  /* The floating layer, for the shell and for each sheet. */
  func floatingLayer() -> some View { modifier(FloatingLayer()).noEdgeGlass() }

  /* iOS 26 blurs the top and bottom of every scroll view in glass; pages
     fade under our own bar instead. Inherited by every scroll view below. */
  func noEdgeGlass() -> some View { scrollEdgeEffectHidden(true, for: .all) }

  /* Every sheet is our paper at every height (glass shows through a
     half-height system sheet otherwise), with its own floating layer. */
  func paperSheet() -> some View {
    floatingLayer()
      .presentationBackground(Paper.page)
      .presentationCornerRadius(18)
      .presentationDetents([.large])
  }

  /* Where a view is on screen, kept up to date, so a menu can open from it. */
  func readFrame(_ frame: Binding<CGRect>) -> some View {
    onGeometryChange(for: CGRect.self, of: { $0.frame(in: .global) }) { frame.wrappedValue = $0 }
  }

  /* A press and hold opens the menu (what a right-click is on the desk). */
  func holdMenu(enabled: Bool = true, items: @escaping () -> [MenuEntry]) -> some View {
    modifier(HoldMenu(enabled: enabled, items: items))
  }
}

private struct HoldMenu: ViewModifier {
  var enabled: Bool
  var items: () -> [MenuEntry]
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  func body(content: Content) -> some View {
    if enabled {
      content
        .readFrame($frame)
        .simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in
          UIImpactFeedbackGenerator(style: .medium).impactOccurred()
          Hold.at = Date()
          floater?.menu(items(), from: frame)
        })
    } else {
      content
    }
  }
}

/* Letting go of a press and hold is also a tap on what was held, and must
   not open it as well as its menu: a tap within a moment of a hold is
   ignored by whatever opens a page or a sheet. */
enum Hold {
  static var at = Date.distantPast
  static var recent: Bool { Date().timeIntervalSince(at) < 0.9 }
}

/* A button that opens a menu: the label is whatever it is given. */
struct PaperMenu<Label: View>: View {
  var matchWidth = false
  var items: () -> [MenuEntry]
  @ViewBuilder var label: () -> Label
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  var body: some View {
    Button { floater?.menu(items(), from: frame, matchWidth: matchWidth) } label: { label() }
      .buttonStyle(Press())
      .readFrame($frame)
  }
}

/* The ellipsis button every page and row carries. */
struct MoreButton: View {
  var label = "More"
  var items: () -> [MenuEntry]

  var body: some View {
    PaperMenu(items: items) { Glyph(name: "ellipsis", size: 20).frame(width: 44, height: 44).contentShape(Rectangle()) }
      .accessibilityLabel(label)
  }
}

/* A field that opens its choices: the pill on paper, and the list as our
   menu, as wide as the field. */
struct ChoiceField<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T
  var disabled = false
  var placeholder = "Choose"

  var body: some View {
    PaperMenu(matchWidth: true, items: {
      options.map { opt in MenuEntry(title: opt.1, checked: opt.0 == value) { value = opt.0 } }
    }) {
      HStack {
        Text(options.first { $0.0 == value }?.1 ?? placeholder).font(Face.sans(16)).foregroundStyle(Paper.title).lineLimit(1)
        Spacer()
        Glyph(name: "chevron-down", size: 15, color: Paper.secondary)
      }
      .padding(.horizontal, 16).frame(minHeight: 46)
      .background(Capsule().fill(Paper.sunken))
      .contentShape(Capsule())
    }
    .disabled(disabled)
    .opacity(disabled ? 0.6 : 1)
  }
}

// MARK: - dates and times

/* A date, as a pill that opens a calendar on paper. The graphical picker
   inside is drawn flat; only its frame would have been glass. */
struct DateField: View {
  @Binding var date: Date
  var latest: Date? = nil
  var utc = false
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  private var text: String {
    var style = Date.FormatStyle(date: .abbreviated, time: .omitted, locale: Locale(identifier: "en_GB"))
    if utc, let zone = TimeZone(identifier: "UTC") { style.timeZone = zone }
    return date.formatted(style)
  }

  var body: some View {
    Button {
      floater?.show(CalendarCard(date: $date, latest: latest, utc: utc, close: { floater?.close() }),
                    from: frame, size: CGSize(width: 340, height: 360))
    } label: {
      HStack(spacing: 8) {
        Glyph(name: "calendar", size: 15, color: Paper.secondary)
        Text(text).font(Face.sans(16)).foregroundStyle(Paper.title).monospacedDigit()
      }
      .padding(.horizontal, 16).frame(minHeight: 44)
      .background(Capsule().fill(Paper.sunken))
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
    .readFrame($frame)
  }
}

private struct CalendarCard: View {
  @Binding var date: Date
  var latest: Date?
  var utc: Bool
  var close: () -> Void

  var body: some View {
    Group {
      if let latest {
        DatePicker("", selection: $date, in: ...latest, displayedComponents: .date)
      } else {
        DatePicker("", selection: $date, displayedComponents: .date)
      }
    }
    .datePickerStyle(.graphical)
    .labelsHidden()
    .tint(Paper.title)
    .environment(\.timeZone, utc ? (TimeZone(identifier: "UTC") ?? .current) : .current)
    .padding(.horizontal, 12).padding(.vertical, 8)
    .onChange(of: date) { _, _ in close() }
  }
}

/* A time of day, as a pill that opens a wheel on paper. */
struct TimeField: View {
  @Binding var date: Date
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  var body: some View {
    Button {
      floater?.show(
        DatePicker("", selection: $date, displayedComponents: .hourAndMinute).datePickerStyle(.wheel).labelsHidden().padding(10),
        from: frame, size: CGSize(width: 280, height: 230))
    } label: {
      Text(date.formatted(date: .omitted, time: .shortened)).font(Face.sans(16)).foregroundStyle(Paper.title).monospacedDigit()
        .padding(.horizontal, 16).frame(minHeight: 44)
        .background(Capsule().fill(Paper.sunken))
    }
    .buttonStyle(Press())
    .readFrame($frame)
  }
}

// MARK: - a question

/* The question the desk asks before an act that matters. */
struct Confirm: Identifiable {
  var id = UUID()
  var title: String
  var message: String
  var action: String
  var danger = true
  /* what backs out: "Keep it" when the act removes something, "Cancel" otherwise */
  var cancel = "Keep it"
  var run: () -> Void
}

/* A white card over a dim: the act as a pill (red when it removes
   something) and Keep it. */
struct ConfirmCard: View {
  var confirm: Confirm
  var dismiss: () -> Void

  var body: some View {
    ZStack {
      Color.black.opacity(0.3).ignoresSafeArea().onTapGesture(perform: dismiss)
      VStack(alignment: .leading, spacing: 14) {
        Text(confirm.title).font(Face.sans(18, .medium)).foregroundStyle(Paper.title).fixedSize(horizontal: false, vertical: true)
        if !confirm.message.isEmpty {
          Text(confirm.message).font(Face.sans(15)).foregroundStyle(Paper.secondary).fixedSize(horizontal: false, vertical: true)
        }
        HStack(spacing: 10) {
          Spacer()
          Button(action: dismiss) {
            Text(confirm.cancel).font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
              .padding(.horizontal, 18).frame(height: 44)
              .overlay(Capsule().strokeBorder(Paper.border))
              .contentShape(Capsule())
          }
          .buttonStyle(Press())
          Button {
            dismiss()
            Task { try? await Task.sleep(for: .milliseconds(200)); confirm.run() }
          } label: {
            Text(confirm.action).font(Face.sans(15, .medium)).foregroundStyle(.white)
              .padding(.horizontal, 18).frame(height: 44)
              .background(Capsule().fill(confirm.danger ? Paper.danger : Paper.title))
          }
          .buttonStyle(Press())
        }
        .padding(.top, 4)
      }
      .padding(22)
      .frame(maxWidth: 420)
      .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised)
        .shadow(color: .black.opacity(0.18), radius: 24, y: 12))
      .padding(24)
      .accessibilityAddTraits(.isModal)
    }
    .transition(.opacity)
  }
}

extension View {
  /* Shows the confirmation card over this view while `confirm` is set. */
  func confirmCard(_ confirm: Binding<Confirm?>) -> some View {
    overlay {
      if let c = confirm.wrappedValue {
        ConfirmCard(confirm: c) { withAnimation(.easeOut(duration: 0.15)) { confirm.wrappedValue = nil } }
      }
    }
    .animation(.easeOut(duration: 0.15), value: confirm.wrappedValue?.id)
  }
}
