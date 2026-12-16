import SwiftUI

/* The desk's records on the phone: projects, clients, entries, invoices, the
 * trash and the business, for the space the phone is in, read from desk:load
 * and written back through desk:save, exactly as the desk itself does
 * (public/app/involets-backend.js). The timer stays where it was — the
 * Client and its /api endpoints, shared with the widget and the Live
 * Activity — and this is everything else.
 *
 * THE SYNC IS THE DESK'S. `shadow` is what the server holds, as the phone
 * last saw it, each row as the bytes a save would send. A save sends the
 * rows that differ and the ids the server has that the phone no longer does;
 * a row the server has that the phone never saw is left alone. An answer
 * that arrives while something is waiting to go up is not applied over it.
 *
 * AND SO ARE THE GUARDS. A save that would remove every row of a table (3 or
 * more) is never sent — the server's copy is put back instead — and the
 * server refuses (mass-delete) removals no trash item covers. Every delete
 * here files a trash item first, as the desk does, so a delete is always
 * covered and always undoable. */
@Observable
final class DeskStore {

  private(set) var clients: [ClientRow] = []
  private(set) var projects: [ProjectRow] = []
  private(set) var entries: [EntryRow] = []
  private(set) var invoices: [InvoiceRow] = []
  private(set) var trash: [TrashRow] = []
  private(set) var business = BusinessRow()
  private(set) var team: SpaceInfo?
  private(set) var people: [Person] = []
  private(set) var schedules: [ScheduleInfo] = []
  private(set) var mailRecurring = true
  /* the desk's own state (desk:state): deleted and archived projects, the
     personal space's payment methods and brand */
  private(set) var state: JSON = .object([:])
  private(set) var me: Me?
  private(set) var companies: Companies?
  private(set) var loaded = false
  var trouble: String?
  private(set) var syncing = false

  private var shadow: [String: [String: Data]] = [:]
  private var shadowBusiness: Data?
  private var dirty = false
  private var saveTask: Task<Void, Never>?
  private var loadedSpace: String?

  var space: String { Vault.space }
  var inCompany: Bool { !space.isEmpty }
  /* a member reads a company's settings; its owner and admins change them */
  var canEditBusiness: Bool { !inCompany || (team?.canEdit ?? false) }
  var readOnly: Bool { inCompany && team?.active == false }

  // MARK: - reading

  /* Everything, for the space the phone is in. */
  func load(force: Bool = false) async {
    let want = space
    if want != loadedSpace { dirty = false; shadow = [:]; shadowBusiness = nil }
    let args: [String: Any] = want.isEmpty ? [:] : ["team": want]
    do {
      let value = try await call("query", "desk:load", args)
      guard want == space else { return }
      guard let d = Wire.decode(DeskLoad.self, from: value) else { return }
      /* something waiting to go up: its own save answers for it */
      if !force, dirty || saveTask != nil { return }
      apply(d)
      loadedSpace = want
      loaded = true
    } catch let e as APIError where !want.isEmpty && e.status != nil && e.status != 401 && e.code != "stepup" {
      /* a company this person has left: back to their own space */
      Vault.space = ""
      await load(force: true)
    } catch {
      if !loaded { trouble = (error as? APIError)?.message }
    }
  }

  private func apply(_ d: DeskLoad) {
    clients = d.clients
    projects = d.projects
    entries = d.entries
    invoices = d.invoices
    trash = d.trash
    business = d.business ?? BusinessRow()
    team = d.team
    people = d.people
    schedules = d.schedules
    mailRecurring = d.mailRecurring
    shadow = [
      "clients": DeskSync.shadow(d.clients), "projects": DeskSync.shadow(d.projects),
      "entries": DeskSync.shadow(d.entries), "invoices": DeskSync.shadow(d.invoices), "trash": DeskSync.shadow(d.trash),
    ]
    shadowBusiness = d.business.map { Wire.fingerprint($0) }
  }

  /* Who is signed in, their companies, and the desk's own state. */
  func loadAccount() async {
    if let m = Wire.decode(Me.self, from: try? await call("query", "users:me")) { me = m }
    if let t = Wire.decode(Companies.self, from: try? await call("query", "teams:mine")) { companies = t }
    if let o = (try? await call("query", "desk:state")) as? [String: Any] {
      let desk = (o["desk"] as? [String: Any])?["state"]
      state = JSON(any: desk ?? [String: Any]())
      if case .null = state { state = .object([:]) }
      adoptWallpaper()
    }
  }

  func refresh() async {
    await loadAccount()
    await load()
  }

  func reset() {
    clients = []; projects = []; entries = []; invoices = []; trash = []
    business = BusinessRow(); team = nil; people = []; schedules = []
    state = .object([:]); me = nil; companies = nil; loaded = false
    shadow = [:]; shadowBusiness = nil; dirty = false; loadedSpace = nil
  }

  // MARK: - writing

  /* Every edit ends here: the save goes up a moment later, so a run of
     edits (typing a name) is one request. */
  private func commit() {
    guard !readOnly else {
      trouble = "This company's plan has ended, so its space is read-only until its owner renews it."
      Task { await load(force: true) }
      return
    }
    dirty = true
    saveTask?.cancel()
    saveTask = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(450))
      guard !Task.isCancelled else { return }
      await self?.flush()
    }
  }

  private func diff<T: Encodable & Identifiable>(_ table: String, _ rows: [T]) -> SyncDiff where T.ID == String {
    DeskSync.diff(rows, against: shadow[table] ?? [:])
  }

  private func flush() async {
    saveTask = nil
    let c = diff("clients", clients), p = diff("projects", projects), e = diff("entries", entries)
    let i = diff("invoices", invoices), t = diff("trash", trash)
    /* a store that emptied by mistake never reaches the account */
    if c.emptying || p.emptying || e.emptying || i.emptying || t.emptying {
      dirty = false
      await load(force: true)
      return
    }
    let bizPrint = Wire.fingerprint(business)
    let bizChanged = loaded && bizPrint != shadowBusiness
    var upsert: [String: Any] = [:], remove: [String: Any] = [:]
    for (name, d) in [("clients", c.up), ("projects", p.up), ("entries", e.up), ("invoices", i.up), ("trash", t.up)] where !d.isEmpty { upsert[name] = d }
    for (name, d) in [("clients", c.rm), ("projects", p.rm), ("entries", e.rm), ("invoices", i.rm), ("trash", t.rm)] where !d.isEmpty { remove[name] = d }
    guard !upsert.isEmpty || !remove.isEmpty || bizChanged else { dirty = false; return }
    var args: [String: Any] = ["upsert": upsert, "remove": remove]
    if bizChanged { args["business"] = Wire.object(business) }
    if !space.isEmpty { args["team"] = space }
    syncing = true
    defer { syncing = false }
    do {
      _ = try await call("mutation", "desk:save", args)
      for (name, d) in [("clients", c), ("projects", p), ("entries", e), ("invoices", i), ("trash", t)] {
        shadow[name] = DeskSync.settle(shadow[name] ?? [:], with: d)
      }
      if bizChanged { shadowBusiness = bizPrint }
      if saveTask == nil { dirty = false }
      await load()
    } catch let err as APIError where err.status != nil {
      /* refused: the account's copy is the record */
      trouble = err.message
      dirty = false
      await load(force: true)
    } catch {
      trouble = "Saved on this phone. We'll sync it when you're back online."
      try? await Task.sleep(for: .seconds(8))
      if dirty, saveTask == nil { await flush() }
    }
  }

  /* The business details (Settings → Company, Invoicing, Payment): the
     space's own row, saved with the records. A member of a company reads
     them; desk:save keeps only invoiceNext from a member. */
  func saveBusiness(_ b: BusinessRow) {
    guard canEditBusiness, b != business else { return }
    business = b
    commit()
  }

  /* The email when a recurring draft is made (IVDB.recurring.setMail). */
  func setMailRecurring(_ on: Bool) {
    mailRecurring = on
    Task {
      do { _ = try await call("mutation", "recurring:setMail", ["on": on]) }
      catch { trouble = (error as? APIError)?.message ?? "We couldn't save that. Try again."; mailRecurring = !on }
    }
  }

  /* An account function outside the records (users:update, sessions:*,
     account:*), answered as plain JSON. */
  func account(_ kind: String, _ path: String, _ args: [String: Any] = [:]) async throws -> Any? {
    try await call(kind, path, args)
  }

  /* The desk's own state, one key at a time: read the newest, change only
     what was asked, write it back — so a phone that touched the deleted
     projects cannot erase the payment methods a desk just saved. */
  func patchState(_ change: @escaping (inout JSON) -> Void, then done: ((Bool) -> Void)? = nil) {
    change(&state)
    Task {
      /* not read, not written: a state built from nothing would replace
         everything the desk keeps there */
      guard let o = (try? await call("query", "desk:state")) as? [String: Any] else {
        trouble = "We couldn't save that. Try again."
        done?(false)
        return
      }
      var theirs: JSON = .object([:])
      if let desk = (o["desk"] as? [String: Any])?["state"] {
        theirs = JSON(any: desk)
        if case .null = theirs { theirs = .object([:]) }
      }
      /* nothing saved yet: the desk's own empty state (involets-backend.js,
         pullDeskState), never one key alone */
      if case .object(let held) = theirs, held.isEmpty {
        theirs = .object(["payMethods": .array([]), "brand": .object([:]), "installed": .array([])])
      }
      change(&theirs)
      if let id = me?.id { theirs["__account"] = .string(id) }
      do {
        _ = try await call("mutation", "desk:saveState", ["desk": theirs.any])
        state = theirs
        done?(true)
      } catch {
        trouble = "We couldn't save that. Try again."
        done?(false)
      }
    }
  }

  /* The account's functions, through the Client. Arguments go across as
     JSON bytes and the answer comes back the same way (Client.call), so
     nothing that is not Sendable leaves this model. */
  private func call(_ kind: String, _ path: String, _ args: [String: Any] = [:]) async throws -> Any? {
    let body = try JSONSerialization.data(withJSONObject: args)
    let data = try await Client.shared.call(kind, path, json: body)
    return try JSONSerialization.jsonObject(with: data, options: .fragmentsAllowed)
  }

  // MARK: - ids and lookups

  static func trashID() -> String { "t\(Int(Date().timeIntervalSince1970 * 1000))-\(Int.random(in: 1...9999))" }

  static func uid(_ prefix: String) -> String {
    let t = String(Int(Date().timeIntervalSince1970 * 1000), radix: 36)
    let r = String(Int.random(in: 0..<46656), radix: 36)
    return prefix + t + String(repeating: "0", count: max(0, 3 - r.count)) + r
  }

  func client(_ id: String?) -> ClientRow? { id.flatMap { id in clients.first { $0.id == id } } }
  func project(_ id: String?) -> ProjectRow? { id.flatMap { id in projects.first { $0.id == id } } }
  func invoice(_ id: String?) -> InvoiceRow? { id.flatMap { id in invoices.first { $0.id == id } } }
  func person(_ id: String?) -> Person? { id.flatMap { id in people.first { $0.id == id } } }
  func clientName(_ id: String?) -> String { client(id)?.name ?? "" }

  // MARK: - the desk's state, read

  private var projectState: JSON { state["projectState"] ?? .object([:]) }
  var deletedIDs: Set<String> { Set((projectState["deleted"]?.array ?? []).compactMap(\.string)) }
  var archivedIDs: Set<String> { Set((projectState["archived"]?.array ?? []).compactMap(\.string)) }

  /* Projects that are not in the trash. */
  var liveProjects: [ProjectRow] {
    let gone = deletedIDs
    return projects.filter { !gone.contains($0.id) }
  }
  func isArchived(_ p: ProjectRow) -> Bool { p.archived || archivedIDs.contains(p.id) || (client(p.clientId)?.isArchived ?? false) }
  var activeProjects: [ProjectRow] { liveProjects.filter { !isArchived($0) } }
  var trackableProjects: [ProjectRow] { activeProjects.filter(\.tracksTime) }

  /* Entries and invoices of projects in the trash are out of every figure,
     as on the desk, until they are put back. */
  var liveEntries: [EntryRow] {
    let gone = deletedIDs
    return entries.filter { e in e.projectId.map { !gone.contains($0) } ?? true }
  }
  var liveInvoices: [InvoiceRow] {
    let gone = deletedIDs
    return invoices.filter { i in i.projectId.map { !gone.contains($0) } ?? true }
  }
  var activeClients: [ClientRow] { clients.filter { !$0.isArchived } }

  // MARK: - figures (data.9.js, the same rules)

  func trackedMinutes(_ p: ProjectRow) -> Double {
    p.historyMinutes + entries.filter { $0.projectId == p.id }.reduce(0) { $0 + $1.minutes }
  }
  func unbilledMinutes(_ p: ProjectRow) -> Double {
    guard p.model == "hourly" else { return 0 }
    return max(0, trackedMinutes(p) - p.billedMinutes)
  }
  func unbilledValue(_ p: ProjectRow) -> Double {
    if p.model == "hourly" { return unbilledMinutes(p) / 60 * p.rate }
    if p.model == "recurring" { return 0 }
    return max(0, p.price - p.billed)
  }
  func billedValue(_ p: ProjectRow) -> Double {
    if p.model == "hourly" { return min(p.billedMinutes, trackedMinutes(p)) / 60 * p.rate }
    if p.model == "recurring" { return recurringBilled(p) }
    return p.billed
  }
  func recurringBilled(_ p: ProjectRow) -> Double {
    liveInvoices.filter { $0.schedule?.project == p.id || ($0.projectId == p.id) }.reduce(0) { $0 + $1.subtotal }
  }

  enum Billing { case unbilled, partial, billed, recurring
    var label: String {
      switch self {
      case .unbilled: return "Unbilled"
      case .partial: return "Partially billed"
      case .billed: return "Billed"
      case .recurring: return "Recurring"
      }
    }
  }
  func billing(_ p: ProjectRow) -> Billing {
    if p.model == "recurring" { return .recurring }
    let billed = p.model == "hourly" ? p.billedMinutes / 60 * p.rate : p.billed
    if billed <= 0 { return .unbilled }
    if unbilledValue(p) <= 0 { return .billed }
    return .partial
  }

  var unbilledTotal: Double { activeProjects.reduce(0) { $0 + unbilledValue($1) } }
  var unbilledProjects: Int { activeProjects.filter { unbilledValue($0) > 0 }.count }

  /* What an invoice's status reads as today: a sent one past its due date is
     overdue, whether or not a desk has written that down yet. */
  func status(_ i: InvoiceRow) -> String {
    guard i.status == "sent" || i.status == "overdue" else { return i.status }
    guard let due = i.due, let d = Clock.date(due), let today = Clock.date(Clock.localDay) else { return i.status }
    return d < today ? "overdue" : "sent"
  }
  func daysOverdue(_ i: InvoiceRow) -> Int {
    guard status(i) == "overdue", let due = i.due, let d = Clock.date(due), let today = Clock.date(Clock.localDay) else { return 0 }
    return Int((today.timeIntervalSince(d) / 86400).rounded())
  }
  func invoiceArchived(_ i: InvoiceRow) -> Bool { client(i.clientId)?.isArchived ?? false }
  var openInvoices: [InvoiceRow] { liveInvoices.filter { !invoiceArchived($0) } }
  var outstanding: Double { openInvoices.filter { ["sent", "overdue"].contains(status($0)) }.reduce(0) { $0 + $1.total } }
  var overdue: [InvoiceRow] { openInvoices.filter { status($0) == "overdue" } }
  var waitingDrafts: [InvoiceRow] { openInvoices.filter { $0.status == "draft" && $0.schedule != nil } }

  func minutesOn(_ day: String) -> Int { liveEntries.filter { $0.date == day }.reduce(0) { $0 + $1.mins } }

  /* the invoice's sum, in its own currency */
  func money(_ amount: Double, _ code: String? = nil) -> String { Money.text(amount, code ?? business.code) }

  // MARK: - clients

  @discardableResult
  func saveClient(_ c: ClientRow) -> ClientRow {
    var row = c
    row.logo = present(row.logo); row.phone = present(row.phone); row.website = present(row.website); row.currency = present(row.currency)
    if row.archived == false { row.archived = nil }
    if let at = clients.firstIndex(where: { $0.id == row.id }) { clients[at] = row } else { clients.append(row) }
    commit()
    return row
  }

  func newClient() -> ClientRow { ClientRow(id: Self.uid("c")) }

  func setClientArchived(_ id: String, _ on: Bool) {
    guard let at = clients.firstIndex(where: { $0.id == id }) else { return }
    clients[at].archived = on ? true : nil
    commit()
  }

  /* To the trash with its projects, as the desk does (deleteClient). */
  func deleteClient(_ c: ClientRow) {
    let own = liveProjects.filter { $0.clientId == c.id }.map(\.id)
    var payload: [String: JSON] = ["rec": Wire.json(c)]
    payload["projects"] = .array(own.map { .string($0) })
    trash.insert(TrashRow(id: Self.trashID(), kind: "client", payload: .object(payload), removedAt: Date().timeIntervalSince1970 * 1000), at: 0)
    clients.removeAll { $0.id == c.id }
    if !own.isEmpty { addDeleted(own) }
    commit()
  }

  // MARK: - projects

  func newProject(client: String? = nil) -> ProjectRow {
    var p = ProjectRow(id: Self.uid("p"))
    p.clientId = client
    p.tint = Tint.all.randomElement()?.id ?? "sky"
    if inCompany { p.owner = me?.id }
    return p
  }

  @discardableResult
  func saveProject(_ p: ProjectRow) -> ProjectRow {
    var row = p
    row.clientId = present(row.clientId)
    row.owner = present(row.owner)
    if row.name.trimmingCharacters(in: .whitespaces).isEmpty { row.name = "Untitled project" }
    if let at = projects.firstIndex(where: { $0.id == row.id }) { projects[at] = row } else { projects.append(row) }
    commit()
    return row
  }

  func setArchived(_ p: ProjectRow, _ on: Bool) {
    if let at = projects.firstIndex(where: { $0.id == p.id }) { projects[at].archived = on }
    commit()
    patchState { s in
      var ps = s["projectState"] ?? .object(["archived": .array([]), "deleted": .array([])])
      var list = (ps["archived"]?.array ?? []).compactMap(\.string).filter { $0 != p.id }
      if on { list.append(p.id) }
      ps["archived"] = .array(list.map { .string($0) })
      if ps["deleted"] == nil { ps["deleted"] = .array([]) }
      s["projectState"] = ps
    }
  }

  private func addDeleted(_ ids: [String]) {
    patchState { s in
      var ps = s["projectState"] ?? .object(["archived": .array([]), "deleted": .array([])])
      var del = (ps["deleted"]?.array ?? []).compactMap(\.string)
      for id in ids where !del.contains(id) { del.append(id) }
      ps["deleted"] = .array(del.map { .string($0) })
      ps["archived"] = .array((ps["archived"]?.array ?? []).filter { !ids.contains($0.string ?? "") })
      s["projectState"] = ps
    }
  }

  private func removeDeleted(_ ids: [String]) {
    patchState { s in
      var ps = s["projectState"] ?? .object(["archived": .array([]), "deleted": .array([])])
      ps["deleted"] = .array((ps["deleted"]?.array ?? []).filter { !ids.contains($0.string ?? "") })
      if ps["archived"] == nil { ps["archived"] = .array([]) }
      s["projectState"] = ps
    }
  }

  /* To the trash: the project stays on the account, listed as deleted, so it
     leaves every figure until it is put back. A desk carries its time and
     invoices into the item the next time it opens; here they are simply left
     out while the project is in the trash. */
  func deleteProject(_ p: ProjectRow) {
    let rec: JSON = .object(["id": .string(p.id), "name": .string(p.name), "client": .string(clientName(p.clientId))])
    trash.insert(TrashRow(id: Self.trashID(), kind: "project", payload: .object(["rec": rec]), removedAt: Date().timeIntervalSince1970 * 1000), at: 0)
    addDeleted([p.id])
    commit()
  }

  // MARK: - the trash

  func restore(_ t: TrashRow) {
    trash.removeAll { $0.id == t.id }
    switch t.kind {
    case "invoice":
      if let inv = Self.invoiceFromDesk(t.rec), !invoices.contains(where: { $0.id == inv.id }) { invoices.insert(inv, at: 0) }
    case "client":
      if let c = Wire.decode(ClientRow.self, from: t.rec.any), !clients.contains(where: { $0.id == c.id }) { clients.append(c) }
      let ids = (t.payload["projects"]?.array ?? []).compactMap(\.string)
      putBack(t)
      removeDeleted(ids)
    case "project":
      putBack(t)
      if let id = t.rec["id"]?.string { removeDeleted([id]) }
    default: break
    }
    commit()
  }

  /* What a desk carried into the item (its entries and invoices, in the
     desk's own shape) goes back on the account. */
  private func putBack(_ t: TrashRow) {
    for e in t.payload["entries"]?.array ?? [] {
      if let row = Self.entryFromDesk(e), !entries.contains(where: { $0.id == row.id }) { entries.append(row) }
    }
    for i in t.payload["invoices"]?.array ?? [] {
      if let row = Self.invoiceFromDesk(i), !invoices.contains(where: { $0.id == row.id }) { invoices.insert(row, at: 0) }
    }
  }

  /* Gone for good: the item, and for a project its record and its time. */
  func purge(_ t: TrashRow) {
    var gone: [String] = []
    if t.kind == "project", let id = t.rec["id"]?.string { gone = [id] }
    if t.kind == "client" { gone = (t.payload["projects"]?.array ?? []).compactMap(\.string) }
    for id in gone {
      projects.removeAll { $0.id == id }
      entries.removeAll { $0.projectId == id }
      trash.removeAll { $0.kind == "project" && $0.rec["id"]?.string == id }
    }
    trash.removeAll { $0.id == t.id }
    if !gone.isEmpty {
      for id in gone where schedules.contains(where: { $0.projectId == id }) {
        Task { _ = try? await call("mutation", "recurring:remove", spaceArgs(["project": id])) }
      }
      removeDeleted(gone)
    }
    commit()
  }

  func emptyTrash() {
    for t in trash { purge(t) }
  }

  // MARK: - invoices

  /* "14 days", "30 days", "On receipt": the leading number, else nothing. */
  static func days(fromTerms terms: String) -> Int {
    let digits = terms.prefix { !$0.isNumber }.count
    let rest = terms.dropFirst(digits).prefix { $0.isNumber }
    return Int(rest) ?? 0
  }

  /* The next number, as IVINV does it: whichever is higher, Settings' next or
     one past the highest already used, kept at the width last used. */
  func nextNumber() -> String {
    let prefix = business.invoicePrefix.isEmpty ? "INV-" : business.invoicePrefix
    var best = 0, width = 4
    for i in invoices where i.id.hasPrefix(prefix) {
      let tail = i.id.dropFirst(prefix.count)
      guard !tail.isEmpty, tail.allSatisfy(\.isNumber), let n = Int(tail) else { continue }
      width = max(width, tail.count); best = max(best, n)
    }
    let n = max(Int(business.invoiceNext), best + 1)
    let s = String(n)
    return prefix + String(repeating: "0", count: max(0, width - s.count)) + s
  }

  private func consume(_ number: String) {
    let prefix = business.invoicePrefix.isEmpty ? "INV-" : business.invoicePrefix
    let tail = number.dropFirst(prefix.count)
    guard number.hasPrefix(prefix), !tail.isEmpty, tail.allSatisfy(\.isNumber), let n = Int(tail) else { return }
    if Double(n + 1) > business.invoiceNext { business.invoiceNext = Double(n + 1) }
  }

  /* The saved payment methods: a company's on its business, the personal
     space's in the desk's state. */
  var payMethods: [JSON] {
    if inCompany { return business.payMethods?.array ?? [] }
    return state["payMethods"]?.array ?? []
  }

  /* The invoice branding (BRAND_DEFAULT on the desk): a company's on its
     business, the personal space's in the desk's state. */
  static let brandDefault: JSON = .object([
    "mode": .string("default"), "logo": .string("none"), "logoName": .string(""), "primary": .string("#4F5CB2"),
    "accent": .string("#3B6E96"), "background": .string("#FAF7F1"), "heading": .string("Recoleta"), "body": .string("Public Sans"),
  ])

  var brand: JSON {
    let b = inCompany ? business.brand : state["brand"]
    guard let b = b, let o = b.object, !o.isEmpty else { return Self.brandDefault }
    return b
  }

  struct NewInvoice {
    var project: ProjectRow
    var number: String
    var issued: String
    var due: String
    var entryIDs: [String]
    var amount: Double
    var detail = true
    var tax = true
    var notes = ""
    var contact: InvoiceContact?
    var currency: String
  }

  func unbilledEntries(_ p: ProjectRow) -> [EntryRow] {
    liveEntries.filter { $0.projectId == p.id && $0.billable && !$0.billed && !$0.running }
      .sorted { $0.date < $1.date }
  }

  /* The lines and the sums for a new invoice, as CreateInvoiceScreen makes
     them: a line per entry (or one line for all of them), or a part payment
     on a fixed price. */
  func draft(_ spec: NewInvoice) -> (lines: [InvoiceRow.Line], subtotal: Double, tax: Double, total: Double) {
    let p = spec.project
    var lines: [InvoiceRow.Line] = []
    var subtotal = 0.0
    if p.model == "hourly" {
      let chosen = unbilledEntries(p).filter { spec.entryIDs.contains($0.id) }
      let minutes = chosen.reduce(0) { $0 + $1.minutes }
      subtotal = minutes / 60 * p.rate
      if spec.detail {
        lines = chosen.map { e in
          InvoiceRow.Line(description: e.description.isEmpty ? p.name : e.description, detail: Clock.short(e.date),
                          quantity: String(format: "%.2f", e.minutes / 60), rate: p.rate, amount: e.minutes / 60 * p.rate)
        }
      } else if !chosen.isEmpty {
        lines = [InvoiceRow.Line(description: p.name, detail: "\(chosen.count) \(chosen.count == 1 ? "entry" : "entries")",
                                 quantity: String(format: "%.2f", minutes / 60), rate: p.rate, amount: subtotal)]
      }
    } else {
      subtotal = spec.amount
      lines = [InvoiceRow.Line(description: p.name + ": part payment",
                               detail: "Fixed-price project · " + business.currency + Money.plain(p.price) + " total", amount: spec.amount)]
    }
    let tax = spec.tax ? subtotal * business.taxRate / 100 : 0
    return (lines, subtotal, tax, subtotal + tax)
  }

  /* IV.addInvoice: the invoice, the time it bills marked billed, and what it
     took off the project written down so rolling it back puts back exactly
     that. */
  @discardableResult
  func createInvoice(_ spec: NewInvoice) -> InvoiceRow {
    let p = spec.project
    let sums = draft(spec)
    var inv = InvoiceRow(id: spec.number)
    inv.clientId = p.clientId
    inv.projectId = p.id
    inv.project = p.name
    inv.status = "draft"
    inv.currency = spec.currency
    inv.issued = spec.issued
    inv.due = spec.due
    inv.lines = InvoiceRow.linesJSON(sums.lines)
    inv.subtotal = sums.subtotal
    inv.tax = sums.tax
    inv.total = sums.total
    inv.pay = .array(payMethods.map { m in var o = m; o["save"] = nil; return o })
    inv.entryIds = p.model == "hourly" ? spec.entryIDs : []
    inv.notes = present(spec.notes)
    if inCompany { inv.contact = spec.contact }
    var minutes = 0.0
    for id in inv.entryIds {
      if let at = entries.firstIndex(where: { $0.id == id }) { entries[at].billed = true; minutes += entries[at].minutes }
    }
    if let at = projects.firstIndex(where: { $0.id == p.id }) {
      if p.model == "hourly" { projects[at].billedMinutes += minutes } else { projects[at].billed += sums.subtotal }
    }
    inv.posted = .object(["minutes": .number(minutes), "amount": .number(sums.subtotal)])
    invoices.insert(inv, at: 0)
    consume(spec.number)
    commit()
    return inv
  }

  func saveInvoice(_ inv: InvoiceRow) {
    guard let at = invoices.firstIndex(where: { $0.id == inv.id }) else { return }
    invoices[at] = inv
    commit()
  }

  /* A draft's lines changed by hand: the sums follow. */
  func setLines(_ id: String, _ lines: [InvoiceRow.Line], taxed: Bool? = nil) {
    guard let at = invoices.firstIndex(where: { $0.id == id }) else { return }
    let subtotal = lines.reduce(0) { $0 + $1.amount }
    let wasTaxed = invoices[at].tax > 0 || (invoices[at].subtotal == 0 && business.taxRate > 0)
    let tax = (taxed ?? wasTaxed) ? subtotal * business.taxRate / 100 : 0
    invoices[at].lines = InvoiceRow.linesJSON(lines)
    invoices[at].subtotal = subtotal
    invoices[at].tax = tax
    invoices[at].total = subtotal + tax
    commit()
  }

  func markSent(_ id: String) {
    guard let at = invoices.firstIndex(where: { $0.id == id }), invoices[at].status == "draft" else { return }
    invoices[at].status = "sent"
    invoices[at].sentAt = Date().timeIntervalSince1970 * 1000
    commit()
  }

  func unmarkSent(_ id: String) {
    guard let at = invoices.firstIndex(where: { $0.id == id }), ["sent", "overdue"].contains(invoices[at].status) else { return }
    invoices[at].status = "draft"
    invoices[at].sentAt = nil
    commit()
  }

  func markPaid(_ id: String) {
    guard let at = invoices.firstIndex(where: { $0.id == id }) else { return }
    invoices[at].status = "paid"
    invoices[at].paidAt = Date().timeIntervalSince1970 * 1000
    commit()
  }

  func unmarkPaid(_ id: String) {
    guard let at = invoices.firstIndex(where: { $0.id == id }), invoices[at].status == "paid" else { return }
    invoices[at].status = invoices[at].sentAt != nil ? "sent" : "draft"
    invoices[at].paidAt = nil
    commit()
  }

  /* The document goes; the books stay as they are. */
  func deleteInvoice(_ id: String) {
    guard let inv = invoice(id) else { return }
    trash.insert(TrashRow(id: Self.trashID(), kind: "invoice",
                          payload: .object(["rec": Self.invoiceToDesk(inv, client: clientName(inv.clientId))]),
                          removedAt: Date().timeIntervalSince1970 * 1000), at: 0)
    invoices.removeAll { $0.id == id }
    commit()
  }

  /* IV.rollbackInvoice: the work goes back to unbilled and the project gets
     its value back, and the invoice goes to the trash. */
  func rollback(_ id: String) {
    guard let inv = invoice(id) else { return }
    var named = 0
    for eid in inv.entryIds {
      if let at = entries.firstIndex(where: { $0.id == eid }), entries[at].billed { entries[at].billed = false; named += 1 }
    }
    var minutes = 0.0, amount = 0.0
    if let posted = inv.posted {
      minutes = posted["minutes"]?.double ?? 0
      amount = posted["amount"]?.double ?? 0
    } else {
      for l in inv.lineItems { if let q = l.quantity, let h = Double(q) { minutes += (h * 60).rounded() } }
      amount = inv.subtotal
    }
    if let at = projects.firstIndex(where: { $0.id == inv.projectId }) ?? projects.firstIndex(where: { $0.name == inv.project }), minutes > 0 || amount > 0 {
      let p = projects[at]
      if p.model == "hourly" { projects[at].billedMinutes = max(0, p.billedMinutes - minutes) } else { projects[at].billed = max(0, p.billed - amount) }
      if named == 0, p.model == "hourly" {
        var left = minutes
        for at in entries.indices.sorted(by: { entries[$0].date > entries[$1].date }) where entries[at].projectId == p.id && entries[at].billed && left > 0 {
          entries[at].billed = false
          left -= entries[at].minutes
        }
      }
    }
    trash.insert(TrashRow(id: Self.trashID(), kind: "invoice",
                          payload: .object(["rec": Self.invoiceToDesk(inv, client: clientName(inv.clientId)), "rolledBack": .bool(true)]),
                          removedAt: Date().timeIntervalSince1970 * 1000), at: 0)
    invoices.removeAll { $0.id == id }
    commit()
  }

  // MARK: - entries (marks only; the timer and time itself go through Client)

  func setBillable(_ id: String, _ on: Bool) {
    guard let at = entries.firstIndex(where: { $0.id == id }) else { return }
    entries[at].billable = on
    commit()
  }

  // MARK: - spaces

  /* One of the account's own mutations outside the sync (a recurring
     schedule's), in this space; then a fresh load. The error to show, or nil. */
  @discardableResult
  func mutate(_ path: String, _ args: [String: Any]) async -> String? {
    var failed: String?
    do { _ = try await call("mutation", path, spaceArgs(args)) }
    catch { failed = (error as? APIError)?.message ?? "That didn't work. Try again." }
    await load(force: true)
    return failed
  }

  func spaceArgs(_ extra: [String: Any] = [:]) -> [String: Any] {
    var a = extra
    if !space.isEmpty { a["team"] = space }
    return a
  }

  // MARK: - the desk's own shapes, for the trash

  /* An invoice as the desk holds it (fromInvoice), which is what a trash
     item keeps, so a desk can put it back. */
  static func invoiceToDesk(_ i: InvoiceRow, client: String) -> JSON {
    var o: [String: JSON] = [
      "id": .string(i.id), "clientId": .string(i.clientId ?? ""), "project": .string(i.project), "status": .string(i.status),
      "currency": .string(i.currency), "amount": .number(i.amount), "subtotal": .number(i.subtotal), "tax": .number(i.tax),
      "total": .number(i.total), "lines": i.lines, "pay": i.pay, "projectId": .string(i.projectId ?? ""),
      "entryIds": .array(i.entryIds.map { .string($0) }), "client": .string(client),
    ]
    if let v = i.issued { o["issued"] = .string(v) }
    if let v = i.due { o["due"] = .string(v) }
    if let v = i.posted { o["posted"] = v }
    if let v = i.notes { o["notes"] = .string(v) }
    if let v = i.schedule { o["schedule"] = Wire.json(v) }
    if let v = i.contact { o["contact"] = Wire.json(v) }
    if let v = i.sentAt { o["sentAt"] = .string(Clock.isoInstant(v)) }
    if let v = i.paidAt { o["paidAt"] = .string(Clock.isoInstant(v)) }
    return .object(o)
  }

  /* And back (toInvoice). */
  static func invoiceFromDesk(_ j: JSON) -> InvoiceRow? {
    guard let id = j["id"]?.string, !id.isEmpty else { return nil }
    var i = InvoiceRow(id: id)
    i.clientId = present(j["clientId"]?.string); i.projectId = present(j["projectId"]?.string)
    i.project = j["project"]?.string ?? ""
    let st = j["status"]?.string ?? "draft"
    i.status = ["draft", "sent", "paid", "overdue", "void"].contains(st) ? st : "draft"
    i.currency = j["currency"]?.string ?? "USD"
    i.issued = j["issued"]?.string.flatMap { $0.count == 10 ? $0 : nil }
    i.due = j["due"]?.string.flatMap { $0.count == 10 ? $0 : nil }
    i.amount = j["amount"]?.double ?? 0; i.subtotal = j["subtotal"]?.double ?? 0
    i.tax = j["tax"]?.double ?? 0; i.total = j["total"]?.double ?? 0
    i.lines = j["lines"] ?? .array([]); i.pay = j["pay"] ?? .array([])
    i.entryIds = (j["entryIds"]?.array ?? []).compactMap(\.string)
    if let p = j["posted"], !p.isNull { i.posted = p }
    i.notes = present(j["notes"]?.string)
    if let s = j["schedule"], s["project"]?.string != nil { i.schedule = Wire.decode(InvoiceSchedule.self, from: s.any) }
    if let c = j["contact"], c["id"]?.string != nil { i.contact = Wire.decode(InvoiceContact.self, from: c.any) }
    i.sentAt = Clock.instantMillis(j["sentAt"])
    i.paidAt = Clock.instantMillis(j["paidAt"])
    return i
  }

  /* An entry as a desk filed it in a trash item (fromEntry), back to a row. */
  static func entryFromDesk(_ j: JSON) -> EntryRow? {
    guard let id = j["id"]?.string, !id.isEmpty else { return nil }
    var e = EntryRow(id: id)
    e.projectId = present(j["project"]?.string ?? j["projectId"]?.string)
    e.description = j["description"]?.string ?? ""
    e.day = j["day"]?.string ?? "today"
    let date = j["date"]?.string ?? j["entryDate"]?.string
    e.entryDate = (date?.count == 10) ? date : nil
    e.startTime = j["start"]?.string ?? j["startTime"]?.string ?? ""
    e.minutes = (j["minutes"]?.double ?? 0).rounded()
    e.billable = j["billable"]?.bool ?? true
    e.billed = j["billed"]?.bool ?? false
    e.running = false
    e.note = present(j["note"]?.string)
    e.share = j["share"]?.bool ?? false
    return e
  }
}

/* What users:me answers. */
struct Me: Decodable, Equatable {
  var id = ""
  var email = ""
  var name = ""
  var avatar: String?
  var avatarPhoto: String?
  var twofaOn = false
  var hasPassword = true
  var google = false
  var plan: JSON?
  var lastSpace: String?

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = c.get(.id, ""); email = c.get(.email, ""); name = c.get(.name, ""); avatar = c.opt(.avatar); avatarPhoto = c.opt(.avatarPhoto)
    twofaOn = c.get(.twofaOn, false); hasPassword = c.get(.hasPassword, true); google = c.get(.google, false)
    plan = c.opt(.plan); lastSpace = c.opt(.lastSpace)
  }
  enum CodingKeys: String, CodingKey { case id, email, name, avatar, avatarPhoto, twofaOn, hasPassword, google, plan, lastSpace }

  var first: String {
    if let w = name.split(separator: " ").first { return String(w) }
    if let u = email.split(separator: "@").first { return String(u) }
    return "there"
  }
}

/* What teams:mine answers: the companies, and invitations waiting. */
struct Companies: Decodable, Equatable {
  struct Company: Decodable, Identifiable, Equatable {
    var id = ""
    var name = ""
    var mark: String?
    var role = "member"
    var members = 1
    var owner = ""
    var active = true
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = c.get(.id, ""); name = c.get(.name, "Company"); mark = c.opt(.mark); role = c.get(.role, "member")
      members = Int(c.get(.members, 1.0)); owner = c.get(.owner, ""); active = c.get(.active, true)
    }
    enum CodingKeys: String, CodingKey { case id, name, mark, role, members, owner, active }
  }
  struct Invite: Decodable, Identifiable, Equatable {
    var id = ""
    var team = ""
    var by = ""
    init(from decoder: Decoder) throws {
      let c = try decoder.container(keyedBy: CodingKeys.self)
      id = c.get(.id, ""); team = c.get(.team, ""); by = c.get(.by, "")
    }
    enum CodingKeys: String, CodingKey { case id, team, by }
  }
  var teams: [Company] = []
  var invites: [Invite] = []
  var canCreate = false

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    teams = c.get(.teams, []); invites = c.get(.invites, []); canCreate = c.get(.canCreate, false)
  }
  enum CodingKeys: String, CodingKey { case teams, invites, canCreate }
}

extension Wire {
  static func json<T: Encodable>(_ value: T) -> JSON { JSON(any: object(value)) }
}

#if DEBUG
/* Sample records for the simulator, which has no account: the web app's own
   seed in spirit (data.9.js), small and dense. Debug builds only, opened by
   the IV_SAMPLE environment variable (SessionModel.startSample). */
extension DeskStore {
  func loadSample() {
    let today = Clock.localDay
    func day(_ back: Int) -> String {
      let d = Calendar.current.date(byAdding: .day, value: -back, to: Date())!
      return Clock.localFormatter.string(from: d)
    }
    func client(_ id: String, _ name: String, _ contact: String, _ email: String) -> ClientRow {
      var c = ClientRow(id: id); c.name = name; c.contact = contact; c.email = email; return c
    }
    func project(_ id: String, _ name: String, _ client: String, _ tint: String, _ model: String, rate: Double = 0, price: Double = 0) -> ProjectRow {
      var p = ProjectRow(id: id); p.name = name; p.clientId = client; p.tint = tint; p.model = model; p.rate = rate; p.price = price; return p
    }
    func entry(_ id: String, _ project: String, _ text: String, _ d: String, _ start: String, _ mins: Double, billed: Bool = false) -> EntryRow {
      var e = EntryRow(id: id); e.projectId = project; e.description = text; e.day = d; e.startTime = start; e.minutes = mins; e.billed = billed; return e
    }
    func invoice(_ id: String, _ client: String, _ project: String, _ name: String, _ status: String, issued: String, due: String, total: Double, paid: Bool = false) -> InvoiceRow {
      var i = InvoiceRow(id: id); i.clientId = client; i.projectId = project; i.project = name; i.status = status
      i.issued = issued; i.due = due; i.subtotal = total; i.total = total
      if paid { i.paidAt = Date().timeIntervalSince1970 * 1000 }
      return i
    }
    clients = [
      client("c1", "Northgate Studio", "Sam Reyes", "sam@northgate.co"),
      client("c2", "Lumen & Co", "Ava Chen", "ava@lumen.co"),
      client("c3", "Fieldwork", "Noah Patel", "noah@fieldwork.io"),
    ]
    projects = [
      project("p101", "Website Rewrite", "c1", "sky", "hourly", rate: 95),
      project("p102", "Brand Refresh", "c2", "butter", "fixed", price: 4800),
      project("p103", "App Prototype", "c3", "sage", "hourly", rate: 110),
      project("p104", "Retainer", "c2", "peach", "recurring", price: 1200),
    ]
    entries = [
      entry("e1", "p101", "Homepage layout", today, "09:00", 135),
      entry("e2", "p103", "Onboarding flow", today, "13:10", 70),
      entry("e3", "p101", "Design review", day(1), "10:00", 95),
      entry("e4", "p103", "Prototype polish", day(2), "11:30", 180),
      entry("e5", "p101", "CMS setup", day(3), "09:30", 240, billed: true),
    ]
    invoices = [
      invoice("INV-0142", "c1", "p101", "Website Rewrite", "sent", issued: day(40), due: day(10), total: 2280),
      invoice("INV-0143", "c2", "p102", "Brand Refresh", "paid", issued: day(20), due: day(6), total: 2400, paid: true),
      invoice("INV-0144", "c3", "p103", "App Prototype", "draft", issued: today, due: day(-14), total: 1650),
      invoice("INV-0145", "c2", "p104", "Retainer", "sent", issued: day(3), due: day(-11), total: 1200),
    ]
    /* a letterhead and lines, so an invoice's page has a document to draw */
    business.name = "Mira Studio"; business.contactName = "Mira Lindqvist"; business.contactTitle = "Designer"
    business.address = "8 Canal Street\nManchester M1 3HE"; business.email = "hello@mirastudio.co"; business.website = "mirastudio.co"
    business.footer = "Thank you for your business."
    business.payment = "Bank transfer to Mira Studio, sort code 20-00-00, account 12345678."
    clients[0].address = "14 Harbour Road\nBristol BS1 5TY"; clients[0].phone = "+44 117 496 0000"; clients[0].website = "northgate.co"
    func line(_ d: String, _ detail: String, _ h: Double, _ rate: Double) -> InvoiceRow.Line {
      InvoiceRow.Line(description: d, detail: detail, quantity: String(format: "%.2f", h), rate: rate, amount: h * rate)
    }
    invoices[0].lines = InvoiceRow.linesJSON([line("Homepage design", Clock.short(day(44)), 10, 95), line("Template build", Clock.short(day(42)), 14, 95)])
    invoices[0].notes = "Purchase order NG-2291. Thank you for the work together."
    invoices[2].lines = InvoiceRow.linesJSON([line("Onboarding flow", Clock.short(day(2)), 15, 110)])
    /* the Work screens' cases: a project with no client, an archived one, one
       in the trash (and an invoice), and the retainer's schedule */
    var loose = project("p105", "Logo Sketches", "", "lilac", "hourly", rate: 80)
    loose.clientId = nil
    var old = project("p106", "Old Site Audit", "c1", "cream", "fixed", price: 900)
    old.archived = true; old.billed = 900
    projects += [loose, old, project("p107", "Pitch Deck", "c3", "tomato", "hourly", rate: 90)]
    entries.append(entry("e6", "p105", "First sketches", day(1), "15:00", 50))
    state = .object(["projectState": .object(["archived": .array([.string("p106")]), "deleted": .array([.string("p107")])])])
    let now = Date().timeIntervalSince1970 * 1000
    trash = [
      TrashRow(id: "t1", kind: "project", payload: .object(["rec": .object(["id": .string("p107"), "name": .string("Pitch Deck"), "client": .string("Fieldwork")])]), removedAt: now - 3 * 3_600_000),
      TrashRow(id: "t2", kind: "invoice", payload: .object(["rec": .object(["id": .string("INV-0139"), "name": .string("INV-0139"), "client": .string("Lumen & Co"), "total": .number(640)])]), removedAt: now - 2 * 86_400_000),
    ]
    if let s = Wire.decode(ScheduleInfo.self, from: ["projectId": "p104", "every": "month", "amount": 1200.0, "start": day(70), "next": day(-20),
                                                       "made": 2.0, "missed": [day(40)], "line": "{project}, {month}"] as [String: Any]) {
      schedules = [s]
    }
    /* the account, its companies and an invitation, for Settings */
    me = Wire.decode(Me.self, from: ["id": "u1", "email": "mira@studio.com", "name": "Mira Holm", "avatar": "av-03",
                                     "twofaOn": true, "hasPassword": true, "google": false,
                                     "plan": ["plan": "personal", "canManageBilling": false] as [String: Any]] as [String: Any])
    companies = Wire.decode(Companies.self, from: [
      "teams": [["id": "t1", "name": "Northgate Studio", "role": "owner", "members": 4, "owner": "Mira Holm", "active": true] as [String: Any],
                ["id": "t2", "name": "Fieldwork Collective", "role": "member", "members": 7, "owner": "Noah Patel", "active": true] as [String: Any]],
      "invites": [["id": "inv1", "team": "Lumen & Co", "by": "Ava Chen", "at": Date().timeIntervalSince1970 * 1000 - 86_400_000] as [String: Any]],
      "canCreate": false,
    ] as [String: Any])
    var b = BusinessRow()
    b.name = "Mira Holm Studio"; b.ownerName = "Mira Holm"; b.occupation = "Designer"; b.email = "hello@mira.studio"
    b.address = "12 Harbour Lane\nBristol BS1 4QA"
    b.payment = "Bank transfer within 14 days."; b.footer = "Thank you for your business."
    business = b
    state = .object(["payMethods": .array([
      .object(["id": .string("pay-1"), "type": .string("bank"), "bank": .string("Monzo"), "number": .string("12345678"), "default": .bool(true)]),
      .object(["id": .string("pay-2"), "type": .string("paypal"), "link": .string("paypal.me/mira")]),
    ])])
    loaded = true
  }
}
#endif
