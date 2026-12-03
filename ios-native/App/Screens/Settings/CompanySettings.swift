import SwiftUI
import PhotosUI

private let MAX_PEOPLE = 30
private let ROLE_LABEL = ["owner": "Owner", "admin": "Admin", "member": "Member"]

/* A company's picture, or its first letter on the one blue (TeamMark). */
struct CompanyMark: View {
  var name: String
  var mark: String?
  var size: CGFloat = 36

  var body: some View {
    Group {
      if let img = Pictures.image(mark) {
        Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          P.blue
          Text(String(name.prefix(1)).uppercased()).font(Typo.sans(size * 0.42, medium: true)).foregroundStyle(P.ink)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(.rect(cornerRadius: size * 0.28, style: .continuous))
    .accessibilityHidden(true)
  }
}

/* the company's picture with the camera badge that says it can change */
private struct CameraMark: View {
  var name: String
  var mark: String?

  var body: some View {
    CompanyMark(name: name, mark: mark, size: 52)
      .overlay(alignment: .bottomTrailing) {
        Circle().fill(.white).frame(width: 22, height: 22).elevation(.sm)
          .overlay { Icon("camera", size: 12).foregroundStyle(P.ink) }
          .offset(x: 4, y: 4)
      }
  }
}

/* A row that lays its buttons beside the words in a window and under them
   on a phone, as the desk's wrapping rows do. */
struct WrapRow<Lead: View, Trail: View>: View {
  @Environment(\.phone) private var phone
  @ViewBuilder var lead: Lead
  @ViewBuilder var trail: Trail

  var body: some View {
    if phone {
      VStack(alignment: .leading, spacing: 10) {
        HStack(spacing: 12) { lead }
        /* not FlowRow: inside these rows it sent the layout round for ever */
        HStack(spacing: 8) { trail }
      }
    } else {
      HStack(spacing: 12) { lead; Spacer(minLength: 8); trail }
    }
  }
}

// MARK: - Companies (the personal space)

/* Settings → Companies (CompanyList): the companies you own, the ones you
 * joined, invitations waiting, and a way to create one or, without the
 * plan, a pointer to it. */
struct CompaniesSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @Environment(DeskNav.self) private var nav
  @Environment(\.settingsGo) private var go
  @State private var dates: [String: Double] = [:]

  var body: some View {
    if let data = desk.companies {
      let owned = data.teams.filter { $0.role == "owner" }
      let joined = data.teams.filter { $0.role != "owner" }
      if !owned.isEmpty {
        list("Your companies", "The companies you own. Switch to one to see and change its details, branding and people, or delete it.", owned, leavable: false)
      }
      if !joined.isEmpty {
        list("Companies you have joined", "Companies someone else owns that you are in. Switch to one to work in it, or leave it.", joined, leavable: true)
      }
      if !data.invites.isEmpty { invitations(data.invites) }
      if data.canCreate {
        CreateCompanyCard(another: !data.teams.isEmpty)
      } else if !desk.planInfo.paid {
        SettingsCard {
          WrapRow {
            VStack(alignment: .leading, spacing: 4) {
              Text(data.teams.isEmpty ? "Run a company on Involets" : "Run your own company")
                .font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
              Text("A company has its own space, details, branding and people. It comes with the Company plan, $6 a month for every company you run.")
                .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
            }
          } trail: {
            PaperButton("See the plan", icon: "building-2", kind: .secondary) { open("plan") }
          }
        }
      }
    } else {
      SettingsCard { Text("Loading your companies…").font(Typo.supporting).foregroundStyle(P.muted) }
        .task { await desk.loadAccount() }
    }
  }

  private func open(_ id: String) {
    if let go { go(id) } else { nav.push(.settings(id)) }
  }

  private func list(_ heading: String, _ sub: String, _ teams: [Companies.Company], leavable: Bool) -> some View {
    SettingsCard(title: heading, text: sub, gap: 0) {
      ForEach(Array(teams.enumerated()), id: \.element.id) { i, t in
        VStack(spacing: 0) {
          if i > 0 { Rule() }
          WrapRow {
            CompanyMark(name: t.name, mark: t.mark, size: 36)
            VStack(alignment: .leading, spacing: 1) {
              Text(t.name).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
              Text("\(t.members) \(t.members == 1 ? "person" : "people") · you are \((ROLE_LABEL[t.role] ?? "member").lowercased())\(t.active ? "" : " · plan ended")")
                .font(Typo.supporting).foregroundStyle(P.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
          } trail: {
            PaperButton("Switch", icon: "arrow-right-left", kind: .secondary, size: .sm) { session.setSpace(t.id) }
            if leavable {
              PaperButton("Leave", icon: "log-out", kind: .secondary, size: .sm) { leave(t.id, t.name) }
            } else if t.role == "owner" {
              PaperButton("Delete", icon: "trash-2", kind: .secondary, size: .sm) { destroy(t) }
            }
          }
          .padding(.vertical, 12)
        }
      }
    }
  }

  private func invitations(_ invites: [Companies.Invite]) -> some View {
    SettingsCard(title: "Invitations", gap: 14) {
      ForEach(invites) { i in
        WrapRow {
          CompanyMark(name: i.team, size: 30)
          VStack(alignment: .leading, spacing: 1) {
            Text(i.team).font(Typo.bodyMedium).foregroundStyle(P.ink)
            let on = settingsDate(dates[i.id])
            Text("\(i.by) invited you\(on.isEmpty ? "" : " on \(on)"). Joining is free.")
              .font(Typo.supporting).foregroundStyle(P.muted).fixedSize(horizontal: false, vertical: true)
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        } trail: {
          PaperButton("Accept", size: .sm) { respond(i, true) }
          PaperButton("Decline", kind: .ghost, size: .sm) { respond(i, false) }
        }
      }
    }
    .task { dates = await desk.invitationDates() }
  }

  private func respond(_ i: Companies.Invite, _ accept: Bool) {
    Task {
      let r = await desk.teams("respond", ["invite": i.id, "accept": accept])
      if let e = r.error { overlay.say(e, icon: "circle-x"); return }
      if accept {
        overlay.say("You joined \(i.team)")
        await session.refresh()
        if let id = r.value as? String { session.setSpace(id) }
      } else {
        await desk.loadAccount()
      }
    }
  }

  private func leave(_ id: String, _ name: String) {
    overlay.present {
      TypeToConfirmSheet(
        title: "Leave \(name)?",
        message: "You will no longer see \(name)'s clients, projects, time or invoices. The time you tracked there stays with the company. To come back, someone in it has to invite you again.",
        word: "leave", button: "Leave company", busyButton: "Leaving…", icon: "log-out"
      ) {
        let r = await desk.teams("leave", ["team": id])
        if let e = r.error { return e }
        if Vault.space == id { session.setSpace("") }
        overlay.say("You left \(name)")
        await session.refresh()
        return nil
      }
    }
  }

  private func destroy(_ t: Companies.Company) {
    let others = max(0, t.members - 1)
    let lose = others == 0 ? "" : (others == 1 ? " The other person in it loses" : " The \(others) other people in it lose") + " access straight away and are told by email."
    overlay.present {
      TypeToConfirmSheet(
        title: "Delete \(t.name)?",
        message: "This deletes \(t.name) and everything in its space: its clients, projects, time, invoices, details and branding.\(lose) Your personal space and your other companies are not affected.",
        word: "delete", button: "Delete company", busyButton: "Deleting…", icon: "trash-2"
      ) {
        let r = await desk.teams("destroy", ["team": t.id])
        if let e = r.error { return e }
        if Vault.space == t.id { session.setSpace("") }
        overlay.say("\(t.name) deleted")
        await session.refresh()
        return nil
      }
    }
  }
}

/* CreateTeam: a name and Create company; from beside other companies it
   starts as a button. */
struct CreateCompanyCard: View {
  var another: Bool
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var open = false
  @State private var name = ""
  @State private var busy = false

  var body: some View {
    if another && !open {
      SettingsCard {
        WrapRow {
          VStack(alignment: .leading, spacing: 4) {
            Text("Another company").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
            Text("Each company has its own space, details, branding, people and invoice numbering, on the same plan.")
              .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
          }
        } trail: {
          PaperButton("Create a company", icon: "plus", kind: .secondary) { withAnimation(.snappy) { open = true } }
        }
      }
    } else {
      SettingsCard(title: another ? "Create another company" : "Create a company",
                   text: "A company gets its own space: its own clients, projects, time and invoices, its own details and branding on those invoices, and its own people. Your personal space stays as it is.") {
        PillField("Company name", placeholder: "Northgate Studio", text: $name).onSubmit(make)
        PaperButton(busy ? "Creating…" : "Create company", icon: "plus", action: make)
          .disabled(busy || name.trimmingCharacters(in: .whitespaces).isEmpty)
      }
    }
  }

  private func make() {
    let n = name.trimmingCharacters(in: .whitespaces)
    guard !n.isEmpty, !busy else { return }
    busy = true
    Task {
      let r = await desk.teams("create", ["name": n])
      busy = false
      if let e = r.error { overlay.say(e, icon: "circle-x"); return }
      overlay.say("\(n) is ready. Add its details and invite your people.")
      name = ""
      if another { open = false }
      await session.refresh()
      if let id = r.value as? String { session.setSpace(id) }
    }
  }
}

// MARK: - Company (a company's space)

/* Settings → Company in a company's space: its picture, name and who you
 * are in it, then its details as printed on every invoice it sends, then a
 * way to create another, then its export. */
struct CompanySection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var photo: PhotosPickerItem?
  @State private var name = ""

  private var company: String { desk.team?.name ?? "the company" }

  var body: some View {
    let edit = desk.canEditBusiness
    SettingsCard {
      head(edit)
        .padding(.bottom, 6)
      VStack(alignment: .leading, spacing: 4) {
        Text("Company details").font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
        Text("These appear at the top of every invoice \(company) sends.\(edit ? "" : " Only \(company)'s owner and admins can change them.")")
          .font(Typo.body).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
      }
      HintField(label: "Company name", text: $name, hint: "The name on its invoices and in the space menu", locked: !edit)
        .onSubmit(rename)
      HStack(alignment: .top, spacing: 10) {
        Icon("user-round", size: 16).foregroundStyle(P.muted)
        Text("Each invoice names its own contact person from \(company)'s people, picked when the invoice is made: the project's owner unless someone else is chosen. Their name, designation, email and phone come from their own personal space.")
          .font(Typo.supporting).foregroundStyle(P.secondary).fixedSize(horizontal: false, vertical: true)
      }
      .padding(.horizontal, 14).padding(.vertical, 12)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(P.sunken, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
      BusinessContactFields(locked: !edit)
    }
    .onAppear { name = desk.business.name }
    .onDisappear(perform: rename)
    if let data = desk.companies, data.canCreate {
      CreateCompanyCard(another: true)
    }
    ExportCard()
  }

  private func head(_ edit: Bool) -> some View {
    HStack(spacing: 12) {
      Group {
        if edit {
          PhotosPicker(selection: $photo, matching: .images) {
            CameraMark(name: company, mark: desk.team?.mark)
          }
          .accessibilityLabel("Change the company's picture")
        } else {
          CompanyMark(name: company, mark: desk.team?.mark, size: 52)
        }
      }
      VStack(alignment: .leading, spacing: 2) {
        Text(company).font(Typo.display(17, medium: false)).foregroundStyle(P.ink)
        Text("\(desk.people.count) of \(MAX_PEOPLE) people · you are \((ROLE_LABEL[desk.team?.role ?? "member"] ?? "member").lowercased())")
          .font(Typo.supporting).foregroundStyle(P.muted)
      }
      Spacer(minLength: 0)
      if edit && desk.team?.mark != nil {
        PaperButton("Remove picture", kind: .ghost, size: .sm) { setMark(nil) }
      }
    }
    .onChange(of: photo) { _, item in
      Task {
        guard let data = try? await item?.loadTransferable(type: Data.self), let url = Pictures.square(data, side: 128) else { return }
        setMark(url)
      }
    }
  }

  private func setMark(_ url: String?) {
    Task {
      var args: [String: Any] = ["team": desk.space]
      if let url { args["mark"] = url }
      let r = await desk.teams("setMark", args)
      if let e = r.error { overlay.say(e, icon: "circle-x"); return }
      overlay.say(url == nil ? "Company picture removed" : "Company picture changed")
      await session.refresh()
      await desk.load(force: true)
    }
  }

  /* In a company the name is the company's: the space's name follows it. */
  private func rename() {
    let next = name.trimmingCharacters(in: .whitespaces)
    guard desk.canEditBusiness, !next.isEmpty else { return }
    if next != desk.business.name {
      var b = desk.business
      b.name = next
      desk.saveBusiness(b)
    }
    guard next != desk.team?.name else { return }
    Task {
      let r = await desk.teams("rename", ["team": desk.space, "name": next])
      if let e = r.error { overlay.say(e, icon: "circle-x") } else { await session.refresh() }
    }
  }
}

/* Export: everything the space has tracked and invoiced, as CSV. Built on
   the desk; the phone sends you there. */
struct ExportCard: View {
  @Environment(DeskStore.self) private var desk

  var body: some View {
    SettingsCard(title: "Export", text: desk.inCompany
                 ? "Everything \(desk.team?.name ?? "the company") has tracked and invoiced, as CSV."
                 : "Everything you have tracked and invoiced, as CSV.") {
      DeskLinkButton(path: "/app?app=settings&tab=" + (desk.inCompany ? "business" : "account"))
    }
  }
}

// MARK: - People

/* Settings → People (CompanyPeople): members with their roles, open
 * invitations, inviting by email, and leaving. */
struct PeopleSection: View {
  @Environment(DeskStore.self) private var desk
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @State private var data: CompanyPeople?
  @State private var loaded = false
  @State private var email = ""
  @State private var busy = false

  var body: some View {
    Group {
      if let data {
        people(data)
      } else {
        SettingsCard { Text(loaded ? "The people could not be loaded. Pull to try again." : "Loading the people…").font(Typo.supporting).foregroundStyle(P.muted) }
      }
    }
    .task { await load() }
  }

  private func load() async {
    #if DEBUG
    if SessionModel.sample { data = SampleSettings.people; loaded = true; return }
    #endif
    data = CompanyPeople(try? await desk.account("query", "teams:members", ["team": desk.space]))
    loaded = true
  }

  private func people(_ d: CompanyPeople) -> some View {
    let manage = d.myRole == "owner" || d.myRole == "admin"
    let used = d.members.count + d.invites.count
    let me = desk.me?.id ?? ""
    return SettingsCard(title: "People", gap: 0) {
      Text("\(d.members.count) of \(MAX_PEOPLE)\(d.invites.isEmpty ? "" : " · \(d.invites.count) invited")")
        .font(Typo.supporting).foregroundStyle(P.muted).padding(.top, -14)
      if !d.active {
        Notice(tone: .warning, title: "This company's plan has ended",
               text: "Everything in the company's space is still here to read and export. It takes changes again once its owner renews the Company plan.")
          .padding(.top, 16)
      }
      VStack(spacing: 0) {
        ForEach(Array(d.members.enumerated()), id: \.element.id) { i, m in
          if i > 0 { Rule() }
          WrapRow {
            AvatarView(who: settingsWho(name: m.name, email: m.email, avatar: m.avatar, photo: m.photo), size: 32)
            VStack(alignment: .leading, spacing: 1) {
              Text(m.name + (m.id == me ? " (you)" : "")).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
              Text(m.email).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
          } trail: {
            if d.myRole == "owner" && m.role != "owner" {
              PickerField(options: [("admin", "Admin"), ("member", "Member")],
                          selection: Binding(get: { m.role }, set: { setRole(m, $0) }), height: 32, title: "Role")
                .frame(width: 130)
            } else {
              SettingsBadge(ROLE_LABEL[m.role] ?? "Member", tone: m.role == "owner" ? .success : .neutral)
            }
            if manage && m.role != "owner" && m.id != me && (d.myRole == "owner" || m.role == "member") {
              PaperButton("Remove", icon: "user-minus", kind: .ghost, size: .sm) { remove(m) }
            }
          }
          .padding(.vertical, 10)
        }
        ForEach(d.invites) { inv in
          Rule()
          WrapRow {
            AvatarView(who: settingsWho(name: nil, email: inv.email, avatar: nil, photo: nil), size: 32)
            VStack(alignment: .leading, spacing: 1) {
              Text(inv.email).font(Typo.bodyMedium).foregroundStyle(P.ink).lineLimit(1)
              Text("Invited by \(inv.by)\(settingsDate(inv.at).isEmpty ? "" : " on \(settingsDate(inv.at))")")
                .font(Typo.supporting).foregroundStyle(P.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
          } trail: {
            SettingsBadge("Invited", tone: .warning)
            if manage { PaperButton("Cancel invite", kind: .ghost, size: .sm) { revoke(inv) } }
          }
          .padding(.vertical, 10)
        }
      }
      .padding(.top, 12)
      if manage && d.active {
        Rule().padding(.top, 16)
        VStack(alignment: .leading, spacing: 6) {
          Text("Invite by email").font(Typo.supportingMedium).foregroundStyle(P.ink)
          PillField(placeholder: "name@studio.com", text: $email, keyboard: .emailAddress, content: .emailAddress)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
            .onSubmit { invite(used) }
          Text(used >= MAX_PEOPLE ? "The company is full. Remove someone or cancel an invitation to invite another." : "\(MAX_PEOPLE - used) places left. Joining is free for them.")
            .font(Typo.supporting).foregroundStyle(P.muted)
          PaperButton(busy ? "Sending…" : "Send invite", icon: "send") { invite(used) }
            .disabled(busy || used >= MAX_PEOPLE || email.trimmingCharacters(in: .whitespaces).isEmpty)
            .padding(.top, 4)
        }
        .padding(.top, 16)
      }
      if d.myRole != "owner" {
        PaperButton("Leave company", icon: "log-out", kind: .ghost, size: .sm) { leave() }
          .padding(.top, 16)
      }
    }
  }

  private func after(_ r: (value: Any?, error: String?), _ ok: String?) async {
    if let e = r.error { overlay.say(e, icon: "circle-x"); return }
    if let ok { overlay.say(ok) }
    await load()
  }

  private func setRole(_ m: CompanyPeople.Member, _ role: String) {
    Task { await after(await desk.teams("setRole", ["team": desk.space, "user": m.id, "role": role]), nil) }
  }

  private func remove(_ m: CompanyPeople.Member) {
    Task { await after(await desk.teams("removeMember", ["team": desk.space, "user": m.id]), "\(m.name) removed from the company") }
  }

  private func revoke(_ i: CompanyPeople.Invite) {
    Task { await after(await desk.teams("revokeInvite", ["invite": i.id]), nil) }
  }

  private func invite(_ used: Int) {
    let to = email.trimmingCharacters(in: .whitespaces)
    guard !to.isEmpty, used < MAX_PEOPLE, !busy else { return }
    busy = true
    Task {
      let r = await desk.teams("invite", ["team": desk.space, "email": to])
      busy = false
      if r.error == nil { email = "" }
      await after(r, "Invitation sent to \(to)")
    }
  }

  private func leave() {
    let id = desk.space, name = desk.team?.name ?? "the company"
    overlay.present {
      TypeToConfirmSheet(
        title: "Leave \(name)?",
        message: "You will no longer see \(name)'s clients, projects, time or invoices. The time you tracked there stays with the company. To come back, someone in it has to invite you again.",
        word: "leave", button: "Leave company", busyButton: "Leaving…", icon: "log-out"
      ) {
        let r = await desk.teams("leave", ["team": id])
        if let e = r.error { return e }
        session.setSpace("")
        overlay.say("You left \(name)")
        await session.refresh()
        return nil
      }
    }
  }
}
