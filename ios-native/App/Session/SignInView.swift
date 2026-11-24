import SwiftUI
import AuthenticationServices
import CryptoKit

/* Signing in, the way an iPhone app does it: the wallpaper behind, the
 * wordmark, Sign in with Apple, Continue with Google, and the email and
 * password in a plain grouped form, with Connect from your desk for a phone
 * that should not know a password. Creating an account and resetting a
 * password stay on the site, where the confirmation email is. */
struct SignInView: View {
  @Environment(SessionModel.self) private var session
  @Environment(\.openURL) private var openURL
  @Environment(\.webAuthenticationSession) private var webAuth
  @State private var email = ""
  @State private var password = ""
  @State private var error: String?
  @State private var scanning = false
  @State private var googleBusy = false
  @State private var appleNonce = ""
  @FocusState private var focus: Field?

  private enum Field { case email, password }

  var body: some View {
    NavigationStack {
      ScrollView {
        VStack(spacing: 28) {
          VStack(spacing: 10) {
            Image("AppTileMark")
              .resizable().frame(width: 72, height: 72)
              .clipShape(.rect(cornerRadius: 18, style: .continuous))
              .shadow(color: .black.opacity(0.15), radius: 12, y: 6)
              .accessibilityHidden(true)
            Wordmark(height: 26)
            Text("Time tracking and invoicing")
              .font(.subheadline).foregroundStyle(.secondary)
          }
          .padding(.top, 36)

          VStack(spacing: 12) {
            SignInWithAppleButton(.continue) { request in
              appleNonce = Self.randomNonce()
              request.requestedScopes = [.fullName, .email]
              request.nonce = Self.sha256(appleNonce)
            } onCompletion: { result in
              Task { await apple(result) }
            }
            .signInWithAppleButtonStyle(.black)
            .frame(height: 50)
            .clipShape(.capsule)

            Button { Task { await google() } } label: {
              HStack(spacing: 10) {
                if googleBusy { ProgressView() } else { Image("google-g").resizable().frame(width: 18, height: 18) }
                Text(googleBusy ? "Opening Google…" : "Continue with Google")
              }
              .frame(maxWidth: .infinity, minHeight: 36)
            }
            .buttonStyle(.glass)
            .buttonBorderShape(.capsule)
            .controlSize(.large)
            .disabled(googleBusy || session.busy)
          }

          VStack(spacing: 0) {
            TextField("Email", text: $email)
              .textContentType(.username).keyboardType(.emailAddress)
              .textInputAutocapitalization(.never).autocorrectionDisabled()
              .focused($focus, equals: .email).submitLabel(.next)
              .onSubmit { focus = .password }
              .padding(.horizontal, 16).frame(minHeight: 50)
            Divider().padding(.leading, 16)
            SecureField("Password", text: $password)
              .textContentType(.password)
              .focused($focus, equals: .password).submitLabel(.go)
              .onSubmit { Task { await signIn() } }
              .padding(.horizontal, 16).frame(minHeight: 50)
          }
          .background(.regularMaterial, in: .rect(cornerRadius: 22, style: .continuous))

          if let error {
            Label(error, systemImage: "exclamationmark.circle.fill")
              .font(.subheadline).foregroundStyle(Brand.red)
              .frame(maxWidth: .infinity, alignment: .leading)
          }

          Button { Task { await signIn() } } label: {
            Group {
              if session.busy { ProgressView().tint(Brand.inkReversed) } else { Text("Sign in").foregroundStyle(Brand.inkReversed) }
            }
            .frame(maxWidth: .infinity, minHeight: 36)
          }
          /* a solid black pill, not glass: glass that is waiting for an
             address and a password read as a muddy grey */
          .buttonStyle(.borderedProminent)
          .buttonBorderShape(.capsule)
          .controlSize(.large)
          .tint(Brand.inkSolid)
          .disabled(email.isEmpty || password.isEmpty || session.busy)

          HStack {
            Button("Forgot password?") { openURL(Client.siteURL("/app")) }
            Spacer()
            Button("Create an account") { openURL(Client.siteURL("/app?signup")) }
          }
          .font(.subheadline)

          Button { scanning = true } label: {
            Label("Connect from your desk", systemImage: "qrcode.viewfinder")
          }
          .buttonStyle(.bordered)
          .buttonBorderShape(.capsule)
          .padding(.top, 4)
        }
        .padding(.horizontal, 24)
        .padding(.bottom, 32)
        .frame(maxWidth: 440)
        .frame(maxWidth: .infinity)
      }
      .scrollDismissesKeyboard(.interactively)
      .background { WallpaperBackground(dimmed: true) }
      .sheet(isPresented: $scanning) {
        ScannerSheet { code in
          scanning = false
          Task { error = await session.connect(code: code) }
        }
      }
    }
  }

  private func signIn() async {
    guard !email.isEmpty, !password.isEmpty else { return }
    focus = nil
    error = await session.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password)
  }

  private func apple(_ result: Result<ASAuthorization, Error>) async {
    error = nil
    switch result {
    case .failure(let e):
      if (e as? ASAuthorizationError)?.code == .canceled { return }
      error = "Signing in with Apple did not work. Try again."
    case .success(let auth):
      guard let credential = auth.credential as? ASAuthorizationAppleIDCredential,
            let tokenData = credential.identityToken, let token = String(data: tokenData, encoding: .utf8) else {
        error = "Signing in with Apple did not work. Try again."
        return
      }
      let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
      let name = credential.fullName.map { PersonNameComponentsFormatter().string(from: $0) }
      error = await session.apple(identityToken: token, nonce: appleNonce, code: code, name: name)
    }
  }

  private func google() async {
    error = nil
    googleBusy = true
    defer { googleBusy = false }
    do {
      let start = try await Client.shared.googleStart()
      let back = try await webAuth.authenticate(using: start, callbackURLScheme: "involets")
      error = await session.open(back)
    } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin {
      return
    } catch let e as APIError {
      error = e.message
    } catch {
      self.error = "Signing in with Google did not work. Try again."
    }
  }

  private static func randomNonce() -> String {
    var bytes = [UInt8](repeating: 0, count: 32)
    _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
    return bytes.map { String(format: "%02x", $0) }.joined()
  }

  private static func sha256(_ text: String) -> String {
    SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
  }
}

/* The six-digit code, when the account asks for one. */
struct CodeView: View {
  @Environment(SessionModel.self) private var session
  @State private var code = ""
  @State private var error: String?
  @FocusState private var focused: Bool

  var body: some View {
    NavigationStack {
      Form {
        Section {
          TextField("123456", text: $code)
            .textContentType(.oneTimeCode).keyboardType(.numberPad)
            .font(.title2.monospacedDigit())
            .focused($focused)
            .onChange(of: code) { _, new in
              let digits = String(new.filter(\.isNumber).prefix(8))
              if digits != new { code = digits }
            }
        } header: {
          Text("Code")
        } footer: {
          Text(session.codeReason ?? "Enter the code from your authenticator app, or one of your recovery codes.")
        }
        if let error {
          Section { Label(error, systemImage: "exclamationmark.circle.fill").foregroundStyle(Brand.red) }
        }
        Section {
          Button("Sign in with another account", role: .destructive) { Task { await session.signOut() } }
        }
      }
      .navigationTitle("Two-factor code")
      .toolbar {
        ToolbarItem(placement: .confirmationAction) {
          Button("Verify", systemImage: "checkmark") {
            Task { error = await session.verify(code) }
          }
          .disabled(code.count < 6 || session.busy)
        }
      }
      .onAppear { focused = true }
    }
  }
}
