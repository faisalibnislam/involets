import Foundation
import AppIntents
import WidgetKit

/* The timer for Siri, Shortcuts, the Action button and Control Center.
 * Compiled into the app and the widget extension. Each act is a
 * LiveActivityIntent, so it runs in the app's own process (woken in the
 * background when need be), where the Live Activity can be started, and
 * reaches the account through Shared/Client.swift like everything else. */

/* A project the timer can run on, as Siri and Shortcuts name it. Read from
   the timer's last answer (the same list the extension offers), so it needs
   no request of its own. */
struct ProjectEntity: AppEntity, Identifiable {
  static let typeDisplayRepresentation = TypeDisplayRepresentation(name: "Project")
  static let defaultQuery = ProjectQuery()

  var id: String
  var name: String
  var client: String

  var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\(name)", subtitle: client.isEmpty ? nil : "\(client)",
                          image: .init(systemName: "folder.fill"))
  }
}

struct ProjectQuery: EntityStringQuery {
  private func all() async -> [ProjectEntity] {
    var snap = await Client.shared.cached()
    if snap == nil { snap = try? await Client.shared.snapshot() }
    return (snap?.trackable ?? []).map { ProjectEntity(id: $0.id, name: $0.name, client: $0.client) }
  }

  func entities(for identifiers: [String]) async throws -> [ProjectEntity] {
    await all().filter { identifiers.contains($0.id) }
  }

  func entities(matching string: String) async throws -> [ProjectEntity] {
    let q = string.lowercased()
    return await all().filter { $0.name.lowercased().contains(q) || $0.client.lowercased().contains(q) }
  }

  func suggestedEntities() async throws -> [ProjectEntity] { await all() }
}

/* Start the timer on a project, or on what you worked on last. */
struct StartTimerIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "Start timer"
  static let description = IntentDescription("Starts the Involets timer on a project.")

  @Parameter(title: "Project", requestValueDialog: "Which project?")
  var project: ProjectEntity?

  @Parameter(title: "Description", default: "")
  var note: String

  static var parameterSummary: some ParameterSummary {
    Summary("Start timer on \(\.$project)") { \.$note }
  }

  func perform() async throws -> some IntentResult & ProvidesDialog {
    guard let project else {
      _ = try await StartLatestIntent().perform()
      return .result(dialog: "Started the timer.")
    }
    var snap = await Client.shared.cached()
    if snap == nil { snap = try? await Client.shared.snapshot() }
    let latest = snap?.latest
    let resume = latest?.project == project.id && latest?.day == snap?.today && note.isEmpty ? latest?.id : nil
    if let error = await Client.shared.start(project: project.id, description: note.isEmpty ? (resume != nil ? latest?.description ?? "" : "") : note, entry: resume) {
      throw IntentError.refused(error)
    }
    await Live.refresh()
    return .result(dialog: "Started the timer on \(project.name).")
  }
}

/* How long today, and what is running. */
struct TodayTotalIntent: AppIntent {
  static let title: LocalizedStringResource = "Time tracked today"
  static let description = IntentDescription("Says how much time you have tracked today in Involets.")

  func perform() async throws -> some IntentResult & ProvidesDialog & ReturnsValue<Int> {
    var snap = try? await Client.shared.snapshot()
    if snap == nil { snap = await Client.shared.cached() }
    guard let s = snap else { throw IntentError.signedOut }
    let today = s.week.first { $0.day == s.today }?.minutes ?? 0
    if let clock = RunningClock(s) {
      return .result(value: today, dialog: "\(hm(today)) today. The timer is running on \(clock.project).")
    }
    return .result(value: today, dialog: "\(hm(today)) today.")
  }
}

/* The control: on while a timer runs. Turning it on starts on the latest
   project; turning it off stops. */
struct ToggleTimerIntent: SetValueIntent, LiveActivityIntent {
  static let title: LocalizedStringResource = "Timer"
  static let description = IntentDescription("Starts or stops the Involets timer.")

  @Parameter(title: "Running")
  var value: Bool

  func perform() async throws -> some IntentResult {
    if value {
      _ = try await StartLatestIntent().perform()
    } else {
      _ = try await StopTimerIntent().perform()
    }
    return .result()
  }
}

enum IntentError: Error, CustomLocalizedStringResourceConvertible {
  case refused(String)
  case signedOut

  var localizedStringResource: LocalizedStringResource {
    switch self {
    case .refused(let text): "\(text)"
    case .signedOut: "Open Involets and sign in first."
    }
  }
}
