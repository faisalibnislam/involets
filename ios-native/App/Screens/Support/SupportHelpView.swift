import SwiftUI

/* Support → Help: the support page as the desk embeds it (IVPAGES.Support,
 * involets-pages.8.jsx): the form, signed in as you, the usual questions,
 * and the other ways in. The form opens a real ticket, as the desk's does. */
struct SupportHelpView: View {
  var onSent: () -> Void

  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(\.openURL) private var openURL
  @State private var topic = Self.topics[0]
  @State private var subject = ""
  @State private var message = ""
  @State private var busy = false
  @State private var sent: String?
  @State private var error: String?
  @State private var open: Set<Int> = []

  static let topics = ["Invoices", "Time tracking", "Projects and clients", "Apps and widgets", "My account", "Something is broken", "Something else"]

  static let faq: [(String, String)] = [
    ("Can I get back something I deleted?", "Yes. Deleted projects, clients and invoices go to the Trash, which is on your dock. Open it and put the item back, and everything that went with it comes back too."),
    ("How do I bill only part of a project?", "Open the project, start an invoice, and pick the time entries you want to bill. On a fixed-price project you type the amount instead, and the project keeps track of what is left."),
    ("Can I change an invoice after making it?", "Roll it back from its menu in Invoices. The hours go back to unbilled, and you can make a corrected invoice from them."),
    ("Does the timer keep running if I close the tab?", "Yes. The timer belongs to your account, not to the browser window, and the time is still there when you come back."),
    ("How do I export everything?", "Go to Settings, then Account, then Export, then Everything. You get CSV files of your time entries, invoices, invoice lines, projects and clients."),
    ("Who can see my work?", "In your personal space, only you. In a company's space, the people in that company. Support staff see counts and account state, not what your projects or invoices say."),
    ("What does Involets cost?", "Personal use is free, with every feature and no card. The Company plan is $6 a month or $60 a year, with up to 30 people in each company, not per person. Everything in the App Store is included in both."),
    ("How do I invite the people I work with?", "Take the Company plan in Settings, then Plan, in your personal space, and start a company from the space menu. Then, in the company's space, open Settings, then Company, and invite people by email. They join free, and the company appears in the space menu at the top of their desk."),
    ("What if I lose my authenticator app?", "Use one of the ten recovery codes you were given when you turned two-factor on. Each works once, and you can make a new set in Settings at any time."),
  ]

  private var ready: Bool {
    !subject.trimmingCharacters(in: .whitespaces).isEmpty && !message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text("Support").eyebrow().padding(.bottom, 6)
      Text("How can we help?").font(Typo.display(26)).tracking(-0.52).foregroundStyle(P.ink).padding(.bottom, 8)
      Text("One person answers these, usually within a working day. Tell us what you were doing and what happened instead. That is almost always enough to fix it.")
        .font(Typo.sans(15)).lineSpacing(4).foregroundStyle(P.secondary)
        .fixedSize(horizontal: false, vertical: true)
        .padding(.bottom, 24)

      if let sent {
        Notice(tone: .success, title: "Sent. Your ticket is \(sent)",
               text: "A person will answer by email at \(session.who?.email ?? "your address"), usually within a working day. The thread is under Tickets.",
               action: "Open Tickets", onAction: onSent)
          .padding(.bottom, 24)
      }

      Card(padding: 20) {
        HStack(spacing: 10) {
          Icon("user", size: 15).foregroundStyle(P.muted)
          (Text("Sending as ") + Text(session.who?.name ?? "you").font(Typo.supportingMedium).foregroundColor(P.ink) + Text(" · \(session.who?.email ?? "")"))
            .font(Typo.supporting).foregroundStyle(P.secondary)
        }
        .padding(.bottom, 14)
        .overlay(alignment: .bottom) { Rule() }
        .padding(.bottom, 16)
        VStack(alignment: .leading, spacing: 16) {
          PickerField(label: "What is this about", options: Self.topics.map { ($0, $0) }, selection: $topic)
          PillField("Subject", placeholder: "An invoice will not send", text: $subject)
          VStack(alignment: .leading, spacing: 6) {
            PaperTextArea(label: "What happened", placeholder: "I pressed Send on INV-142 and the screen stayed on the preview.", text: $message)
            Text("What you did, and what the app did instead").font(Typo.supporting).foregroundStyle(P.muted)
          }
          if let error { Notice(tone: .danger, title: "Not sent", text: error) }
          VStack(alignment: .leading, spacing: 4) {
            PaperButton(busy ? "Sending…" : "Send message", icon: "send") { send() }
              .disabled(!ready || busy)
            Text("Your workspace details are attached automatically.").font(Typo.supporting).foregroundStyle(P.muted)
              .fixedSize(horizontal: false, vertical: true)
          }
        }
      }

      Text("Answers to the usual questions").font(Typo.display(20)).foregroundStyle(P.ink).padding(.top, 32).padding(.bottom, 12)
      VStack(spacing: 0) {
        ForEach(Array(Self.faq.enumerated()), id: \.offset) { i, f in
          FaqRow(q: f.0, a: f.1, open: open.contains(i)) {
            withAnimation(.snappy(duration: 0.2)) { if open.contains(i) { open.remove(i) } else { open.insert(i) } }
          }
        }
      }
      .overlay(alignment: .top) { Rule() }

      Text("Other ways to reach us").font(Typo.display(20)).foregroundStyle(P.ink).padding(.top, 32).padding(.bottom, 12)
      LazyVGrid(columns: [GridItem(.adaptive(minimum: 220), spacing: 14)], spacing: 14) {
        ForEach([("life-buoy", "From your desk", "Open Support on your desk to see every ticket and its replies."),
                 ("mail", "By email", "Reply to any email we send you and it goes into the same ticket."),
                 ("bug", "Report a bug", "Use the form above and say what you expected.")], id: \.1) { c in
          Card(padding: 16) {
            Icon(c.0, size: 19).foregroundStyle(P.ink).padding(.bottom, 10)
            Text(c.1).font(Typo.bodyMedium).foregroundStyle(P.ink)
            Text(c.2).font(Typo.supporting).lineSpacing(3).foregroundStyle(P.muted).padding(.top, 4)
              .fixedSize(horizontal: false, vertical: true)
          }
        }
      }

      Rule().padding(.top, 28)
      HStack(spacing: 0) {
        Text("The small print: ")
        Button("privacy policy") { openURL(Client.siteURL("/privacy")) }.underline()
        Text(" and ")
        Button("terms of service") { openURL(Client.siteURL("/terms")) }.underline()
        Text(".")
      }
      .buttonStyle(.plain)
      .font(Typo.supporting).foregroundStyle(P.muted)
      .padding(.top, 18)
    }
  }

  private func send() {
    guard ready, !busy else { return }
    busy = true; error = nil
    let who = (session.who?.name ?? "", session.who?.email ?? "")
    Task {
      let id = await SupportStore.shared.open(subject: subject, body: message, attachments: [],
                                              context: SupportContext.make(app: "Support · " + topic, desk: desk), who: who)
      busy = false
      if let id { sent = id; subject = ""; message = "" } else { error = "That did not send. Check your connection and try again." }
    }
  }
}

private struct FaqRow: View {
  var q: String
  var a: String
  var open: Bool
  var toggle: () -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Button(action: toggle) {
        HStack(spacing: 12) {
          Text(q).font(Typo.bodyMedium).foregroundStyle(P.ink).multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
          Icon("chevron-down", size: 17).foregroundStyle(P.muted).rotationEffect(.degrees(open ? 180 : 0))
        }
        .padding(.vertical, 16).padding(.horizontal, 2)
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityValue(open ? "Expanded" : "Collapsed")
      if open {
        Text(a).font(Typo.body).lineSpacing(6).foregroundStyle(P.secondary)
          .fixedSize(horizontal: false, vertical: true)
          .padding(.trailing, 30).padding(.bottom, 18)
      }
    }
    .overlay(alignment: .bottom) { Rule() }
  }
}
