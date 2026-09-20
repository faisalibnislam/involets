import SwiftUI

/* The panel, drawn by the Mac.
 *
 * It was the Chrome extension's popup in a web view: React, the design
 * system's bundle, the desk's own TimerPanel, and two megabytes of it, in a
 * popover. That was the right way to get the app working -- the panel could
 * not disagree with the one in the browser, because it WAS the one in the
 * browser -- and it is not the right way for it to stay.
 *
 * What is drawn here is the same panel, in AppKit's own terms. What is NOT
 * drawn here is anything about what running means: background.js still runs
 * in a web view nobody sees, still holds the token, still owns the badge,
 * the idle question and the queue of acts made with no connection. The line
 * between them is Model.swift, which sends the very messages popup.js sent.
 *
 * The look is the product's: its paper, its accent, its two faces, its way
 * of writing a duration. The behaviour is the Mac's: system symbols instead
 * of masked SVGs, a menu instead of a row of small round buttons, real
 * keyboard shortcuts, and text that AppKit will read out loud.
 */
struct PanelView: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void
  var onOpen: (String?) -> Void
  var onConnect: () -> Void

  var body: some View {
    Group {
      switch model.phase {
      case .loading:
        Text("One moment…")
          .font(Face.sans(13))
          .foregroundColor(Paper.muted)
          .frame(width: 380, height: 168)
      case .signedOut:
        Welcome(onConnect: onConnect, onOpen: { onOpen(nil) })
      case .ready:
        working
      }
    }
    .background(Paper.paper)
  }

  private var working: some View {
    VStack(spacing: 0) {
      Head(model: model, pinned: pinned, onPin: onPin)

      if model.snapshot.awaySince != nil {
        Away(model: model)
      }
      if let saved = model.saved {
        Receipt(saved: saved) { model.undo() } dismiss: { model.saved = nil }
      }
      if model.snapshot.offline {
        OfflineStrip(running: model.isRunning, pending: model.snapshot.pending ?? 0)
      }

      if let draft = model.sheet {
        AddTime(model: model, draft: draft)
      } else {
        WeekStrip(model: model)
        Divider().overlay(Paper.hairline)
        Rows(model: model, onOpen: onOpen)
        Divider().overlay(Paper.hairline)
        Footer(model: model, onOpen: onOpen)
      }
    }
    .frame(width: 380)
    .fixedSize(horizontal: false, vertical: true)
  }
}

/* ------------------------------------------------------------------ head */

/* Running: the time, what it is for, and the button that stops it.
   Idle: what today comes to, and the way back to the last thing you did.

   The time is the biggest thing on the panel on purpose -- pinned to a
   second screen, it is the only part that has to read from two feet away. */
private struct Head: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void

  var body: some View {
    let live = model.snapshot.liveEntry
    let last = model.snapshot.latest
    let project = model.snapshot.project((live ?? last)?.project)
    let running = model.isRunning

    HStack(spacing: 8) {
      VStack(alignment: .leading, spacing: 3) {
        HStack(alignment: .firstTextBaseline, spacing: 7) {
          Text(running ? hm(live?.minutes ?? model.snapshot.running?.minutes ?? 0) : hm(model.todayMinutes))
            .font(Face.figure(30))
            .foregroundColor(running ? Paper.accent : Paper.title)
            .monospacedDigit()
          if !running {
            Text("today").font(Face.sans(12)).foregroundColor(Paper.muted)
          }
        }
        Text(subtitle(running: running, project: project))
          .font(Face.sans(12))
          .foregroundColor(Paper.secondary)
          .lineLimit(1)
          .truncationMode(.tail)
      }
      Spacer(minLength: 4)

      Button(action: onPin) {
        Image(systemName: pinned ? "pin.slash" : "pin")
          .font(.system(size: 12, weight: .medium))
          .foregroundColor(Paper.muted)
          .frame(width: 26, height: 26)
      }
      .buttonStyle(.plain)
      .help(pinned ? "Put the panel back in the menu bar" : "Keep the panel open")
      .accessibilityLabel(pinned ? "Put the panel back in the menu bar" : "Keep the panel open")

      Button(action: { running ? model.stop() : model.toggle() }) {
        ZStack {
          Circle()
            .fill(running ? Paper.accent : Paper.raised)
            .overlay(Circle().strokeBorder(running ? Paper.accent : Paper.border))
          Image(systemName: running ? "stop.fill" : "play.fill")
            .font(.system(size: running ? 12 : 13))
            .foregroundColor(running ? Paper.paper : Paper.title)
            .offset(x: running ? 0 : 1)
        }
        .frame(width: 38, height: 38)
      }
      .buttonStyle(.plain)
      .disabled(!running && model.snapshot.latest == nil)
      .help(running ? "Stop the timer" : "Start")
      .accessibilityLabel(running
        ? "Stop the timer"
        : "Start " + (project?.name ?? "the last project"))
    }
    .padding(.leading, 16)
    .padding(.trailing, 12)
    .padding(.vertical, 13)
    .background(running ? Paper.accentSurface : Paper.paper)
    .overlay(alignment: .bottom) { Rectangle().fill(Paper.hairline).frame(height: 1) }
  }

  private func subtitle(running: Bool, project: Snapshot.Project?) -> String {
    guard let project = project else { return running ? "A project" : "Nothing running" }
    if running {
      return project.client.isEmpty ? project.name : project.name + " · " + project.client
    }
    return "Last on " + project.name
  }
}

/* --------------------------------------------------------------- strips */

/* The question nobody was ever asked: background.js has recorded the moment
   you went idle since the day it was written, /api/timer/trim has been able
   to stop the clock at that moment for just as long, and nothing ever put
   the question. It waits here rather than arriving as a notification --
   the extension's own page promises no prompts about idle time, and a Mac
   having a Notification Centre is not a reason to break it. */
private struct Away: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    let since = Date(timeIntervalSince1970: (model.snapshot.awaySince ?? 0) / 1000)
    let minutes = max(1, Int(Date().timeIntervalSince(since) / 60))
    let locked = model.snapshot.awayKind == "locked"

    VStack(alignment: .leading, spacing: 9) {
      HStack(alignment: .top, spacing: 9) {
        Image(systemName: locked ? "lock" : "clock.badge.exclamationmark")
          .font(.system(size: 13))
          .foregroundColor(Paper.secondary)
          .padding(.top, 1)
        Text("The clock kept going while \(locked ? "your Mac was locked" : "you were away") — about \(hm(minutes)).")
          .font(Face.sans(12))
          .foregroundColor(Paper.body)
          .fixedSize(horizontal: false, vertical: true)
      }
      HStack(spacing: 8) {
        Chip(title: "Keep it", prominent: true) { model.keepAway() }
        Chip(title: "Stop it at " + since.formatted(date: .omitted, time: .shortened)) { model.trimAway() }
      }
      .padding(.leading, 22)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 14)
    .padding(.vertical, 11)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Rectangle().fill(Paper.butterEdge).frame(height: 1) }
  }
}

private struct Receipt: View {
  var saved: PanelModel.Saved
  var undo: () -> Void
  var dismiss: () -> Void

  var body: some View {
    HStack(spacing: 10) {
      Image(systemName: "checkmark.circle").font(.system(size: 13)).foregroundColor(Paper.secondary)
      Text("\(hm(saved.minutes)) saved to \(saved.name)")
        .font(Face.sans(12)).foregroundColor(Paper.body).lineLimit(1)
      Spacer(minLength: 4)
      Chip(title: "Undo", action: undo)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 8)
    .background(Paper.sage)
    .overlay(alignment: .bottom) { Rectangle().fill(Paper.sageEdge).frame(height: 1) }
  }
}

private struct OfflineStrip: View {
  var running: Bool
  var pending: Int

  var body: some View {
    HStack(spacing: 8) {
      Image(systemName: "icloud.slash").font(.system(size: 11)).foregroundColor(Paper.secondary)
      Text(running
           ? "The clock keeps running. The entry syncs when you are back."
           : (pending > 0 ? "\(pending) waiting, and sent the moment you are back." : "Kept here, and sent the moment you are back."))
        .font(Face.sans(11)).foregroundColor(Paper.secondary)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 7)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Rectangle().fill(Paper.butterEdge).frame(height: 1) }
  }
}

/* ------------------------------------------------------------ the week */

private struct WeekStrip: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    VStack(spacing: 8) {
      Text("THIS WEEK")
        .font(Face.sans(10, .medium))
        .tracking(1.2)
        .foregroundColor(Paper.muted)
      HStack(spacing: 0) {
        ForEach(model.snapshot.week) { day in
          let chosen = day.day == model.day
          let isToday = day.day == model.snapshot.today
          Button(action: { model.select(day.day) }) {
            VStack(spacing: 5) {
              ZStack {
                Circle()
                  .fill(chosen ? Paper.accent : Color.clear)
                  .frame(width: 24, height: 24)
                if !chosen && isToday {
                  Circle().strokeBorder(Paper.accent, lineWidth: 1).frame(width: 24, height: 24)
                }
                Text(letter(day.day))
                  .font(Face.sans(12, .medium))
                  .foregroundColor(chosen ? Paper.paper : (isToday ? Paper.accent : Paper.muted))
              }
              Text(hhmm(day.minutes))
                .font(Face.sans(10))
                .monospacedDigit()
                .foregroundColor(chosen ? Paper.accent : (day.minutes > 0 ? Paper.secondary : Paper.faint))
            }
            .frame(maxWidth: .infinity)
            .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .help(long(day.day))
          .accessibilityLabel("\(long(day.day)), \(hhmm(day.minutes))")
        }
      }
    }
    .padding(.horizontal, 12)
    .padding(.top, 12)
    .padding(.bottom, 12)
  }

  private func date(_ iso: String) -> Date? {
    let f = DateFormatter()
    f.dateFormat = "yyyy-MM-dd"
    f.timeZone = TimeZone(identifier: "UTC")
    return f.date(from: iso)
  }

  private func letter(_ iso: String) -> String {
    guard let d = date(iso) else { return "·" }
    let f = DateFormatter()
    f.dateFormat = "EEEEE"
    f.timeZone = TimeZone(identifier: "UTC")
    return f.string(from: d)
  }

  private func long(_ iso: String) -> String {
    guard let d = date(iso) else { return iso }
    let f = DateFormatter()
    f.dateStyle = .full
    f.timeZone = TimeZone(identifier: "UTC")
    return f.string(from: d)
  }
}

/* ------------------------------------------------------------- the day */

/* The day, up to a point.
 *
 * Not a scrolling list: a menu bar panel is a glance at today, and a day
 * with thirty sittings in it is a day to read in the timesheet, which is one
 * press away. Capping it keeps the panel a sensible height, says plainly how
 * much is not shown, and -- not nothing -- means the panel can be drawn to a
 * picture, which a ScrollView cannot. */
private struct Rows: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  private let cap = 8

  var body: some View {
    let rows = model.rows
    Group {
      if rows.isEmpty {
        VStack(spacing: 4) {
          Text(model.day == model.snapshot.today ? "Nothing tracked today" : "Nothing tracked that day")
            .font(Face.sans(13)).foregroundColor(Paper.secondary)
          Text("Press play on a project, or add the time by hand.")
            .font(Face.sans(11)).foregroundColor(Paper.muted)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 26)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(rows.prefix(cap))) { entry in
            Row(model: model, entry: entry)
            if entry.id != rows.prefix(cap).last?.id {
              Rectangle().fill(Paper.hairline).frame(height: 1).padding(.leading, 14)
            }
          }
          if rows.count > cap {
            Button(action: { onOpen("time") }) {
              Text("\(rows.count - cap) more — open the timesheet")
                .font(Face.sans(11)).foregroundColor(Paper.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14).padding(.vertical, 8)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
          }
        }
      }
    }
  }
}

private struct Row: View {
  @ObservedObject var model: PanelModel
  var entry: Snapshot.Entry
  @State private var hovering = false

  var body: some View {
    let project = model.snapshot.project(entry.project)
    HStack(alignment: .center, spacing: 8) {
      VStack(alignment: .leading, spacing: 1) {
        if let client = project?.client, !client.isEmpty {
          Text(client.uppercased())
            .font(Face.sans(9, .medium)).tracking(0.9).foregroundColor(Paper.muted)
        }
        Text(project?.name ?? "Untitled project")
          .font(Face.sans(13, .medium)).foregroundColor(Paper.title).lineLimit(1)
        Text(hm(entry.minutes))
          .font(Face.figure(15)).monospacedDigit()
          .foregroundColor(entry.running ? Paper.accent : Paper.title)
        if !entry.description.isEmpty {
          Text(entry.description)
            .font(Face.sans(11)).foregroundColor(Paper.secondary).lineLimit(1)
        }
      }
      Spacer(minLength: 4)

      Button(action: {
        if entry.running { model.stop() } else { model.start(entry.project, description: entry.description, entry: entry.id) }
      }) {
        ZStack {
          Circle().strokeBorder(entry.running ? Paper.accent : Paper.border)
          Image(systemName: entry.running ? "stop.fill" : "play.fill")
            .font(.system(size: 10))
            .foregroundColor(entry.running ? Paper.accent : Paper.secondary)
            .offset(x: entry.running ? 0 : 1)
        }
        .frame(width: 28, height: 28)
      }
      .buttonStyle(.plain)
      .help(entry.running ? "Stop the timer" : "Pick this up again")
      .accessibilityLabel(entry.running
        ? "Stop the timer"
        : "Pick up " + (project?.name ?? "this entry") + " again")

      PopMenu(items: [
        .init(title: "Edit…") {
          model.sheet = PanelModel.Draft(entryID: entry.id, project: entry.project, description: entry.description, minutes: entry.minutes, billable: entry.billable)
        },
        .separator,
        .init(title: "Delete entry") { model.delete(entry) },
      ]) {
        Image(systemName: "ellipsis")
          .font(.system(size: 12))
          .foregroundColor(Paper.muted)
          .frame(width: 22, height: 28)
          .contentShape(Rectangle())
      }
      .help("Edit or delete this entry")
      .accessibilityLabel("More for " + (project?.name ?? "this entry"))
    }
    .padding(.horizontal, 14)
    .padding(.vertical, 9)
    .background(entry.running ? Paper.accentSurface : (hovering ? Paper.sunken : Color.clear))
    .onHover { hovering = $0 }
  }
}

private struct Footer: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  var body: some View {
    HStack(spacing: 0) {
      /* No bare-letter shortcuts here. They would fire while the
         description field had focus, so a person adding "notes" would open
         a second add sheet on the n. The Timer menu carries ⌘N and ⌘T,
         which AppKit resolves properly and which typing cannot trip. */
      FooterButton(symbol: "plus", title: "Add time") {
        model.sheet = PanelModel.Draft(entryID: nil, project: model.snapshot.latest?.project ?? model.snapshot.projects.first?.id)
      }
      Spacer(minLength: 0)
      FooterButton(symbol: "clock", title: "Open Timesheet") { onOpen("time") }
    }
    .padding(.horizontal, 10)
    .padding(.vertical, 8)
  }
}

private struct FooterButton: View {
  var symbol: String
  var title: String
  var action: () -> Void
  @State private var hovering = false

  var body: some View {
    Button(action: action) {
      HStack(spacing: 7) {
        Image(systemName: symbol).font(.system(size: 12)).foregroundColor(Paper.secondary)
        Text(title).font(Face.sans(13)).foregroundColor(Paper.title)
      }
      .padding(.horizontal, 10)
      .padding(.vertical, 6)
      .background(RoundedRectangle(cornerRadius: 7).fill(hovering ? Paper.sunken : Color.clear))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .onHover { hovering = $0 }
  }
}

/* ------------------------------------------------------- adding by hand */

/* In place rather than in a sheet: a popover that grows a sheet is a window
   inside a thing that is not a window, and the extension's panel put this
   in the same spot. */
private struct AddTime: View {
  @ObservedObject var model: PanelModel
  @State var draft: PanelModel.Draft
  @State private var duration: String = ""
  @FocusState private var focus: Bool

  init(model: PanelModel, draft: PanelModel.Draft) {
    self.model = model
    _draft = State(initialValue: draft)
    _duration = State(initialValue: draft.minutes > 0 ? hm(draft.minutes) : "")
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      Text(draft.entryID == nil ? "Add time" : "Edit entry")
        .font(Face.sans(13, .semibold)).foregroundColor(Paper.title)

      PopMenu(items: model.snapshot.projects.map { project in
        .init(title: project.client.isEmpty ? project.name : "\(project.name) — \(project.client)") {
          draft.project = project.id
        }
      }) {
        HStack {
          Text(model.snapshot.project(draft.project)?.name ?? "Choose a project")
            .font(Face.sans(13))
            .foregroundColor(draft.project == nil ? Paper.muted : Paper.title)
          Spacer()
          Image(systemName: "chevron.up.chevron.down").font(.system(size: 9)).foregroundColor(Paper.muted)
        }
        .padding(.horizontal, 10).padding(.vertical, 7)
        .background(RoundedRectangle(cornerRadius: 7).fill(Paper.raised))
        .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(Paper.border))
        .contentShape(Rectangle())
      }

      HStack(spacing: 8) {
        TextField("1h 30", text: $duration)
          .textFieldStyle(.plain)
          .font(Face.sans(13))
          .foregroundColor(Paper.title)
          .padding(.horizontal, 10).padding(.vertical, 7)
          .background(RoundedRectangle(cornerRadius: 7).fill(Paper.raised))
          .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(Paper.border))
          .frame(width: 96)
          .focused($focus)
        TextField("What were you doing?", text: $draft.description)
          .textFieldStyle(.plain)
          .font(Face.sans(13))
          .foregroundColor(Paper.title)
          .padding(.horizontal, 10).padding(.vertical, 7)
          .background(RoundedRectangle(cornerRadius: 7).fill(Paper.raised))
          .overlay(RoundedRectangle(cornerRadius: 7).strokeBorder(Paper.border))
      }

      Toggle(isOn: $draft.billable) {
        Text("Billable").font(Face.sans(12)).foregroundColor(Paper.secondary)
      }
      .toggleStyle(.checkbox)

      HStack(spacing: 8) {
        Chip(title: draft.entryID == nil ? "Add it" : "Save", prominent: true) {
          var out = draft
          out.minutes = parseDuration(duration) ?? draft.minutes
          guard out.project != nil, out.minutes > 0 else { return }
          model.sheet = nil
          model.save(out)
        }
        .keyboardShortcut(.defaultAction)
        Chip(title: "Cancel") { model.sheet = nil }
          .keyboardShortcut(.cancelAction)
      }
    }
    .padding(14)
    .frame(maxWidth: .infinity, alignment: .leading)
    /* Asked for its own height rather than given one: the panel is a stack
       of fixed things, and a stack squeezed into a popover that has not
       resized yet compresses whatever will compress -- which is how the
       sheet's own title ended up underneath the strip above it. */
    .fixedSize(horizontal: false, vertical: true)
    .background(Paper.sunken)
    .overlay(alignment: .bottom) { Rectangle().fill(Paper.hairline).frame(height: 1) }
    .tint(Paper.accent)
    .onAppear { focus = true }
  }
}

/* "90", "1:30", "1h30", "1h 30m", "1.5h" -- what a person types when asked
   for a length of time, rather than one blessed spelling of it. */
func parseDuration(_ text: String) -> Int? {
  let s = text.trimmingCharacters(in: .whitespaces).lowercased()
  guard !s.isEmpty else { return nil }
  if s.contains(":") {
    let parts = s.split(separator: ":")
    let h = Int(parts.first ?? "0") ?? 0
    let m = parts.count > 1 ? (Int(parts[1]) ?? 0) : 0
    return h * 60 + m
  }
  if let h = s.range(of: "h") {
    let hours = Double(s[s.startIndex..<h.lowerBound].trimmingCharacters(in: .whitespaces)) ?? 0
    let rest = s[h.upperBound...].replacingOccurrences(of: "m", with: "").trimmingCharacters(in: .whitespaces)
    let mins = Int(rest) ?? 0
    return Int(hours * 60) + mins
  }
  if s.hasSuffix("m") { return Int(s.dropLast().trimmingCharacters(in: .whitespaces)) }
  return Int(s)
}

/* A REAL MENU.
 *
 * SwiftUI's Menu would do, and does not: it has to be stripped of its
 * indicator and its border to sit in a row this size, and it draws as a
 * placeholder in anything that renders the view rather than hosts it --
 * which is how the panel's own picture came back with a yellow "not
 * supported" square where the ⋯ belongs.
 *
 * An NSMenu is what a Mac opens anyway. It walks with the arrow keys, reads
 * itself to VoiceOver, and knows where the screen edge is.
 */
struct PopMenu<Label: View>: View {
  var items: [Item]
  @ViewBuilder var label: () -> Label

  struct Item {
    var title: String
    var divider = false
    var action: () -> Void = {}
    static var separator: Item { Item(title: "", divider: true) }
  }

  var body: some View {
    Button(action: show) { label() }
      .buttonStyle(.plain)
  }

  private func show() {
    let menu = NSMenu()
    for item in items {
      if item.divider { menu.addItem(.separator()); continue }
      let target = MenuAction(item.action)
      let entry = NSMenuItem(title: item.title, action: #selector(MenuAction.fire), keyEquivalent: "")
      entry.target = target
      /* Held by the item, or the target is gone before the menu is read. */
      entry.representedObject = target
      menu.addItem(entry)
    }
    /* in: nil means the point is in screen coordinates, which is where the
       pointer already is. */
    menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
  }
}

final class MenuAction: NSObject {
  private let run: () -> Void
  init(_ run: @escaping () -> Void) { self.run = run }
  @objc func fire() { run() }
}

/* ---------------------------------------------------------------- bits */

private struct Chip: View {
  var title: String
  var prominent: Bool = false
  var action: () -> Void
  @State private var hovering = false

  var body: some View {
    Button(action: action) {
      Text(title)
        .font(Face.sans(12, .medium))
        .foregroundColor(prominent ? Paper.title : Paper.secondary)
        .padding(.horizontal, 11)
        .padding(.vertical, 5)
        .background(
          RoundedRectangle(cornerRadius: 7)
            .fill(prominent ? Paper.raised : (hovering ? Paper.raised.opacity(0.7) : Color.clear))
        )
        .overlay(
          RoundedRectangle(cornerRadius: 7)
            .strokeBorder(prominent ? Paper.border : Color.clear)
        )
    }
    .buttonStyle(.plain)
    .onHover { hovering = $0 }
  }
}

private struct Welcome: View {
  var onConnect: () -> Void
  var onOpen: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      Image(systemName: "clock")
        .font(.system(size: 20))
        .foregroundColor(Paper.accent)
        .frame(width: 44, height: 44)
        .background(RoundedRectangle(cornerRadius: 10).fill(Paper.accentSurface))
        .rotationEffect(.degrees(-4))
        .padding(.bottom, 13)
      Text("Connect this Mac")
        .font(Face.figure(19)).foregroundColor(Paper.title)
      Text("It tracks against the projects on your desk, so it needs to know whose desk it is. There is no password to type — connecting picks up the session you already have.")
        .font(Face.sans(12))
        .foregroundColor(Paper.secondary)
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .padding(.top, 7)
      HStack(spacing: 8) {
        Chip(title: "Connect", prominent: true, action: onConnect)
        Chip(title: "Open Involets", action: onOpen)
      }
      .padding(.top, 18)
    }
    .padding(.horizontal, 24)
    .padding(.vertical, 26)
    .frame(width: 380)
  }
}
