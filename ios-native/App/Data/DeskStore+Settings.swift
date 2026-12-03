import SwiftUI

/* What Settings reads and writes beyond the records: the desk's own switches
 * (notif, track and payMethods in the desk's state, as the desk keeps them),
 * the companies' functions (teams:*) and the plan's billing pages. Every
 * write goes through the paths the store already has: patchState for the
 * desk's state, saveBusiness for a company's row, account() for the rest. */
extension DeskStore {

  // MARK: - the desk's switches

  /* Settings → Notifications on the desk (notif): every switch on unless
     turned off, except product news. */
  func notif(_ key: String, default on: Bool = true) -> Bool {
    state["notif"]?[key]?.bool ?? on
  }

  func setNotif(_ key: String, _ value: JSON) {
    patchState { s in
      var n = s["notif"] ?? .object([:])
      if n.object == nil { n = .object([:]) }
      n[key] = value
      s["notif"] = n
    }
  }

  /* Settings → Time tracking (track): billable by default, no rounding. */
  func track(_ key: String, default on: Bool) -> Bool {
    state["track"]?[key]?.bool ?? on
  }

  func setTrack(_ key: String, _ on: Bool) {
    patchState { s in
      var t = s["track"] ?? .object([:])
      if t.object == nil { t = .object([:]) }
      t[key] = .bool(on)
      s["track"] = t
    }
  }

  /* The saved payment methods, written where they are kept: a company's on
     its business row, the personal space's in the desk's state. */
  func savePayMethods(_ list: [JSON]) {
    if inCompany {
      var b = business
      b.payMethods = .array(list)
      saveBusiness(b)
    } else {
      patchState { $0["payMethods"] = .array(list) }
    }
  }

  // MARK: - companies

  /* teams:* on the server, answered as an error message or nothing. */
  func teams(_ path: String, _ args: [String: Any]) async -> (value: Any?, error: String?) {
    do {
      let v = try await account("mutation", "teams:" + path, args)
      return (v, nil)
    } catch {
      return (nil, (error as? APIError)?.message ?? "That did not work. Try again.")
    }
  }

  /* teams:mine as it comes, for what Companies does not decode (when an
     invitation was made). */
  func invitationDates() async -> [String: Double] {
    guard let o = (try? await account("query", "teams:mine")) as? [String: Any],
          let list = o["invites"] as? [[String: Any]] else { return [:] }
    var out: [String: Double] = [:]
    for i in list { if let id = i["id"] as? String, let at = i["at"] as? Double { out[id] = at } }
    return out
  }

  /* the plan the account holds (planOf in convex/teams.ts) */
  var planInfo: PlanInfo { PlanInfo(me?.plan) }
}

/* users:me's plan: Personal (free) or the Company plan, and where it came from. */
struct PlanInfo {
  var paid = false
  var source: String?
  var interval: String?
  var status: String?
  var renewsAt: Double?
  var canManageBilling = false

  init(_ j: JSON?) {
    paid = j?["plan"]?.string == "team"
    source = j?["source"]?.string
    interval = j?["interval"]?.string
    status = j?["status"]?.string
    renewsAt = j?["renewsAt"]?.double
    canManageBilling = j?["canManageBilling"]?.bool ?? false
  }
}

/* A company's people (teams:members). */
struct CompanyPeople {
  struct Member: Identifiable {
    var id: String
    var role: String
    var name: String
    var email: String
    var avatar: String?
    var photo: String?
  }
  struct Invite: Identifiable {
    var id: String
    var email: String
    var by: String
    var at: Double?
  }
  var active = true
  var myRole = "member"
  var members: [Member] = []
  var invites: [Invite] = []

  init?(_ any: Any?) {
    guard let o = any as? [String: Any] else { return nil }
    active = ((o["team"] as? [String: Any])?["active"] as? Bool) ?? true
    myRole = ((o["me"] as? [String: Any])?["role"] as? String) ?? "member"
    members = ((o["members"] as? [[String: Any]]) ?? []).map {
      Member(id: $0["id"] as? String ?? "", role: $0["role"] as? String ?? "member", name: $0["name"] as? String ?? "",
             email: $0["email"] as? String ?? "", avatar: $0["avatar"] as? String, photo: $0["avatarPhoto"] as? String)
    }
    invites = ((o["invites"] as? [[String: Any]]) ?? []).map {
      Invite(id: $0["id"] as? String ?? "", email: $0["email"] as? String ?? "", by: $0["by"] as? String ?? "", at: $0["at"] as? Double)
    }
  }
}

extension Client {
  /* Stripe's own pages (api/billing.js): checkout to start the Company plan,
     the portal to change or end it. The card is typed there, never here. */
  func billing(_ action: String, interval: String? = nil) async -> (url: URL?, error: String?, code: String?) {
    guard let s = await session(), let url = URL(string: s.apiBase + "/api/billing?action=" + action) else {
      return (nil, "Sign in first", nil)
    }
    var req = URLRequest(url: url)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue("Bearer " + s.accessToken, forHTTPHeaderField: "Authorization")
    var body: [String: Any] = [:]
    if let interval { body["interval"] = interval }
    req.httpBody = try? JSONSerialization.data(withJSONObject: body)
    guard let (data, _) = try? await URLSession.shared.data(for: req) else {
      return (nil, "Billing is not available right now.", nil)
    }
    let out = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
    if let u = out["url"] as? String, let link = URL(string: u) { return (link, nil, nil) }
    return (nil, (out["error"] as? String) ?? "Billing is not available right now.", out["code"] as? String)
  }
}
