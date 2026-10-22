import SwiftUI

/* The product's controls, as the desk, the extension and the Mac draw them:
 * every control a pill; a black pill for the main act, white with a grey
 * outline for the second, a quiet ghost for the rest. */
struct PillButton: View {
  enum Style { case primary, secondary, ghost, danger }
  var title: String
  var icon: String? = nil
  var style: Style = .secondary
  var full = false
  var busy = false
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 7) {
        if busy {
          ProgressView().tint(style == .primary ? .white : Paper.title).scaleEffect(0.8)
        } else if let icon = icon {
          Glyph(name: icon, size: 15, color: ink)
        }
        Text(title).font(Face.sans(15, .medium)).foregroundStyle(ink)
      }
      .padding(.horizontal, style == .ghost ? 12 : 18)
      .frame(maxWidth: full ? .infinity : nil, minHeight: 44)
      .background(Capsule().fill(fill))
      .overlay(Capsule().strokeBorder(style == .secondary ? Paper.border : .clear, lineWidth: 1))
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
    .disabled(busy)
  }

  private var ink: Color {
    switch style {
    case .primary: return .white
    case .danger: return Paper.coral
    default: return Paper.title
    }
  }

  private var fill: Color {
    switch style {
    case .primary: return Paper.title
    case .secondary: return Paper.raised
    case .ghost, .danger: return .clear
    }
  }
}

struct Press: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .opacity(configuration.isPressed ? 0.6 : 1)
      .animation(.easeOut(duration: 0.1), value: configuration.isPressed)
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

/* A pill field, the desk's Input on a phone. */
struct Field: View {
  var label: String
  @Binding var text: String
  var placeholder = ""
  var secure = false
  var keyboard: UIKeyboardType = .default
  var content: UITextContentType? = nil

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
    }
  }
}

/* A line of words on butter: offline, or something the account refused. */
struct Strip: View {
  var icon: String
  var text: String
  var onClose: (() -> Void)? = nil

  var body: some View {
    HStack(spacing: 10) {
      Glyph(name: icon, size: 14, color: Paper.secondary)
      Text(text).font(Face.sans(13)).foregroundStyle(Paper.secondary).fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 0)
      if let onClose = onClose {
        Button(action: onClose) { Glyph(name: "x", size: 14, color: Paper.secondary) }
          .buttonStyle(Press()).accessibilityLabel("Dismiss")
      }
    }
    .padding(.horizontal, 16).padding(.vertical, 10)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Paper.butterEdge.frame(height: 1) }
  }
}
