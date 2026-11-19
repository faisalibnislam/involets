import SwiftUI

/* The product's controls, as the desk, the extension and the Mac draw them:
 * every control a pill; a black pill for the main act, white with a grey
 * outline for the second, a quiet ghost for the rest. Everything a screen is
 * built from lives in App/UI, and nothing in the app reaches for a system
 * control that iOS 26 draws in glass (see Floating.swift). */

struct PillButton: View {
  enum Style { case primary, secondary, ghost, danger }
  var title: String
  var icon: String? = nil
  var style: Style = .secondary
  var full = false
  var busy = false
  var action: () -> Void
  @Environment(\.isEnabled) private var enabled

  var body: some View {
    Button(action: action) {
      HStack(spacing: 7) {
        if busy {
          ProgressView().tint(style == .primary ? .white : Paper.title).scaleEffect(0.8)
        } else if let icon {
          Glyph(name: icon, size: 15, color: ink)
        }
        Text(title).font(Face.sans(15, .medium)).foregroundStyle(ink)
      }
      .padding(.horizontal, style == .ghost ? 12 : 18)
      .frame(maxWidth: full ? .infinity : nil, minHeight: 44)
      .background(Capsule().fill(fill))
      .overlay(Capsule().strokeBorder(style == .secondary ? Paper.border : .clear, lineWidth: 1))
      .contentShape(Capsule())
      /* a button that cannot be pressed yet says so */
      .opacity(enabled || busy ? 1 : 0.4)
    }
    .buttonStyle(Press())
    .disabled(busy)
  }

  private var ink: Color {
    switch style {
    case .primary: .white
    case .danger: Paper.coral
    default: Paper.title
    }
  }

  private var fill: Color {
    switch style {
    case .primary: Paper.title
    case .secondary: Paper.raised
    case .ghost, .danger: .clear
    }
  }
}

/* What every button does under a finger: sinks a little and dims a
   touch. Not a deep fade: that let the wallpaper through a pressed card. */
struct Press: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? 0.96 : 1)
      .opacity(configuration.isPressed ? 0.85 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
  }
}

extension View {
  /* A pill drawn shorter than a finger answers over 44pt anyway: the target
     grows up and down by the difference and the layout keeps the drawn
     height, the way Strip's close button reaches past its line. Vertical
     only, so side-by-side pills never share a target. */
  func reach(_ drawn: CGFloat) -> some View {
    let extra = max(0, 44 - drawn) / 2
    return padding(.vertical, extra).contentShape(Rectangle()).padding(.vertical, -extra)
  }
}

struct IconButton: View {
  var icon: String
  var label: String
  var enabled = true
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      Glyph(name: icon, size: 18, color: enabled ? Paper.title : Paper.muted.opacity(0.4))
        .frame(width: 44, height: 44)
        .contentShape(Rectangle())
    }
    .buttonStyle(Press())
    .disabled(!enabled)
    .accessibilityLabel(label)
  }
}

// MARK: - fields

/* A labelled pill field: the desk's Input. */
struct FormField: View {
  var label: String
  @Binding var text: String
  var placeholder = ""
  var secure = false
  var keyboard: UIKeyboardType = .default
  var content: UITextContentType? = nil
  var disabled = false

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      Group {
        if secure {
          SecureField(placeholder, text: $text)
        } else {
          TextField(placeholder, text: $text)
            .keyboardType(keyboard)
            .textInputAutocapitalization(keyboard == .default ? .sentences : .never)
            .autocorrectionDisabled(keyboard != .default)
        }
      }
      .textContentType(content)
      .font(Face.sans(16))
      .padding(.horizontal, 16)
      .frame(minHeight: 46)
      .background(Capsule().fill(Paper.sunken))
      .disabled(disabled)
      .opacity(disabled ? 0.6 : 1)
    }
  }
}

/* Several lines: the textarea, corners 14. */
struct FormArea: View {
  var label: String
  @Binding var text: String
  var placeholder = ""
  var disabled = false

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      TextField(placeholder, text: $text, axis: .vertical)
        .lineLimit(3...8)
        .font(Face.sans(16))
        .padding(14)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.sunken))
        .disabled(disabled)
        .opacity(disabled ? 0.6 : 1)
    }
  }
}

/* A choice in a form, opened as our own menu. */
struct FormPicker<T: Hashable>: View {
  var label: String
  var options: [(T, String)]
  @Binding var value: T
  var disabled = false

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
      ChoiceField(options: options, value: $value, disabled: disabled)
    }
  }
}

struct FormToggle: View {
  var label: String
  var detail: String? = nil
  @Binding var on: Bool

  var body: some View {
    HStack(spacing: 14) {
      VStack(alignment: .leading, spacing: 2) {
        Text(label).font(Face.sans(15)).foregroundStyle(Paper.title)
        if let detail { Text(detail).font(Face.sans(13)).foregroundStyle(Paper.muted) }
      }
      Spacer(minLength: 8)
      PaperSwitch(on: $on)
    }
    .padding(.vertical, 10)
    .accessibilityElement(children: .combine)
  }
}

struct SearchField: View {
  var placeholder: String
  @Binding var text: String

  var body: some View {
    HStack(spacing: 8) {
      Glyph(name: "search", size: 16, color: Paper.muted)
      TextField(placeholder, text: $text).font(Face.sans(15)).textInputAutocapitalization(.never).autocorrectionDisabled()
      if !text.isEmpty {
        Button { text = "" } label: {
          /* drawn 14pt, answered over 44: the extra reaches into the
             field's own right padding, so the cross stays where it was */
          Glyph(name: "x", size: 14, color: Paper.muted)
            .frame(width: 44, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(Press()).accessibilityLabel("Clear")
        .padding(.trailing, -15)
      }
    }
    .padding(.horizontal, 16).frame(height: 44)
    .background(Capsule().fill(Paper.sunken))
  }
}

// MARK: - choosing

/* A row of pill choices: the segmented control. */
struct Segments<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T

  var body: some View {
    HStack(spacing: 0) {
      ForEach(options, id: \.0) { opt in
        let on = value == opt.0
        Button { value = opt.0 } label: {
          Text(opt.1).font(Face.sans(14, on ? .medium : .regular))
            .foregroundStyle(on ? Paper.title : Paper.secondary)
            .frame(maxWidth: .infinity, minHeight: 36)
            .background(Capsule().fill(on ? Paper.raised : .clear).shadow(color: .black.opacity(on ? 0.08 : 0), radius: 2, y: 1))
            .contentShape(Capsule())
        }
        .buttonStyle(Press())
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .padding(3)
    .background(Capsule().fill(Paper.sunken))
  }
}

/* Chips that filter a list. */
struct Chips<T: Hashable>: View {
  var options: [(T, String)]
  @Binding var value: T

  var body: some View {
    ScrollView(.horizontal, showsIndicators: false) {
      HStack(spacing: 6) {
        ForEach(options, id: \.0) { opt in
          let on = value == opt.0
          Button { value = opt.0 } label: {
            /* sized by the Medium cut, so picking a chip never nudges the
               ones after it */
            Text(opt.1).font(Face.sans(14, .medium)).hidden()
              .overlay(Text(opt.1).font(Face.sans(14, on ? .medium : .regular))
                .foregroundStyle(on ? .white : Paper.title).fixedSize())
              .padding(.horizontal, 14).frame(height: 36)
              .background(Capsule().fill(on ? Paper.title : Paper.raised))
              .overlay(Capsule().strokeBorder(on ? .clear : Paper.border))
          }
          .buttonStyle(Press())
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
    }
  }
}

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
        .frame(minHeight: 44)
        .contentShape(Rectangle())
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
        Button { if value > range.lowerBound { value -= 1 } } label: { Glyph(name: "minus", size: 15).frame(width: 44, height: 36).reach(36) }
          .buttonStyle(Press()).disabled(value <= range.lowerBound).accessibilityLabel("Less")
        Paper.hairline.frame(width: 1, height: 20)
        Button { if value < range.upperBound { value += 1 } } label: { Glyph(name: "plus", size: 15).frame(width: 44, height: 36).reach(36) }
          .buttonStyle(Press()).disabled(value >= range.upperBound).accessibilityLabel("More")
      }
      .background(Capsule().fill(Paper.sunken))
    }
  }
}

// MARK: - cards and words

/* A white card on the page, corners 14 (the desk's cards). */
struct CardBox<Content: View>: View {
  var padding: CGFloat = 16
  var fill: Color = Paper.raised
  @ViewBuilder var content: () -> Content

  var body: some View {
    VStack(alignment: .leading, spacing: 0) { content() }
      .padding(padding)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(fill)
        .shadow(color: .black.opacity(fill == Paper.raised ? 0.05 : 0), radius: 5, y: 2))
  }
}

/* A list in a card: rows divided by hairlines. */
struct ListCard<Content: View>: View {
  @ViewBuilder var content: () -> Content

  var body: some View {
    VStack(spacing: 0) { content() }
      .padding(.horizontal, 16)
      .padding(.vertical, 4)
      .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.raised)
        .shadow(color: .black.opacity(0.05), radius: 5, y: 2))
  }
}

/* What sits between two rows of a card: space, not a line. Rows are grouped
   on white cards and the cards are set apart by the page around them, so a
   list reads as a list without a rule under every row (November 2026). */
struct Hairline: View {
  var body: some View { Color.clear.frame(height: 4) }
}

/* A drawn line, for the few places one says something a gap cannot: the "or"
   between ways of signing in. Never between the rows of a list. */
struct Rule: View {
  var body: some View { Paper.hairline.frame(height: 1) }
}

/* A figure with its label: the KPI card. */
struct Figure: View {
  var label: String
  var value: String
  var caption: String? = nil
  var fill: Color = Paper.raised
  var ink: Color = Paper.title

  var body: some View {
    VStack(alignment: .leading, spacing: 3) {
      Text(label).font(Face.sans(13)).foregroundStyle(fill == Paper.raised ? Paper.muted : Paper.secondary)
      Text(value).font(Face.figure(24)).foregroundStyle(ink).lineLimit(1).minimumScaleFactor(0.6)
      if let caption { Text(caption).font(Face.sans(12)).foregroundStyle(Paper.muted).lineLimit(1) }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(fill)
      .shadow(color: .black.opacity(fill == Paper.raised ? 0.05 : 0), radius: 5, y: 2))
  }
}

/* A status badge: capitals, the one place they belong. */
struct Badge: View {
  var text: String
  var fill: Color = Paper.sunken
  var ink: Color = Paper.title

  var body: some View {
    Text(text.uppercased())
      .font(Face.sans(11, .medium)).tracking(0.5)
      .foregroundStyle(ink)
      .padding(.horizontal, 7).padding(.vertical, 3)
      .background(RoundedRectangle(cornerRadius: 6, style: .continuous).fill(fill))
  }

  static func invoice(_ status: String) -> Badge {
    switch status {
    case "draft": Badge(text: "Draft")
    case "sent": Badge(text: "Sent", fill: Paper.accentSurface)
    case "paid": Badge(text: "Paid", fill: Paper.mint)
    case "overdue": Badge(text: "Overdue", fill: Paper.redSurface, ink: Paper.coral)
    case "void": Badge(text: "Void")
    default: Badge(text: status)
    }
  }
}

/* The heading over a card. */
struct SectionTitle: View {
  var text: String
  var trailing: String? = nil
  var action: (() -> Void)? = nil

  var body: some View {
    HStack {
      Text(text).font(Face.figure(17, .medium)).foregroundStyle(Paper.title)
      Spacer()
      if let trailing, let action {
        Button(trailing, action: action).font(Face.sans(14)).foregroundStyle(Paper.title).underline()
      }
    }
    .padding(.horizontal, 4).padding(.top, 16).padding(.bottom, 2)
  }
}

/* Nothing here yet: a tilted tile, a line and the next act. */
struct EmptyNote: View {
  var icon: String
  var title: String
  var text: String
  var action: (String, () -> Void)? = nil

  var body: some View {
    VStack(spacing: 10) {
      Glyph(name: icon, size: 20)
        .frame(width: 44, height: 44)
        .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(Paper.lavender))
        .rotationEffect(.degrees(-4))
      Text(title).font(Face.sans(16, .medium)).foregroundStyle(Paper.title)
      Text(text).font(Face.sans(14)).foregroundStyle(Paper.muted).multilineTextAlignment(.center).frame(maxWidth: 300)
      if let action {
        PillButton(title: action.0, icon: "plus", style: .secondary, action: action.1)
      }
    }
    .frame(maxWidth: .infinity)
    .padding(.vertical, 36)
  }
}

/* A line of words on butter: offline, or what the account refused. */
struct Strip: View {
  var icon: String
  var text: String
  var onClose: (() -> Void)? = nil

  var body: some View {
    HStack(spacing: 10) {
      Glyph(name: icon, size: 15, color: Paper.secondary)
      Text(text).font(Face.sans(14)).foregroundStyle(Paper.title).fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 0)
      if let onClose {
        Button(action: onClose) { Glyph(name: "x", size: 14, color: Paper.secondary).frame(width: 44, height: 44).contentShape(Rectangle()) }
          .buttonStyle(Press()).padding(-6).accessibilityLabel("Dismiss")
      }
    }
    .padding(.horizontal, 16).padding(.vertical, 10)
    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.butter)
      .shadow(color: .black.opacity(0.10), radius: 10, y: 6))
  }
}

/* A sheet's own header: Cancel, the title, and the main act. */
struct SheetHeader: View {
  var title: String
  var done: String = "Save"
  var canDone = true
  var onCancel: () -> Void
  var onDone: (() -> Void)?

  var body: some View {
    HStack {
      /* a sheet with nothing to save is closed, not cancelled */
      Button(action: onCancel) {
        Text(onDone == nil ? "Close" : "Cancel").font(Face.sans(15)).foregroundStyle(Paper.title)
          .padding(.horizontal, 14).frame(height: 38).overlay(Capsule().strokeBorder(Paper.border)).reach(38)
      }
      .buttonStyle(Press())
      Spacer()
      Text(title).font(Face.sans(17, .medium)).foregroundStyle(Paper.title).lineLimit(1)
      Spacer()
      if let onDone {
        Button(action: onDone) {
          Text(done).font(Face.sans(15, .medium)).foregroundStyle(.white)
            .padding(.horizontal, 16).frame(height: 38).background(Capsule().fill(canDone ? Paper.title : Paper.muted)).reach(38)
        }
        .buttonStyle(Press())
        .disabled(!canDone)
      } else {
        Color.clear.frame(width: 76, height: 38)
      }
    }
    .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 8)
  }
}
