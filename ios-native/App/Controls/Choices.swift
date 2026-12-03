import SwiftUI

/* The SegmentedControl: a white pill track (padding 3, a faint inner edge)
 * and the chosen segment a black pill with white words; the others in the
 * secondary ink. 36 tall (30 small). */
struct Segmented<Value: Hashable>: View {
  var options: [(Value, String)]
  @Binding var selection: Value
  var small = false
  @Namespace private var ns

  var body: some View {
    HStack(spacing: 0) {
      ForEach(Array(options.enumerated()), id: \.offset) { _, option in
        let on = option.0 == selection
        Button {
          withAnimation(.snappy(duration: 0.22)) { selection = option.0 }
        } label: {
          Text(option.1)
            .font(small ? Typo.supportingMedium : Typo.bodyMedium)
            .lineLimit(1)
            .foregroundStyle(on ? .white : P.secondary)
            .padding(.horizontal, 14)
            .frame(height: small ? 30 : 36)
            .background {
              if on { Capsule().fill(Color.black).matchedGeometryEffect(id: "on", in: ns) }
            }
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
      }
    }
    .padding(3)
    .background(Color.white, in: Capsule())
    .overlay(Capsule().strokeBorder(Color.black.opacity(0.07), lineWidth: 1))
    .sensoryFeedback(.selection, trigger: selection)
  }
}

/* The Tabs: words with a 2px black underline under the chosen one and a small
   count. */
struct TextTabs<Value: Hashable>: View {
  var options: [(Value, String, Int?)]
  @Binding var selection: Value

  var body: some View {
    ScrollView(.horizontal, showsIndicators: false) {
      HStack(spacing: 22) {
        ForEach(Array(options.enumerated()), id: \.offset) { _, o in
          let on = o.0 == selection
          Button { selection = o.0 } label: {
            HStack(spacing: 5) {
              Text(o.1).font(Typo.bodyMedium)
              if let n = o.2 { Text("\(n)").font(Typo.sans(11, medium: true)).foregroundStyle(P.muted) }
            }
            .foregroundStyle(on ? P.ink : P.secondary)
            .padding(.bottom, 11)
            .overlay(alignment: .bottom) { Rectangle().fill(on ? Color.black : .clear).frame(height: 2) }
            .frame(minHeight: Space.touch, alignment: .bottom)
          }
          .buttonStyle(.plain)
          .accessibilityAddTraits(on ? .isSelected : [])
        }
      }
    }
    .overlay(alignment: .bottom) { Rectangle().fill(P.rule).frame(height: 1) }
  }
}

/* A Chip: 36 tall, black when chosen, white with an edge otherwise. */
struct Chip: View {
  var title: String
  var count: Int?
  var on: Bool
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack(spacing: 6) {
        Text(title)
        if let count { Text("\(count)").opacity(0.6) }
      }
      .font(Typo.supportingMedium)
      .foregroundStyle(on ? .white : P.ink)
      .padding(.horizontal, 14)
      .frame(height: 36)
      .background(on ? Color.black : .white, in: Capsule())
      .overlay { if !on { Capsule().strokeBorder(P.subtle, lineWidth: 1) } }
    }
    .buttonStyle(PressScale())
    .accessibilityAddTraits(on ? .isSelected : [])
  }
}

/* The Toggle: a 44 by 26 track, grey off and black on, a white 20 knob; drawn
   here so iOS does not draw it in glass. */
struct PaperToggle: View {
  var label: String?
  @Binding var isOn: Bool

  var body: some View {
    Button { isOn.toggle() } label: {
      HStack(spacing: 12) {
        if let label { Text(label).font(Typo.body).foregroundStyle(P.ink); Spacer(minLength: 8) }
        Capsule()
          .fill(isOn ? Color.black : P.grey2)
          .frame(width: 44, height: 26)
          .overlay(alignment: isOn ? .trailing : .leading) {
            Circle().fill(.white).frame(width: 20, height: 20).padding(3).elevation(.xs)
          }
          .animation(.spring(response: 0.22, dampingFraction: 0.8), value: isOn)
      }
      .frame(minHeight: Space.touch)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label ?? "")
    .accessibilityValue(isOn ? "On" : "Off")
    .accessibilityAddTraits(.isButton)
    .sensoryFeedback(.selection, trigger: isOn)
  }
}

/* The Checkbox: 20 square, radius 4, black with a white tick when checked. */
struct Checkbox: View {
  var label: String?
  @Binding var isOn: Bool

  var body: some View {
    Button { isOn.toggle() } label: {
      HStack(spacing: 10) {
        RoundedRectangle(cornerRadius: 4, style: .continuous)
          .fill(isOn ? Color.black : .white)
          .frame(width: 20, height: 20)
          .overlay { if isOn { Icon("check", size: 14).foregroundStyle(.white) } }
          .overlay { if !isOn { RoundedRectangle(cornerRadius: 4).strokeBorder(P.strong, lineWidth: 1.5) } }
        if let label { Text(label).font(Typo.body).foregroundStyle(P.ink) }
      }
      .frame(minHeight: Space.touch)
      .contentShape(.rect)
    }
    .buttonStyle(.plain)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label ?? "")
    .accessibilityValue(isOn ? "Checked" : "Not checked")
    .accessibilityAddTraits(.isButton)
  }
}
