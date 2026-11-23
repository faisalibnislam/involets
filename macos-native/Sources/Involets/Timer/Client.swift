import Foundation

/* The Mac's way to the account: what extension/background.js does for the
 * Chrome extension, in Swift. Until this app the Mac ran background.js
 * itself in a web view nobody saw; now it follows it rule for rule, as the
 * iPhone app's ios/Shared/Client.swift does, which this is ported from. The
 * rules are background.js's, kept in step on purpose (its comments say why
 * each one exists):
 *
 * - sign-ins are Convex Auth's, and always this device's own;
 * - a refresh token is spent by exactly one renewal at a time (across the app
 *   and the widget too: a lock file in the App Group);
 * - only a REFUSED renewal ends a sign-in, never a network failure;
 * - a Start or Stop that cannot be sent is kept with its moment and sent, in
 *   order, when the connection is back;
 * - Start while something runs switches (stop at the same moment, then start).
 */
nonisolated struct APIError: Error {
  var status: Int?
  var message: String
  /* a ConvexError's own code ("mass-delete", "team-inactive", "stepup"), when it gave one */
  var code: String? = nil
}

/* What a sign-in came to. */
nonisolated enum SignInResult {
  case signedIn
  case needsCode(reason: String?)
  case failed(String)
}

actor Client {
  static let shared = Client()

  /* The site: www.involets.com, or the one build.sh wrote into the
     Info.plist (INVOLETS_SITE), or — for trying a build against the dev
     server — `defaults write com.involets.menubar site http://localhost:4321`. */
  nonisolated static var site: String {
    if let s = UserDefaults.standard.string(forKey: "site"), s.hasPrefix("http") { return s }
    let s = (Bundle.main.object(forInfoDictionaryKey: "InvoletsSite") as? String) ?? ""
    return s.isEmpty || s.hasPrefix("$(") ? "https://www.involets.com" : s
  }

  /* A page on the site, for links out of the app ("Create an account"). */
  static func siteURL(_ path: String) -> URL {
    URL(string: site + path) ?? URL(string: "https://www.involets.com")!
  }

  private let http: URLSession = {
    let c = URLSessionConfiguration.default
    c.timeoutIntervalForRequest = 20
    c.waitsForConnectivity = false
    return URLSession(configuration: c)
  }()

  // MARK: - Convex

  private func convex(_ convexUrl: String, kind: String, path: String, args: [String: Any], token: String? = nil) async throws -> Any? {
    guard let url = URL(string: convexUrl + "/api/" + kind) else { throw APIError(status: nil, message: "Involets could not be reached.") }
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    if let token = token { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
    req.httpBody = try JSONSerialization.data(withJSONObject: ["path": path, "args": args, "format": "json"])
    let (data, res) = try await http.data(for: req)
    let status = (res as? HTTPURLResponse)?.statusCode ?? 500
    let body = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    if body["status"] as? String == "success" { return body["value"] }
    var message = (body["errorMessage"] as? String) ?? "convex \(status)"
    var code: String?
    if let d = body["errorData"] as? String { message = d }
    if let d = body["errorData"] as? [String: Any] {
      if let m = d["message"] as? String { message = m }
      code = d["code"] as? String
    }
    throw APIError(status: status, message: message, code: code)
  }

  private static func expiresOf(_ jwt: String) -> Double {
    let parts = jwt.split(separator: ".")
    guard parts.count > 1 else { return Date().timeIntervalSince1970 + 3600 }
    var b64 = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
    while b64.count % 4 != 0 { b64 += "=" }
    guard let data = Data(base64Encoded: b64),
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let exp = obj["exp"] as? Double else { return Date().timeIntervalSince1970 + 3600 }
    return exp
  }

  // MARK: - the sign-in

  private var renewing: Task<Session?, Never>?
  private var refusedAt: Date?

  /* The sign-in, renewed a minute before it lapses. */
  func session() async -> Session? {
    guard let s = Vault.session() else { return nil }
    let left = s.expiresAt - Date().timeIntervalSince1970
    if left > 60 { return s }
    if let r = refusedAt, Date().timeIntervalSince(r) < 300, left > 0 { return s }
    return await renew(s)
  }

  private func renew(_ s: Session) async -> Session? {
    if let task = renewing { return await task.value }
    let task = Task { await self.spend(s) }
    renewing = task
    let out = await task.value
    renewing = nil
    return out
  }

  /* One renewal at a time (the actor, and `renewing` above): whoever waited
     re-reads the sign-in first, and if somebody else has already spent the
     refresh token, uses what they got. A Mac has no widget sharing the
     sign-in, so the iPhone's lock file has nothing to guard here; the one
     copy of the app at a time does the rest (AppDelegate). */
  private func spend(_ s: Session) async -> Session? {
    guard let now = Vault.session() else { return nil }
    if now.refreshToken != s.refreshToken, now.expiresAt - Date().timeIntervalSince1970 > 60 { return now }

    let value: Any?
    do {
      value = try await convex(now.convexUrl, kind: "action", path: "auth:signIn", args: ["refreshToken": now.refreshToken])
    } catch {
      /* no network, or a bad minute on the server: not an ended sign-in */
      return now
    }
    if let v = value as? [String: Any], let tokens = v["tokens"] as? [String: Any],
       let token = tokens["token"] as? String, let refresh = tokens["refreshToken"] as? String {
      var updated = now
      updated.accessToken = token
      updated.refreshToken = refresh
      updated.expiresAt = Self.expiresOf(token)
      Vault.setSession(updated)
      refusedAt = nil
      return updated
    }
    /* refused: over, once the access token in hand is spent too */
    refusedAt = Date()
    if now.expiresAt > Date().timeIntervalSince1970 { return now }
    Vault.forget()
    return nil
  }

  private func siteConfig() async throws -> String {
    guard let url = URL(string: Self.site + "/api/config") else { throw APIError(status: nil, message: "") }
    var req = URLRequest(url: url)
    req.cachePolicy = .reloadIgnoringLocalCacheData
    let (data, _) = try await http.data(for: req)
    guard let cfg = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          cfg["configured"] as? Bool == true, let convexUrl = cfg["convexUrl"] as? String else {
      throw APIError(status: 503, message: "Signing in is not available just now. Try again in a few minutes.")
    }
    return convexUrl
  }

  private func adopt(_ value: Any?, convexUrl: String, email: String?) -> Bool {
    guard let v = value as? [String: Any], let tokens = v["tokens"] as? [String: Any],
          let token = tokens["token"] as? String, let refresh = tokens["refreshToken"] as? String else { return false }
    Vault.forget()
    Vault.setSession(Session(accessToken: token, refreshToken: refresh, expiresAt: Self.expiresOf(token),
                             email: email, apiBase: Self.site, convexUrl: convexUrl))
    refusedAt = nil
    return true
  }

  /* The account's email and password, spent once and never kept. */
  func signIn(email: String, password: String) async -> SignInResult {
    let convexUrl: String
    do { convexUrl = try await siteConfig() } catch {
      return .failed((error as? APIError)?.message.isEmpty == false ? (error as! APIError).message : "Involets could not be reached. Check your connection and try again.")
    }
    let address = email.trimmingCharacters(in: .whitespaces).lowercased()
    let value: Any?
    do {
      value = try await convex(convexUrl, kind: "action", path: "auth:signIn",
                               args: ["provider": "password", "params": ["email": address, "password": password, "flow": "signIn"]])
    } catch let e as APIError {
      return .failed(e.status == nil ? "Involets could not be reached. Check your connection and try again." : "That email and password do not match an account.")
    } catch {
      return .failed("Involets could not be reached. Check your connection and try again.")
    }
    guard adopt(value, convexUrl: convexUrl, email: address) else {
      return .failed("Confirm your email address first: we have sent you a code. Then sign in again.")
    }
    return await gate()
  }

  /* Continue with Google, step one: where to send the browser sheet. Google's
     answer comes back to involets://auth with a code (convex/auth.ts). */
  func googleStart() async throws -> URL {
    let convexUrl = try await siteConfig()
    let value = try await convex(convexUrl, kind: "action", path: "auth:signIn",
                                 args: ["provider": "google", "params": ["redirectTo": "involets://auth"]])
    guard let v = value as? [String: Any], let redirect = v["redirect"] as? String, let verifier = v["verifier"] as? String,
          let url = URL(string: redirect) else {
      throw APIError(status: nil, message: "Google sign-in is not available right now. Use your email and password instead.")
    }
    Vault.googleVerifier = verifier
    Vault.defaults.set(convexUrl, forKey: "googleConvex")
    return url
  }

  /* Step two: the code from involets://auth?code=…, spent with the verifier. */
  func googleFinish(code: String) async -> SignInResult {
    guard let verifier = Vault.googleVerifier, let convexUrl = Vault.defaults.string(forKey: "googleConvex") else {
      return .failed("Signing in with Google did not finish. Try again.")
    }
    Vault.googleVerifier = nil
    do {
      let value = try await convex(convexUrl, kind: "action", path: "auth:signIn", args: ["params": ["code": code], "verifier": verifier])
      guard adopt(value, convexUrl: convexUrl, email: nil) else { return .failed("Signing in with Google did not finish. Try again.") }
    } catch let e as APIError {
      return .failed(e.status == nil ? "Involets could not be reached. Try again." : "Signing in with Google did not work. Try again.")
    } catch {
      return .failed("Signing in with Google did not work. Try again.")
    }
    return await gate()
  }

  /* Sign in with Apple: the identity token from Apple's sheet, with the nonce
     it was asked for (Apple signs only its hash) and the one-time code the
     server spends for a token it can revoke when the account is deleted. The
     name comes once, on the first sign-in, and fills an account with none. */
  func appleSignIn(identityToken: String, nonce: String, code: String?, name: String?) async -> SignInResult {
    let convexUrl: String
    do { convexUrl = try await siteConfig() } catch { return .failed("Involets could not be reached. Try again.") }
    var params: [String: Any] = ["identityToken": identityToken, "nonce": nonce]
    if let code = code { params["authorizationCode"] = code }
    if let name = name, !name.isEmpty { params["name"] = name }
    do {
      let value = try await convex(convexUrl, kind: "action", path: "auth:signIn", args: ["provider": "apple", "params": params])
      guard adopt(value, convexUrl: convexUrl, email: nil) else { return .failed("Signing in with Apple did not finish. Try again.") }
    } catch let e as APIError {
      return .failed(e.status == nil ? "Involets could not be reached. Try again." : "Signing in with Apple did not work. Try again.")
    } catch {
      return .failed("Signing in with Apple did not work. Try again.")
    }
    return await gate()
  }

  /* Connect: a one-time code from the desk (Settings → Time tracking shows it
     as a QR, involets://connect?code=…), spent on a sign-in of this phone's
     own. No token ever travels. */
  func connect(code: String) async -> SignInResult {
    let convexUrl: String
    do { convexUrl = try await siteConfig() } catch { return .failed("Involets could not be reached. Try again.") }
    do {
      let value = try await convex(convexUrl, kind: "action", path: "auth:signIn",
                                   args: ["provider": "device", "params": ["code": code, "userAgent": Self.deviceLabel]])
      guard adopt(value, convexUrl: convexUrl, email: nil) else { return .failed("That code has expired. Show a new one on your desk.") }
    } catch {
      return .failed("Involets could not be reached. Try again.")
    }
    return await gate()
  }

  /* The server may want a code for this sign-in: a new device, or a country
     the account has not been seen in. */
  private func gate() async -> SignInResult {
    if let g = await register(), g.needs2fa { return .needsCode(reason: g.reason) }
    return .signedIn
  }

  struct Gate { var needs2fa: Bool; var reason: String? }

  nonisolated static var deviceLabel: String { "Involets for Mac" }

  /* This sign-in, as the server lists it: "Involets for Mac". */
  func register() async -> Gate? {
    guard let s = await session(), let url = URL(string: s.apiBase + "/api/session?action=register") else { return nil }
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer " + s.accessToken, forHTTPHeaderField: "Authorization")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["device": Vault.deviceId, "label": Self.deviceLabel, "kind": "mac"])
    guard let (data, res) = try? await http.data(for: req), (res as? HTTPURLResponse)?.statusCode == 200,
          let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
    return Gate(needs2fa: obj["needs2fa"] as? Bool == true, reason: obj["reason"] as? String)
  }

  func verify2fa(_ code: String) async -> String? {
    guard let s = await session() else { return "Sign in again." }
    do {
      let r = try await convex(s.convexUrl, kind: "mutation", path: "twofa:verify",
                               args: ["code": code.replacingOccurrences(of: " ", with: "")], token: s.accessToken)
      if let o = r as? [String: Any], o["ok"] as? Bool == false {
        return (o["error"] as? String) ?? "That code is not right. Codes change every thirty seconds."
      }
    } catch let e as APIError {
      return e.status == nil ? "Involets could not be reached. Try again." : e.message
    } catch {
      return "Involets could not be reached. Try again."
    }
    if let g = await register(), g.needs2fa { return "That did not go through. Try the next code." }
    return nil
  }

  /* This Mac's sign-in ends on the server too; the desk and every other
     device keep their own. */
  func signOut() async {
    if let s = Vault.session() {
      _ = try? await convex(s.convexUrl, kind: "action", path: "auth:signOut", args: [:], token: s.accessToken)
    }
    Vault.forget()
  }

  var signedIn: Bool { Vault.session() != nil }

  /* Any of the account's own functions, as this phone's sign-in: what the
     desk's ConvexClient does, over HTTP. The desk's apps on the phone read
     and write through here (desk:load and desk:save above all). The answer
     comes back as its JSON bytes, which cross from this actor to the app's
     models safely; they decode it into their own types. */
  @discardableResult
  func call(_ kind: String, _ path: String, _ args: [String: any Sendable] = [:]) async throws -> Data {
    guard let s = await session() else { throw APIError(status: 401, message: "Signed out") }
    do {
      let value = try await convex(s.convexUrl, kind: kind, path: path, args: args, token: s.accessToken)
      return try JSONSerialization.data(withJSONObject: value ?? NSNull(), options: .fragmentsAllowed)
    } catch let e as APIError where e.status == nil {
      throw e
    } catch let e as APIError {
      throw e
    } catch {
      throw APIError(status: nil, message: "Involets could not be reached. Check your connection and try again.")
    }
  }

  /* The same, with the arguments already written as a JSON object: what
     the desk's store sends (rows of every shape), built on the main actor
     and handed across as bytes. */
  @discardableResult
  func call(_ kind: String, _ path: String, json: Data) async throws -> Data {
    let args = ((try? JSONSerialization.jsonObject(with: json)) as? [String: Any]) ?? [:]
    guard let s = await session() else { throw APIError(status: 401, message: "Signed out") }
    do {
      let value = try await convex(s.convexUrl, kind: kind, path: path, args: args, token: s.accessToken)
      return try JSONSerialization.data(withJSONObject: value ?? NSNull(), options: .fragmentsAllowed)
    } catch let e as APIError {
      throw e
    } catch {
      throw APIError(status: nil, message: "Involets could not be reached. Check your connection and try again.")
    }
  }

  // MARK: - the API

  private static func localDate() -> String { Clock.localDay }

  private func inSpace(_ path: String, _ team: String) -> String {
    guard !team.isEmpty else { return path }
    return path + (path.contains("?") ? "&" : "?") + "team=" + (team.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? team)
  }

  @discardableResult
  private func api(_ path: String, method: String = "GET", body: [String: Any]? = nil, retried: Bool = false) async throws -> Data {
    guard let s = await session() else { throw APIError(status: 401, message: "Signed out") }
    guard let url = URL(string: s.apiBase + "/api" + path) else { throw APIError(status: 400, message: path) }
    var req = URLRequest(url: url)
    req.httpMethod = method
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer " + s.accessToken, forHTTPHeaderField: "Authorization")
    if let body = body { req.httpBody = try JSONSerialization.data(withJSONObject: body) }
    let data: Data
    let res: URLResponse
    do { (data, res) = try await http.data(for: req) } catch { throw APIError(status: nil, message: error.localizedDescription) }
    let status = (res as? HTTPURLResponse)?.statusCode ?? 500
    if status == 401 {
      if !retried {
        let fresh = await renew(s)
        if fresh == nil { throw APIError(status: 401, message: "Signed out") }
        if fresh!.accessToken != s.accessToken { return try await api(path, method: method, body: body, retried: true) }
      }
      throw APIError(status: nil, message: path + " → 401")
    }
    guard (200..<300).contains(status) else {
      let msg = ((try? JSONSerialization.jsonObject(with: data)) as? [String: Any])?["error"] as? String
      throw APIError(status: status, message: msg ?? "\(path) → \(status)")
    }
    return data
  }

  private func decode(_ data: Data, at: Date) -> Snapshot? {
    guard var snap = try? JSONDecoder().decode(Snapshot.self, from: data) else { return nil }
    snap.connected = true
    snap.fetchedAt = at
    if snap.email == nil { snap.email = snap.who?.email }
    return snap
  }

  /* The last good week, at once, for the app's first frame and for a widget
     with no connection. Old enough, and it is not shown. */
  func cached() -> Snapshot? {
    guard let data = Vault.snapshotData else { return nil }
    let at = Date(timeIntervalSince1970: Vault.defaults.double(forKey: "snapshotAt"))
    guard Date().timeIntervalSince(at) < 12 * 3600, var snap = decode(data, at: at) else { return nil }
    snap.pending = Vault.pending.count
    return snap
  }

  /* Everything the screen draws for a week (today's, unless `week` names
     another), in the space this phone is in. */
  func snapshot(week: String? = nil) async throws -> Snapshot {
    _ = await flush()
    var path = "/extension?today=" + Self.localDate()
    if let week = week { path += "&week=" + week }
    var team = Vault.space
    let data: Data
    do {
      data = try await api(inSpace(path, team))
    } catch let e as APIError where !team.isEmpty && e.status != nil && e.status != 401 {
      /* a company this person has left: back to their own space */
      Vault.space = ""
      team = ""
      data = try await api(path)
    }
    let now = Date()
    guard let snap = decode(data, at: now) else { throw APIError(status: 500, message: "That answer would not read.") }
    if week == nil {
      Vault.snapshotData = data
      Vault.defaults.set(now.timeIntervalSince1970, forKey: "snapshotAt")
    }
    return snap
  }

  func setSpace(_ team: String) {
    Vault.space = team
    Vault.snapshotData = nil
  }

  // MARK: - the timer

  /* Acts made with no connection, sent in order; a refusal is dropped, the
     first network failure stops the run. */
  @discardableResult
  func flush() async -> Bool {
    var queue = Vault.pending
    guard !queue.isEmpty else { return false }
    var sent = 0
    for act in queue {
      do {
        try await api(act.path, method: "POST", body: act.body)
        sent += 1
      } catch let e as APIError where e.status != nil {
        sent += 1
      } catch {
        break
      }
    }
    queue.removeFirst(sent)
    Vault.pending = queue
    return sent > 0
  }

  /* Every timer act goes through here: the app, the widget and the Live
     Activity alike. Returns an error to show, or nil. */
  func timer(_ type: String, project: String? = nil, description: String? = nil, entry: String? = nil) async -> String? {
    let at = ISO8601DateFormatter().string(from: Date())
    var payload: [String: String] = ["at": at, "date": Self.localDate()]
    if let project = project { payload["project"] = project }
    if let description = description { payload["description"] = description }
    if let entry = entry { payload["entry"] = entry }
    if type == "start", !Vault.space.isEmpty { payload["team"] = Vault.space }
    do {
      await flush()
      do {
        try await api("/timer/" + type, method: "POST", body: payload)
      } catch let e as APIError where type == "start" && e.status == 409 {
        try await api("/timer/stop", method: "POST", body: ["at": at])
        try await api("/timer/start", method: "POST", body: payload)
      }
      return nil
    } catch let e as APIError where e.status != nil {
      return e.status == 401 ? "Sign in again." : e.message
    } catch {
      var queue = Vault.pending
      queue.append(PendingAct(path: "/timer/" + type, body: payload, at: at))
      Vault.pending = queue
      return nil
    }
  }

  func start(project: String?, description: String = "", entry: String? = nil) async -> String? {
    await timer("start", project: project, description: description, entry: entry)
  }

  func stop() async -> String? { await timer("stop") }

  /* An entry written or edited by hand. */
  func saveEntry(id: String?, project: String?, description: String, minutes: Int, billable: Bool, day: String) async -> String? {
    var body: [String: Any] = ["description": description, "minutes": minutes, "billable": billable, "day": day]
    if let id = id { body["id"] = id }
    if let project = project { body["project"] = project }
    if !Vault.space.isEmpty { body["team"] = Vault.space }
    do { try await api("/entries", method: "POST", body: body); Vault.snapshotData = nil; return nil }
    catch let e as APIError { return e.status == nil ? "Involets could not be reached. Try again." : e.message }
    catch { return "That did not work. Try again." }
  }

  func deleteEntry(_ id: String) async -> String? {
    let path = inSpace("/entries?id=" + (id.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? id), Vault.space)
    do { try await api(path, method: "DELETE"); Vault.snapshotData = nil; return nil }
    catch let e as APIError { return e.status == nil ? "Involets could not be reached. Try again." : e.message }
    catch { return "That did not work. Try again." }
  }

  /* The away question's "keep up to when I stepped away": stop, keeping
     only the time up to `until` (api/timer/trim.js). Sent like Stop, and
     kept like Stop when there is no connection. */
  func trim(until: Date) async -> String? {
    let at = ISO8601DateFormatter().string(from: Date())
    let payload: [String: String] = ["until": ISO8601DateFormatter().string(from: until), "at": at]
    do {
      await flush()
      try await api("/timer/trim", method: "POST", body: payload)
      return nil
    } catch let e as APIError where e.status != nil {
      return e.status == 401 ? "Sign in again." : e.message
    } catch {
      var queue = Vault.pending
      queue.append(PendingAct(path: "/timer/trim", body: payload, at: at))
      Vault.pending = queue
      return nil
    }
  }

  /* What a week other than this one looks like, for the panel's arrows:
     never cached as "the" snapshot, so the next panel opens on today. */
  func week(_ monday: String) async throws -> Snapshot { try await snapshot(week: monday) }

  /* The sign-in this Mac holds, for asking it kinds of question the rest of
     the app does not (whether it is one a desk's code made). */
  var currentSession: Session? { Vault.session() }

  /* A sign-in the app is handed whole: the old app's, read once at the
     first launch of this one (LegacySession). */
  func adoptExisting(_ s: Session) {
    Vault.setSession(s)
    refusedAt = nil
  }
}
