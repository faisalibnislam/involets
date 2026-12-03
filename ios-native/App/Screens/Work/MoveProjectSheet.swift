import SwiftUI

/* Moving a project to another space (the desk's MoveProjectDialog,
 * teams.moveProject): what goes with it, and a running timer stops it. */
struct MoveProjectSheet: View {
  var project: ProjectRow
  var target: DeskStore.MoveTarget
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(TimerModel.self) private var timer
  @State private var busy = false

  var body: some View {
    let entries = desk.entries.filter { $0.projectId == project.id }
    let invoices = desk.invoices.filter { $0.projectId == project.id }
    let running = entries.contains(where: \.running) || timer.snapshot.running?.project == project.id
    let into = target.id.isEmpty ? "your personal space" : target.name
    let client = desk.clientName(project.clientId)
    SheetLayout(title: "Move \(project.name) to \(target.id.isEmpty ? "Personal" : target.name)?",
                subtitle: target.id.isEmpty
                  ? "It will be in your personal space, where only you can see it. Nobody in the company will see it after this."
                  : "Everyone in \(target.name) will see it and can change it, and it will be yours as its owner.",
                primary: busy ? "Moving…" : "Move project",
                primaryDisabled: busy || running,
                onPrimary: move) {
      VStack(alignment: .leading, spacing: 10) {
        line("clock", count(entries.count, "time entry", "time entries") + " go with it")
        line("file-text", invoices.isEmpty ? "No invoices to move" : count(invoices.count, "invoice", "invoices") + " go with it, numbers unchanged")
        line("users", client.isEmpty ? "It has no client"
             : "Its client, \(client), is matched to a client of the same name in \(into), or copied there")
      }
      if running {
        Notice(tone: .warning, title: "The timer is running on this project", text: "Stop it first, then move the project.")
      }
    }
  }

  private func line(_ icon: String, _ text: String) -> some View {
    HStack(alignment: .top, spacing: 10) {
      Icon(icon, size: 16).foregroundStyle(P.muted).padding(.top, 1)
      Text(text).font(Typo.supporting).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
    }
  }

  private func count(_ n: Int, _ one: String, _ many: String) -> String { "\(n) " + (n == 1 ? one : many) }

  private func move() {
    busy = true
    Task {
      let error = await desk.moveProject(project, to: target)
      busy = false
      if let error {
        overlay.say(error, icon: "circle-x")
      } else {
        overlay.dismissSheet()
        nav.paths[nav.app ?? .projects]?.removeAll { $0 == .project(project.id) }
        overlay.say(project.name + " moved to " + (target.id.isEmpty ? "Personal" : target.name), icon: "folder-input")
      }
    }
  }
}
