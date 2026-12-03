import Foundation

/* The account's records, in the shape convex/desk.ts keeps them and
 * desk:save accepts them: the same fields, the same names, nothing extra
 * (the validator refuses a key it does not know) and no nulls (an optional
 * field is absent, never null). A row read from desk:load can go straight
 * back to desk:save, which is what lets the sync send only what changed.
 *
 * Every number is a Double because the account stores numbers, and a
 * decoder that insisted on Int would turn one fractional minute into no desk
 * at all. Every field reads leniently for the same reason the timer's
 * Snapshot does: one absent key must never mean an empty screen. */

extension KeyedDecodingContainer {
  func get<T: Decodable>(_ key: Key, _ fallback: T) -> T {
    ((try? decodeIfPresent(T.self, forKey: key)) ?? nil) ?? fallback
  }
  func opt<T: Decodable>(_ key: Key) -> T? {
    (try? decodeIfPresent(T.self, forKey: key)) ?? nil
  }
}

/* "" is how the screens say nothing; the account says it by leaving the key out. */
func present(_ s: String?) -> String? {
  guard let s = s?.trimmingCharacters(in: .whitespacesAndNewlines), !s.isEmpty else { return nil }
  return s
}

struct ClientRow: Codable, Identifiable, Equatable {
  var id: String
  var name = ""
  var contact = ""
  var email = ""
  var address = ""
  var logo: String?
  var archived: Bool?
  var phone: String?
  var website: String?
  var currency: String?

  init(id: String) { self.id = id }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, "")
    name = c.get(.name, ""); contact = c.get(.contact, ""); email = c.get(.email, ""); address = c.get(.address, "")
    logo = c.opt(.logo); archived = c.opt(.archived); phone = c.opt(.phone); website = c.opt(.website); currency = c.opt(.currency)
  }

  enum CodingKeys: String, CodingKey { case id, name, contact, email, address, logo, archived, phone, website, currency }

  var isArchived: Bool { archived == true }
}

struct ProjectRow: Codable, Identifiable, Equatable {
  var id: String
  var name = ""
  var clientId: String?
  var tint = "sky"
  /* hourly, fixed or recurring */
  var model = "hourly"
  var rate: Double = 0
  var price: Double = 0
  var billed: Double = 0
  var billedMinutes: Double = 0
  var historyMinutes: Double = 0
  var archived = false
  /* in a company's space: the member who owns it */
  var owner: String?

  init(id: String) { self.id = id }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); name = c.get(.name, ""); clientId = present(c.opt(.clientId)); tint = c.get(.tint, "sky")
    model = c.get(.model, "hourly"); rate = c.get(.rate, 0); price = c.get(.price, 0); billed = c.get(.billed, 0)
    billedMinutes = c.get(.billedMinutes, 0); historyMinutes = c.get(.historyMinutes, 0); archived = c.get(.archived, false)
    owner = present(c.opt(.owner))
  }

  enum CodingKeys: String, CodingKey { case id, name, clientId, tint, model, rate, price, billed, billedMinutes, historyMinutes, archived, owner }

  var tracksTime: Bool { model == "hourly" }
}

struct EntryRow: Codable, Identifiable, Equatable {
  var id: String
  var projectId: String?
  var description = ""
  var day = ""
  var entryDate: String?
  var startTime = ""
  var minutes: Double = 0
  var billable = true
  var billed = false
  var running = false
  var startedAt: Double?
  var note: String?
  var share = false
  /* in a company's space, who tracked it: the server's own record */
  var by: String?

  init(id: String) { self.id = id }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); projectId = present(c.opt(.projectId)); description = c.get(.description, ""); day = c.get(.day, "")
    entryDate = c.opt(.entryDate); startTime = c.get(.startTime, ""); minutes = c.get(.minutes, 0)
    billable = c.get(.billable, true); billed = c.get(.billed, false); running = c.get(.running, false)
    startedAt = c.opt(.startedAt); note = c.opt(.note); share = c.get(.share, false); by = present(c.opt(.by))
  }

  enum CodingKeys: String, CodingKey { case id, projectId, description, day, entryDate, startTime, minutes, billable, billed, running, startedAt, note, share, by }

  /* The day it was worked, as a date: the stamp, else a day that is a date. */
  var date: String {
    if let d = entryDate, d.count == 10 { return d }
    if day.count == 10, day.dropFirst(4).first == "-" { return day }
    return ""
  }
  var mins: Int { Int(minutes.rounded()) }
}

struct InvoiceContact: Codable, Equatable {
  var id = ""
  var name = ""
  var title = ""
  var email = ""
  var phone = ""
}

struct InvoiceSchedule: Codable, Equatable {
  var project = ""
  var period = ""
  var until = ""
}

struct InvoiceRow: Codable, Identifiable, Equatable {
  var id: String
  var clientId: String?
  var projectId: String?
  var project = ""
  /* draft, sent, paid, overdue or void */
  var status = "draft"
  var currency = "USD"
  var issued: String?
  var due: String?
  var amount: Double = 0
  var subtotal: Double = 0
  var tax: Double = 0
  var total: Double = 0
  var lines: JSON = .array([])
  var pay: JSON = .array([])
  var paidAt: Double?
  var sentAt: Double?
  var entryIds: [String] = []
  var posted: JSON?
  var notes: String?
  var schedule: InvoiceSchedule?
  var contact: InvoiceContact?

  init(id: String) { self.id = id }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); clientId = present(c.opt(.clientId)); projectId = present(c.opt(.projectId)); project = c.get(.project, "")
    status = c.get(.status, "draft"); currency = c.get(.currency, "USD"); issued = c.opt(.issued); due = c.opt(.due)
    amount = c.get(.amount, 0); subtotal = c.get(.subtotal, 0); tax = c.get(.tax, 0); total = c.get(.total, 0)
    lines = c.get(.lines, JSON.array([])); pay = c.get(.pay, JSON.array([]))
    paidAt = c.opt(.paidAt); sentAt = c.opt(.sentAt); entryIds = c.get(.entryIds, [])
    let p: JSON? = c.opt(.posted)
    posted = (p?.isNull ?? true) ? nil : p
    notes = c.opt(.notes); schedule = c.opt(.schedule); contact = c.opt(.contact)
  }

  enum CodingKeys: String, CodingKey { case id, clientId, projectId, project, status, currency, issued, due, amount, subtotal, tax, total, lines, pay, paidAt, sentAt, entryIds, posted, notes, schedule, contact }

  struct Line: Identifiable, Equatable {
    var id = UUID()
    var description = ""
    var detail = ""
    /* hours, written as the desk writes them ("1.50"); nil on a fixed line */
    var quantity: String?
    var rate: Double?
    var amount: Double = 0
  }

  var lineItems: [Line] {
    (lines.array ?? []).map { l in
      Line(description: l["description"]?.string ?? "", detail: l["detail"]?.string ?? "",
           quantity: l["quantity"]?.string, rate: l["rate"]?.double, amount: l["amount"]?.double ?? 0)
    }
  }

  static func linesJSON(_ items: [Line]) -> JSON {
    .array(items.map { l in
      var o: [String: JSON] = ["description": .string(l.description), "amount": .number(l.amount)]
      if !l.detail.isEmpty { o["detail"] = .string(l.detail) }
      if let q = l.quantity { o["quantity"] = .string(q) }
      if let r = l.rate { o["rate"] = .number(r) }
      return .object(o)
    })
  }
}

struct TrashRow: Codable, Identifiable, Equatable {
  var id: String
  var kind = "project"
  var payload: JSON = .object([:])
  var removedAt: Double = 0

  init(id: String, kind: String, payload: JSON, removedAt: Double) {
    self.id = id; self.kind = kind; self.payload = payload; self.removedAt = removedAt
  }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); kind = c.get(.kind, "project"); payload = c.get(.payload, JSON.object([:])); removedAt = c.get(.removedAt, 0)
  }

  enum CodingKeys: String, CodingKey { case id, kind, payload, removedAt }

  /* what the item holds, as the desk filed it: `rec` is the record itself */
  var rec: JSON { payload["rec"] ?? payload }
  var name: String { rec["name"]?.string ?? rec["id"]?.string ?? "Untitled" }
}

struct BusinessRow: Codable, Equatable {
  var name = ""
  var ownerName = ""
  var occupation = ""
  var contactName = ""
  var contactTitle = ""
  var address = ""
  var email = ""
  var phone = ""
  var accent = "#4F5CB2"
  var currency = "$"
  var currencyCode: String?
  var taxLabel = "VAT"
  var taxRate: Double = 0
  var payment = ""
  var footer = ""
  var timeZone = ""
  var invoicePrefix = "INV-"
  var invoiceNext: Double = 1
  var paymentTerms = "14 days"
  var website: String?
  var taxId: String?
  var regNumber: String?
  var brand: JSON?
  var payMethods: JSON?

  init() {}

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    name = c.get(.name, ""); ownerName = c.get(.ownerName, ""); occupation = c.get(.occupation, "")
    contactName = c.get(.contactName, ""); contactTitle = c.get(.contactTitle, "")
    address = c.get(.address, ""); email = c.get(.email, ""); phone = c.get(.phone, "")
    accent = c.get(.accent, "#4F5CB2"); currency = c.get(.currency, "$"); currencyCode = present(c.opt(.currencyCode))
    taxLabel = c.get(.taxLabel, "VAT"); taxRate = c.get(.taxRate, 0); payment = c.get(.payment, ""); footer = c.get(.footer, "")
    timeZone = c.get(.timeZone, ""); invoicePrefix = c.get(.invoicePrefix, "INV-"); invoiceNext = max(1, c.get(.invoiceNext, 1))
    paymentTerms = c.get(.paymentTerms, "14 days"); website = present(c.opt(.website)); taxId = present(c.opt(.taxId))
    regNumber = present(c.opt(.regNumber))
    let b: JSON? = c.opt(.brand); brand = (b?.isNull ?? true) ? nil : b
    let p: JSON? = c.opt(.payMethods); payMethods = (p?.isNull ?? true) ? nil : p
  }

  enum CodingKeys: String, CodingKey {
    case name, ownerName, occupation, contactName, contactTitle, address, email, phone, accent, currency, currencyCode,
         taxLabel, taxRate, payment, footer, timeZone, invoicePrefix, invoiceNext, paymentTerms, website, taxId, regNumber,
         brand, payMethods
  }

  var code: String { currencyCode ?? "USD" }
}

/* The company a load was for, and its people. */
struct SpaceInfo: Decodable, Equatable {
  var id = ""
  var name = ""
  var mark: String?
  var role = "member"
  var active = true

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); name = c.get(.name, "Company"); mark = c.opt(.mark); role = c.get(.role, "member"); active = c.get(.active, true)
  }
  enum CodingKeys: String, CodingKey { case id, name, mark, role, active }

  var canEdit: Bool { role == "owner" || role == "admin" }
}

struct Person: Decodable, Identifiable, Equatable {
  var id = ""
  var name = ""
  var avatar: String?
  var avatarPhoto: String?
  var role = "member"
  var title = ""
  var email = ""
  var phone = ""

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); name = c.get(.name, ""); avatar = c.opt(.avatar); avatarPhoto = c.opt(.avatarPhoto)
    role = c.get(.role, "member"); title = c.get(.title, ""); email = c.get(.email, ""); phone = c.get(.phone, "")
  }
  enum CodingKeys: String, CodingKey { case id, name, avatar, avatarPhoto, role, title, email, phone }
}

/* A recurring project's schedule, as desk:load reports it (convex/recurring.ts). */
struct ScheduleInfo: Decodable, Equatable {
  var projectId = ""
  var every = "month"
  var days: Double?
  var amount: Double = 0
  var start = ""
  var paused = false
  var done = false
  var next: String?
  var made: Double = 0
  var missed: [String] = []
  var line = ""
  var terms: Double?
  /* when it ends: after so many invoices, or by a date (nil: never) */
  var endAfter: Double?
  var endOn: String?

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    projectId = c.get(.projectId, c.get(.project, "")); every = c.get(.every, "month"); days = c.opt(.days)
    amount = c.get(.amount, 0); start = c.get(.start, ""); paused = c.get(.paused, false); done = c.get(.done, false)
    next = c.opt(.next); made = c.get(.made, 0); line = c.get(.line, ""); terms = c.opt(.terms)
    endAfter = c.opt(.endAfter); endOn = present(c.opt(.endOn))
    if let list: [String] = c.opt(.missed) { missed = list } else if let n: Double = c.opt(.missed) { missed = Array(repeating: "", count: Int(n)) }
  }
  enum CodingKeys: String, CodingKey { case projectId, project, every, days, amount, start, paused, done, next, made, missed, line, terms, endAfter, endOn }
}

/* Everything desk:load answers with, for one space. */
struct DeskLoad: Decodable {
  var clients: [ClientRow] = []
  var projects: [ProjectRow] = []
  var entries: [EntryRow] = []
  var invoices: [InvoiceRow] = []
  var trash: [TrashRow] = []
  var business: BusinessRow?
  var team: SpaceInfo?
  var people: [Person] = []
  var schedules: [ScheduleInfo] = []
  var mailRecurring = true

  init() {}

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    clients = c.get(.clients, []); projects = c.get(.projects, []); entries = c.get(.entries, [])
    invoices = c.get(.invoices, []); trash = c.get(.trash, []); business = c.opt(.business); team = c.opt(.team)
    people = c.get(.people, []); schedules = c.get(.schedules, [])
    if let prefs: [String: JSON] = c.opt(.prefs) { mailRecurring = prefs["mailRecurring"]?.bool ?? true }
  }
  enum CodingKeys: String, CodingKey { case clients, projects, entries, invoices, trash, business, team, people, schedules, prefs }
}
