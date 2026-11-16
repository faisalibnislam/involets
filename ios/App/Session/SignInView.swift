import SwiftUI
import AuthenticationServices
import CryptoKit

/* Signing in, four ways: Sign in with Apple (Apple's own sheet, which the
 * App Store asks for beside Google), Continue with Google (Google's page in
 * Safari's sign-in sheet, back to involets://auth), email and password, and
 * Connect from your desk (scan the code in Settings → Time tracking).
 * Creating an account and resetting a password stay on the site, where the
 * confirmation mail is. */
struct SignInView: View {
  @Environment(SessionModel.self) private var session
  @Environment(\.webAuthenticationSession) private var webAuth
  @Environment(\.openURL) private var openURL
  @State private var email = ""
  @State private var password = ""
  @State private var error: String?
  @State private var scanning = false
  @State private var googleBusy = false
  @State private var appleNonce = ""

  var body: some View {
    WallCard {
      VStack(alignment: .leading, spacing: 18) {
        VStack(alignment: .leading, spacing: 6) {
          Text("Sign in").font(Face.figure(26, .medium)).foregroundStyle(Paper.title)
          Text("Your desk's time, projects and invoices, on your " + (UIDeviceShim.isPad ? "iPad." : "phone."))
            .font(Face.sans(15)).foregroundStyle(Paper.secondary)
        }

        appleButton
        googleButton

        HStack(spacing: 12) {
          Hairline()
          Text("or").font(Face.sans(13)).foregroundStyle(Paper.muted)
          Hairline()
        }

        FormField(label: "Email address", text: $email, placeholder: "you@studio.com", keyboard: .emailAddress, content: .username)
          .accessibilityIdentifier("signin-email")
        FormField(label: "Password", text: $password, secure: true, content: .password)
          .accessibilityIdentifier("signin-password")

        if let error {
          Text(error).font(Face.sans(14)).foregroundStyle(Paper.coral).fixedSize(horizontal: false, vertical: true)
        }

        PillButton(title: session.busy ? "Opening your desk…" : "Log in", style: .primary, full: true, busy: session.busy) {
          Task { error = await session.signIn(email: email.trimmingCharacters(in: .whitespaces), password: password) }
        }
        .disabled(email.isEmpty || password.isEmpty)
        .accessibilityIdentifier("signin-submit")

        PillButton(title: "Connect from your desk", icon: "scan-qr-code", style: .secondary, full: true) { scanning = true }

        HStack {
          Button("Forgot password?") { openURL(Client.siteURL("/app")) }
          Spacer()
          Button("Create an account") { openURL(Client.siteURL("/app?signup")) }
        }
        .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
        .buttonStyle(Press())
        .padding(.top, 4)
      }
    }
    .sheet(isPresented: $scanning) {
      ScannerSheet { code in
        scanning = false
        Task { error = await session.connect(code: code) }
      }
    }
  }

  /* Apple's own button, drawn as Apple asks (black, its own words and mark),
     cut to the pill every control here is. */
  private var appleButton: some View {
    SignInWithAppleButton(.continue) { request in
      appleNonce = Self.randomNonce()
      request.requestedScopes = [.fullName, .email]
      request.nonce = Self.sha256(appleNonce)
    } onCompletion: { result in
      Task { await apple(result) }
    }
    .signInWithAppleButtonStyle(.black)
    .frame(height: 46)
    .clipShape(Capsule())
    .disabled(session.busy)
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

  private static func randomNonce() -> String {
    var bytes = [UInt8](repeating: 0, count: 32)
    _ = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
    return bytes.map { String(format: "%02x", $0) }.joined()
  }

  private static func sha256(_ text: String) -> String {
    SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
  }

  private var googleButton: some View {
    Button {
      Task { await google() }
    } label: {
      HStack(spacing: 10) {
        if googleBusy { ProgressView().scaleEffect(0.8) } else { Image("google-g").resizable().frame(width: 18, height: 18) }
        Text(googleBusy ? "Opening Google…" : "Continue with Google").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
      }
      .frame(maxWidth: .infinity, minHeight: 46)
      .background(Capsule().fill(Paper.raised))
      .overlay(Capsule().strokeBorder(Paper.border, lineWidth: 1))
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
    .disabled(googleBusy || session.busy)
  }

  private func google() async {
    error = nil
    googleBusy = true
    defer { googleBusy = false }
    do {
      let start = try await Client.shared.googleStart()
      /* Safari's own sign-in sheet, inside the app: straight to Google's page */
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
}

/* The six-digit code, when the account asks for one. */
struct CodeView: View {
  @Environment(SessionModel.self) private var session
  @State private var code = ""
  @State private var error: String?

  var body: some View {
    WallCard {
      VStack(alignment: .leading, spacing: 18) {
        Glyph(name: "key-round", size: 22)
          .frame(width: 48, height: 48)
          .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.lavender))
        Text("Enter the code from your authenticator app").font(Face.figure(24, .medium)).foregroundStyle(Paper.title)
        Text(session.codeReason ?? "This sign-in looks new, so your account asks for a code. This " + (UIDeviceShim.isPad ? "iPad" : "phone") + " is then trusted for thirty days.")
          .font(Face.sans(15)).foregroundStyle(Paper.secondary).fixedSize(horizontal: false, vertical: true)
        FormField(label: "Code", text: $code, placeholder: "123 456", keyboard: .numberPad, content: .oneTimeCode)
        if let error {
          Text(error).font(Face.sans(14)).foregroundStyle(Paper.coral)
        }
        PillButton(title: "Continue", style: .primary, full: true, busy: session.busy) {
          Task { error = await session.verify(code.filter(\.isNumber)) }
        }
        .disabled(code.filter(\.isNumber).count < 6)
        PillButton(title: "Sign out", style: .ghost, full: true) { Task { await session.signOut() } }
      }
    }
  }
}

/* While the keychain and the account are asked: the wallpaper alone, as the
   web's power-on screen opens. */
struct LoadingView: View {
  var body: some View {
    ZStack {
      Wallpaper()
      ProgressView().tint(Paper.title)
        .padding(18)
        .background(Circle().fill(Paper.raised).shadow(color: .black.opacity(0.12), radius: 12, y: 6))
    }
  }
}
