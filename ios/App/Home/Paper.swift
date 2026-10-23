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
              /* after the card has gone, so a sheet the act opens is not refused */
              DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { item.action() }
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
    .frame(width: 300)
    .frame(maxHeight: 460)
    .fixedSize(horizontal: false, vertical: true)
  }
}

private struct MenuRowStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.background(Paper.sunken.opacity(configuration.isPressed ? 1 : 0))
  }
}

extension View {
  /* A popover drawn on our paper, never in glass, on iPhone too. */
  func paperPopover<C: View>(isPresented: Binding<Bool>, arrowEdge: Edge = .top, @ViewBuilder content: @escaping () -> C) -> some View {
    popover(isPresented: isPresented, attachmentAnchor: .rect(.bounds), arrowEdge: arrowEdge) {
      content()
        .presentationCompactAdaptation(.popover)
        .presentationBackground(Paper.raised)
    }
  }

  /* The menu a tap on this view opens. */
  func paperMenu(_ open: Binding<Bool>, items: @escaping () -> [MenuEntry]) -> some View {
    paperPopover(isPresented: open) { MenuCard(items: items(), close: { open.wrappedValue = false }) }
  }

  /* A press and hold opens the menu (what a right-click is on the desk). */
  func holdMenu(enabled: Bool = true, items: @escaping () -> [MenuEntry]) -> some View {
    modifier(HoldMenu(enabled: enabled, items: items))
  }

  /* Every sheet is our paper at every height (glass shows through a
     half-height system sheet otherwise). */
  func paperSheet() -> some View {
    presentationBackground(Paper.page)
      .presentationCornerRadius(22)
  }
}

private struct HoldMenu: ViewModifier {
  var enabled: Bool
  var items: () -> [MenuEntry]
  @State private var open = false

  func body(content: Content) -> some View {
    if enabled {
      content
        .simultaneousGesture(LongPressGesture(minimumDuration: 0.45).onEnded { _ in
          UIImpactFeedbackGenerator(style: .medium).impactOccurred()
          Hold.at = Date()
          open = true
        })
        .paperMenu($open, items: items)
    } else {
      content
    }
  }
}

/* A button that opens a menu: the label is whatever it is given. */
struct PaperMenu<Label: View>: View {
  var items: () -> [MenuEntry]
  @ViewBuilder var label: () -> Label
  @State private var open = false

  var body: some View {
    Button { open = true } label: { label() }
      .buttonStyle(Press())
      .paperMenu($open, items: items)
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

/* A field that opens its choices: the pill on paper, and the list as our menu. */
struct ChoiceField<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T
  var disabled = false
  var placeholder = "Choose"

  var body: some View {
    PaperMenu(items: {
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
  @State private var open = false

  private var text: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_GB")
    f.dateFormat = "d MMM yyyy"
    if utc { f.timeZone = TimeZone(identifier: "UTC") }
    return f.string(from: date)
  }

  var body: some View {
    Button { open = true } label: {
      HStack(spacing: 8) {
        Glyph(name: "calendar", size: 15, color: Paper.secondary)
        Text(text).font(Face.sans(16)).foregroundStyle(Paper.title).monospacedDigit()
      }
      .padding(.horizontal, 16).frame(minHeight: 44)
      .background(Capsule().fill(Paper.sunken))
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
    .paperPopover(isPresented: $open) {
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
      .padding(12)
      .frame(width: 330)
      .onChange(of: date) { _, _ in open = false }
    }
  }
}

/* A time of day, as a pill that opens a wheel on paper. */
struct TimeField: View {
  @Binding var date: Date
  @State private var open = false

  var body: some View {
    Button { open = true } label: {
      Text(date.formatted(date: .omitted, time: .shortened)).font(Face.sans(16)).foregroundStyle(Paper.title).monospacedDigit()
        .padding(.horizontal, 16).frame(minHeight: 44)
        .background(Capsule().fill(Paper.sunken))
    }
    .buttonStyle(Press())
    .paperPopover(isPresented: $open) {
      DatePicker("", selection: $date, displayedComponents: .hourAndMinute)
        .datePickerStyle(.wheel).labelsHidden()
        .padding(12).frame(width: 280)
    }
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
