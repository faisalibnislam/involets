import SwiftUI

/* One support thread, as the desk draws it for the person who wrote it:
 * the subject, the ticket's number and when it opened, its status; the
 * messages, resting at the newest; and at the foot the composer, or for a
 * closed ticket the line that says so and Reopen. */
struct TicketScreen: View {
  var id: String

  @Environment(\.phone) private var phone
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var store = SupportStore.shared
  @State private var reopening = false

  private var who: (String, String) { (session.who?.name ?? "", session.who?.email ?? "") }

  var body: some View {
    Group {
      if let t = store.ticket(id) {
        thread(t)
      } else if store.loaded {
        ScreenScroll {
          EmptyState(icon: "life-buoy", title: "No such ticket", text: "It may belong to another account, or it was opened somewhere else a moment ago.")
        }
      } else {
        ProgressView().tint(P.muted).frame(maxWidth: .infinity, maxHeight: .infinity).background(P.page)
      }
    }
    .task {
      if store.ticket(id) == nil { await store.load(email: who.1) }
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(20))
        if Task.isCancelled { break }
        await store.load(email: who.1)
      }
    }
  }

  private func thread(_ t: SupportStore.Ticket) -> some View {
    ScrollViewReader { proxy in
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        HStack(alignment: .top, spacing: 10) {
          VStack(alignment: .leading, spacing: 2) {
            Text(t.subject).font(Typo.display(phone ? 18 : 20)).foregroundStyle(P.ink)
              .fixedSize(horizontal: false, vertical: true)
            Text("\(t.id) · opened \(SupportStore.stamp(t.openedAt))").font(Typo.supporting).foregroundStyle(P.muted)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
          TicketStatusChip(status: t.status)
        }
        .padding(.bottom, 12)
        .overlay(alignment: .bottom) { Rule() }
        .padding(.bottom, 14)

        VStack(spacing: 14) {
          ForEach(t.messages) { m in
            MessageBubble(message: m, own: m.side == "user").id(m.id)
          }
        }
        Color.clear.frame(height: 1).id("end")
        .padding(.horizontal, 2)
        .padding(.bottom, 8)
      }
      .padding(.horizontal, phone ? Space.gutter : 28)
      .padding(.top, phone ? 14 : 20)
      .frame(maxWidth: phone ? .infinity : 900)
      .frame(maxWidth: .infinity)
    }
    .defaultScrollAnchor(.bottom)
    .scrollDismissesKeyboard(.interactively)
    .background(P.page)
    .safeAreaInset(edge: .bottom, spacing: 0) { foot(t) }
    .onAppear {
      store.markRead(t.id)
      Task { try? await Task.sleep(for: .milliseconds(60)); proxy.scrollTo("end", anchor: .bottom) }
    }
    .onChange(of: t.messages.count) { _, _ in
      store.markRead(t.id)
      withAnimation(.snappy) { proxy.scrollTo("end", anchor: .bottom) }
    }
    }
  }

  @ViewBuilder private func foot(_ t: SupportStore.Ticket) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      if t.status == "closed" {
        VStack(alignment: .leading, spacing: 10) {
          Text("This ticket is closed. If the problem comes back, reopen it and we'll pick the thread up again.")
            .font(Typo.supporting).foregroundStyle(P.secondary)
            .fixedSize(horizontal: false, vertical: true)
          PaperButton(reopening ? "Reopening…" : "Reopen", icon: "rotate-ccw", kind: .secondary, size: .sm) {
            reopening = true
            Task { await store.reopen(t.id, who: who); reopening = false }
          }
          .disabled(reopening)
        }
      } else {
        SupportComposer(placeholder: "Add to this ticket",
                        note: t.status == "us" ? "Waiting on us" : "We are waiting on you") { text, files in
          let ok = await store.reply(t.id, text: text, attachments: files, who: who)
          if !ok { overlay.say("We couldn't send that. Try again.", icon: "triangle-alert") }
          return ok
        }
      }
    }
    .padding(.top, 12)
    .padding(.horizontal, phone ? Space.gutter : 28)
    .padding(.bottom, 10)
    .frame(maxWidth: phone ? .infinity : 900)
    .frame(maxWidth: .infinity)
    .background(P.page)
    .overlay(alignment: .top) { Rule() }
  }
}
