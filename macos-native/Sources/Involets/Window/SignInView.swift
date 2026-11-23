import SwiftUI

/* Signing in, on the wallpaper: the desk's own sign-in card, as a Mac
 * draws one.
 *
 * - Email and password, then the six-digit code when the account asks for
 *   one (a new device, an unusual place).
 * - Continue with Google, in the system's sign-in sheet
 *   (ASWebAuthenticationSession), back to involets://auth.
 * - A link from the desk: Settings → Time tracking → Connect a phone makes
 *   involets://connect?code=…, which this app also spends.
 *
 * Creating an account and resetting a password stay on the site, where the
 * confirmation email is. Sign in with Apple is not here yet: the account
 * accepts Apple's tokens only for the iPhone app's identifiers (README).
 *
 * `upgrade` is a Mac that was connected by the app before this one: that
 * sign-in keeps the menu bar timer, and the account answers it for the
 * timer only, so the window asks for a full sign-in once. */
struct SignInView: View {
  enum Mode { case signIn, code, upgrade }
  var mode: Mode

  @Environment(AppModel.self) private var model
  @State private var email = ""
  @State private var password = ""
  @State private var code = ""
  @State private var error: String?
  @FocusState private var focus: Field?
  private enum Field { case email, password, code }

  var body: some View {
    ZStack {
      WallpaperBackdrop()
      card
        .frame(width: 380)
        .padding(28)
        .glassEffect(.regular, in: .rect(cornerRadius: 22))
        .shadow(color: .black.opacity(0.18), radius: 30, y: 12)
    }
    .onAppear {
      email = model.who?.email ?? Vault.session()?.email ?? ""
      focus = mode == .code ? .code : (email.isEmpty ? .email : .password)
    }
  }

  @ViewBuilder private var card: some View {
    VStack(alignment: .leading, spacing: 16) {
      Image(nsImage: AppDelegate.mark ?? NSImage()).resizable().aspectRatio(contentMode: .fit).frame(height: 26)
      switch mode {
      case .code: codeForm
      case .signIn, .upgrade: signInForm
      }
      if let error {
        Label(error, systemImage: "exclamationmark.circle").foregroundStyle(Ink.red).font(.callout)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
  }

  @ViewBuilder private var signInForm: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(mode == .upgrade ? "Sign in to see your records" : "Sign in to Involets").font(Face.title(24))
      Text(mode == .upgrade
           ? "This Mac was connected for the timer only, and the timer keeps working. To open your projects, clients and invoices here, sign in once with your account."
           : "Track time from the menu bar, and keep your projects, clients and invoices in this window.")
        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
    }
    VStack(spacing: 10) {
      TextField("Email", text: $email)
        .textContentType(.username)
        .focused($focus, equals: .email)
        .onSubmit { focus = .password }
      SecureField("Password", text: $password)
        .textContentType(.password)
        .focused($focus, equals: .password)
        .onSubmit(signIn)
    }
    .textFieldStyle(.roundedBorder)
    .controlSize(.large)
    HStack {
      Button("Forgot password?") { NSWorkspace.shared.open(Client.siteURL("/app#reset")) }.buttonStyle(.link)
      Spacer()
      Button(action: signIn) {
        if model.busy { ProgressView().controlSize(.small) } else { Text("Sign In") }
      }
      .buttonStyle(.pill).controlSize(.large)
      .keyboardShortcut(.defaultAction)
      .disabled(model.busy || email.isEmpty || password.isEmpty)
    }
    HStack {
      Rectangle().fill(.separator).frame(height: 1)
      Text("or").font(.caption).foregroundStyle(.secondary)
      Rectangle().fill(.separator).frame(height: 1)
    }
    Button {
      Task { error = await model.google() }
    } label: {
      Label("Continue with Google", systemImage: "globe").frame(maxWidth: .infinity)
    }
    .controlSize(.large)
    .disabled(model.busy)
    HStack(spacing: 4) {
      Text("New to Involets?").foregroundStyle(.secondary)
      Button("Create an account") { NSWorkspace.shared.open(Client.siteURL("/app?signup")) }.buttonStyle(.link)
    }
    .font(.callout)
    if mode == .upgrade {
      Button("Sign Out of This Mac") { Task { await model.signOut() } }.buttonStyle(.link).font(.callout)
    }
  }

  @ViewBuilder private var codeForm: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text("Enter your code").font(Face.title(24))
      Text(model.codeReason ?? "Your account asks for a code from your authenticator app to sign in on this Mac.")
        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
    }
    TextField("Six-digit code", text: $code)
      .textContentType(.oneTimeCode)
      .textFieldStyle(.roundedBorder).controlSize(.large)
      .font(Face.figure(20, .medium)).monospacedDigit()
      .focused($focus, equals: .code)
      .onSubmit(verify)
    HStack {
      Button("Sign Out") { Task { await model.signOut() } }.buttonStyle(.link)
      Spacer()
      Button("Continue", action: verify).buttonStyle(.pill).controlSize(.large)
        .keyboardShortcut(.defaultAction)
        .disabled(model.busy || code.filter(\.isNumber).count < 6)
    }
  }

  private func signIn() {
    guard !email.isEmpty, !password.isEmpty else { return }
    error = nil
    Task {
      error = await model.signIn(email: email, password: password)
      password = ""
    }
  }

  private func verify() {
    error = nil
    Task { error = await model.verify(code) }
  }
}
