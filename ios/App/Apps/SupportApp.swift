import SwiftUI

/* Support: the same tickets the desk's Support app shows (convex/support.ts),
 * one thread on two surfaces. Status is written from the reader's side:
 * "us" waits on Involets, "you" waits on you. */
@MainActor
final class Support: ObservableObject {
  static let shared = Support()

  struct Message: Identifiable, Equatable {
    var id: String
    var side: String
    var author: String
    var body: String
    var at: Double
  }
  struct Ticket: Identifiable, Equatable {
    var id: String
    var subject: String
    var status: String
    var updatedAt: Double
    var readUser: Double
    var messages: [Message]
    var unread: Bool { messages.last?.side == "staff" && updatedAt > readUser }
  }

  @Published private(set) var tickets: [Ticket] = []
  var unread: Int { tickets.filter(\.unread).count }

  func load() async {
    guard let v = try? await Client.shared.call("query", "support:list"), let list = v as? [[String: Any]] else { return }
    tickets = list.map { t in
      Ticket(id: t["id"] as? String ?? "", subject: t["subject"] as? String ?? "", status: t["status"] as? String ?? "us",
             updatedAt: (t["updatedAt"] as? NSNumber)?.doubleValue ?? 0, readUser: (t["readUser"] as? NSNumber)?.doubleValue ?? 0,
             messages: ((t["messages"] as? [[String: Any]]) ?? []).map { m in
               Message(id: m["id"] as? String ?? UUID().uuidString, side: m["side"] as? String ?? "user", author: m["author"] as? String ?? "",
                       body: m["body"] as? String ?? "", at: (m["at"] as? NSNumber)?.doubleValue ?? 0)
             })
    }
  }

  func open(subject: String, body: String) async -> String? {
    do {
      let v = try await Client.shared.call("mutation", "support:open", ["subject": subject, "body": body, "context": ["from": UIDeviceShim.isPad ? "iPad app" : "iPhone app"]])
      await load()
      return (v as? [String: Any])?["id"] as? String
    } catch { return nil }
  }

  func reply(_ id: String, _ body: String) async -> Bool {
    do {
      _ = try await Client.shared.call("mutation", "support:reply", ["id": id, "side": "user", "body": body])
      await load()
      return true
    } catch { return false }
  }

  func read(_ id: String) {
    Task {
      _ = try? await Client.shared.call("mutation", "support:markRead", ["id": id, "side": "user"])
      await load()
    }
  }
}

struct SupportApp: View {
  @EnvironmentObject var nav: Nav
  @ObservedObject private var support = Support.shared

  var body: some View {
    AppScreen(title: "Support", refresh: { await support.load() }) {
      Button { nav.sheet = .newTicket } label: { Glyph(name: "plus", size: 21).frame(width: 44, height: 44).contentShape(Rectangle()) }
        .buttonStyle(Press()).accessibilityLabel("New message")
    } content: {
      if support.tickets.isEmpty {
        EmptyNote(icon: "mail", title: "No messages yet", text: "Ask us anything about Involets. A person reads every message and you get an email when we reply.",
                  action: ("Write to us", { nav.sheet = .newTicket }))
      } else {
        ListCard {
          ForEach(Array(support.tickets.enumerated()), id: \.element.id) { i, t in
            if i > 0 { Hairline() }
            Button { nav.go(.ticket(t.id)) } label: {
              HStack(spacing: 12) {
                Circle().fill(t.unread ? Paper.coral : .clear).frame(width: 8, height: 8)
                VStack(alignment: .leading, spacing: 2) {
                  Text(t.subject).font(Face.sans(15, t.unread ? .medium : .regular)).foregroundStyle(Paper.title).lineLimit(1)
                  Text(t.id + " · " + (t.status == "closed" ? "Closed" : (t.status == "you" ? "Waiting on you" : "We are on it")) + " · " + Clock.short(Clock.localDay(t.updatedAt)))
                    .font(Face.sans(13)).foregroundStyle(Paper.muted)
                }
                Spacer()
                Glyph(name: "chevron-right", size: 14, color: Paper.muted)
              }
              .padding(.vertical, 12).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
      }
    }
    .task { await support.load() }
  }
}

struct TicketView: View {
  @ObservedObject private var support = Support.shared
  var ticketID: String
  @State private var text = ""
  @State private var busy = false

  var body: some View {
    let t = support.tickets.first { $0.id == ticketID }
    VStack(spacing: 0) {
      AppScreen(title: t?.subject ?? ticketID, refresh: { await support.load() }) {
        ForEach(t?.messages ?? []) { m in
          let mine = m.side == "user"
          VStack(alignment: mine ? .trailing : .leading, spacing: 4) {
            Text(m.body).font(Face.sans(15)).foregroundStyle(Paper.title)
              .padding(.horizontal, 14).padding(.vertical, 10)
              .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(mine ? Paper.accentSurface : Paper.raised))
            Text((mine ? "You" : (m.author.isEmpty ? "Involets" : m.author)) + " · " + Clock.short(Clock.localDay(m.at))).font(Face.sans(12)).foregroundStyle(Paper.muted)
          }
          .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
        }
      }
      HStack(spacing: 10) {
        TextField("Write a reply", text: $text, axis: .vertical).lineLimit(1...5).font(Face.sans(15))
          .padding(.horizontal, 16).padding(.vertical, 11)
          .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Paper.sunken))
        Button {
          let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
          guard !body.isEmpty else { return }
          busy = true
          Task { if await support.reply(ticketID, body) { text = "" }; busy = false }
        } label: {
          Glyph(name: "arrow-up", size: 18, color: .white).frame(width: 44, height: 44).background(Circle().fill(Paper.title))
        }
        .buttonStyle(Press()).disabled(busy).accessibilityLabel("Send")
      }
      .padding(.horizontal, 14).padding(.vertical, 10)
      .background(Paper.raised)
    }
    .background(Paper.page)
    .onAppear { if t?.unread == true { support.read(ticketID) } }
  }
}

struct NewTicketSheet: View {
  @EnvironmentObject var nav: Nav
  @Environment(\.dismiss) private var dismiss
  @State private var subject = ""
  @State private var message = ""
  @State private var busy = false
  @State private var failed = false

  var body: some View {
    VStack(spacing: 0) {
      SheetHeader(title: "Write to us", done: "Send", canDone: !message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !busy, onCancel: { dismiss() }) {
        busy = true
        Task {
          if let id = await Support.shared.open(subject: subject, body: message) {
            dismiss()
            nav.open(.support, .ticket(id))
          } else { failed = true }
          busy = false
        }
      }
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          FormField(label: "Subject", text: $subject, placeholder: "A question about Involets")
          FormArea(label: "Message", text: $message, placeholder: "What happened, or what would you like to know?")
          Text("A person reads every message. You get an email when we reply, and the thread is here and in Support on your desk.")
            .font(Face.sans(13)).foregroundStyle(Paper.muted)
          if failed { Text("That did not send. Check your connection and try again.").font(Face.sans(13)).foregroundStyle(Paper.coral) }
        }
        .padding(18)
      }
    }
    .background(Paper.page)
  }
}
