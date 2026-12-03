import SwiftUI

/* The web app's Input: a white pill 44 tall (36 small, 52 large), a 1px edge,
 * and on focus a black edge with the one blue's ring. On phone the text is 16
 * so iOS never zooms. A label sits above it in 13 Medium when given. */
struct PillField: View {
  var label: String?
  var placeholder: String
  @Binding var text: String
  var icon: String?
  var secure = false
  var keyboard: UIKeyboardType = .default
  var content: UITextContentType?
  var height: CGFloat = 44
  var trailing: AnyView?

  @FocusState private var focused: Bool

  init(_ label: String? = nil, placeholder: String, text: Binding<String>, icon: String? = nil, secure: Bool = false,
       keyboard: UIKeyboardType = .default, content: UITextContentType? = nil, height: CGFloat = 44, trailing: AnyView? = nil) {
    self.label = label; self.placeholder = placeholder; self._text = text; self.icon = icon; self.secure = secure
    self.keyboard = keyboard; self.content = content; self.height = height; self.trailing = trailing
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if let label { Text(label).font(Typo.supportingMedium).foregroundStyle(P.secondary) }
      HStack(spacing: 9) {
        if let icon { Icon(icon, size: 16).foregroundStyle(P.muted) }
        Group {
          if secure { SecureField(placeholder, text: $text) } else { TextField(placeholder, text: $text) }
        }
        .font(Typo.input)
        .foregroundStyle(P.ink)
        .keyboardType(keyboard)
        .textContentType(content)
        .focused($focused)
        if let trailing { trailing }
      }
      .padding(.horizontal, 14)
      .frame(height: height)
      .background(Color.white, in: Capsule())
      .overlay(Capsule().strokeBorder(focused ? Color.black : P.subtle, lineWidth: 1))
      .background(Capsule().stroke(P.ring, lineWidth: focused ? 6 : 0))
      .animation(.easeOut(duration: 0.14), value: focused)
      .contentShape(Capsule())
      .onTapGesture { focused = true }
    }
  }
}

/* The SearchField: 40 tall, a magnifier, a clear button once something is
   typed. */
struct SearchField: View {
  var placeholder: String
  @Binding var text: String

  var body: some View {
    HStack(spacing: 9) {
      Icon("search", size: 16).foregroundStyle(P.muted)
      TextField(placeholder, text: $text)
        .font(Typo.input)
        .submitLabel(.search)
        .autocorrectionDisabled()
      if !text.isEmpty {
        Button { text = "" } label: { Icon("x", size: 14).foregroundStyle(P.muted) }
          .accessibilityLabel("Clear")
      }
    }
    .padding(.horizontal, 12)
    .frame(height: 40)
    .background(Color.white, in: Capsule())
    .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
  }
}

/* A textarea: radius 14, at least 76 tall on phone. */
struct PaperTextArea: View {
  var label: String?
  var placeholder: String
  @Binding var text: String

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if let label { Text(label).font(Typo.supportingMedium).foregroundStyle(P.secondary) }
      TextField(placeholder, text: $text, axis: .vertical)
        .font(Typo.input)
        .lineLimit(3...8)
        .padding(.horizontal, 14).padding(.vertical, 12)
        .frame(minHeight: 76, alignment: .topLeading)
        .background(Color.white, in: RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(P.subtle, lineWidth: 1))
    }
  }
}
