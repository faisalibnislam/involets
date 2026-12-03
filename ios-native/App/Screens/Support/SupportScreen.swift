import SwiftUI

/* The Support app (involets-support.jsx, SupportScreen, user side): the
 * threads this person has open, the emails Involets sent them, and the help
 * page. A ticket opens as its own page (TicketScreen); writing a new one
 * takes this screen's place, as on the desk. */
struct SupportScreen: View {
  enum Tab: Hashable { case tickets, emails, help }

  @Environment(\.phone) private var phone
  @Environment(DeskNav.self) private var nav
  @Environment(SessionModel.self) private var session
  @State private var store = SupportStore.shared
  @State private var tab: Tab = .tickets
  @State private var writing = false

  private var email: String? { session.who?.email }

  var body: some View {
    Group {
      if writing {
        SupportWriteView(onDone: { id in
          writing = false
          if let id { nav.push(.ticket(id)) }
        })
      } else {
        list
      }
    }
    .task {
      await store.load(email: email)
      while !Task.isCancelled {
        try? await Task.sleep(for: .seconds(20))
        if Task.isCancelled { break }
        await store.load(email: email)
      }
    }
  }

  private var list: some View {
    ScreenScroll {
      VStack(alignment: .leading, spacing: 12) {
        if !phone {
          Text("Support").font(Typo.display(22)).foregroundStyle(P.ink)
        }
        HStack(alignment: phone ? .center : .bottom, spacing: 12) {
          Text("One person answers these. Usually the same day.")
            .font(Typo.supporting).foregroundStyle(P.secondary)
            .frame(maxWidth: .infinity, alignment: .leading)
          PaperButton("Write to support", icon: "pencil", size: .sm) { writing = true }
        }
        Segmented(options: [(Tab.tickets, "Tickets"), (.emails, "Emails"), (.help, "Help")], selection: $tab, small: true)
      }
      .padding(.bottom, 12)
      .overlay(alignment: .bottom) { Rule() }

      if let trouble = store.trouble, tab != .help {
        Notice(tone: .warning, title: "Support could not be reached", text: trouble)
      }

      switch tab {
      case .tickets: tickets
      case .emails: emails
      case .help: SupportHelpView(onSent: { tab = .tickets })
      }
    }
  }

  // MARK: - tickets

  @ViewBuilder private var tickets: some View {
    if !store.loaded {
      ProgressView().tint(P.muted).frame(maxWidth: .infinity).padding(.vertical, 40)
    } else if store.tickets.isEmpty {
      EmptyState(icon: "life-buoy", title: "Nothing open",
                 text: "Write in when something is wrong, or when Involets does not do what you expected.",
                 action: "Write to support") { writing = true }
    } else {
      VStack(spacing: 0) {
        ForEach(Array(store.tickets.enumerated()), id: \.element.id) { i, t in
          if i > 0 { Rule() }
          TicketRow(ticket: t) { nav.push(.ticket(t.id)) }
        }
      }
      .paper(Radius.lg, elevation: .sm)
      .clipShape(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous))
    }
  }

  // MARK: - emails

  @ViewBuilder private var emails: some View {
    if store.mail.isEmpty {
      EmptyState(icon: "mail", title: "No emails yet", text: "Anything Involets sends you turns up here as well as in your inbox.")
    } else {
      HStack(alignment: .center, spacing: 10) {
        Text("Every email Involets sent to \(email ?? "you"), kept here so you can find one again.")
          .font(Typo.supporting).lineSpacing(3).foregroundStyle(P.secondary)
          .frame(maxWidth: .infinity, alignment: .leading)
        if store.unreadMail > 0 {
          PaperButton("Mark all read", kind: .ghost, size: .sm) { store.markAllMailRead() }
        }
      }
      VStack(spacing: 10) {
        ForEach(store.mail) { m in MailCard(mail: m, store: store) { ref in
          store.markMailRead(m.id)
          nav.push(.ticket(ref))
        } }
      }
    }
  }
}

/* A row in the queue (TicketRow): the writer's initials with the unread dot,
   the subject, its status and priority, the ticket's number and the last
   word, and the day it moved. */
private struct TicketRow: View {
  var ticket: SupportStore.Ticket
  var onOpen: () -> Void

  var body: some View {
    let last = ticket.messages.last
    Button(action: onOpen) {
      HStack(alignment: .top, spacing: 12) {
        InitialsAvatar(name: ticket.whoName)
          .overlay(alignment: .topTrailing) {
            if ticket.unread {
              Circle().fill(P.blue).frame(width: 9, height: 9)
                .overlay(Circle().strokeBorder(.white, lineWidth: 2))
                .offset(x: 2, y: -2)
            }
          }
          .padding(.top, 2)
        VStack(alignment: .leading, spacing: 3) {
          Text(ticket.subject)
            .font(Typo.sans(15, medium: true))
            .foregroundStyle(P.ink)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
          HStack(spacing: 8) {
            TicketStatusChip(status: ticket.status, small: true)
            if ticket.priority == "high" { ToneBadge(text: "High", fill: P.overdueSurface, ink: P.redInk) }
          }
          .padding(.vertical, 2)
          Text("\(ticket.id) · \(last?.side == "staff" ? "Involets: " : "")\(last.map { $0.body.isEmpty ? "Attachment" : $0.body } ?? "")")
            .font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        Text(SupportStore.day(ticket.updatedAt)).font(Typo.sans(11)).foregroundStyle(P.muted).lineLimit(1)
      }
      .padding(.horizontal, 14).padding(.vertical, 12)
      .contentShape(.rect)
    }
    .buttonStyle(RowPressStyle())
    .accessibilityElement(children: .combine)
    .accessibilityHint(ticket.unread ? "Unread reply" : "")
  }
}

/* the row's sunken press, as the desk's hover */
private struct RowPressStyle: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label.background(configuration.isPressed ? P.sunken : .clear)
  }
}

/* One email (Support → Emails). */
private struct MailCard: View {
  var mail: SupportStore.Mail
  var store: SupportStore
  var onTicket: (String) -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .firstTextBaseline, spacing: 9) {
        Icon(mail.kind == "verify" ? "shield-check" : (mail.kind == "security" ? "lock" : "mail"), size: 14).foregroundStyle(P.muted)
        Text(mail.subject).font(Typo.bodyMedium).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
          .frame(maxWidth: .infinity, alignment: .leading)
        if !mail.read { ToneBadge(text: "New", fill: P.accentSurface) }
      }
      Text(SupportStore.stamp(mail.sentAt)).font(Typo.sans(11)).foregroundStyle(P.muted).padding(.top, 2)
      .padding(.bottom, 8)
      ForEach(Array(mail.lines.enumerated()), id: \.offset) { _, l in
        Text(l).font(Typo.supporting).lineSpacing(5).foregroundStyle(P.secondary)
          .fixedSize(horizontal: false, vertical: true)
          .padding(.bottom, 7)
      }
      let canOpen = mail.actionKind == "ticket" && mail.actionRef.flatMap { store.ticket($0) } != nil
      if canOpen || !mail.read {
        HStack(spacing: 8) {
          if canOpen, let ref = mail.actionRef {
            PaperButton(mail.actionLabel ?? "Open the ticket", kind: .secondary, size: .sm) { onTicket(ref) }
          }
          if !mail.read { PaperButton("Mark read", kind: .ghost, size: .sm) { store.markMailRead(mail.id) } }
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(14)
    .paper(Radius.lg, elevation: .sm, edge: mail.read ? nil : P.blue)
  }
}

/* Writing a new one: what it is about, what happened, the composer for
   anything else and files, and what happens next. */
struct SupportWriteView: View {
  var onDone: (String?) -> Void

  @Environment(\.phone) private var phone
  @Environment(SessionModel.self) private var session
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @State private var subject = ""
  @State private var body_ = ""

  var body: some View {
    ScreenScroll {
      HStack(spacing: 10) {
        IconButton("arrow-left", label: "Back to your tickets", size: 30, kind: .ghost) { onDone(nil) }
        Text("Write to support").font(Typo.display(20)).foregroundStyle(P.ink)
      }
      .padding(.bottom, 12)
      .overlay(alignment: .bottom) { Rule() }

      VStack(alignment: .leading, spacing: 14) {
        PillField("What is it about?", placeholder: "An invoice PDF exports with the wrong tax label", text: $subject)
        VStack(alignment: .leading, spacing: 6) {
          PaperTextArea(label: "Tell us what happened", placeholder: "", text: $body_)
          Text("What you did, what you expected, and what happened instead.").font(Typo.supporting).foregroundStyle(P.muted)
        }
        Rule().padding(.top, 4)
        SupportComposer(placeholder: "Anything else worth adding",
                        note: "Your desk details are attached, so we can see where it happened") { text, files in
          let who = (session.who?.name ?? "", session.who?.email ?? "")
          let full = (body_ + (text.isEmpty ? "" : "\n\n" + text)).trimmingCharacters(in: .whitespacesAndNewlines)
          let id = await SupportStore.shared.open(subject: subject, body: full, attachments: files,
                                                  context: SupportContext.make(app: "Support", desk: desk), who: who)
          if id == nil { overlay.say("That did not send. Try again.", icon: "triangle-alert"); return false }
          subject = ""; body_ = ""
          onDone(id)
          return true
        }
        Notice(tone: .info, title: "What happens next",
               text: "You get an email confirming the ticket, and another when we reply. The thread stays here in the Support app.")
      }
      .frame(maxWidth: 560, alignment: .leading)
    }
  }
}

/* What a ticket says about where it was written (the desk's context()). */
enum SupportContext {
  static func make(app: String, desk: DeskStore) -> [String: String] {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    let size = UIScreen.main.bounds.size
    let device = UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone"
    return [
      "app": app,
      "version": "Involets " + version,
      "currency": desk.business.currencyCode ?? desk.business.currency,
      "desk": "\(device) · \(Int(size.width))×\(Int(size.height))",
    ]
  }
}
