/* The account's data, as Convex holds it.
 *
 * A port of supabase/migrations (0001–0032), table for table, with three
 * changes in shape and nothing else:
 *
 *   - PROFILES LIVE ON THE USER. Convex Auth owns a `users` table, and the
 *     profile was one row per user joined to it by id — so its fields are
 *     the user's own fields here, and there is no join to forget.
 *
 *   - THE APP'S IDS STAY. Every record the desk makes carries an id it chose
 *     ('p101', 'e12', a 't…' from the server's timer), unique per account.
 *     Postgres keyed those rows on (user_id, id); here the same pair is an
 *     index, and Convex's own _id is never shown to the desk. That is what
 *     lets the store, the extension and the Mac app go on naming records the
 *     way they always have.
 *
 *   - THE TOTALS ARE NOT VIEWS. project_totals and client_totals were views;
 *     they are computed by the queries that read them (convex/desk.ts).
 *
 * Timestamps are milliseconds since the epoch. Calendar dates — an entry's
 * day, an invoice's issue and due dates — stay 'YYYY-MM-DD' strings, because
 * they are a day somebody lived in, not an instant.
 */
import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export const role = v.union(
  v.literal("user"),
  v.literal("staff"),
  v.literal("support"),
  v.literal("admin"),
  v.literal("owner"),
);

export default defineSchema({
  ...authTables,

  users: defineTable({
    /* Convex Auth's own. */
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),

    /* public.profiles, 0001 onwards. */
    role: v.optional(role),
    avatar: v.optional(v.string()),
    avatarPhoto: v.optional(v.string()),
    twofaOn: v.optional(v.boolean()),
    twofaSince: v.optional(v.number()),
    twofaResetAt: v.optional(v.number()),
    onboardedAt: v.optional(v.number()),
    rootOwner: v.optional(v.boolean()),
    sections: v.optional(v.array(v.string())),
    createdAt: v.optional(v.number()),

    /* The plan (October 2026). Absent means Personal, which is free and is
       everything Involets did before. Team is $6 a month or $60 a year for a
       whole team, paid through Stripe or given by staff (planSource "gift");
       it entitles its holder to own one team (convex/teams.ts). */
    plan: v.optional(v.union(v.literal("personal"), v.literal("team"))),
    planSource: v.optional(v.union(v.literal("stripe"), v.literal("gift"))),
    /* An email when a recurring project drafts an invoice (Settings ->
       Notifications). Absent means on. */
    mailRecurring: v.optional(v.boolean()),
    /* The space the desk was last in ('' for personal, else a company's id),
       so a new sign-in on any device opens where the person left off. */
    lastSpace: v.optional(v.string()),
    /* The phone apps' home screens, as the person arranged them (October
       2026, 1.14.00): pages of apps and widgets, and the dock. One for
       phones (iPhone and Android) and one for tablets, whose grid is wider.
       Opaque here; users:setHomeLayout caps its size. */
    homeLayouts: v.optional(v.object({ phone: v.optional(v.any()), tablet: v.optional(v.any()) })),
    planInterval: v.optional(v.union(v.literal("month"), v.literal("year"))),
    planStatus: v.optional(v.string()),
    planRenewsAt: v.optional(v.number()),
    planSince: v.optional(v.number()),
    /* when Stripe made the last subscription event applied (seconds), so
       one delivered late cannot undo a newer one (billing:apply) */
    planEventAt: v.optional(v.number()),
    planGiftedBy: v.optional(v.string()),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),

    /* auth.users.id on Supabase, kept for the move and for nothing else. */
    legacyId: v.optional(v.string()),
  })
    .index("email", ["email"])
    .index("legacyId", ["legacyId"])
    .index("by_stripe_customer", ["stripeCustomerId"])
    .index("by_stripe_subscription", ["stripeSubscriptionId"]),

  businessSettings: defineTable({
    userId: v.id("users"),
    name: v.string(),
    ownerName: v.string(),
    occupation: v.string(),
    contactName: v.string(),
    contactTitle: v.string(),
    address: v.string(),
    email: v.string(),
    phone: v.string(),
    accent: v.string(),
    currency: v.string(),
    currencyCode: v.optional(v.string()),
    taxLabel: v.string(),
    taxRate: v.number(),
    payment: v.string(),
    footer: v.string(),
    timeZone: v.string(),
    invoicePrefix: v.string(),
    invoiceNext: v.number(),
    paymentTerms: v.string(),
    updatedAt: v.number(),
    /* Printed under the letterhead when set (October 2026). */
    website: v.optional(v.string()),
    taxId: v.optional(v.string()),
    regNumber: v.optional(v.string()),
    /* A company's own invoice branding and payment methods. The personal
       space keeps both in the desk's saved state (desk:saveState) as it
       always has; only a company's row carries them. */
    brand: v.optional(v.any()),
    payMethods: v.optional(v.any()),
    /* A company's own letterhead and invoice numbering; userId is its owner. */
    teamId: v.optional(v.id("teams")),
  })
    .index("by_user", ["userId"])
    .index("by_team", ["teamId"]),

  clients: defineTable({
    userId: v.id("users"),
    id: v.string(),
    name: v.string(),
    contact: v.string(),
    email: v.string(),
    address: v.string(),
    /* The client's square logo as a data URL (cut to 128px), or none. */
    logo: v.optional(v.string()),
    /* Archived (October 2026): out of the lists, with its projects and
       invoices, and still counted in Reports. */
    archived: v.optional(v.boolean()),
    /* October 2026: the client's phone and website, and the currency its
       invoices are issued in (picked in the client dialog, never saved
       until now). */
    phone: v.optional(v.string()),
    website: v.optional(v.string()),
    currency: v.optional(v.string()),
    createdAt: v.number(),
    /* In a team's space: the team. userId is then who wrote the row. */
    teamId: v.optional(v.id("teams")),
  })
    .index("by_user", ["userId"])
    .index("by_user_team", ["userId", "teamId"])
    .index("by_user_id", ["userId", "id"])
    .index("by_team", ["teamId"])
    .index("by_team_id", ["teamId", "id"]),

  projects: defineTable({
    userId: v.id("users"),
    id: v.string(),
    name: v.string(),
    clientId: v.optional(v.string()),
    tint: v.string(),
    /* recurring: billed a set amount on a schedule (the schedules table), and
       never tracked against */
    model: v.union(v.literal("hourly"), v.literal("fixed"), v.literal("recurring")),
    rate: v.number(),
    price: v.number(),
    billed: v.number(),
    billedMinutes: v.number(),
    /* the life of the project before the entry list starts — see IV.recount */
    historyMinutes: v.number(),
    archived: v.boolean(),
    createdAt: v.number(),
    /* In a team's space: the team. userId is then who wrote the row. */
    teamId: v.optional(v.id("teams")),
    /* The member who owns the project, in a team's space (their user id). */
    owner: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_user_id", ["userId", "id"])
    .index("by_team", ["teamId"])
    .index("by_team_id", ["teamId", "id"]),

  entries: defineTable({
    userId: v.id("users"),
    id: v.string(),
    projectId: v.optional(v.string()),
    description: v.string(),
    day: v.string(),
    entryDate: v.optional(v.string()),
    startTime: v.string(),
    minutes: v.number(),
    billable: v.boolean(),
    billed: v.boolean(),
    running: v.boolean(),
    startedAt: v.optional(v.number()),
    note: v.optional(v.string()),
    share: v.boolean(),
    createdAt: v.number(),
    /* In a team's space: the team. userId is then who wrote the row. */
    teamId: v.optional(v.id("teams")),
  })
    .index("by_user", ["userId"])
    .index("by_user_id", ["userId", "id"])
    .index("by_team", ["teamId"])
    .index("by_team_id", ["teamId", "id"])
    .index("by_user_running", ["userId", "running"])
    .index("by_user_date", ["userId", "entryDate"]),

  invoices: defineTable({
    userId: v.id("users"),
    id: v.string(),
    clientId: v.optional(v.string()),
    /* which project it billed, by id (0031) — `project` keeps the name */
    projectId: v.optional(v.string()),
    project: v.string(),
    status: v.union(
      v.literal("draft"),
      v.literal("sent"),
      v.literal("paid"),
      v.literal("overdue"),
      v.literal("void"),
    ),
    currency: v.string(),
    issued: v.optional(v.string()),
    due: v.optional(v.string()),
    amount: v.number(),
    subtotal: v.number(),
    tax: v.number(),
    total: v.number(),
    /* the lines and the payment block as issued: documents, not joins */
    lines: v.any(),
    pay: v.any(),
    paidAt: v.optional(v.number()),
    sentAt: v.optional(v.number()),
    /* what it consumed, so rolling it back can give exactly that back (0031) */
    entryIds: v.array(v.string()),
    posted: v.optional(v.any()),
    /* The Notes block on the document. It was kept in the browser that
       wrote it and nowhere else, so it was gone on the next reload. */
    notes: v.optional(v.string()),
    /* Drafted by a recurring project's schedule: which project, and the
       period it bills (its first and last day). */
    schedule: v.optional(v.object({ project: v.string(), period: v.string(), until: v.string() })),
    /* In a company: the person named as its contact, copied on when the
       invoice is made or while it is a draft (October 2026), so a sent
       invoice never changes under the client. */
    contact: v.optional(v.object({ id: v.string(), name: v.string(), title: v.string(), email: v.string(), phone: v.string() })),
    /* The version, and what the public API made or changed: the server's
       own, never sent by a desk (convex/lib/invoiceSave.ts). */
    rev: v.optional(v.number()),
    api: v.optional(v.object({ mark: v.optional(v.string()), status: v.optional(v.union(v.literal("sent"), v.literal("paid"), v.literal("void"))) })),
    createdAt: v.number(),
    /* In a team's space: the team. userId is then who wrote the row. */
    teamId: v.optional(v.id("teams")),
  })
    .index("by_user", ["userId"])
    /* a person's own rows page by page: teamId undefined (publicApi.ts) */
    .index("by_user_team", ["userId", "teamId"])
    .index("by_user_id", ["userId", "id"])
    .index("by_team", ["teamId"])
    .index("by_team_id", ["teamId", "id"]),

  /* A recurring project's schedule (convex/recurring.ts). Its own table,
     changed only by its own functions: the desk saves whole project rows,
     and a schedule on the row would have its next date written back by a
     desk holding an older copy, which is how a period gets billed twice.

     Period k starts at period(start, k): weekly every 7 days, every N days,
     or monthly on start's day of the month (the last day of a shorter
     month). `next` is the period the schedule makes next; `periods` is every
     period it has already invoiced, the record that stops one being billed
     twice. `due` is `next` while the schedule is live and absent otherwise,
     so the hourly job reads only what could be due. */
  schedules: defineTable({
    userId: v.id("users"),
    teamId: v.optional(v.id("teams")),
    projectId: v.string(),
    every: v.union(v.literal("week"), v.literal("month"), v.literal("days")),
    days: v.optional(v.number()),
    amount: v.number(),
    start: v.string(),
    next: v.number(),
    periods: v.array(v.string()),
    /* periods passed over on purpose (Skip next): never offered as missed */
    skipped: v.optional(v.array(v.string())),
    endAfter: v.optional(v.number()),
    endOn: v.optional(v.string()),
    terms: v.optional(v.number()),
    line: v.string(),
    zone: v.string(),
    paused: v.boolean(),
    done: v.boolean(),
    due: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user_project", ["userId", "projectId"])
    .index("by_team_project", ["teamId", "projectId"])
    .index("by_team", ["teamId"])
    .index("by_due", ["due"]),

  /* THE SERVER'S OWN RECYCLE BIN (October 2026). Every row desk:save
     removes is copied here first, whole, and kept for 30 days (a daily job
     clears older ones). It exists because the desk mirrors its store to the
     server, so a desk whose store went empty by mistake could send a removal
     for every row it had: this is how such rows come back. Nothing reads it
     in the app; it is restored from by hand (CLAUDE.md, "The save guard"). */
  graveyard: defineTable({
    userId: v.id("users"),
    teamId: v.optional(v.id("teams")),
    table: v.string(),
    rowId: v.string(),
    row: v.any(),
    removedAt: v.number(),
    by: v.id("users"),
    /* "replaced": the version before an overwrite, not a removal
       (convex/lib/graveyard.ts). "refused": an older copy of an invoice that
       was not applied (convex/lib/invoiceSave.ts) */
    kind: v.optional(v.union(v.literal("replaced"), v.literal("refused"))),
  })
    .index("by_removed", ["removedAt"])
    .index("by_user", ["userId"])
    .index("by_row", ["userId", "table", "rowId", "removedAt"])
    .index("by_team", ["teamId"]),

  /* The trash, with what each item holds — a project's entries and
     invoices travel inside its payload (see IV.deleteProjects). */
  trash: defineTable({
    userId: v.id("users"),
    id: v.string(),
    kind: v.string(),
    payload: v.any(),
    removedAt: v.number(),
    /* In a team's space: the team. userId is then who wrote the row. */
    teamId: v.optional(v.id("teams")),
  })
    .index("by_user", ["userId"])
    .index("by_user_id", ["userId", "id"])
    .index("by_team", ["teamId"])
    .index("by_team_id", ["teamId", "id"]),

  /* Teams (October 2026). A team is a shared space: its clients, projects,
     time and invoices are the owned tables above with teamId set. Its owner
     holds the Team plan; members join free, up to 30 people in all. */
  teams: defineTable({
    name: v.string(),
    ownerId: v.id("users"),
    createdAt: v.number(),
    /* The team's picture: a small square image as a data URL (the client
       cuts it to 128px), shown wherever the team's letter was. */
    mark: v.optional(v.string()),
  }).index("by_owner", ["ownerId"]),

  teamMembers: defineTable({
    teamId: v.id("teams"),
    userId: v.id("users"),
    role: v.union(v.literal("owner"), v.literal("admin"), v.literal("member")),
    joinedAt: v.number(),
  })
    .index("by_team", ["teamId"])
    .index("by_user", ["userId"])
    .index("by_team_user", ["teamId", "userId"]),

  /* An invitation is to an address: whoever signs in with it may accept. */
  teamInvites: defineTable({
    teamId: v.id("teams"),
    email: v.string(),
    invitedBy: v.id("users"),
    createdAt: v.number(),
    status: v.union(v.literal("pending"), v.literal("accepted"), v.literal("declined"), v.literal("revoked")),
    answeredAt: v.optional(v.number()),
  })
    .index("by_team", ["teamId"])
    .index("by_email", ["email"]),

  /* Stripe's events, by id, so a webhook delivered twice is applied once. */
  billingEvents: defineTable({
    eventId: v.string(),
    type: v.string(),
    at: v.number(),
  }).index("by_event", ["eventId"]),

  desktopState: defineTable({
    userId: v.id("users"),
    state: v.any(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  storeMeta: defineTable({
    userId: v.id("users"),
    meta: v.any(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  /* ---------------------------------------------------------- support */

  supportTickets: defineTable({
    id: v.string(),
    userId: v.optional(v.id("users")),
    subject: v.string(),
    status: v.union(v.literal("us"), v.literal("you"), v.literal("closed")),
    priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")),
    assignee: v.optional(v.string()),
    who: v.any(),
    context: v.any(),
    openedAt: v.number(),
    updatedAt: v.number(),
    /* each side keeps its own mark — that is what the badges count */
    readUser: v.optional(v.number()),
    readStaff: v.optional(v.number()),
  })
    .index("by_ticket", ["id"])
    .index("by_user", ["userId"]),

  supportMessages: defineTable({
    id: v.string(),
    ticketId: v.string(),
    side: v.union(v.literal("user"), v.literal("staff")),
    author: v.string(),
    body: v.string(),
    attachments: v.any(),
    via: v.string(),
    at: v.number(),
  })
    .index("by_ticket", ["ticketId"])
    .index("by_message", ["id"]),

  supportNotes: defineTable({
    id: v.string(),
    ticketId: v.string(),
    author: v.string(),
    body: v.string(),
    at: v.number(),
  })
    .index("by_ticket", ["ticketId"])
    .index("by_note", ["id"]),

  mailLog: defineTable({
    userId: v.optional(v.id("users")),
    to: v.string(),
    name: v.string(),
    subject: v.string(),
    kind: v.union(
      v.literal("verify"),
      v.literal("ticket"),
      v.literal("reply"),
      v.literal("security"),
      v.literal("notice"),
    ),
    lines: v.any(),
    action: v.optional(v.any()),
    ref: v.optional(v.string()),
    providerId: v.optional(v.string()),
    status: v.union(v.literal("queued"), v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
    read: v.boolean(),
    sentAt: v.number(),
    legacyId: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("legacyId", ["legacyId"]),

  inboundMail: defineTable({
    messageId: v.string(),
    ticketId: v.optional(v.string()),
    from: v.string(),
    subject: v.string(),
    outcome: v.string(),
    at: v.number(),
  }).index("by_message", ["messageId"]),

  /* A change of email address waiting for its code. Nothing about the
     account changes until the code sent to the NEW address comes back. */
  emailChanges: defineTable({
    userId: v.id("users"),
    newEmail: v.string(),
    codeHash: v.string(),
    expiresAt: v.number(),
    tries: v.number(),
  }).index("by_user", ["userId"]),

  /* Named counters: public.ticket_seq (T-1050 onwards) and any other
     number that is quoted to people and so must never repeat. */
  counters: defineTable({
    name: v.string(),
    value: v.number(),
  }).index("by_name", ["name"]),

  /* ---------------------------------------------------------- console */

  featureFlags: defineTable({
    key: v.string(),
    label: v.string(),
    description: v.string(),
    state: v.union(v.literal("off"), v.literal("partial"), v.literal("on")),
    pct: v.number(),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_key", ["key"]),

  announcements: defineTable({
    title: v.string(),
    body: v.string(),
    audience: v.string(),
    postedAt: v.number(),
    postedBy: v.string(),
    live: v.boolean(),
    legacyId: v.optional(v.string()),
  }).index("legacyId", ["legacyId"]),

  auditLog: defineTable({
    at: v.number(),
    actor: v.string(),
    actorRole: v.string(),
    icon: v.string(),
    what: v.string(),
    target: v.optional(v.string()),
    legacyId: v.optional(v.string()),
  })
    .index("by_at", ["at"])
    .index("legacyId", ["legacyId"]),

  /* ---------------------------------------------------------- sign-ins */

  /* Beside each of Convex Auth's sessions: which device it is, where it was,
     and whether it may read the account (0029's session_meta). `aal2` is set
     when the session passes an authenticator code — Convex's tokens carry no
     assurance level of their own, so it is recorded here. */
  sessionMeta: defineTable({
    sessionId: v.id("authSessions"),
    userId: v.id("users"),
    deviceId: v.optional(v.string()),
    label: v.optional(v.string()),
    kind: v.optional(v.string()),
    userAgent: v.optional(v.string()),
    city: v.optional(v.string()),
    country: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    verified: v.boolean(),
    aal2: v.boolean(),
    /* Set only by devices.spend, never by sessions.register (which a client
       calls and whose `kind` it chooses): what this session was connected
       as with a code from a desk — "mac", "extension" or "phone". See
       requireTrusted and requireOwnSignIn in lib/access.ts. */
    connected: v.optional(v.string()),
    createdAt: v.number(),
    lastSeen: v.number(),
  })
    .index("by_session", ["sessionId"])
    .index("by_user", ["userId"]),

  /* Countries a trusted sign-in of this account has been seen in, and when
     last. The "new country" rule reads this rather than the session rows,
     which go when a device signs out — and it can be carried over from
     Supabase, so the move itself does not make everybody look new. */
  countrySeen: defineTable({
    userId: v.id("users"),
    countryCode: v.string(),
    lastSeen: v.number(),
  }).index("by_user_country", ["userId", "countryCode"]),

  /* A device that passed a code, trusted for 30 days. */
  deviceTrust: defineTable({
    userId: v.id("users"),
    deviceId: v.string(),
    trustedUntil: v.number(),
  }).index("by_user_device", ["userId", "deviceId"]),

  /* The authenticator. The secret never leaves the server: set-up returns
     it once, for the QR code, and every check happens here. `lastStep` is
     the 30-second step last accepted, so one code cannot be used twice. */
  mfaFactors: defineTable({
    userId: v.id("users"),
    secret: v.string(),
    status: v.union(v.literal("unverified"), v.literal("verified")),
    createdAt: v.number(),
    verifiedAt: v.optional(v.number()),
    lastStep: v.optional(v.number()),
    /* wrong codes in a row, and the time the factor takes codes again
       after too many (twofa.verify) */
    fails: v.optional(v.number()),
    lockedUntil: v.optional(v.number()),
  }).index("by_user", ["userId"]),

  /* Recovery codes, hashed; the plain codes are shown once. */
  recoveryCodes: defineTable({
    userId: v.id("users"),
    codeHash: v.string(),
    usedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_hash", ["userId", "codeHash"]),

  /* CONNECTING A DEVICE. The desk used to hand the Mac app and the extension
     its own tokens (and later a session minted for them). Now it hands a
     one-time code, good for a few minutes, which the device spends on a sign-
     in of its own through the "device" provider in convex/auth.ts. Only the
     hash is kept. */
  deviceCodes: defineTable({
    codeHash: v.string(),
    userId: v.id("users"),
    fromSession: v.id("authSessions"),
    label: v.string(),
    kind: v.string(),
    expiresAt: v.number(),
    usedAt: v.optional(v.number()),
  }).index("by_hash", ["codeHash"]),

  /* Keys another app reads one space with (convex/apiKeys.ts, December 2026):
     a person's own, or a company's when teamId is set. userId made it. Only
     the hash is kept, and the last four characters to tell keys apart by. */
  apiKeys: defineTable({
    userId: v.id("users"),
    teamId: v.optional(v.id("teams")),
    name: v.string(),
    hash: v.string(),
    ending: v.string(),
    /* may also make clients and invoices; absent on a key that only reads */
    write: v.optional(v.boolean()),
    /* also reads the lines on an invoice. Absent on what was let in before
       28 December 2026, when people were told an app couldn't see them */
    lines: v.optional(v.boolean()),
    /* also reads how each invoice says to pay, bank details included */
    pay: v.optional(v.boolean()),
    createdAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    /* only on a connected app's (convex/oauth.ts): `hash` is then its access
       token, replaced every hour with the refresh token */
    app: v.optional(v.object({
      clientId: v.string(),
      host: v.string(),
      refreshHash: v.string(),
      /* the one before, to tell a copied token by */
      usedRefreshHash: v.optional(v.string()),
      renewedAt: v.number(),
      accessUntil: v.number(),
      refreshUntil: v.number(),
    })),
  })
    .index("by_hash", ["hash"])
    .index("by_user", ["userId"])
    .index("by_team", ["teamId"])
    .index("by_refresh", ["app.refreshHash"])
    .index("by_used_refresh", ["app.usedRefreshHash"])
    .index("by_refresh_until", ["app.refreshUntil"]),

  /* Apps that registered themselves to connect (convex/oauth.ts). */
  oauthClients: defineTable({
    clientId: v.string(),
    name: v.string(),
    redirectUris: v.array(v.string()),
    createdAt: v.number(),
  }).index("by_client", ["clientId"]),

  /* The one-time code between Allow and the app's first tokens. */
  oauthCodes: defineTable({
    hash: v.string(),
    clientId: v.string(),
    userId: v.id("users"),
    teamId: v.optional(v.id("teams")),
    write: v.boolean(),
    lines: v.optional(v.boolean()),
    pay: v.optional(v.boolean()),
    redirectUri: v.string(),
    challenge: v.string(),
    until: v.number(),
    spent: v.optional(v.boolean()),
    /* what it was swapped for */
    keyId: v.optional(v.id("apiKeys")),
  })
    .index("by_hash", ["hash"])
    .index("by_until", ["until"]),

  /* Another app's own name for a client or an invoice it made, one per
     space, for good: how it avoids making the same one twice. Apart from the
     row, because a phone's save would drop it. `space` is the company's id,
     or the person's. */
  apiRefs: defineTable({
    space: v.string(),
    table: v.union(v.literal("clients"), v.literal("invoices")),
    reference: v.string(),
    rowId: v.string(),
    at: v.number(),
  })
    .index("by_ref", ["space", "table", "reference"])
    .index("by_row", ["space", "table", "rowId"]),

  /* The answer to a POST, kept a day by its Idempotency-Key. */
  apiReplies: defineTable({
    keyId: v.id("apiKeys"),
    idem: v.string(),
    hash: v.string(),
    status: v.number(),
    body: v.string(),
    at: v.number(),
  })
    .index("by_key", ["keyId", "idem"])
    .index("by_at", ["at"]),

  /* Sign in with Apple's refresh tokens (convex/apple.ts), kept only so the
     sign-in can be revoked with Apple when the account is deleted. */
  appleTokens: defineTable({
    userId: v.id("users"),
    sub: v.string(),
    refreshToken: v.string(),
    /* the app (bundle id) the token was made for; absent on tokens from
       before November 2026, which were all com.airlystudio.involets */
    client: v.optional(v.string()),
    at: v.number(),
  }).index("by_user", ["userId"]).index("by_sub", ["sub"]),
});
