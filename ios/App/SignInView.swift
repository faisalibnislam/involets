import SwiftUI
import AuthenticationServices

/* Signing in, three ways, as the desk and the extension offer them: email and
 * password, Continue with Google (Google's own sheet, back to involets://auth),
 * and Connect from the desk (scan the code in Settings → Time tracking).
 * Creating an account and resetting a password stay on the site, where the
 * confirmation mail is. */
struct SignInView: View {
  @EnvironmentObject var model: AppModel
  @Environment(\.webAuthenticationSession) private var webAuth
  @Environment(\.openURL) private var openURL
  @State private var email = ""
  @State private var password = ""
  @State private var error: String?
  @State private var scanning = false
  @State private var googleBusy = false

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 18) {
        Wordmark(height: 24).padding(.bottom, 10)
        VStack(alignment: .leading, spacing: 6) {
          Text("Sign in to track time").font(Face.figure(26, .medium)).foregroundStyle(Paper.title)
          Text("The same timer as your desk, in your pocket.").font(Face.sans(15)).foregroundStyle(Paper.secondary)
        }

        googleButton

        HStack(spacing: 12) {
          Paper.hairline.frame(height: 1)
          Text("or").font(Face.sans(13)).foregroundStyle(Paper.muted)
          Paper.hairline.frame(height: 1)
        }

        Field(label: "Email address", text: $email, placeholder: "you@studio.com", keyboard: .emailAddress, content: .username)
        Field(label: "Password", text: $password, secure: true, content: .password)

        if let error = error {
          Text(error).font(Face.sans(14)).foregroundStyle(Paper.coral).fixedSize(horizontal: false, vertical: true)
        }

        PillButton(title: model.busy ? "Opening your desk…" : "Log in", style: .primary, full: true, busy: model.busy) {
          Task { error = await model.signIn(email: email, password: password) }
        }
        .disabled(email.isEmpty || password.isEmpty)

        PillButton(title: "Connect from your desk", icon: "scan-qr-code", style: .secondary, full: true) { scanning = true }

        HStack {
          Button("Forgot password?") { openURL(URL(string: Client.site + "/app")!) }
          Spacer()
          Button("Create an account") { openURL(URL(string: Client.site + "/app?signup")!) }
        }
        .font(Face.sans(14, .medium)).foregroundStyle(Paper.title)
        .buttonStyle(Press())
        .padding(.top, 4)
      }
      .padding(24)
      .frame(maxWidth: 460)
      .frame(maxWidth: .infinity)
      .padding(.top, UIDeviceShim.isPad ? 120 : 0)
    }
    .background(Paper.raised)
    .scrollDismissesKeyboard(.interactively)
    .sheet(isPresented: $scanning) {
      ScannerSheet { code in
        scanning = false
        Task { error = await model.connect(code: code) }
      }
    }
  }

  private var googleButton: some View {
    Button {
      Task { await google() }
    } label: {
      HStack(spacing: 10) {
        if googleBusy { ProgressView().scaleEffect(0.8) } else { Image("google-g").resizable().frame(width: 18, height: 18) }
        Text(googleBusy ? "Opening Google…" : "Continue with Google").font(Face.sans(15, .medium)).foregroundStyle(Paper.title)
      }
      .frame(maxWidth: .infinity, minHeight: 44)
      .background(Capsule().fill(Paper.raised))
      .overlay(Capsule().strokeBorder(Paper.border, lineWidth: 1))
      .contentShape(Capsule())
    }
    .buttonStyle(Press())
    .disabled(googleBusy)
  }

  private func google() async {
    error = nil
    googleBusy = true
    defer { googleBusy = false }
    do {
      let start = try await Client.shared.googleStart()
      let back = try await webAuth.authenticate(using: start, callbackURLScheme: "involets", preferredBrowserSession: .shared)
      error = await model.open(back)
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
  @EnvironmentObject var model: AppModel
  @State private var code = ""
  @State private var error: String?

  var body: some View {
    VStack(alignment: .leading, spacing: 18) {
      Wordmark(height: 24).padding(.bottom, 10)
      Glyph(name: "key-round", size: 22)
        .frame(width: 48, height: 48)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(Paper.lavender))
      Text("Enter the code from your authenticator app").font(Face.figure(24, .medium)).foregroundStyle(Paper.title)
      Text(model.codeReason ?? "This sign-in looks new, so your account asks for a code. This " + (UIDeviceShim.isPad ? "iPad" : "phone") + " is then trusted for thirty days.")
        .font(Face.sans(15)).foregroundStyle(Paper.secondary).fixedSize(horizontal: false, vertical: true)
      Field(label: "Code", text: $code, placeholder: "123 456", keyboard: .numberPad, content: .oneTimeCode)
      if let error = error {
        Text(error).font(Face.sans(14)).foregroundStyle(Paper.coral)
      }
      PillButton(title: "Continue", style: .primary, full: true, busy: model.busy) {
        Task { error = await model.verify(code) }
      }
      .disabled(code.filter(\.isNumber).count < 6)
      PillButton(title: "Sign out", style: .ghost, full: true) { Task { await model.signOut() } }
      Spacer()
    }
    .padding(24)
    .frame(maxWidth: 460)
    .frame(maxWidth: .infinity)
    .background(Paper.raised)
  }
}
