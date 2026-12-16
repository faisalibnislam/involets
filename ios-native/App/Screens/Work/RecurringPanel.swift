import SwiftUI

/* A recurring project's schedule on its page (the web's RecurringPanel):
 * what it bills and when, what it has made, the periods it passed over,
 * and the acts on it. Every act goes to the server (recurring:*) and the
 * page redraws when the rows come back. */
struct RecurringPanel: View {
  var project: ProjectRow
  var onEdit: () -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(Overlay.self) private var overlay
  @Environment(\.phone) private var phone
  @State private var busy: String?

  var body: some View {
    Card(padding: phone ? 20 : 28) {
      if let s = desk.schedule(of: project.id) {
        schedule(s)
      } else {
        Text("Schedule").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
        Text("This project is recurring, but it has no schedule yet, so it won't draft any invoices.")
          .font(Typo.body).foregroundStyle(P.secondary).padding(.top, 8).padding(.bottom, 14)
        PaperButton("Set up the schedule", icon: "repeat", size: .sm, action: onEdit).disabled(desk.readOnly)
      }
    }
  }

  @ViewBuilder private func schedule(_ s: ScheduleInfo) -> some View {
    let state = s.done ? "Finished" : (s.paused ? "Paused" : "Active")
    FlowRow(spacing: 12) {
      Text("Schedule").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
      FigureLabel(state, ink: P.ink)
        .padding(.horizontal, 9).frame(height: 22)
        .background(s.done || s.paused ? P.sunken : P.accentSurface, in: Capsule())
      Text("Each invoice is a draft for you to review and send").font(Typo.supporting).foregroundStyle(P.muted)
    }
    .padding(.bottom, 14)

    let facts = facts(s)
    Group {
      if phone {
        VStack(alignment: .leading, spacing: 12) { ForEach(facts, id: \.0) { fact($0) } }
      } else {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 180), spacing: 20, alignment: .topLeading)], alignment: .leading, spacing: 12) {
          ForEach(facts, id: \.0) { fact($0) }
        }
      }
    }

    if !s.missed.isEmpty {
      let missed = s.missed
      HStack(alignment: .top, spacing: 12) {
        Icon("calendar-x", size: 16).foregroundStyle(P.ink).padding(.top, 1)
        VStack(alignment: .leading, spacing: 10) {
          Text(missed.count == 1
               ? "The period from \(day(missed[0])) has no invoice."
               : "\(missed.count) periods have no invoice, from \(day(missed[0])) to \(day(missed[missed.count - 1])).")
            .font(Typo.supporting).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
          PaperButton(busy == "createMissed" ? "Drafting…" : (missed.count == 1 ? "Create the one I missed" : "Create the ones I missed"),
                      icon: "file-plus", kind: .secondary, size: .sm) {
            act("createMissed") { a in
              let made = (a?["drafted"]?.array ?? []).compactMap(\.string)
              if made.isEmpty { return "Nothing was missing." }
              return made.count == 1 ? made[0] + " is drafted." : "\(made.count) invoices drafted: " + made.joined(separator: ", ")
            }
          }
          .disabled(busy != nil || desk.readOnly)
        }
      }
      .padding(.horizontal, 14).padding(.vertical, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(P.butter, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
      .padding(.top, 18)
    }

    VStack(alignment: .leading, spacing: 0) {
      Rule().padding(.bottom, 16)
      FlowRow(spacing: 8) {
        if !s.done {
          if s.paused {
            PaperButton(busy == "resume" ? "Resuming…" : "Resume", icon: "play", size: .sm) {
              act("resume") { a in
                if let d = a?["drafted"]?.string { return "Resumed. \(d) is drafted for this period." }
                return "Resumed. The next invoice is drafted on its date."
              }
            }
          } else {
            PaperButton(busy == "pause" ? "Pausing…" : "Pause", icon: "pause", kind: .secondary, size: .sm) {
              act("pause") { _ in "Paused. Nothing is drafted until you resume it." }
            }
            PaperButton("Skip next", icon: "skip-forward", kind: .secondary, size: .sm) {
              let next = day(s.next)
              act("skip") { _ in "The period from \(next) will not be invoiced." }
            }
          }
          PaperButton(busy == "createNow" ? "Drafting…" : "Create the next one now", icon: "file-plus", kind: .secondary, size: .sm) {
            let next = day(s.next)
            act("createNow") { a in
              if let d = a?["drafted"]?.string { return "\(d) is drafted, dated \(next)." }
              return "That period already has its invoice."
            }
          }
        }
        PaperButton("Edit schedule", icon: "pencil", kind: .ghost, size: .sm, action: onEdit)
      }
      .disabled(busy != nil || desk.readOnly)
    }
    .padding(.top, 18)
  }

  private func fact(_ f: (String, String)) -> some View {
    VStack(alignment: .leading, spacing: 3) {
      FigureLabel(f.0)
      Text(f.1).font(Typo.body).foregroundStyle(P.ink)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .combine)
  }

  private func facts(_ s: ScheduleInfo) -> [(String, String)] {
    let ends: String = {
      if let n = s.endAfter, n > 0 {
        let left = max(0, Int(n) - Int(s.made))
        return "After \(Int(n)) " + (Int(n) == 1 ? "invoice" : "invoices") + " (\(left) to go)"
      }
      if let on = s.endOn { return "By " + day(on) }
      return "Never"
    }()
    let terms: String = {
      guard let t = s.terms else { return desk.business.paymentTerms + " (your default)" }
      return t == 0 ? "On receipt" : "\(Int(t)) days"
    }()
    return [
      ("Amount per invoice", desk.money(s.amount) + " before tax"),
      ("Repeats", DeskStore.everyLabel(s) + ", from " + day(s.start)),
      ("Next invoice", s.done ? "None: the schedule has finished" : (s.paused ? "Paused" : day(s.next))),
      ("Drafted so far", "\(Int(s.made))"),
      ("Ends", ends),
      ("Payment terms", terms),
    ]
  }

  private func day(_ iso: String?) -> String { Clock.short(iso ?? "") }

  private func act(_ name: String, say: @escaping (JSON?) -> String) {
    guard busy == nil else { return }
    busy = name
    Task {
      let out = await desk.recurring(name, project: project.id)
      busy = nil
      if let error = out.error { overlay.say(error, icon: "circle-x") } else { overlay.say(say(out.answer)) }
    }
  }
}
