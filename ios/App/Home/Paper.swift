import SwiftUI

/* The product's own controls, drawn here instead of the system's.
 *
 * iOS 26 draws its menus, date pickers, switches, alerts and half-height
 * sheets in Liquid Glass, and next to our white paper and pills that read
 * as two products in one screen. Every one of them is replaced by these:
 * the same white card, pill, type and shadow as the rest of Involets, on
 * iPhone and iPad alike. Nothing in the app should reach for a system
 * Menu, DatePicker, Toggle, contextMenu or alert again; use these. */

// MARK: - menus

struct MenuEntry: Identifiable {
  var id = UUID()
  var title: String
  var icon: String? = nil
  var checked = false
  var destructive = false
  var disabled = false
  var divider = false
  var detail: String? = nil
  var action: () -> Void = {}

  static var line: MenuEntry { MenuEntry(title: "", divider: true) }
  static func header(_ text: String) -> MenuEntry { MenuEntry(title: text, disabled: true, detail: "header") }
  static func note(_ text: String) -> MenuEntry { MenuEntry(title: text, disabled: true, detail: "note") }
}

/* The menu's card: rows on white, a hairline between groups. */
struct MenuCard: View {
  var items: [MenuEntry]
  var close: () -> Void

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        ForEach(items) { item in
          if item.divider {
            Hairline().padding(.vertical, 5).padding(.horizontal, 14)
          } else if item.detail == "header" {
            Text(item.title).font(Face.sans(12, .medium)).foregroundStyle(Paper.muted).lineLimit(1)
              .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 4)
          } else if item.detail == "note" {
            Text(item.title).font(Face.sans(13)).foregroundStyle(Paper.muted)
              .padding(.horizontal, 16).padding(.vertical, 8)
          } else {
            Button {
              close()
              /* after the card has gone */
              DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { item.action() }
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
 * screen, anchored to what opened them. Not a system popover: iOS 26 frames
 * those in glass (the arrow, the frosted rim, the big corners) whatever is
 * put inside them. One layer sits over the shell and one over each sheet
 * (`.paperSheet()` installs it), because a sheet is a window of its own. */
@MainActor
final class Floater: ObservableObject {
  struct Shown {
    var content: AnyView
    var anchor: CGRect
    var size: CGSize
    var matchWidth: Bool
  }
  @Published var shown: Shown?

  func show<C: View>(_ content: C, from anchor: CGRect, size: CGSize, matchWidth: Bool = false) {
    withAnimation(.spring(response: 0.28, dampingFraction: 0.86)) {
      shown = Shown(content: AnyView(content), anchor: anchor, size: size, matchWidth: matchWidth)
    }
  }
  func close() { withAnimation(.easeOut(duration: 0.14)) { shown = nil } }
}

private struct FloaterKey: EnvironmentKey { static let defaultValue: Floater? = nil }
extension EnvironmentValues {
  var floater: Floater? {
    get { self[FloaterKey.self] }
    set { self[FloaterKey.self] = newValue }
  }
}

private struct FloatingLayer: ViewModifier {
  @StateObject private var floater = Floater()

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
              s.content
                .environment(\.floater, floater)
                .frame(width: frame.width, height: frame.height, alignment: .top)
                .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Paper.raised))
                .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Paper.hairline))
                .shadow(color: .black.opacity(0.16), radius: 22, y: 10)
                .offset(x: frame.minX, y: frame.minY)
                .transition(.scale(scale: 0.94, anchor: frame.midY > s.anchor.midY - origin.y ? .top : .bottom).combined(with: .opacity))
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

  /* iOS 26 blurs the top and bottom of every scroll view in glass; the
     pages fade under our own header instead. Inherited by every scroll view
     below, so the shell and each sheet set it once. */
  @ViewBuilder
  func noEdgeGlass() -> some View {
    if #available(iOS 26.0, *) { self.scrollEdgeEffectHidden(true, for: .all) } else { self }
  }

  /* A press and hold opens the menu (what a right-click is on the desk). */
  func holdMenu(enabled: Bool = true, items: @escaping () -> [MenuEntry]) -> some View {
    modifier(HoldMenu(enabled: enabled, items: items))
  }

  /* Every sheet is our paper at every height (glass shows through a
     half-height system sheet otherwise), with its own floating layer. */
  func paperSheet() -> some View {
    floatingLayer()
      .presentationBackground(Paper.page)
      .presentationCornerRadius(22)
  }
}

/* Where a view is on screen, kept up to date, so a menu can open from it. */
private struct FrameReader: ViewModifier {
  @Binding var frame: CGRect
  func body(content: Content) -> some View {
    content.background(GeometryReader { g in
      Color.clear
        .onAppear { frame = g.frame(in: .global) }
        .onChange(of: g.frame(in: .global)) { _, f in frame = f }
    })
  }
}

extension MenuCard {
  /* What the card will need, so the layer can place it before it draws. */
  static func height(_ items: [MenuEntry]) -> CGFloat {
    items.reduce(12) { h, i in
      if i.divider { return h + 11 }
      if i.detail == "header" { return h + 30 }
      if i.detail == "note" { return h + 36 }
      return h + 46
    }
  }
}

@MainActor
private func openMenu(_ floater: Floater?, _ items: [MenuEntry], from frame: CGRect, matchWidth: Bool = false) {
  guard let floater = floater, !items.isEmpty else { return }
  floater.show(MenuCard(items: items, close: { floater.close() }), from: frame,
               size: CGSize(width: matchWidth ? 260 : 290, height: MenuCard.height(items)), matchWidth: matchWidth)
}

private struct HoldMenu: ViewModifier {
  var enabled: Bool
  var items: () -> [MenuEntry]
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  func body(content: Content) -> some View {
    if enabled {
      content
        .modifier(FrameReader(frame: $frame))
        .simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in
          UIImpactFeedbackGenerator(style: .medium).impactOccurred()
          Hold.at = Date()
          openMenu(floater, items(), from: frame)
        })
    } else {
      content
    }
  }
}

/* A button that opens a menu: the label is whatever it is given. */
struct PaperMenu<Label: View>: View {
  var matchWidth = false
  var items: () -> [MenuEntry]
  @ViewBuilder var label: () -> Label
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  var body: some View {
    Button { openMenu(floater, items(), from: frame, matchWidth: matchWidth) } label: { label() }
      .buttonStyle(Press())
      .modifier(FrameReader(frame: $frame))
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

// MARK: - a choice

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

/* A date, as a pill that opens a calendar on paper. */
struct DateField: View {
  @Binding var date: Date
  var latest: Date? = nil
  var utc = false
  @Environment(\.floater) private var floater
  @State private var frame: CGRect = .zero

  private var text: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_GB")
    f.dateFormat = "d MMM yyyy"
    if utc { f.timeZone = TimeZone(identifier: "UTC") }
    return f.string(from: date)
  }

  var body: some View {
    Button {
      floater?.show(CalendarCard(date: $date, latest: latest, utc: utc, close: { floater?.close() }), from: frame, size: CGSize(width: 340, height: 360))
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
    .modifier(FrameReader(frame: $frame))
  }
}

private struct CalendarCard: View {
  @Binding var date: Date
  var latest: Date?
  var utc: Bool
  var close: () -> Void

  var body: some View {
    Group {
      if let latest = latest {
        DatePicker("", selection: $date, in: ...latest, displayedComponents: .date)
      } else {
        DatePicker("", selection: $date, displayedComponents: .date)
      }
    }
    .datePickerStyle(.graphical)
    .labelsHidden()
    .tint(Paper.title)
    .environment(\.timeZone, utc ? TimeZone(identifier: "UTC")! : .current)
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
    .modifier(FrameReader(frame: $frame))
  }
}

// MARK: - a switch

/* On is black, off is grey, the knob is white: the desk's toggle. */
struct PaperSwitch: View {
  @Binding var on: Bool
  var body: some View {
    Button { withAnimation(.spring(response: 0.25, dampingFraction: 0.8)) { on.toggle() } } label: {
      Capsule().fill(on ? Paper.title : Paper.grey2)
        .frame(width: 52, height: 32)
        .overlay(alignment: on ? .trailing : .leading) {
          Circle().fill(.white).frame(width: 26, height: 26).padding(3).shadow(color: .black.opacity(0.15), radius: 2, y: 1)
        }
    }
    .buttonStyle(.plain)
    .accessibilityRepresentation { Toggle("", isOn: $on) }
  }
}

/* A number stepped down and up, in pills. */
struct PaperStepper: View {
  var label: String
  @Binding var value: Int
  var range: ClosedRange<Int>

  var body: some View {
    HStack(spacing: 10) {
      Text(label).font(Face.sans(15)).foregroundStyle(Paper.title)
      Spacer()
      HStack(spacing: 0) {
        Button { if value > range.lowerBound { value -= 1 } } label: { Glyph(name: "minus", size: 15).frame(width: 44, height: 36) }
          .buttonStyle(Press()).disabled(value <= range.lowerBound).accessibilityLabel("Less")
        Paper.hairline.frame(width: 1, height: 20)
        Button { if value < range.upperBound { value += 1 } } label: { Glyph(name: "plus", size: 15).frame(width: 44, height: 36) }
          .buttonStyle(Press()).disabled(value >= range.upperBound).accessibilityLabel("More")
      }
      .background(Capsule().fill(Paper.sunken))
    }
  }
}

// MARK: - a question

/* The confirmation the desk asks before an act that matters: a white card
   over a dim, the act as a pill (red when it removes something) and Keep it. */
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
          Button("Keep it", action: dismiss)
            .font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
            .padding(.horizontal, 18).frame(height: 44)
            .overlay(Capsule().strokeBorder(Paper.border))
            .buttonStyle(Press())
          Button {
            dismiss()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { confirm.run() }
          } label: {
            Text(confirm.action).font(Face.sans(15, .medium)).foregroundStyle(.white)
              .padding(.horizontal, 18).frame(height: 44)
              .background(Capsule().fill(confirm.danger ? Color(hex: 0xC2362B) : Paper.title))
          }
          .buttonStyle(Press())
        }
        .padding(.top, 4)
      }
      .padding(22)
      .frame(maxWidth: 420)
      .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Paper.raised).shadow(color: .black.opacity(0.18), radius: 24, y: 12))
      .padding(24)
    }
    .transition(.opacity)
  }
}

extension View {
  /* Shows the confirmation card over this view while `confirm` is set. Used
     in sheets (which sit above the shell's own) and by the shell itself. */
  func confirmCard(_ confirm: Binding<Confirm?>) -> some View {
    overlay {
      if let c = confirm.wrappedValue {
        ConfirmCard(confirm: c) { withAnimation(.easeOut(duration: 0.15)) { confirm.wrappedValue = nil } }
      }
    }
    .animation(.easeOut(duration: 0.15), value: confirm.wrappedValue?.id)
  }
}

/* Letting go of a press and hold is also a tap on what was held, and must
   not open it as well as its menu: a tap within a moment of a hold is
   ignored by everything that opens a page or a sheet. */
enum Hold {
  static var at = Date.distantPast
  static var recent: Bool { Date().timeIntervalSince(at) < 0.9 }
}
