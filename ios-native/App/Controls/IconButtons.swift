import SwiftUI

/* The design system's IconButton: a round 30, 36 or 44 with a 16, 18 or 21
 * glyph, white with an edge (secondary) or bare (ghost). Always labelled for
 * VoiceOver. */
struct IconButton: View {
  enum Kind { case secondary, ghost, primary }
  var icon: String
  var label: String
  var size: CGFloat = 36
  var kind: Kind = .secondary
  var action: () -> Void

  init(_ icon: String, label: String, size: CGFloat = 36, kind: Kind = .secondary, action: @escaping () -> Void) {
    self.icon = icon; self.label = label; self.size = size; self.kind = kind; self.action = action
  }

  var body: some View {
    Button(action: action) {
      Icon(icon, size: size >= 44 ? 21 : (size >= 36 ? 18 : 16))
        .frame(width: size, height: size)
        .foregroundStyle(kind == .primary ? .white : P.ink)
        .background(kind == .primary ? Color.black : (kind == .secondary ? Color.white : Color.clear), in: Circle())
        .overlay { if kind == .secondary { Circle().strokeBorder(P.subtle, lineWidth: 1) } }
        .frame(minWidth: Space.touch, minHeight: Space.touch)
        .contentShape(Circle())
    }
    .buttonStyle(PressScale())
    .accessibilityLabel(label)
  }
}

/* The desk's press: a little smaller while held (skin.css, .96 over 140 ms). */
struct PressScale: ButtonStyle {
  var scale: CGFloat = 0.96
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .scaleEffect(configuration.isPressed ? scale : 1)
      .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
  }
}

/* The TimerButton: black with a white play when idle; the running surface
   with a dark stop square while running. 34, 44 or 56 round; the glyph is
   0.38 of the box. */
struct TimerButton: View {
  var running: Bool
  var size: CGFloat = 56
  var action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: running ? "stop.fill" : "play.fill")
        .font(.system(size: size * 0.32, weight: .medium))
        .frame(width: size, height: size)
        .foregroundStyle(running ? Color(hex: 0x0F5132) : .white)
        .background(running ? P.runningSurface : .black, in: Circle())
        .overlay { if running { Circle().strokeBorder(P.green.opacity(0.45), lineWidth: 1) } }
        .elevation(running ? .xs : .buttonMd)
        .contentShape(Circle())
    }
    .buttonStyle(PressScale(scale: 0.94))
    .accessibilityLabel(running ? "Stop the timer" : "Start the timer")
    .sensoryFeedback(.impact(weight: .medium), trigger: running)
  }
}
