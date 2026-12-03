import SwiftUI
import AuthenticationServices
import CryptoKit

/* Signing in, as the web app's sign-in card (SignInScreen in
 * involets-auth.jsx): the wallpaper, a white card with the wordmark, Welcome
 * back, Continue with Apple and Google, or, the email and password with Show,
 * Forgot password?, a black Log in, and Create an account. Connect from your
 * desk stays under the card for a phone that should not know a password.
 * Creating an account and resetting a password stay on the site, where the
 * confirmation email is. */
struct SignInView: View {
  @Environment(SessionModel.self) private var session
  @Environment(Overlay.self) private var overlay
  @Environment(\.openURL) private var openURL
  @Environment(\.webAuthenticationSession) private var webAuth
  @State private var email = ""
  @State private var password = ""
  @State private var reveal = false
  @State private var error: String?
  @State private var googleBusy = false
  @State private var appleNonce = ""

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 0) {
        Wordmark(height: 24).padding(.bottom, 26)
        Text("Welcome back").font(Typo.display(30)).tracking(-0.6).foregroundStyle(P.ink)
        Text("Sign in to your desk.").font(Typo.body).foregroundStyle(P.secondary).padding(.top, 6).padding(.bottom, 20)

        VStack(spacing: 12) {
          SignInWithAppleButton(.continue) { request in
            appleNonce = Self.randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = Self.sha256(appleNonce)
          } onCompletion: { result in
            Task { await apple(result) }
          }
          .signInWithAppleButtonStyle(.whiteOutline)
          .frame(height: 52)
          .clipShape(.capsule)
          .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))

          Button { Task { await google() } } label: {
            Label {
              Text(googleBusy ? "Opening Google…" : "Continue with Google")
            } icon: {
              if googleBusy { ProgressView().tint(P.ink) } else { Image("google-g").resizable() }
            }
          }
          .buttonStyle(.paper(.secondary, .lg, fill: true))
          .disabled(googleBusy || session.busy)
        }

        HStack(spacing: 12) {
          Rule(); Text("or").font(Typo.supporting).foregroundStyle(P.muted); Rule()
        }
        .padding(.vertical, 18)

        VStack(alignment: .leading, spacing: 14) {
          PillField("Email address", placeholder: "you@studio.com", text: $email,
                    keyboard: .emailAddress, content: .username, height: 52)
            .textInputAutocapitalization(.never).autocorrectionDisabled()
          PillField("Password", placeholder: "", text: $password, secure: !reveal, content: .password, height: 52,
                    trailing: AnyView(Button(reveal ? "Hide" : "Show") { reveal.toggle() }
                      .font(Typo.supportingMedium).foregroundStyle(P.secondary)))
            .onSubmit { Task { await signIn() } }
          HStack {
            Spacer()
            Button("Forgot password?") { openURL(Client.siteURL("/app")) }
              .font(Typo.supportingMedium).foregroundStyle(P.ink)
              .frame(minHeight: Space.touch)
          }
        }

        if let error {
          HStack(spacing: 8) { Icon("triangle-alert", size: 15); Text(error) }
            .font(Typo.supporting).foregroundStyle(P.redInk)
            .padding(.top, 4)
        }

        Button { Task { await signIn() } } label: {
          if session.busy { ProgressView().tint(.white) } else { Text("Log in") }
        }
        .buttonStyle(.paper(.primary, .lg, fill: true))
        .disabled(email.isEmpty || password.isEmpty || session.busy)
        .padding(.top, 12)

        Rule().padding(.vertical, 18)
        Text("New to Involets?").font(Typo.supporting).foregroundStyle(P.secondary).frame(maxWidth: .infinity)
        PaperButton("Create an account", kind: .secondary, size: .lg, fill: true) { openURL(Client.siteURL("/app?signup")) }
          .padding(.top, 10)
      }
      .padding(28)
      .paper(Radius.home, elevation: .float)
      .frame(maxWidth: 440)
      .padding(.horizontal, 16)
      .padding(.top, 24)

      PaperButton("Connect from your desk", icon: "qr-code", kind: .secondary) {
        overlay.present {
          ScannerSheet { code in
            overlay.dismissSheet()
            Task { error = await session.connect(code: code) }
          }
          .frame(height: 520)
        }
      }
      .padding(.top, 18).padding(.bottom, 40)
    }
    .frame(maxWidth: .infinity)
    .scrollDismissesKeyboard(.interactively)
    .background { WallpaperBackground() }
  }

  private func signIn() async {
    guard !email.isEmpty, !password.isEmpty else { return }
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

/* The six-digit code, when the account asks for one: the same card. */
struct CodeView: View {
  @Environment(SessionModel.self) private var session
  @State private var code = ""
  @State private var error: String?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        Wordmark(height: 24).padding(.bottom, 12)
        Text("Two-factor code").font(Typo.display(30)).tracking(-0.6).foregroundStyle(P.ink)
        Text(session.codeReason ?? "Enter the code from your authenticator app, or one of your recovery codes.")
          .font(Typo.body).foregroundStyle(P.secondary)
        PillField("Code", placeholder: "123456", text: $code, keyboard: .numberPad, content: .oneTimeCode, height: 52)
          .onChange(of: code) { _, new in
            let digits = String(new.filter(\.isNumber).prefix(8))
            if digits != new { code = digits }
          }
        if let error {
          Text(error).font(Typo.supporting).foregroundStyle(P.redInk)
        }
        PaperButton("Verify", kind: .primary, size: .lg, fill: true) { Task { error = await session.verify(code) } }
          .disabled(code.count < 6 || session.busy)
        PaperButton("Sign in with another account", kind: .ghost, fill: true) { Task { await session.signOut() } }
      }
      .padding(28)
      .paper(Radius.home, elevation: .float)
      .frame(maxWidth: 440)
      .padding(.horizontal, 16)
      .padding(.top, 24)
    }
    .frame(maxWidth: .infinity)
    .background { WallpaperBackground() }
  }
}
