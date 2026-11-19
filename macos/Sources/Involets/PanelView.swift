import SwiftUI

/* The panel, drawn the way the Chrome extension's popup is drawn.
 *
 * Four versions of this have existed. The Chrome popup in a web view (right,
 * and unable to be a Mac app); the product's paper drawn natively; the Mac's
 * own materials and Liquid Glass; and this one, October 2026, which is the
 * second idea done properly: the popup, line for line, in SwiftUI.
 *
 * The popup is the desk's own timer panel (IVC.TimerPanel in
 * involets-chrome.jsx) under a head with the wordmark and the account
 * (Head in involets-ext.jsx). So this is too:
 *
 *   head      the wordmark, then whose account, which opens a menu
 *   day row   ‹ TODAY • 4 OCT ›, and Today when you have walked away from it
 *   week      seven days: a letter in a circle, the day's total under it
 *   rows      client, project, the time, what it was; play or stop, and ⋯
 *   footer    Add time, Open Timesheet
 *
 * Its measures are the web's: 330 wide, 12 of paper round the panel, the
 * same type sizes, the same pills. What the Mac adds is only what a Mac
 * needs, and it is drawn in the same hand: the away question, keeping the
 * panel open, and Settings, all reached from the account's menu.
 */
let panelWidth: CGFloat = 330

struct PanelView: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void
  var onOpen: (String?) -> Void
  var onConnect: () -> Void
  var onSettings: () -> Void

  var body: some View {
    Group {
      switch model.phase {
      case .loading:
        VStack(spacing: 0) {
          Head(model: model, pinned: pinned, onPin: onPin, onOpen: onOpen, onSettings: onSettings)
          Text("One moment…")
            .font(Face.sans(13)).foregroundStyle(Paper.muted)
            .frame(maxWidth: .infinity, minHeight: 140, alignment: .topLeading)
            .padding(.horizontal, 16).padding(.vertical, 22)
        }
        .frame(width: panelWidth)
      case .signedOut:
        Welcome(onConnect: onConnect, onOpen: { onOpen(nil) })
      case .ready:
        working
      }
    }
    .background(Paper.raised)
    .environment(\.colorScheme, .light)
  }

  private var working: some View {
    VStack(spacing: 0) {
      Head(model: model, pinned: pinned, onPin: onPin, onOpen: onOpen, onSettings: onSettings)
      UpdateStrip(updater: Updater.shared)
      SpaceRow(model: model)

      if model.snapshot.offline {
        Strip(icon: "cloud-off", text: model.isRunning
              ? "The clock keeps running. It syncs when you are back."
              : ((model.snapshot.pending ?? 0) > 0
                 ? "\(model.snapshot.pending ?? 0) waiting, and sent the moment you are back."
                 : "Start and stop are kept here and sent when you are back."))
      }
      if let trouble = model.trouble { Trouble(text: trouble) { model.trouble = nil } }
      /* Only about a clock that is still running: stopped from the desk or
         with the shortcut, there is nothing left to keep or trim. */
      if model.snapshot.awaySince != nil && model.isRunning { Away(model: model) }

      VStack(spacing: 0) {
        if let draft = model.sheet {
          AddTime(model: model, draft: draft).id(draft.id)
        } else {
          DayRow(model: model)
          WeekStrip(model: model)
          Rows(model: model, onOpen: onOpen)
          Footer(model: model, onOpen: onOpen)
        }
      }
      .padding(12)
    }
    .frame(width: panelWidth)
    .fixedSize(horizontal: false, vertical: true)
  }
}

/* ------------------------------------------------------------------ head */

/* The popup's head: the wordmark, and whose week this is. Name over address,
   then the picture; the whole block is the button, and behind it is what
   belongs there. In the browser that is Open Involets and Log out; a Mac adds
   keeping the panel open and Settings, where disconnecting lives. */
private struct Head: View {
  @ObservedObject var model: PanelModel
  var pinned: Bool
  var onPin: () -> Void
  var onOpen: (String?) -> Void
  var onSettings: () -> Void
  @State private var hot = false

  var body: some View {
    HStack(spacing: 8) {
      Wordmark(height: 16)
      Spacer(minLength: 0)
      if model.snapshot.offline {
        HStack(spacing: 4) {
          Glyph(name: "cloud-off", size: 11, color: Paper.title)
          Text("Offline").font(Face.sans(11, .medium)).foregroundStyle(Paper.title)
        }
        .padding(.horizontal, 8).frame(height: 20)
        .background(Capsule().fill(Paper.butter))
        .overlay(Capsule().strokeBorder(Paper.butterEdge))
      }
      if pinned {
        IconButton(icon: "pin-off", help: "Put the panel back in the menu bar", action: onPin)
      }
      PopMenu(items: menu) {
        HStack(spacing: 8) {
          VStack(alignment: .trailing, spacing: 1) {
            Text(first).font(Face.sans(13, .medium)).foregroundStyle(Paper.title).lineLimit(1)
            if let email = email {
              Text(email).font(Face.sans(11)).foregroundStyle(Paper.faint).lineLimit(1).truncationMode(.middle)
            }
          }
          .frame(maxWidth: 170, alignment: .trailing)
          AvatarView(who: model.snapshot.who, size: 26)
        }
        .padding(EdgeInsets(top: 3, leading: 9, bottom: 3, trailing: 3))
        /* a pill: 26pt avatar in 3pt of padding, so its corner follows the avatar's */
        .background(Capsule().fill(hot ? Paper.sunken : Color.clear))
        .contentShape(Rectangle())
      }
      .onHover { hot = $0 }
      .help(email ?? "Your account")
      .accessibilityLabel("Account: " + (email ?? first))
    }
    .padding(EdgeInsets(top: 8, leading: 14, bottom: 8, trailing: 10))
    .frame(minHeight: 48)
    .overlay(alignment: .bottom) { Paper.hairline.frame(height: 1) }
  }

  private var email: String? {
    let e = model.snapshot.who?.email ?? model.snapshot.email
    return (e?.isEmpty ?? true) ? nil : e
  }

  private var first: String {
    let name = (model.snapshot.who?.name ?? "").trimmingCharacters(in: .whitespaces)
    if let word = name.split(separator: " ").first { return String(word) }
    if let email = email, let user = email.split(separator: "@").first { return String(user) }
    return "Account"
  }

  private var menu: [MenuItem] {
    [
      .init(title: "Open Involets") { onOpen(nil) },
      .init(title: pinned ? "Put the panel back in the menu bar" : "Keep the panel open", action: onPin),
      .separator,
      .init(title: "Settings…", action: onSettings),
    ]
  }
}

/* ------------------------------------------------------------- the space */

/* Which space the panel is in: your own, or a team's, as on the desk and in
   the extension. Drawn only when there is a team to switch to. A timer still
   running in another space is said, since Stop reaches it from here. */
private struct SpaceRow: View {
  @ObservedObject var model: PanelModel
  @State private var hot = false

  var body: some View {
    let teams = model.snapshot.teams
    if !teams.isEmpty {
      let cur = teams.first { $0.id == model.snapshot.space }
      HStack(spacing: 8) {
        PopMenu(items: [MenuItem(title: "Personal", checked: cur == nil) { model.switchSpace("") }]
                  + teams.map { t in MenuItem(title: t.active ? t.name : t.name + " (plan ended)", checked: t.id == cur?.id) { model.switchSpace(t.id) } }) {
          HStack(spacing: 7) {
            SpaceMark(team: cur, size: 18)
            Text(cur?.name ?? "Personal").font(Face.sans(13, .medium)).foregroundStyle(Paper.title).lineLimit(1)
            Glyph(name: "chevrons-up-down", size: 13, color: Paper.muted)
          }
          .padding(.leading, 7).padding(.trailing, 10)
          .frame(height: 30)
          .background(Capsule().fill(hot ? Paper.sunken : Paper.raised))
          .overlay(Capsule().strokeBorder(Paper.border))
          .contentShape(Capsule())
        }
        .onHover { hot = $0 }
        .help("Switch between your own space and a company's")
        .accessibilityLabel("Space: " + (cur?.name ?? "Personal"))
        Spacer(minLength: 4)
        if let away = model.snapshot.elsewhere {
          Text("Timer running in " + away.name)
            .font(Face.sans(11)).foregroundStyle(Paper.muted).lineLimit(1)
        }
      }
      .padding(EdgeInsets(top: 10, leading: 12, bottom: 0, trailing: 12))
    }
  }
}

/* A team's picture, or its first letter on black; a person for Personal. */
private struct SpaceMark: View {
  var team: Snapshot.Team?
  var size: CGFloat

  private static var cache: [String: NSImage] = [:]

  var body: some View {
    if let team = team {
      if let image = image(team.mark) {
        Image(nsImage: image).resizable().aspectRatio(contentMode: .fill)
          .frame(width: size, height: size).clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
          .overlay(RoundedRectangle(cornerRadius: 4, style: .continuous).strokeBorder(Color.black.opacity(0.1), lineWidth: 1))
      } else {
        Text(String(team.name.prefix(1)).uppercased())
          .font(Face.sans(size * 0.55, .medium)).foregroundStyle(Color.white)
          .frame(width: size, height: size)
          .background(RoundedRectangle(cornerRadius: 4, style: .continuous).fill(Color.black))
      }
    } else {
      Glyph(name: "user", size: size - 2, color: Paper.muted).frame(width: size, height: size)
    }
  }

  private func image(_ mark: String?) -> NSImage? {
    guard let mark = mark, mark.hasPrefix("data:"), let comma = mark.firstIndex(of: ",") else { return nil }
    if let hit = Self.cache[mark] { return hit }
    guard let data = Data(base64Encoded: String(mark[mark.index(after: comma)...])), let img = NSImage(data: data) else { return nil }
    Self.cache[mark] = img
    return img
  }
}

/* ------------------------------------------------------------- the day row */

/* ‹ TODAY • 4 OCT ›, the desk's heading for the selected day: the arrows step
   a day at a time and never past today, and Today comes back when you have
   walked away from it. */
private struct DayRow: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    HStack(spacing: 6) {
      IconButton(icon: "chevron-left", help: "Previous day") { model.stepDay(-1) }
      Text(title.uppercased())
        .font(Face.sans(11, .medium)).tracking(0.66)
        .foregroundStyle(Paper.muted)
        .lineLimit(1)
        .frame(maxWidth: .infinity)
      IconButton(icon: "chevron-right", help: "Next day", enabled: model.canStepForward) { model.stepDay(1) }
      if !model.isOnToday {
        PillButton(title: "Today", style: .ghost) { model.goToday() }
      }
    }
    .padding(EdgeInsets(top: 0, leading: 2, bottom: 6, trailing: 2))
  }

  /* "14 Sep", and "Today • 21 Sep" on today, so the date is there even when
     it is the obvious one. One spelling across the menu bar, the widget, the
     extension and this. */
  private var title: String {
    let date = Clock.text(model.day, "d MMM")
    if date.isEmpty { return model.day == model.today ? "Today" : "Involets" }
    return model.day == model.today ? "Today \u{2022} " + date : date
  }
}

/* -------------------------------------------------------------- the week */

private struct WeekStrip: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    HStack(spacing: 2) {
      ForEach(model.cells) { cell in
        Day(model: model, cell: cell)
      }
    }
    .padding(EdgeInsets(top: 0, leading: 4, bottom: 12, trailing: 4))
    .overlay(alignment: .bottom) { Paper.hairline.frame(height: 1) }
  }

  /* A letter in a circle and the day's total under it. The chosen day is
     the one blue with a black letter; today, when it is not chosen, is ringed
     in it. */
  private struct Day: View {
    @ObservedObject var model: PanelModel
    var cell: PanelModel.Cell

    var body: some View {
      let on = cell.day == model.day
      Button(action: { model.select(cell.day) }) {
        VStack(spacing: 3) {
          Text(String(cell.heading.prefix(1)))
            .font(Face.sans(11, .medium))
            .foregroundStyle(on || cell.isToday ? Paper.title : Paper.muted)
            .frame(width: 22, height: 22)
            .background(Circle().fill(on ? Paper.accent : Color.clear))
            .overlay(Circle().strokeBorder(!on && cell.isToday ? Paper.accent : Color.clear, lineWidth: 1))
          /* Blank rather than 0:00 while the week is on its way: a total of
             none and a total not yet known are different things. */
          Text(cell.pending ? "·" : hhmm(cell.minutes))
            .font(Face.sans(10))
            .foregroundStyle(on ? Paper.title : (cell.minutes > 0 ? Paper.secondary : Paper.faint))
        }
        .padding(.vertical, 4)
        .frame(maxWidth: .infinity)
        .contentShape(Rectangle())
      }
      .buttonStyle(Press())
      .help(cell.long)
      .accessibilityLabel("\(cell.long), \(hhmm(cell.minutes))")
    }
  }
}

/* ---------------------------------------------------------------- strips */

/* A word on butter across the top, the popup's offline strip. */
private struct Strip: View {
  var icon: String
  var text: String

  var body: some View {
    HStack(spacing: 8) {
      Glyph(name: icon, size: 12, color: Paper.secondary)
      Text(text).font(Face.sans(11)).foregroundStyle(Paper.secondary)
        .fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 0)
    }
    .padding(.horizontal, 14).padding(.vertical, 8)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Paper.butterEdge.frame(height: 1) }
  }
}

/* The question nobody was ever asked: background.js has recorded the moment
   you went idle since the day it was written, /api/timer/trim has been able
   to stop the clock at that moment for just as long, and nothing ever put
   the question. It waits here rather than arriving as a notification — the
   extension's own page promises no prompts about idle time. */
private struct Away: View {
  @ObservedObject var model: PanelModel

  var body: some View {
    let since = Date(timeIntervalSince1970: (model.snapshot.awaySince ?? 0) / 1000)
    /* To the moment you came back, not to the moment the panel was opened. */
    let back = model.snapshot.awayUntil.map { Date(timeIntervalSince1970: $0 / 1000) } ?? Date()
    let minutes = max(1, Int(back.timeIntervalSince(since) / 60))
    let locked = model.snapshot.awayKind == "locked"

    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .top, spacing: 9) {
        Glyph(name: locked ? "lock" : "clock", size: 14, color: Paper.secondary)
          .padding(.top, 1)
        Text("The clock kept going while \(locked ? "your Mac was locked" : "you were away") for about \(hmLong(minutes)).")
          .font(Face.sans(13)).foregroundStyle(Paper.title)
          .fixedSize(horizontal: false, vertical: true)
      }
      HStack(spacing: 8) {
        PillButton(title: "Keep it", style: .primary) { model.keepAway() }
        PillButton(title: "Stop it at " + since.formatted(date: .omitted, time: .shortened), style: .secondary) { model.trimAway() }
      }
      .padding(.leading, 23)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 14).padding(.vertical, 12)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Paper.butterEdge.frame(height: 1) }
  }
}

/* A newer Involets on the website (Updater.swift). Offered, with Later; or,
   when the website no longer works with this version, said as that, on the
   coral that means something will go wrong, with no way to put it off. */
private struct UpdateStrip: View {
  @ObservedObject var updater: Updater

  var body: some View {
    if updater.showsStrip, let v = updater.latest?.version {
      let required = updater.required
      VStack(alignment: .leading, spacing: 10) {
        HStack(alignment: .top, spacing: 9) {
          Glyph(name: required ? "triangle-alert" : "download", size: 14, color: required ? Paper.coral : Paper.title)
            .padding(.top, 1)
          VStack(alignment: .leading, spacing: 2) {
            Text(required ? "Update Involets to keep tracking" : "Involets \(v) is available")
              .font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
            Text(required
                 ? "This version no longer works with Involets on the web, so the timer may stop starting, stopping or showing your week."
                 : "Involets shows what is new, installs it and opens again. A running timer keeps running.")
              .font(Face.sans(12)).foregroundStyle(Paper.secondary)
              .fixedSize(horizontal: false, vertical: true)
          }
        }
        HStack(spacing: 8) {
          PillButton(title: required ? "Update now" : "Update", style: .primary) {
            updater.confirmAndInstall()
          }
          if !required {
            PillButton(title: "Later", style: .secondary) { updater.snooze() }
          }
        }
        .padding(.leading, 23)
        if case .failed(let why) = updater.phase {
          Text(why).font(Face.sans(12)).foregroundStyle(Paper.coral)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.leading, 23)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.horizontal, 14).padding(.vertical, 12)
      .background(required ? Color(hex: 0xFCE9E7) : Paper.accentSurface)
      .overlay(alignment: .bottom) { (required ? Color(hex: 0xF5C9C4) : Paper.accent).frame(height: 1) }
    }
  }
}

/* The account refused something. Said plainly, and only while it is true. */
private struct Trouble: View {
  var text: String
  var dismiss: () -> Void

  var body: some View {
    HStack(spacing: 10) {
      Glyph(name: "triangle-alert", size: 14, color: Paper.coral)
      Text(text).font(Face.sans(12)).foregroundStyle(Paper.title)
        .lineLimit(3).fixedSize(horizontal: false, vertical: true)
      Spacer(minLength: 4)
      PillButton(title: "OK", style: .secondary, action: dismiss)
    }
    .padding(.horizontal, 14).padding(.vertical, 9)
    .background(Paper.butter)
    .overlay(alignment: .bottom) { Paper.butterEdge.frame(height: 1) }
  }
}

/* ------------------------------------------------------------------ rows */

/* The day, up to a point. Not a scrolling list: a menu bar panel is a glance
   at today, and a day with thirty sittings in it is a day to read in the
   timesheet, which is one press away. */
private struct Rows: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  private let cap = 6

  var body: some View {
    let rows = model.rows
    Group {
      if rows.isEmpty {
        Empty(model: model, onOpen: onOpen)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(rows.prefix(cap))) { entry in
            Row(model: model, entry: entry)
          }
          if rows.count > cap {
            Button(action: { onOpen("time") }) {
              Text("\(rows.count - cap) more in the timesheet")
                .font(Face.sans(12)).foregroundStyle(Paper.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 10).padding(.vertical, 8)
                .contentShape(Rectangle())
            }
            .buttonStyle(Press())
          }
        }
        .padding(.horizontal, -6)
        .padding(.top, 6)
        .padding(.bottom, 8)
      }
    }
  }
}

/* Nothing on the day: a small tilted tile, a line, and the next act. */
private struct Empty: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  var body: some View {
    let none = model.snapshot.trackable.isEmpty
    let today = model.day == model.today
    VStack(spacing: 9) {
      Glyph(name: none ? "folder-plus" : (today ? "timer" : "calendar"), size: 17, color: Paper.title)
        .frame(width: 34, height: 34)
        /* round, as the desk draws an icon's tile */
        .background(Circle().fill(none ? Paper.lavender : Paper.cream))
        .rotationEffect(.degrees(-4))
      Text(none ? "No projects yet" : (today ? "Nothing tracked today" : "Nothing tracked on " + Clock.text(model.day, "d MMM")))
        .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
      if none || !today {
        Text(none ? "Time is tracked against a project, so that is where to start." : "A quiet day. You can still add the time you worked.")
          .font(Face.sans(13)).foregroundStyle(Paper.muted)
          .multilineTextAlignment(.center)
          .frame(maxWidth: 210)
          .fixedSize(horizontal: false, vertical: true)
      }
      if none {
        PillButton(title: "New project", icon: "plus", style: .secondary) { onOpen("projects") }
      } else if today {
        PillButton(title: "Start a timer", icon: "play", style: .secondary) {
          let recent = model.snapshot.latest?.project
          let seed = model.snapshot.project(recent)?.tracksTime == true ? recent : model.snapshot.trackable.first?.id
          model.sheet = PanelModel.Draft(entryID: nil, project: seed, day: model.day)
        }
      }
    }
    .frame(maxWidth: .infinity)
    .padding(EdgeInsets(top: 22, leading: 14, bottom: 18, trailing: 14))
  }
}

private struct Row: View {
  @ObservedObject var model: PanelModel
  var entry: Snapshot.Entry
  @State private var hovering = false

  var body: some View {
    let project = model.snapshot.project(entry.project)
    let live = entry.running
    HStack(alignment: .top, spacing: 10) {
      VStack(alignment: .leading, spacing: 1) {
        if let client = project?.client, !client.isEmpty {
          Text(client.uppercased())
            .font(Face.sans(11, .medium)).tracking(0.66)
            .foregroundStyle(Paper.muted).lineLimit(1)
        }
        Text(project?.name ?? "Untitled project")
          .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
          .lineLimit(2).fixedSize(horizontal: false, vertical: true)
        /* as the popup draws a row's duration (.iv-duration-lg in the skin):
           Inter Medium, tight; equal-width digits only while it runs */
        Text(hhmm(entry.minutes))
          .font(live ? Face.sans(15, .medium).monospacedDigit() : Face.sans(15, .medium)).tracking(-0.3)
          .foregroundStyle(Paper.title)
          .padding(.top, 1)
        if !entry.description.isEmpty {
          Text(entry.description)
            .font(Face.sans(13)).foregroundStyle(Paper.secondary)
            .lineLimit(1).truncationMode(.tail)
            .help(entry.description)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)

      HStack(spacing: 2) {
        Button(action: {
          if live { model.stop() } else { model.start(entry.project, description: entry.description, entry: entry.id) }
        }) {
          Glyph(name: live ? "square" : "play", size: 12, color: live ? Paper.title : Paper.secondary)
            .frame(width: 28, height: 28)
            .background(Circle().fill(Paper.raised))
            .overlay(Circle().strokeBorder(live ? Paper.accent : Paper.border, lineWidth: live ? 1.5 : 1))
            .contentShape(Circle())
        }
        .buttonStyle(Press())
        .help(live ? "Stop the timer" : "Pick this up again")
        .accessibilityLabel(live ? "Stop the timer" : "Pick up " + (project?.name ?? "this entry") + " again")

        PopMenu(items: [
          .init(title: "Edit entry") {
            model.sheet = PanelModel.Draft(entryID: entry.id, project: entry.project, description: entry.description, minutes: entry.minutes, billable: entry.billable, day: entry.day)
          },
          .separator,
          .init(title: "Delete entry") { model.delete(entry) },
        ]) {
          IconFace(icon: "ellipsis")
        }
        .help("Edit or delete this entry")
        .accessibilityLabel("Actions for " + (project?.name ?? "this entry"))
      }
    }
    .padding(.horizontal, 10).padding(.vertical, 8)
    .background(
      RoundedRectangle(cornerRadius: 8, style: .continuous)
        .fill(live ? Paper.accentSurface : (hovering ? Paper.sunken : Color.clear))
    )
    .onHover { hovering = $0 }
    .animation(.easeOut(duration: 0.12), value: hovering)
  }
}

/* ---------------------------------------------------------------- footer */

/* Add time and Open Timesheet, the desk's own footer: two quiet buttons on a
   hairline, and nothing else competing with the day. */
private struct Footer: View {
  @ObservedObject var model: PanelModel
  var onOpen: (String?) -> Void

  var body: some View {
    HStack(spacing: 6) {
      if !model.snapshot.trackable.isEmpty {
        PillButton(title: "Add time", icon: "plus", style: .ghost) {
          let recent = model.snapshot.latest?.project
          let seed = model.snapshot.project(recent)?.tracksTime == true ? recent : model.snapshot.trackable.first?.id
          model.sheet = PanelModel.Draft(entryID: nil, project: seed, day: model.day)
        }
        .help("Start a timer, or add time by hand")
      }
      Spacer(minLength: 0)
      PillButton(title: "Open Timesheet", icon: "clock", style: .ghost) { onOpen("time") }
    }
    .padding(.top, 8)
    .overlay(alignment: .top) { Paper.hairline.frame(height: 1) }
  }
}

/* -------------------------------------------------------- adding by hand */

/* The desk's one timer editor (IVC.TimerSheet), in place rather than in a
   sheet: a popover that grows a sheet is a window inside a thing that is not
   a window. One button, and the duration field decides what it does: empty
   starts the clock, a length files it (sheetIntent in involets-chrome.jsx,
   PanelModel.Intent here). */
private struct AddTime: View {
  @ObservedObject var model: PanelModel
  @State var draft: PanelModel.Draft
  @State private var duration: String = ""
  @FocusState private var focus: Bool

  init(model: PanelModel, draft: PanelModel.Draft) {
    self.model = model
    var seeded = draft
    if seeded.day == nil { seeded.day = model.day }
    _draft = State(initialValue: seeded)
    _duration = State(initialValue: draft.minutes > 0 ? hm(draft.minutes) : "")
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      Text(title).font(Face.figure(17, .medium)).foregroundStyle(Paper.title)

      if shut {
        /* The same sentence the desk and the extension say, because it is
           the same fact about the account. */
        VStack(alignment: .leading, spacing: 4) {
          Text("No hourly project to track against")
            .font(Face.sans(13, .medium)).foregroundStyle(Paper.title)
          Text(model.snapshot.projects.isEmpty
               ? "Time is tracked by the hour. Add an hourly project and the clock has somewhere to go."
               : "Time is tracked by the hour, and every project you have is priced at a fixed value. Add an hourly project and the clock has somewhere to go.")
            .font(Face.sans(12)).foregroundStyle(Paper.secondary)
            .fixedSize(horizontal: false, vertical: true)
        }
      } else {
        Labelled("Project") {
          PopMenu(items: model.snapshot.trackable.map { project in
            .init(title: project.client.isEmpty ? project.name : "\(project.name) · \(project.client)") {
              draft.project = project.id
            }
          }) {
            HStack {
              Text(model.snapshot.project(draft.project)?.name ?? "Choose a project")
                .font(Face.sans(13))
                .foregroundStyle(draft.project == nil ? Paper.muted : Paper.title)
                .lineLimit(1)
              Spacer()
              Glyph(name: "chevron-down", size: 13, color: Paper.muted)
            }
            .fieldShape()
            .contentShape(Rectangle())
          }
        }

        HStack(alignment: .top, spacing: 8) {
          Labelled("Time") {
            TextField("1:30", text: $duration)
              .textFieldStyle(.plain).font(Face.sans(13)).foregroundStyle(Paper.title)
              .accessibilityLabel("Time")
              .focused($focus)
              .fieldShape()
          }
          .frame(width: 96)
          Labelled("Date") {
            DatePicker("Date", selection: dayBinding, displayedComponents: .date)
              .datePickerStyle(.field)
              .labelsHidden()
              .font(Face.sans(13))
              .fixedSize()
              .frame(maxWidth: .infinity, alignment: .leading)
              .fieldShape()
          }
        }

        Labelled("What were you doing?") {
          TextField("Optional", text: $draft.description)
            .textFieldStyle(.plain).font(Face.sans(13)).foregroundStyle(Paper.title)
            .accessibilityLabel("What were you doing?")
            .fieldShape()
        }

        HStack(spacing: 10) {
          Switch(isOn: $draft.billable)
            .accessibilityLabel("Billable")
          Text("Billable").font(Face.sans(13)).foregroundStyle(Paper.title)
          Spacer(minLength: 0)
          if !isToday {
            PillButton(title: "Today", style: .ghost) { draft.day = PanelModel.localDay }
          }
        }
      }

      HStack(spacing: 8) {
        if !shut {
          PillButton(title: primaryTitle, icon: intent == .start ? "play" : nil, style: .primary, enabled: ready) {
            guard ready else { return }
            if intent == .start {
              guard let project = draft.project else { return }
              model.sheet = nil
              model.start(project, description: draft.description, billable: draft.billable)
            } else {
              commit()
            }
          }
          .keyboardShortcut(.defaultAction)
        }
        PillButton(title: shut ? "Close" : "Cancel", style: .secondary) { model.sheet = nil }
          .keyboardShortcut(.cancelAction)
        Spacer(minLength: 0)
      }
      .padding(.top, 2)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.horizontal, 2)
    .fixedSize(horizontal: false, vertical: true)
    .tint(Paper.title)
    .onAppear { focus = true }
  }

  private var typed: Int? { parseDuration(duration) }

  /* An account with no hourly project cannot be asked any of this. */
  private var shut: Bool { draft.entryID == nil && model.snapshot.trackable.isEmpty }

  private var intent: PanelModel.Intent {
    PanelModel.Intent.of(
      entryID: draft.entryID,
      typedMinutes: typed ?? 0,
      day: draft.day ?? model.day,
      today: PanelModel.localDay
    )
  }

  private var title: String { shut ? "Track time" : intent.sheetTitle }
  private var primaryTitle: String { intent.primaryTitle }

  /* An edit only needs a project. Zero is a perfectly ordinary length for
     the entry a running timer is filling. */
  private var ready: Bool {
    guard draft.project != nil else { return false }
    /* Typed but not readable ("about an hour", "-30"): the button waits
       rather than quietly starting a clock instead of logging the time. */
    if !duration.trimmingCharacters(in: .whitespaces).isEmpty && typed == nil { return false }
    return intent != .add || draft.entryID != nil || (typed ?? 0) > 0
  }

  private var isToday: Bool { (draft.day ?? model.day) == PanelModel.localDay }

  /* The stored day is an ISO string; the picker speaks Date. Both ends go
     through the LOCAL formatter: Clock.iso reads and writes UTC, so a date
     parsed there arrives at midnight UTC and a picker west of Greenwich
     draws it as the day before. */
  private var dayBinding: Binding<Date> {
    Binding(
      get: { Clock.localFormatter.date(from: draft.day ?? model.day) ?? Date() },
      set: { draft.day = Clock.localFormatter.string(from: $0) }
    )
  }

  private func commit() {
    var out = draft
    out.minutes = typed ?? draft.minutes
    guard out.project != nil else { return }
    model.sheet = nil
    model.save(out)
  }
}

/* A field's label above it, the design system's way. */
private struct Labelled<Content: View>: View {
  var label: String
  @ViewBuilder var content: Content
  init(_ label: String, @ViewBuilder content: () -> Content) { self.label = label; self.content = content() }

  var body: some View {
    VStack(alignment: .leading, spacing: 5) {
      Text(label).font(Face.sans(12, .medium)).foregroundStyle(Paper.title)
      content
    }
  }
}

extension View {
  /* The design system's field: a grey pill with a hairline edge. */
  func fieldShape() -> some View {
    self
      .padding(.horizontal, 12)
      .frame(height: 34)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(Capsule().fill(Paper.sunken))
      .overlay(Capsule().strokeBorder(Paper.border))
  }
}

/* "90", "1:30", "1h30", "1h 30m", "1.5h", "1.5", "45 mins", "2 hours" --
   what a person types when asked for a length of time, rather than one
   blessed spelling of it. A bare whole number is minutes, a bare decimal is
   hours. Anything else, or anything negative, is nil: not readable. */
func parseDuration(_ text: String) -> Int? {
  var s = text.trimmingCharacters(in: .whitespaces).lowercased()
  guard !s.isEmpty, !s.hasPrefix("-") else { return nil }
  if s.contains(":") {
    let parts = s.split(separator: ":", omittingEmptySubsequences: false)
    guard parts.count == 2, let h = Int(parts[0].trimmingCharacters(in: .whitespaces)),
          let m = Int(parts[1].trimmingCharacters(in: .whitespaces)), m < 60 else { return nil }
    return h * 60 + m
  }
  for (word, unit) in [("hours", "h"), ("hour", "h"), ("hrs", "h"), ("hr", "h"),
                       ("minutes", "m"), ("minute", "m"), ("mins", "m"), ("min", "m")] {
    s = s.replacingOccurrences(of: word, with: unit)
  }
  s = s.replacingOccurrences(of: " ", with: "")
  if let h = s.firstIndex(of: "h") {
    guard let hours = Double(s[s.startIndex..<h]) else { return nil }
    var rest = String(s[s.index(after: h)...])
    if rest.hasSuffix("m") { rest.removeLast() }
    guard let minutes = rest.isEmpty ? 0 : Int(rest) else { return nil }
    return Int((hours * 60).rounded()) + minutes
  }
  if s.hasSuffix("m") { return Int(s.dropLast()) }
  if let minutes = Int(s) { return minutes }
  if let hours = Double(s) { return Int((hours * 60).rounded()) }
  return nil
}

/* ------------------------------------------------------------- controls */

/* THE PRESS HAS TO ANSWER. Every button here acknowledges the click before
   the network does, or a press followed by a round trip reads as missed. */
struct Press: ButtonStyle {
  /* ButtonStyle reads the environment through a view, not on its own */
  func makeBody(configuration: Configuration) -> some View {
    Pressed(configuration: configuration)
  }

  /* eases out with no overshoot; under Reduce Motion the dim alone answers */
  private struct Pressed: View {
    let configuration: Configuration
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
      configuration.label
        .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
        .opacity(configuration.isPressed ? 0.75 : 1)
        .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
  }
}

/* The design system's three buttons, all pills: black primary, white with a
   grey edge secondary, and ghost, which is only a label until the pointer is
   on it. */
struct PillButton: View {
  enum Style { case primary, secondary, ghost }
  var title: String
  var icon: String?
  var style: Style = .secondary
  var enabled = true
  var action: () -> Void
  @State private var hot = false

  var body: some View {
    Button(action: { if enabled { action() } }) {
      HStack(spacing: 6) {
        if let icon { Glyph(name: icon, size: 15, color: ink) }
        Text(title).font(Face.sans(13, .medium)).foregroundStyle(ink).lineLimit(1)
      }
      .padding(.horizontal, style == .ghost ? 10 : 14)
      .frame(height: 32)
      .background(Capsule().fill(fill))
      .overlay(Capsule().strokeBorder(style == .secondary ? Paper.border : Color.clear))
      .contentShape(Capsule())
      .opacity(enabled ? 1 : 0.45)
    }
    .buttonStyle(Press())
    .onHover { hot = $0 && enabled }
    .animation(.easeOut(duration: 0.12), value: hot)
  }

  private var ink: Color { style == .primary ? .white : Paper.title }

  private var fill: Color {
    switch style {
    case .primary: return hot ? Color(hex: 0x262626) : .black
    case .secondary: return hot ? Paper.sunken : Paper.raised
    case .ghost: return hot ? Paper.sunken : Color.clear
    }
  }
}

/* A 28-point round ghost button holding one icon. */
struct IconButton: View {
  var icon: String
  var help: String
  var enabled = true
  var action: () -> Void

  var body: some View {
    Button(action: { if enabled { action() } }) {
      IconFace(icon: icon, enabled: enabled)
    }
    .buttonStyle(Press())
    .help(help)
    .accessibilityLabel(help)
  }
}

struct IconFace: View {
  var icon: String
  var enabled = true
  @State private var hot = false

  var body: some View {
    Glyph(name: icon, size: 16, color: enabled ? Paper.secondary : Paper.grey2)
      .frame(width: 30, height: 30)
      .background(Circle().fill(hot && enabled ? Paper.sunken : Color.clear))
      .contentShape(Circle())
      .onHover { hot = $0 }
  }
}

/* The design system's switch: a black track when it is on, a white knob
   that slides, grey when it is off. */
struct Switch: View {
  @Binding var isOn: Bool
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  var enabled = true

  var body: some View {
    Button(action: { if enabled { isOn.toggle() } }) {
      ZStack(alignment: isOn ? .trailing : .leading) {
        Capsule().fill(isOn ? Color.black : Paper.grey2)
        Circle().fill(Color.white)
          .shadow(color: .black.opacity(0.22), radius: 1, y: 1)
          .padding(2)
      }
      .frame(width: 36, height: 22)
      .opacity(enabled ? 1 : 0.45)
      .animation(reduceMotion ? nil : .spring(response: 0.25, dampingFraction: 1), value: isOn)
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(.isButton)
    .accessibilityValue(isOn ? "On" : "Off")
  }
}

/* A REAL MENU. An NSMenu is what a Mac opens anyway: it walks with the arrow
   keys, reads itself to VoiceOver, and knows where the screen edge is. */
struct MenuItem {
  var title: String
  var divider = false
  var checked = false
  var action: () -> Void = {}
  init(title: String, divider: Bool = false, checked: Bool = false, action: @escaping () -> Void = {}) {
    self.title = title; self.divider = divider; self.checked = checked; self.action = action
  }
  static var separator: MenuItem { MenuItem(title: "", divider: true) }
}

struct PopMenu<Label: View>: View {
  typealias Item = MenuItem
  var items: [MenuItem]
  @ViewBuilder var label: () -> Label

  var body: some View {
    Button(action: show) { label() }
      .buttonStyle(Press())
  }

  private func show() {
    let menu = NSMenu()
    menu.appearance = NSAppearance(named: .aqua)
    for item in items {
      if item.divider { menu.addItem(.separator()); continue }
      let target = MenuAction(item.action)
      let entry = NSMenuItem(title: item.title, action: #selector(MenuAction.fire), keyEquivalent: "")
      entry.target = target
      entry.state = item.checked ? .on : .off
      /* Held by the item, or the target is gone before the menu is read. */
      entry.representedObject = target
      menu.addItem(entry)
    }
    menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
  }
}

final class MenuAction: NSObject {
  private let run: () -> Void
  init(_ run: @escaping () -> Void) { self.run = run }
  @objc func fire() { run() }
}

/* --------------------------------------------------------- not connected */

/* The Involets wordmark, the same drawing the desk and the extension carry
   (public/app/logo/involets-full.svg, copied in by build.sh), in black. */
struct Wordmark: View {
  var height: CGFloat = 30

  private static let image: NSImage? = {
    guard
      let url = Bundle.main.url(forResource: "involets-full", withExtension: "svg", subdirectory: "Resources"),
      let image = NSImage(contentsOf: url)
    else { return nil }
    image.isTemplate = true
    return image
  }()

  var body: some View {
    if let image = Self.image {
      Image(nsImage: image)
        .renderingMode(.template)
        .resizable()
        .aspectRatio(contentMode: .fit)
        .frame(height: height)
        .foregroundStyle(Color.black)
        .accessibilityLabel("Involets")
    } else {
      Text("Involets").font(Face.figure(height * 0.8, .medium)).foregroundStyle(Paper.title)
    }
  }
}

private struct Welcome: View {
  var onConnect: () -> Void
  var onOpen: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      Wordmark(height: 22)
        .padding(.bottom, 20)
      Text("Connect this Mac").font(Face.figure(20, .medium)).foregroundStyle(Paper.title)
      Text("It tracks against the projects on your desk, so it needs to know whose desk it is. There is no password to type. Connecting picks up the session you already have.")
        .font(Face.sans(13))
        .foregroundStyle(Paper.secondary)
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .padding(.top, 8)
      HStack(spacing: 8) {
        PillButton(title: "Connect", style: .primary, action: onConnect)
        PillButton(title: "Open Involets", style: .secondary, action: onOpen)
      }
      .padding(.top, 20)
    }
    .padding(.horizontal, 24)
    .padding(.vertical, 28)
    .frame(width: panelWidth)
  }
}
