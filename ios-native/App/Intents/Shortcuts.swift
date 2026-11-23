import AppIntents
@preconcurrency import CoreSpotlight
import UniformTypeIdentifiers

/* The phrases Siri and Shortcuts offer without any setup, and the Action
 * button's choices. The intents themselves are in Shared/Intents.swift, so
 * the widgets and the Control Center control use the same ones. */
struct InvoletsShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: StartTimerIntent(), phrases: [
      "Start the \(.applicationName) timer",
      "Start \(.applicationName) on \(\.$project)",
      "Track time on \(\.$project) in \(.applicationName)",
    ], shortTitle: "Start timer", systemImageName: "play.fill")
    AppShortcut(intent: StopTimerIntent(), phrases: [
      "Stop the \(.applicationName) timer",
      "Stop tracking time in \(.applicationName)",
    ], shortTitle: "Stop timer", systemImageName: "stop.fill")
    AppShortcut(intent: TodayTotalIntent(), phrases: [
      "How much time have I tracked today in \(.applicationName)",
      "My \(.applicationName) time today",
    ], shortTitle: "Time today", systemImageName: "clock")
  }
}

/* Projects, clients and invoices in Spotlight: indexed after each load of
 * the space, under "project:<id>", "client:<id>" and "invoice:<id>", which
 * Navigator.continueActivity opens. Only this device's index, and only what
 * the person can already see. */
enum Spotlight {
  static func index(_ desk: DeskStore) {
    var items: [CSSearchableItem] = []
    for p in desk.liveProjects {
      let a = CSSearchableItemAttributeSet(contentType: .content)
      a.title = p.name
      a.contentDescription = desk.clientName(p.clientId).isEmpty ? "Project" : "Project · " + desk.clientName(p.clientId)
      items.append(CSSearchableItem(uniqueIdentifier: "project:" + p.id, domainIdentifier: "projects", attributeSet: a))
    }
    for c in desk.clients {
      let a = CSSearchableItemAttributeSet(contentType: .contact)
      a.title = c.name
      a.contentDescription = [c.contact, c.email].filter { !$0.isEmpty }.joined(separator: " · ")
      items.append(CSSearchableItem(uniqueIdentifier: "client:" + c.id, domainIdentifier: "clients", attributeSet: a))
    }
    for i in desk.liveInvoices {
      let a = CSSearchableItemAttributeSet(contentType: .content)
      a.title = "Invoice " + i.id
      a.contentDescription = [desk.clientName(i.clientId), desk.money(i.total, i.currency), desk.status(i).capitalized]
        .filter { !$0.isEmpty }.joined(separator: " · ")
      items.append(CSSearchableItem(uniqueIdentifier: "invoice:" + i.id, domainIdentifier: "invoices", attributeSet: a))
    }
    let batch = items
    Task.detached {
      let index = CSSearchableIndex.default()
      try? await index.deleteAllSearchableItems()
      try? await index.indexSearchableItems(batch)
    }
  }

  static func clear() {
    Task.detached { try? await CSSearchableIndex.default().deleteAllSearchableItems() }
  }
}
