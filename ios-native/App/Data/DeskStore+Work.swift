import Foundation

/* What the Work screens (Projects, Clients, Trash) ask of the records beyond
 * DeskStore itself: a client's figures as the desk's ClientCard shows them,
 * a project's copy, a move between spaces and a recurring schedule's acts.
 * Everything writes through DeskStore's own functions or the account's
 * mutations, so the sync rules stay where they are. */
extension DeskStore {

  // MARK: - a client's figures (the desk's clients list: projects, outstanding, unbilled, overdue)

  struct ClientFigures {
    var projects = 0
    var outstanding: Double = 0
    var unbilled: Double = 0
    var overdue = false
    var billed: Double = 0
    var invoices = 0
  }

  /* nil is the No client folder: every project without a client */
  func figures(client id: String?) -> ClientFigures {
    let archivedClient = id.flatMap { client($0) }?.isArchived ?? false
    let projects = (archivedClient ? liveProjects : activeProjects)
      .filter { $0.clientId == id && inScope($0) }
    let bills = clientInvoices(id)
    var f = ClientFigures()
    f.projects = projects.count
    f.unbilled = projects.reduce(0) { $0 + unbilledValue($1) }
    f.outstanding = bills.filter { ["sent", "overdue"].contains(status($0)) }.reduce(0) { $0 + $1.total }
    f.overdue = bills.contains { status($0) == "overdue" }
    f.billed = bills.reduce(0) { $0 + $1.total }
    f.invoices = bills.count
    return f
  }

  func clientInvoices(_ id: String?) -> [InvoiceRow] {
    liveInvoices.filter { $0.clientId == id && inScope($0) }
  }

  /* "$2,400": a figure without its cents (the web's showCents={false}) */
  func wholeMoney(_ amount: Double, _ code: String? = nil) -> String {
    let s = money(amount.rounded(), code)
    return s.hasSuffix(".00") ? String(s.dropLast(3)) : s
  }

  // MARK: - projects

  /* A copy carries the billing and the client, never the tracked time (the
     desk's duplicateProject). */
  @discardableResult
  func duplicate(_ p: ProjectRow) -> ProjectRow {
    var copy = newProject(client: p.clientId)
    copy.name = p.name + " (copy)"
    copy.model = p.model; copy.rate = p.rate; copy.price = p.price; copy.tint = p.tint
    if inCompany { copy.owner = p.owner ?? me?.id }
    return saveProject(copy)
  }

  /* Out of the Recently deleted list: the trash item's own restore, or the
     project taken off the deleted list when no item was made for it. */
  func restoreDeleted(_ p: ProjectRow) {
    restore(trashItem(project: p.id) ?? Self.bareItem(p))
  }

  func purgeDeleted(_ p: ProjectRow) {
    purge(trashItem(project: p.id) ?? Self.bareItem(p))
  }

  func trashItem(project id: String) -> TrashRow? {
    trash.first { $0.kind == "project" && $0.rec["id"]?.string == id }
  }

  private static func bareItem(_ p: ProjectRow) -> TrashRow {
    TrashRow(id: "", kind: "project", payload: .object(["rec": .object(["id": .string(p.id), "name": .string(p.name)])]), removedAt: 0)
  }

  // MARK: - moving a project between spaces (teams.moveProject)

  struct MoveTarget: Identifiable, Equatable {
    var id: String      // "" is Personal
    var name: String
  }

  /* Personal and every active company you are in, less this space; out of a
     company only for the project's owner, or the company's owner or an
     admin, as the server rules (IVTEAM.moveTargets). */
  func moveTargets(_ p: ProjectRow) -> [MoveTarget] {
    var out: [MoveTarget] = []
    if inCompany {
      let role = team?.role ?? "member"
      let mayTake = role == "owner" || role == "admin" || (p.owner != nil && p.owner == me?.id)
      guard mayTake else { return [] }
      out.append(MoveTarget(id: "", name: "Personal"))
    }
    for t in companies?.teams ?? [] where t.id != space && t.active {
      out.append(MoveTarget(id: t.id, name: t.name))
    }
    return out
  }

  /* The error to show, or nil. The project, its time and invoices leave this
     space on the server; a fresh load then drops them here. */
  func moveProject(_ p: ProjectRow, to target: MoveTarget) async -> String? {
    var args: [String: Any] = ["project": p.id]
    if inCompany { args["from"] = space }
    if !target.id.isEmpty { args["to"] = target.id }
    var failed: String?
    do { _ = try await account("mutation", "teams:moveProject", args) }
    catch { failed = (error as? APIError)?.message ?? "That did not work. Try again." }
    await load(force: true)
    return failed
  }

  // MARK: - recurring schedules (IVDB.recurring)

  func schedule(of id: String) -> ScheduleInfo? { schedules.first { $0.projectId == id } }

  /* "Weekly", "Monthly", "Every 10 days" (IV.everyLabel) */
  static func everyLabel(_ s: ScheduleInfo) -> String {
    switch s.every {
    case "week": "Weekly"
    case "month": "Monthly"
    default: "Every \(Int(s.days ?? 30)) days"
    }
  }

  /* what a project card and the page's chip say about a recurring project
     (IV.recurringCard) */
  struct RecurringCard { var chip: String; var next: String; var billed: Double; var state: String? }

  func recurringCard(_ p: ProjectRow) -> RecurringCard {
    guard let s = schedule(of: p.id) else {
      return RecurringCard(chip: "Recurring", next: "Not set up", billed: recurringBilled(p), state: nil)
    }
    return RecurringCard(chip: Self.everyLabel(s) + " · " + money(s.amount),
                         next: s.done ? "Finished" : (s.paused ? "Paused" : (s.next.map { Clock.short($0) } ?? "")),
                         billed: recurringBilled(p),
                         state: s.done ? "Finished" : (s.paused ? "Paused" : nil))
  }

  /* One of the schedule's acts (pause, resume, skip, createNow, createMissed,
     save, remove), then a fresh load: what the server answered, or the error. */
  func recurring(_ act: String, project: String, _ extra: [String: Any] = [:]) async -> (answer: JSON?, error: String?) {
    var args = spaceArgs(extra)
    args["project"] = project
    do {
      let out = try await account("mutation", "recurring:" + act, args)
      await load(force: true)
      return (JSON(any: out), nil)
    } catch {
      await load(force: true)
      return (nil, (error as? APIError)?.message ?? "That did not work. Try again.")
    }
  }
}
