import SwiftUI

/* One project's page (the web's ProjectDetailBody): the ⋯ menu and Start
 * timer, the client and how it bills; the Billing card (or the recurring
 * schedule), the tabs Time, Invoices and Details; and the rail: Unbilled or
 * Remaining with Create invoice, Tracked, and the client. On a phone, and in
 * a narrow window, the rail stands under the rest, as the web's does. */
struct ProjectDetailScreen: View {
  var id: String
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(TimerModel.self) private var timer
  @Environment(\.phone) private var phone

  enum Tab: Hashable { case time, invoices, details }
  @State private var tab: Tab?

  private var actions: WorkActions { WorkActions(desk: desk, overlay: overlay, nav: nav) }

  var body: some View {
    if let p = desk.project(id) {
      page(p)
        .userActivity("app.involets.open") { a in
          a.title = p.name
          a.userInfo = ["id": "project:" + p.id]
        }
    } else {
      ScreenScroll {
        EmptyState(icon: "folder", title: "This project is not here",
                   text: "It may be in another space, or it has been deleted.", action: "Back") { nav.back() }
      }
    }
  }

  private func page(_ p: ProjectRow) -> some View {
    let tracks = p.model == "hourly"
    let current = tab ?? (tracks ? .time : .invoices)
    return ScreenScroll {
      VStack(alignment: .leading, spacing: 12) {
        ScreenHeader(title: p.name, eyebrow: nil) {
          IconButton("ellipsis", label: "Project actions") {
            overlay.showMenu(actions.projectMenu(p, onPage: true), title: p.name)
          }
          if tracks && !desk.readOnly {
            PaperButton("Start timer", icon: "play", kind: .secondary, size: .sm) {
              timer.sheet = TimerModel.Draft(entryID: nil, project: p.id, day: timer.today)
            }
          }
        }
        FlowRow(spacing: 12) {
          if p.clientId != nil {
            HStack(spacing: 12) {
              ClientAvatar(client: desk.client(p.clientId), size: 20)
              Text(desk.clientName(p.clientId)).font(Typo.body).foregroundStyle(P.secondary)
            }
          }
          if p.model == "recurring" {
            RecurringChip(text: desk.recurringCard(p).chip)
          } else {
            ProjectStatusView(project: p)
          }
          if desk.isArchived(p) { SoftBadge(text: "Archived") }
          if desk.inCompany, let owner = desk.person(p.owner) {
            HStack(spacing: 6) {
              PersonFace(person: owner, size: 20)
              Text(owner.id == desk.me?.id ? "You" : owner.name).font(Typo.supporting).foregroundStyle(P.secondary)
            }
          }
        }
      }
      ReadOnlyNotice()
      ViewThatFits(in: .horizontal) {
        HStack(alignment: .top, spacing: 24) {
          main(p, tracks: tracks, tab: current).frame(minWidth: 520)
          rail(p, tracks: tracks).frame(width: 300)
        }
        VStack(alignment: .leading, spacing: 22) {
          main(p, tracks: tracks, tab: current)
          rail(p, tracks: tracks)
        }
      }
    }
    .refreshable { await desk.refresh() }
  }

  // MARK: - the main column

  @ViewBuilder private func main(_ p: ProjectRow, tracks: Bool, tab current: Tab) -> some View {
    let entries = desk.liveEntries.filter { $0.projectId == p.id }
    let invoices = desk.liveInvoices.filter { $0.projectId == p.id || ($0.projectId == nil && $0.project == p.name) }
    VStack(alignment: .leading, spacing: 18) {
      if p.model == "recurring" {
        RecurringPanel(project: p) { actions.editProject(p) }
      } else {
        billingCard(p, tracks: tracks)
      }
      let tabs: [(Tab, String, Int?)] = (tracks ? [(Tab.time, "Time", entries.count)] : [])
        + [(.invoices, "Invoices", invoices.count), (.details, "Details", nil)]
      TextTabs(options: tabs, selection: Binding(get: { current }, set: { tab = $0 }))
      switch current {
      case .time where tracks: timeTab(p, entries: entries)
      case .details: details(p, tracks: tracks)
      default: invoicesTab(p, invoices: invoices)
      }
    }
  }

  private func billingCard(_ p: ProjectRow, tracks: Bool) -> some View {
    Card(padding: phone ? 20 : 28) {
      FlowRow(spacing: 8) {
        Text("Billing").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
        Text(p.model == "hourly" ? "Hourly: tracked time becomes billable value" : "Fixed price: bill against the project value")
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
      .padding(.bottom, 16)
      BillingBar(project: p, height: 10)
      legend(p).padding(.top, 14)
      if tracks {
        Rule().padding(.top, 14)
        HStack(alignment: .firstTextBaseline, spacing: 12) {
          Text("Unbilled value at " + desk.wholeMoney(p.rate) + "/hour").font(Typo.supporting).foregroundStyle(P.muted)
          Spacer(minLength: 8)
          MoneyText(desk.money(desk.unbilledValue(p)), size: 20)
        }
        .padding(.top, 12)
      }
    }
  }

  private func legend(_ p: ProjectRow) -> some View {
    let items: [(String, String, Color)]
    if p.model == "fixed" {
      items = [("Project value", desk.money(p.price), Color(hex: 0x9A9EA0)), ("Billed", desk.money(p.billed), P.green),
               ("Remaining", desk.money(desk.unbilledValue(p)), P.grey2)]
    } else {
      let tracked = desk.trackedMinutes(p)
      let billed = min(p.billedMinutes, tracked)
      items = [("Tracked", duration(tracked), Color(hex: 0x9A9EA0)), ("Billed", duration(billed), P.green),
               ("Unbilled", duration(max(0, tracked - billed)), P.yellow)]
    }
    return HStack(alignment: .top, spacing: 12) {
      ForEach(items, id: \.0) { item in
        VStack(alignment: .leading, spacing: 4) {
          HStack(spacing: 6) {
            Circle().fill(item.2).frame(width: 8, height: 8)
            Text(item.0).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
          }
          Text(item.1).font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
      }
    }
  }

  // MARK: - Time

  @ViewBuilder private func timeTab(_ p: ProjectRow, entries: [EntryRow]) -> some View {
    if entries.isEmpty {
      EmptyState(icon: "timer", title: "No time on this project yet", text: "Start the timer, or add time you already worked.",
                 action: desk.readOnly ? nil : "Start timer") {
        timer.sheet = TimerModel.Draft(entryID: nil, project: p.id, day: timer.today)
      }
    } else {
      let days = Dictionary(grouping: entries, by: \.date).sorted { $0.key > $1.key }
      VStack(alignment: .leading, spacing: 20) {
        ForEach(days, id: \.key) { day, items in
          VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
              Text(dayLabel(day)).font(Typo.display(15)).foregroundStyle(P.ink).frame(maxWidth: .infinity, alignment: .leading)
              FigureLabel("\(items.count) " + (items.count == 1 ? "entry" : "entries"))
              Text(duration(Double(items.reduce(0) { $0 + $1.mins }))).font(Typo.display(20, medium: false)).monospacedDigit().foregroundStyle(P.ink)
            }
            .padding(.leading, 12).padding(.trailing, 15)
            RowCard(items: items.sorted { $0.startTime < $1.startTime }) { e in entryRow(p, e) }
          }
        }
        HStack(spacing: 14) {
          if !desk.readOnly {
            PaperButton("Add time", icon: "plus", kind: .secondary, size: .sm) {
              timer.sheet = TimerModel.Draft(entryID: nil, project: p.id, day: timer.today)
            }
          }
          Spacer(minLength: 8)
          FigureLabel("Project total")
          Text(duration(desk.trackedMinutes(p))).font(Typo.display(20, medium: false)).monospacedDigit().foregroundStyle(P.ink)
        }
        .padding(.leading, 12).padding(.trailing, 15).padding(.top, 14)
        .overlay(alignment: .top) { Rectangle().fill(P.hairline).frame(height: 1) }
      }
    }
  }

  private func entryRow(_ p: ProjectRow, _ e: EntryRow) -> some View {
    let live = e.running && timer.isRunning
    return HStack(spacing: 0) {
      if !desk.readOnly {
        Button {
          if live { timer.stop() } else { timer.start(p.id, description: e.description, entry: e.date == timer.today ? e.id : nil) }
        } label: {
          Icon(live ? "square" : "play", size: 16).foregroundStyle(P.ink).frame(width: 40, height: 44).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(live ? "Stop the timer" : "Resume this entry")
        .padding(.leading, 4)
      }
      TimeEntryRowView(entry: e, onTap: desk.readOnly ? nil : { edit(e) })
      if !desk.readOnly {
        Button { overlay.showMenu(entryMenu(p, e), title: e.description.isEmpty ? "Untitled entry" : e.description) } label: {
          Icon("ellipsis", size: 16).foregroundStyle(P.muted).frame(width: 36, height: 44).contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("More for this entry")
      }
    }
  }

  private func edit(_ e: EntryRow) {
    timer.sheet = TimerModel.Draft(entryID: e.id, project: e.projectId, description: e.description,
                                   minutes: e.mins, billable: e.billable, day: e.date.isEmpty ? timer.today : e.date)
  }

  private func entryMenu(_ p: ProjectRow, _ e: EntryRow) -> [Overlay.MenuItem] {
    [
      Overlay.MenuItem(title: "Edit entry", icon: "pencil") { edit(e) },
      Overlay.MenuItem(title: e.billable ? "Mark non-billable" : "Mark billable", icon: e.billable ? "circle-slash" : "circle-dollar-sign") {
        desk.setBillable(e.id, !e.billable)
        overlay.say(e.billable ? "Marked non-billable" : "Marked billable")
      },
      .divider(),
      Overlay.MenuItem(title: "Delete", icon: "trash-2", danger: true) {
        overlay.confirm("Delete this time entry?", message: "\(e.mins / 60)h \(e.mins % 60)m on \(p.name). This can\u{2019}t be undone.",
                        confirm: "Delete") {
          timer.delete(Snapshot.Entry(id: e.id, project: e.projectId, description: e.description, minutes: e.mins, day: e.date, running: e.running))
          overlay.say("Time entry deleted", icon: "trash-2")
          Task {
            try? await Task.sleep(for: .seconds(1.2))
            await desk.refresh()
          }
        }
      },
    ]
  }

  private func dayLabel(_ iso: String) -> String {
    if iso == Clock.localDay { return "Today · " + Clock.short(iso) }
    if iso == Clock.addDays(Clock.localDay, -1) { return "Yesterday · " + Clock.short(iso) }
    return Clock.text(iso, "EEEE") + " · " + Clock.short(iso)
  }

  // MARK: - Invoices and Details

  @ViewBuilder private func invoicesTab(_ p: ProjectRow, invoices: [InvoiceRow]) -> some View {
    if invoices.isEmpty {
      EmptyState(icon: "file-text", title: "Nothing invoiced yet",
                 text: p.model == "hourly" ? "Pick unbilled time and turn it into an invoice."
                   : (p.model == "recurring" ? "Each draft the schedule makes appears here." : "Bill part or all of the project value."))
    } else {
      RowCard(items: invoices) { i in InvoiceRowView(invoice: i) }
    }
  }

  private func details(_ p: ProjectRow, tracks: Bool) -> some View {
    var facts: [(String, String)] = [("Project", p.name),
                                     ("Client", desk.clientName(p.clientId).isEmpty ? "No client yet" : desk.clientName(p.clientId))]
    if p.model == "recurring" {
      facts.append(("Bills", desk.recurringCard(p).chip))
    } else {
      facts.append((p.model == "hourly" ? "Hourly rate" : "Project value",
                    desk.money(p.model == "hourly" ? p.rate : p.price) + (p.model == "hourly" ? " /hour" : "")))
    }
    if tracks {
      let m = Int(desk.trackedMinutes(p).rounded())
      facts.append(("Tracked", "\(m / 60)h " + String(format: "%02d", m % 60) + "m"))
    }
    return Card(padding: phone ? 20 : 28) {
      FigureLabel("How it bills").padding(.bottom, 12)
      FactRows(facts: facts)
      Rule().padding(.top, 16)
      FlowRow(spacing: 12) {
        Text(p.model == "recurring"
             ? "Drafts an invoice for a set amount each period, for you to review and send. It does not track time."
             : (p.model == "fixed" ? "Tracked hours are for your own profitability here. The invoice follows the project value."
                : "Tracked time becomes billable value at this rate."))
          .font(Typo.supporting).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
        if !desk.readOnly {
          PaperButton("Edit project", icon: "pencil", kind: .secondary, size: .sm) { actions.editProject(p) }
        }
      }
      .padding(.top, 14)
    }
    .frame(maxWidth: 460, alignment: .leading)
  }

  // MARK: - the rail

  private func rail(_ p: ProjectRow, tracks: Bool) -> some View {
    let entries = desk.liveEntries.filter { $0.projectId == p.id }
    let invoices = desk.liveInvoices.filter { $0.projectId == p.id || ($0.projectId == nil && $0.project == p.name) }
    return VStack(alignment: .leading, spacing: 14) {
      if p.model == "recurring" {
        WorkKpi(label: "Billed", value: desk.money(desk.recurringBilled(p)),
                caption: "\(invoices.count) " + (invoices.count == 1 ? "invoice" : "invoices") + " from this schedule", fill: P.butter)
      } else {
        let unbilled = desk.unbilledValue(p)
        let um = Int(desk.unbilledMinutes(p).rounded())
        WorkKpi(label: p.model == "hourly" ? "Unbilled" : "Remaining", value: desk.money(unbilled),
                caption: p.model == "hourly" ? "\(um / 60)h \(um % 60)m at " + desk.wholeMoney(p.rate) + "/hour" : "of " + desk.wholeMoney(p.price),
                fill: P.butter) {
          PaperButton("Create invoice", icon: "file-text", size: .sm, fill: true) { actions.createInvoice(p) }
            .disabled(unbilled <= 0 || desk.readOnly)
        }
      }
      if tracks {
        WorkKpi(label: "Tracked", value: duration(desk.trackedMinutes(p)), caption: "\(entries.count) entries", icon: "clock")
      }
      Card(padding: 20) {
        FigureLabel("Client").padding(.bottom, 10)
        if let c = desk.client(p.clientId) {
          HStack(spacing: 10) {
            ClientAvatar(client: c, size: 36)
            VStack(alignment: .leading, spacing: 1) {
              Text(c.name).font(Typo.bodyMedium).foregroundStyle(P.ink)
              Button { nav.push(.client(c.id)) } label: {
                Text("View client").font(Typo.supporting).foregroundStyle(P.secondary).underline()
              }
              .buttonStyle(.plain)
            }
          }
        } else {
          FlowRow(spacing: 10) {
            HStack(spacing: 10) {
              Circle().fill(P.sunken).frame(width: 36, height: 36).overlay { Icon("user-round", size: 17).foregroundStyle(P.faint) }
              Text("No client yet. An invoice needs one.").font(Typo.supporting).foregroundStyle(P.muted)
            }
            if !desk.readOnly {
              PaperButton("Add client", icon: "user-plus", kind: .secondary, size: .sm) {
                overlay.present { AssignClientSheet(project: p) }
              }
            }
          }
        }
      }
    }
  }
}

/* Add a client to a project that has none (the desk's clientPick). */
struct AssignClientSheet: View {
  var project: ProjectRow
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay

  var body: some View {
    SheetLayout(title: "Add a client", subtitle: "Whoever pays for \(project.name). It prints on every invoice for this project.",
                primary: "New client", onPrimary: {
                  overlay.dismissSheet()
                  overlay.present { ClientEditor(clientID: nil, forProject: project.id) }
                }) {
      if desk.activeClients.isEmpty {
        EmptyState(icon: "users", title: "No clients yet", text: "Make the first one and it lands on this project.")
      } else {
        VStack(spacing: 0) {
          ForEach(Array(desk.activeClients.enumerated()), id: \.element.id) { i, c in
            if i > 0 { Rule() }
            Button {
              var p = project
              p.clientId = c.id
              desk.saveProject(p)
              overlay.dismissSheet()
              overlay.say(c.name + " added to " + project.name)
            } label: {
              HStack(spacing: 12) {
                ClientAvatar(client: c, size: 30)
                VStack(alignment: .leading, spacing: 1) {
                  Text(c.name).font(Typo.bodyMedium).foregroundStyle(P.ink)
                  Text(c.contact.isEmpty ? (c.email.isEmpty ? "No contact on file" : c.email) : c.contact)
                    .font(Typo.supporting).foregroundStyle(P.muted)
                }
                Spacer()
                Icon("chevron-right", size: 15).foregroundStyle(P.faint)
              }
              .padding(.horizontal, 12).padding(.vertical, 11)
              .contentShape(.rect)
            }
            .buttonStyle(RowPress())
          }
        }
      }
    }
  }
}
