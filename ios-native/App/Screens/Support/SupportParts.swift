import SwiftUI
import PhotosUI
import UniformTypeIdentifiers

/* The pieces involets-support.jsx draws both threads with: the status chip,
 * a person's initials, the attachments, a message bubble and the composer. */

/* StatusChip: the design system's Badge in the status's tone, words black. */
struct TicketStatusChip: View {
  var status: String
  var small = false

  static func meta(_ s: String) -> (String, Color) {
    switch s {
    case "you": ("Waiting on you", P.accentSurface)      // info
    case "closed": ("Closed", P.paidSurface)              // success
    default: ("Waiting on us", P.unbilledSurface)         // warning
    }
  }

  var body: some View {
    let m = Self.meta(status)
    Text(m.0)
      .font(Typo.sans(small ? 11 : 12, medium: true, relativeTo: .caption))
      .foregroundStyle(P.ink)
      .lineLimit(1)
      .padding(.horizontal, small ? 7 : 9)
      .frame(height: small ? 18 : 22)
      .background(m.1, in: Capsule())
  }
}

/* A small badge in a tone: "High", "New". */
struct ToneBadge: View {
  var text: String
  var fill: Color
  var ink: Color = P.ink

  var body: some View {
    Text(text)
      .font(Typo.sans(11, medium: true, relativeTo: .caption2))
      .foregroundStyle(ink)
      .padding(.horizontal, 7)
      .frame(height: 18)
      .background(fill, in: Capsule())
  }
}

/* The design system's Avatar by name: two initials on the one blue. */
struct InitialsAvatar: View {
  var name: String
  var size: CGFloat = 28

  private var initials: String {
    let parts = name.split(whereSeparator: \.isWhitespace).prefix(2)
    let s = parts.compactMap(\.first).map(String.init).joined().uppercased()
    return s.isEmpty ? "?" : s
  }

  var body: some View {
    Circle().fill(P.blue)
      .frame(width: size, height: size)
      .overlay { Text(initials).font(Typo.sans(size * 0.38, medium: true)).foregroundStyle(P.ink) }
      .accessibilityHidden(true)
  }
}

/* Attachments: a chip each, the picture as a 34 by 26 thumbnail, the name and
   the size. */
struct AttachmentChips: View {
  var items: [SupportStore.Attachment]

  var body: some View {
    if !items.isEmpty {
      FlowRow(spacing: 8) {
        ForEach(items) { f in
          HStack(spacing: 8) {
            if let img = Pictures.image(f.src) {
              Image(uiImage: img).resizable().scaledToFill()
                .frame(width: 34, height: 26)
                .clipShape(RoundedRectangle(cornerRadius: Radius.xs, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Radius.xs).strokeBorder(Color.black.opacity(0.1), lineWidth: 1))
            } else {
              Icon(f.type.hasPrefix("image") ? "image" : "paperclip", size: 14).foregroundStyle(P.muted)
            }
            Text(f.name).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1).truncationMode(.middle)
              .frame(maxWidth: 190, alignment: .leading)
            Text(SupportStore.kb(f.size)).font(Typo.sans(11)).monospacedDigit().foregroundStyle(P.muted)
          }
          .padding(.horizontal, 9).padding(.vertical, 6)
          .background(P.paper, in: RoundedRectangle(cornerRadius: Radius.sm, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: Radius.sm, style: .continuous).strokeBorder(P.subtle, lineWidth: 1))
          .accessibilityElement(children: .combine)
        }
      }
      .padding(.top, 10)
    }
  }
}

/* One message (Bubbles): the person's own on the right, a bubble in the
   sky paper for theirs and the lavender paper for Involets', the author and
   when above it. */
struct MessageBubble: View {
  var message: SupportStore.Message
  var own: Bool

  /* --paper-sky / --edge-sky, --paper-lavender / --edge-lavender (skin.css) */
  private var fill: Color { message.side == "staff" ? Color(hex: 0xF1FAFD) : P.sky }
  private var edge: Color { message.side == "staff" ? Color(hex: 0xDFF3FB) : P.blue }

  var body: some View {
    HStack(alignment: .top, spacing: 10) {
      if own { Spacer(minLength: 0) }
      if !own { InitialsAvatar(name: message.author).padding(.top, 2) }
      VStack(alignment: own ? .trailing : .leading, spacing: 4) {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
          if own { when }
          Text(message.author).font(Typo.supportingMedium).foregroundStyle(P.ink)
          if !own { when }
        }
        VStack(alignment: .leading, spacing: 0) {
          if !message.body.isEmpty {
            Text(message.body).font(Typo.body).lineSpacing(5).foregroundStyle(P.ink)
              .fixedSize(horizontal: false, vertical: true)
              .textSelection(.enabled)
          }
          AttachmentChips(items: message.attachments)
        }
        .padding(.horizontal, 13).padding(.vertical, 11)
        .background(fill, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Radius.md, style: .continuous).strokeBorder(edge, lineWidth: 1))
      }
      .containerRelativeFrame(.horizontal, alignment: own ? .trailing : .leading) { w, _ in w * 0.78 }
      if own { InitialsAvatar(name: message.author).padding(.top, 2) }
      if !own { Spacer(minLength: 0) }
    }
    .accessibilityElement(children: .combine)
  }

  private var when: some View {
    Text(SupportStore.stamp(message.at)).font(Typo.sans(11)).foregroundStyle(P.muted)
  }
}

/* The Composer: a textarea, the picked files, then Send, Attach and Remove
   files, with a note at the right. Pictures come from Photos (four at most,
   the desk's limit). */
struct SupportComposer: View {
  var placeholder = "Write your reply"
  var note: String?
  var disabled = false
  var onSend: (String, [SupportStore.Attachment]) async -> Bool

  @State private var text = ""
  @State private var files: [SupportStore.Attachment] = []
  @State private var picks: [PhotosPickerItem] = []
  @State private var picking = false
  @State private var sending = false
  @State private var sent = 0

  private var empty: Bool { text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && files.isEmpty }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      PaperTextArea(label: nil, placeholder: placeholder, text: $text)
        .disabled(disabled || sending)
      AttachmentChips(items: files)
      FlowRow(spacing: 9) {
        PaperButton(sending ? "Sending…" : "Send", icon: "send", size: .sm) { send() }
          .disabled(disabled || sending || empty)
        PaperButton("Attach", icon: "paperclip", kind: .secondary, size: .sm) { picking = true }
          .disabled(disabled || sending || files.count >= 4)
        if !files.isEmpty {
          PaperButton("Remove files", kind: .ghost, size: .sm) { files = []; picks = [] }
        }
      }
      .padding(.top, 10)
      if let note { Text(note).font(Typo.sans(11)).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true).padding(.top, 2) }
    }
    .photosPicker(isPresented: $picking, selection: $picks, maxSelectionCount: max(1, 4 - files.count), matching: .images)
    .onChange(of: picks) { _, items in
      guard !items.isEmpty else { return }
      Task { await take(items) }
    }
    .sensoryFeedback(.success, trigger: sent)
  }

  private func take(_ items: [PhotosPickerItem]) async {
    var out: [SupportStore.Attachment] = []
    for (i, item) in items.enumerated() {
      guard let data = try? await item.loadTransferable(type: Data.self) else { continue }
      out.append(SupportStore.attachment(data, type: item.supportedContentTypes.first, index: files.count + i + 1))
    }
    files = Array((files + out).prefix(4))
    picks = []
  }

  private func send() {
    guard !empty, !sending else { return }
    sending = true
    let t = text, f = files
    Task {
      let ok = await onSend(t, f)
      sending = false
      if ok { text = ""; files = []; sent += 1 }
    }
  }
}
