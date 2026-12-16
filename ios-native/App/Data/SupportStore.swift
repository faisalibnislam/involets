import SwiftUI
import UIKit
import UniformTypeIdentifiers

/* Support on the phone: the desk's Support app (involets-support.jsx, as
 * involets-support-sync.js backs it with convex/support.ts), and the emails
 * Involets sent (Support → Emails, mail:list).
 *
 * The rules are the desk's:
 *   - status is written from the reader's point of view: `us` when the ball
 *     is with Involets, `you` when it is with the person, `closed`;
 *   - each side keeps its own read mark, and a thread is unread when a
 *     message from the other side is newer than the person's mark;
 *   - an attachment is a name, a size and a type, and a picture only as a
 *     data URL small enough to hold (260 KB on the desk; the server keeps a
 *     PNG, JPEG, GIF or WebP src up to 360,000 characters, uploads.ts).
 * The desk's list is a live query; here it is read when Support opens and
 * every 20 seconds while it is open, and again after every write. */
@Observable
final class SupportStore {
  static let shared = SupportStore()

  struct Attachment: Identifiable, Hashable {
    var id = UUID()
    var name: String
    var size: Int
    var type: String
    var src: String?

    var json: [String: Any] {
      var o: [String: Any] = ["name": name, "size": size, "type": type]
      if let src { o["src"] = src }
      return o
    }
  }

  struct Message: Identifiable, Hashable {
    var id: String
    var side: String        // user | staff
    var author: String
    var body: String
    var at: Double          // ms
    var attachments: [Attachment]
  }

  struct Ticket: Identifiable, Hashable {
    var id: String
    var subject: String
    var status: String      // us | you | closed
    var priority: String
    var whoName: String
    var whoEmail: String
    var openedAt: Double
    var updatedAt: Double
    var readUser: Double
    var messages: [Message]

    /* something from Involets the person has not seen */
    var unread: Bool { messages.contains { $0.side != "user" && $0.at > readUser } }
  }

  struct Mail: Identifiable, Hashable {
    var id: String
    var to: String
    var subject: String
    var kind: String
    var lines: [String]
    var actionLabel: String?
    var actionKind: String?
    var actionRef: String?
    var sentAt: Double
    var read: Bool
  }

  private(set) var tickets: [Ticket] = []
  private(set) var mail: [Mail] = []
  private(set) var loaded = false
  var trouble: String?

  /* the server's limit for a picture in an attachment, and the desk's own */
  static let attachMax = 260 * 1024
  /* the invoice logo: under 500 KB as a file on the desk, 950,000 characters
     of data URL on the server; a company's under 600,000 characters, as its
     business row is 1 MB at most */
  static let logoMax = 500 * 1024

  private var sample: Bool {
    #if DEBUG
    return SessionModel.sample
    #else
    return false
    #endif
  }

  // MARK: - reading

  /* support:list (a person's own threads; staff get every thread, so the
     desk keeps only the ones written as this person: SUP.mine) and
     mail:list (the person's inbox preview). */
  func load(email: String?) async {
    if sample { seedSample(email: email); return }
    do {
      let rows = try await call("query", "support:list") as? [[String: Any]] ?? []
      let mine = (email ?? "").lowercased()
      tickets = rows.map(Self.ticket)
        .filter { mine.isEmpty || $0.whoEmail.lowercased() == mine }
        .sorted { $0.updatedAt > $1.updatedAt }
      loaded = true
      trouble = nil
    } catch {
      trouble = (error as? APIError)?.message ?? "We couldn't reach Support. Try again."
    }
    if let rows = try? await call("query", "mail:list", ["all": false]) as? [[String: Any]] {
      let mine = (email ?? "").lowercased()
      mail = rows.map(Self.mail).filter { mine.isEmpty || $0.to == mine }.sorted { $0.sentAt > $1.sentAt }
    }
  }

  func ticket(_ id: String) -> Ticket? { tickets.first { $0.id == id } }

  var unreadCount: Int { tickets.filter(\.unread).count }
  var unreadMail: Int { mail.filter { !$0.read }.count }

  // MARK: - writing

  /* support:open: a new thread, as the person; its number, or nil. */
  func open(subject: String, body: String, attachments: [Attachment], context: [String: String], who: (String, String)) async -> String? {
    let subject = subject.trimmingCharacters(in: .whitespacesAndNewlines)
    let args: [String: Any] = [
      "subject": subject.isEmpty ? "A question about Involets" : subject,
      "body": body.trimmingCharacters(in: .whitespacesAndNewlines),
      "priority": "normal",
      "context": context,
      "attachments": attachments.prefix(4).map(\.json),
    ]
    if sample {
      let now = Date().timeIntervalSince1970 * 1000
      let id = "T-\(1050 + tickets.count)"
      tickets.insert(Ticket(id: id, subject: args["subject"] as! String, status: "us", priority: "normal", whoName: who.0, whoEmail: who.1,
                            openedAt: now, updatedAt: now, readUser: now,
                            messages: [Message(id: "g\(Int(now))", side: "user", author: who.0, body: args["body"] as! String, at: now, attachments: Array(attachments.prefix(4)))]), at: 0)
      return id
    }
    do {
      let r = try await call("mutation", "support:open", args) as? [String: Any]
      await load(email: who.1)
      return r?["id"] as? String
    } catch {
      trouble = (error as? APIError)?.message ?? "We couldn't send that. Check your connection and try again."
      return nil
    }
  }

  /* support:reply from the person's side; false when it did not go. */
  @discardableResult
  func reply(_ id: String, text: String, attachments: [Attachment], who: (String, String)) async -> Bool {
    let text = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !text.isEmpty || !attachments.isEmpty else { return true }
    if sample {
      guard let i = tickets.firstIndex(where: { $0.id == id }) else { return false }
      let now = Date().timeIntervalSince1970 * 1000
      tickets[i].messages.append(Message(id: "g\(Int(now))", side: "user", author: who.0, body: text, at: now, attachments: Array(attachments.prefix(4))))
      tickets[i].status = "us"; tickets[i].updatedAt = now; tickets[i].readUser = now
      return true
    }
    do {
      _ = try await call("mutation", "support:reply", ["id": id, "side": "user", "body": text, "attachments": attachments.prefix(4).map(\.json)])
      await load(email: who.1)
      return true
    } catch {
      trouble = (error as? APIError)?.message ?? "We couldn't send that. Check your connection and try again."
      return false
    }
  }

  /* Reopening is a message, as on the desk (SUP.reopen): the thread lands
     back with Involets. */
  func reopen(_ id: String, who: (String, String)) async {
    await reply(id, text: "This has come back, so I'm reopening it.", attachments: [], who: who)
  }

  /* support:markRead, side user: the badge goes at once. */
  func markRead(_ id: String) {
    guard let i = tickets.firstIndex(where: { $0.id == id }) else { return }
    let now = Date().timeIntervalSince1970 * 1000
    guard tickets[i].unread || tickets[i].readUser < tickets[i].updatedAt else { return }
    tickets[i].readUser = now
    if sample { return }
    Task { _ = try? await call("mutation", "support:markRead", ["id": id, "side": "user"]) }
  }

  /* mail:markRead, one at a time, as the desk does for all of them. */
  func markMailRead(_ id: String) {
    guard let i = mail.firstIndex(where: { $0.id == id }), !mail[i].read else { return }
    mail[i].read = true
    if sample { return }
    Task { _ = try? await call("mutation", "mail:markRead", ["id": id]) }
  }

  func markAllMailRead() {
    for m in mail where !m.read { markMailRead(m.id) }
  }

  // MARK: - attachments

  /* A picked picture as the desk's composer takes a file: kept as a data URL
     when it is a PNG, JPEG, GIF or WebP under 260 KB; anything else is made
     a JPEG small enough to hold (the desk would keep only its name, and a
     phone's photos are HEIC and megabytes). */
  static func attachment(_ data: Data, type: UTType?, index: Int) -> Attachment {
    let mime = type?.preferredMIMEType ?? "image/jpeg"
    let ext = type?.preferredFilenameExtension ?? "jpg"
    let held = ["image/png", "image/jpeg", "image/gif", "image/webp"]
    if held.contains(mime), data.count <= attachMax {
      return Attachment(name: "image-\(index).\(ext)", size: data.count, type: mime,
                        src: "data:\(mime);base64," + data.base64EncodedString())
    }
    if let jpeg = shrink(data, under: attachMax) {
      return Attachment(name: "image-\(index).jpg", size: jpeg.count, type: "image/jpeg",
                        src: "data:image/jpeg;base64," + jpeg.base64EncodedString())
    }
    return Attachment(name: "image-\(index).\(ext)", size: data.count, type: mime)
  }

  /* A picture as a JPEG under `limit` bytes, stepping the size down. */
  static func shrink(_ data: Data, under limit: Int, start: CGFloat = 1600) -> Data? {
    guard let img = UIImage(data: data) else { return nil }
    var side = start
    while side >= 240 {
      let scale = min(1, side / max(img.size.width, img.size.height))
      let size = CGSize(width: max(1, (img.size.width * scale).rounded()), height: max(1, (img.size.height * scale).rounded()))
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      let out = UIGraphicsImageRenderer(size: size, format: format).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
      for q in [0.82, 0.7, 0.55] as [CGFloat] {
        if let j = out.jpegData(compressionQuality: q), j.count <= limit { return j }
      }
      side *= 0.7
    }
    return nil
  }

  // MARK: - formatting

  /* "3 December 2026 · 14:05", as IVACC.stamp writes it */
  static func stamp(_ ms: Double) -> String {
    stampFormat.string(from: Date(timeIntervalSince1970: ms / 1000))
  }
  static func day(_ ms: Double) -> String {
    stamp(ms).components(separatedBy: " · ").first ?? ""
  }
  private static let stampFormat: DateFormatter = {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "d MMMM yyyy · HH:mm"
    return f
  }()

  /* "184 KB", "1.2 MB" (kb in involets-support.jsx) */
  static func kb(_ n: Int) -> String {
    guard n > 0 else { return "" }
    if n > 1024 * 1024 { return String(format: "%.1f MB", Double(n) / 1024 / 1024) }
    return "\(max(1, Int((Double(n) / 1024).rounded()))) KB"
  }

  // MARK: - the server's rows

  private static func ticket(_ t: [String: Any]) -> Ticket {
    let who = t["who"] as? [String: Any] ?? [:]
    let messages = (t["messages"] as? [[String: Any]] ?? []).map { m in
      Message(id: m["id"] as? String ?? UUID().uuidString, side: m["side"] as? String ?? "user",
              author: m["author"] as? String ?? "", body: m["body"] as? String ?? "",
              at: num(m["at"]),
              attachments: (m["attachments"] as? [[String: Any]] ?? []).map { f in
                Attachment(name: f["name"] as? String ?? "file", size: Int(num(f["size"])), type: f["type"] as? String ?? "", src: f["src"] as? String)
              })
    }
    return Ticket(id: t["id"] as? String ?? "", subject: t["subject"] as? String ?? "", status: t["status"] as? String ?? "us",
                  priority: t["priority"] as? String ?? "normal", whoName: who["name"] as? String ?? "", whoEmail: who["email"] as? String ?? "",
                  openedAt: num(t["openedAt"]), updatedAt: num(t["updatedAt"]), readUser: num(t["readUser"]), messages: messages)
  }

  private static func mail(_ m: [String: Any]) -> Mail {
    let action = m["action"] as? [String: Any]
    return Mail(id: m["_id"] as? String ?? "", to: (m["to"] as? String ?? "").lowercased(), subject: m["subject"] as? String ?? "",
                kind: m["kind"] as? String ?? "notice", lines: (m["lines"] as? [Any] ?? []).map { "\($0)" },
                actionLabel: action?["label"] as? String, actionKind: action?["kind"] as? String, actionRef: action?["ref"] as? String,
                sentAt: num(m["sentAt"]), read: m["read"] as? Bool ?? false)
  }

  private static func num(_ v: Any?) -> Double { (v as? NSNumber)?.doubleValue ?? 0 }

  private func call(_ kind: String, _ path: String, _ args: [String: Any] = [:]) async throws -> Any? {
    let body = try JSONSerialization.data(withJSONObject: args)
    let data = try await Client.shared.call(kind, path, json: body)
    return try JSONSerialization.jsonObject(with: data, options: .fragmentsAllowed)
  }

  // MARK: - sample (debug)

  /* The desk's own seed (involets-support-store.js), as this person. */
  private func seedSample(email: String?) {
    loaded = true
    guard tickets.isEmpty else { return }
    let me = "Mira Holm", addr = email ?? "mira@studio.com", staff = "Dana Ijeoma"
    let now = Date().timeIntervalSince1970 * 1000
    func ago(_ mins: Double) -> Double { now - mins * 60000 }
    func m(_ side: String, _ body: String, _ mins: Double, _ files: [Attachment] = []) -> Message {
      Message(id: "g\(Int(ago(mins)))", side: side, author: side == "user" ? me : staff, body: body, at: ago(mins), attachments: files)
    }
    tickets = [
      Ticket(id: "T-1046", subject: "An invoice PDF exports with the wrong tax label", status: "us", priority: "high", whoName: me, whoEmail: addr,
             openedAt: ago(320), updatedAt: ago(120), readUser: ago(300), messages: [
              m("user", "The invoice on screen says VAT, but the PDF I send out says Tax. The client has queried it twice now, so I have been editing the PDF by hand. Screenshot attached.", 320,
                [Attachment(name: "invoice-pdf-tax-label.png", size: 184320, type: "image/png")]),
              m("staff", "Thank you for the screenshot. That is our bug, not your settings. The label is read from the business record when the document is built, and the export is reading the default instead. I have it with the team today.", 260),
              m("user", "Understood. Is there anything I can do in the meantime, other than editing the file?", 120),
             ]),
      Ticket(id: "T-1045", subject: "Can I bill a fixed-price project in two halves?", status: "you", priority: "normal", whoName: me, whoEmail: addr,
             openedAt: ago(2880), updatedAt: ago(2760), readUser: ago(2700), messages: [
              m("user", "A client wants to pay half up front on a fixed-price project. Can Involets do that, or should I make two projects?", 2880),
              m("staff", "One project is right. On a fixed-price project the billing bar shows value, billed and remaining. Invoice half now and the remaining half stays on the folder until you bill it. No second project, and the totals stay honest. Does that cover it?", 2760),
             ]),
      Ticket(id: "T-1042", subject: "Changing the currency on an issued invoice", status: "closed", priority: "low", whoName: me, whoEmail: addr,
             openedAt: ago(11520), updatedAt: ago(11280), readUser: ago(11200), messages: [
              m("user", "I issued an invoice in dollars and the client pays in euros. Can I change the currency on it?", 11520),
              m("staff", "Not on an issued invoice. It keeps the currency it was issued in, on purpose, so the figure a client agreed to never moves underneath them. Mark it paid in dollars, or void it and issue a new one in euros. Your reports convert both ways.", 11400),
              m("user", "That makes sense. Voided and reissued. Thank you.", 11280),
             ]),
    ]
    /* one thread with a reply not yet read, so the badge shows */
    tickets[0].messages.insert(m("staff", "A quick one while we fix it: Settings, then Invoicing, and set the tax label again. Saving it once rewrites the record the export reads.", 200), at: 2)
    mail = [
      Mail(id: "m3", to: addr, subject: "Involets replied · T-1046", kind: "reply",
           lines: ["Dana Ijeoma answered your ticket “An invoice PDF exports with the wrong tax label”.", "A quick one while we fix it: Settings, then Invoicing, and set the tax label again."],
           actionLabel: "Read the reply", actionKind: "ticket", actionRef: "T-1046", sentAt: ago(200), read: false),
      Mail(id: "m2", to: addr, subject: "We have your message · T-1046", kind: "ticket",
           lines: ["Thank you for writing in. Your ticket is T-1046: “An invoice PDF exports with the wrong tax label”.", "You will get an email when we reply, and the thread lives in the Support app on your desk."],
           actionLabel: "Open the ticket", actionKind: "ticket", actionRef: "T-1046", sentAt: ago(320), read: true),
      Mail(id: "m1", to: addr, subject: "Confirm your email address", kind: "verify",
           lines: ["Welcome to Involets. Your code is in the message we sent when you signed up."],
           actionLabel: nil, actionKind: nil, actionRef: nil, sentAt: ago(20000), read: true),
    ]
  }
}
