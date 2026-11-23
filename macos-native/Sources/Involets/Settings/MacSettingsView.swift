import SwiftUI

/* Involets → Settings… (⌘,): what this Mac decides, and the account it is
 * signed in to. The account's own settings (rates, rounding, the working
 * week, companies) are on the desk, where they follow you between devices. */
struct MacSettingsView: View {
  var body: some View {
    TabView {
      Tab("General", systemImage: "gearshape") { GeneralPane() }
      Tab("Updates", systemImage: "arrow.down.circle") { UpdatesPane() }
      Tab("Account", systemImage: "person.crop.circle") { AccountPane() }
    }
    .frame(width: 500)
  }
}

struct GeneralPane: View {
  @State private var prefs = MacPrefs.shared
  @State private var login = MacPrefs.shared.openAtLogin
  @State private var error: String?

  var body: some View {
    Form {
      Section {
        Toggle("Open at login", isOn: Binding(get: { login }, set: { on in
          error = prefs.setOpenAtLogin(on)
          login = prefs.openAtLogin
        }))
        .disabled(!prefs.inApplications)
        if !prefs.inApplications {
          Text("Move Involets to your Applications folder first: macOS keeps a login item only for an app it can find again.")
            .font(.callout).foregroundStyle(.secondary)
        }
        if let error { Text(error).font(.callout).foregroundStyle(Ink.red) }
        Toggle("Show in the Dock", isOn: $prefs.showInDock)
          .help("Involets lives in the menu bar; the Dock icon is for those who want it there too")
      }
      Section("Timer") {
        Toggle("Start and stop with ⌥⇧T", isOn: $prefs.hotkey)
        Toggle("Show the running time in the menu bar", isOn: $prefs.showTime)
      }
    }
    .formStyle(.grouped)
  }
}

struct UpdatesPane: View {
  private var up = Updater.shared
  @State private var auto = true
  @State private var install = true

  var body: some View {
    Form {
      Section {
        LabeledContent("Version", value: Version.current)
        if up.required {
          Text("This version no longer works with your account. Update to keep tracking.").foregroundStyle(Ink.red)
        } else if up.available, let v = up.latest {
          Text("Involets \(v) is available.")
        } else if up.checkedAt != nil {
          Text("Involets is up to date.").foregroundStyle(.secondary)
        }
        Button(up.available || up.required ? "Update…" : "Check Now") {
          if up.available || up.required { up.install() } else { Task { await up.check() }; up.install() }
        }
      }
      Section {
        Toggle("Check for updates automatically", isOn: Binding(get: { auto }, set: { auto = $0; up.autoCheck = $0 }))
        Toggle("Install updates automatically", isOn: Binding(get: { install }, set: { install = $0; up.autoInstall = $0 }))
      } footer: {
        Text("Updates are signed by Involets and installed when you quit.")
      }
    }
    .formStyle(.grouped)
    .onAppear { auto = up.autoCheck; install = up.autoInstall }
  }
}

struct AccountPane: View {
  @Environment(AppModel.self) private var model
  @State private var confirm = false

  var body: some View {
    Form {
      Section {
        if model.phase == .ready || model.phase == .needsCode {
          LabeledContent("Signed in as", value: model.who?.email ?? Vault.session()?.email ?? "Your account")
          Button("Sign Out of This Mac…") { confirm = true }
        } else {
          LabeledContent("Signed in", value: "No")
          Button("Connect This Mac…") { model.connectFromDesk() }
          Button("Sign In…") { AppDelegate.shared?.showPopover() }
        }
      } footer: {
        Text("Rates, rounding and everything else about your time belong to your account, on the desk.")
      }
      Section {
        HStack(spacing: 16) {
          Button("Privacy") { NSWorkspace.shared.open(Client.siteURL("/privacy")) }
          Button("Terms") { NSWorkspace.shared.open(Client.siteURL("/terms")) }
          Button("Support") { NSWorkspace.shared.open(Client.siteURL("/support")) }
          Button("involets.com") { NSWorkspace.shared.open(Client.siteURL("/")) }
        }
        .buttonStyle(.link)
      }
    }
    .formStyle(.grouped)
    .confirmationDialog("Sign out of this Mac?", isPresented: $confirm) {
      Button("Sign Out", role: .destructive) { Task { await model.signOut() } }
    } message: {
      Text("The timer stops being shown here. The desk and your other devices stay signed in.")
    }
  }
}
