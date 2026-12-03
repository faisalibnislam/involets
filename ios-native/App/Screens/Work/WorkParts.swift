import SwiftUI

/* The pieces Projects, Clients and their pages share, drawn as the design
 * system draws them: the folder card (ProjectCard), the client card
 * (ClientCard), how a project bills (ProjectStatus), the billing bar
 * (BillingProgress), the KPI card with a footer, and the small labels. */

/* The uppercase label over a figure: 11, +0.06em, Medium. */
struct FigureLabel: View {
  var text: String
  var ink: Color = P.muted
  init(_ text: String, ink: Color = P.muted) { self.text = text; self.ink = ink }
  var body: some View {
    Text(text).font(Typo.micro).textCase(.uppercase).tracking(0.66).foregroundStyle(ink)
  }
}

/* The design system's Badge tone="outline": "$95/hour", "Fixed $4,800". */
struct OutlineBadge: View {
  var text: String
  var icon: String?
  var body: some View {
    HStack(spacing: 5) {
      if let icon { Icon(icon, size: 12) }
      Text(text)
    }
    .font(Typo.label)
    .foregroundStyle(P.ink)
    .lineLimit(1)
    .padding(.horizontal, 9)
    .frame(height: 22)
    .overlay(Capsule().strokeBorder(P.subtle, lineWidth: 1))
  }
}

/* A small grey pill: "Archived", "Paused", "4 projects". */
struct SoftBadge: View {
  var text: String
  var icon: String?
  var fill: Color = P.grey1
  var body: some View {
    HStack(spacing: 5) {
      if let icon { Icon(icon, size: 12) }
      Text(text)
    }
    .font(Typo.label)
    .foregroundStyle(P.secondary)
    .lineLimit(1)
    .padding(.horizontal, 9)
    .frame(height: 22)
    .background(fill, in: Capsule())
  }
}

/* The recurring chip: a repeat glyph and "Monthly · $1,200.00". */
struct RecurringChip: View {
  var text: String
  var filled = false
  var body: some View {
    HStack(spacing: 6) {
      Icon("repeat", size: 12)
      Text(text).lineLimit(1)
    }
    .font(Typo.supporting)
    .foregroundStyle(P.ink)
    .padding(.horizontal, 10)
    .frame(height: 24)
    .background(filled ? Color.white : .clear, in: Capsule())
    .overlay(Capsule().strokeBorder(filled ? Color.black.opacity(0.10) : P.subtle, lineWidth: 1))
  }
}

/* How a project bills, and how far it is billed (ProjectStatus). */
struct ProjectStatusView: View {
  var project: ProjectRow
  @Environment(DeskStore.self) private var desk

  var body: some View {
    let p = project
    HStack(spacing: 7) {
      OutlineBadge(text: p.model == "fixed" ? "Fixed " + desk.wholeMoney(p.price) : desk.wholeMoney(p.rate) + "/hour")
      StatusDot(status: Self.status(desk.billing(p)))
    }
    .fixedSize()
  }

  static func status(_ b: DeskStore.Billing) -> PaperStatus {
    switch b {
    case .unbilled: .unbilled
    case .partial: .partial
    case .billed, .recurring: .billed
    }
  }
}

/* The billing bar: billed in green, the rest in yellow (hourly) or grey
   (fixed), on the grey track. */
struct BillingBar: View {
  var project: ProjectRow
  var height: CGFloat = 6
  @Environment(DeskStore.self) private var desk

  var body: some View {
    let p = project
    let parts: (Double, Double, Color) = {
      if p.model == "fixed" {
        let pct = p.price > 0 ? min(1, p.billed / p.price) : 0
        return (pct, 1 - pct, P.grey2)
      }
      let tracked = desk.trackedMinutes(p)
      guard tracked > 0 else { return (0, 0, P.yellow) }
      let billed = min(p.billedMinutes, tracked)
      return (billed / tracked, (tracked - billed) / tracked, P.yellow)
    }()
    GeometryReader { geo in
      HStack(spacing: 0) {
        Rectangle().fill(P.green).frame(width: geo.size.width * parts.0)
        Rectangle().fill(parts.2).frame(width: geo.size.width * parts.1)
        Spacer(minLength: 0)
      }
    }
    .frame(height: height)
    .background(P.grey1)
    .clipShape(Capsule())
    .accessibilityHidden(true)
  }
}

/* A client's picture as the design system's Avatar: its logo, else its
   initial; the No client folder is a folder glyph on the sunken grey. */
struct ClientAvatar: View {
  var client: ClientRow?
  var none = false
  var size: CGFloat = 20

  var body: some View {
    if none {
      RoundedRectangle(cornerRadius: size * 0.28, style: .continuous)
        .fill(P.grey1)
        .frame(width: size, height: size)
        .overlay { Icon("folder", size: size * 0.45).foregroundStyle(P.ink) }
        .accessibilityHidden(true)
    } else {
      ClientLogo(client: client, size: size)
    }
  }
}

/* The folder card (the design system's ProjectCard): a tab 34 tall over 62%
 * of the width in the colour's edge, the body in its paper, the name in the
 * tab; the client and the ⋯ under it, how it bills, the bar, and the figures
 * (Unbilled or Remaining, and Tracked) or, for a recurring project, its
 * schedule. */
struct ProjectFolderCard: View {
  var project: ProjectRow
  var onOpen: () -> Void
  var onMenu: () -> Void
  @Environment(DeskStore.self) private var desk
  @Environment(TimerModel.self) private var timer

  private let tabH: CGFloat = 34

  var body: some View {
    let p = project
    let tint = Tint.of(p.tint)
    Button(action: onOpen) {
      VStack(alignment: .leading, spacing: 0) {
        // the tab: the name, over 62% of the width
        Color.clear.frame(height: tabH)
          .overlay(alignment: .leading) {
            GeometryReader { g in
              HStack(spacing: 8) {
                Text(p.name)
                  .font(Typo.display(15))
                  .tracking(-0.12)
                  .foregroundStyle(P.ink)
                  .lineLimit(1)
                if timer.snapshot.running?.project == p.id {
                  Circle().fill(P.green).frame(width: 7, height: 7).accessibilityLabel("Timer running")
                }
                if desk.inCompany, let owner = desk.person(p.owner) {
                  Spacer(minLength: 0)
                  PersonFace(person: owner, size: 22)
                }
              }
              .padding(.leading, 16).padding(.trailing, desk.inCompany ? 7 : 20)
              .frame(width: g.size.width * 0.62, height: tabH, alignment: .leading)
            }
          }

        VStack(alignment: .leading, spacing: 14) {
          HStack(spacing: 9) {
            if p.clientId != nil {
              ClientAvatar(client: desk.client(p.clientId), size: 20)
              Text(desk.clientName(p.clientId)).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1)
            }
            Spacer(minLength: 0)
            Button(action: onMenu) {
              Icon("ellipsis", size: 16).foregroundStyle(P.ink).frame(width: 32, height: 32)
                .background(tint.paper, in: Circle())
                .contentShape(Circle())
            }
            .buttonStyle(.plain)
            .padding(.trailing, -6).padding(.top, -4)
            .accessibilityLabel("Project actions")
          }
          if p.model == "recurring" {
            recurring(p)
          } else {
            ProjectStatusView(project: p)
            BillingBar(project: p, height: 6)
            HStack(alignment: .bottom, spacing: 12) {
              VStack(alignment: .leading, spacing: 3) {
                FigureLabel(p.model == "hourly" ? "Unbilled" : "Remaining", ink: P.secondary)
                MoneyText(desk.money(desk.unbilledValue(p)), size: 20)
              }
              Spacer(minLength: 0)
              if p.model == "hourly" {
                VStack(alignment: .trailing, spacing: 3) {
                  FigureLabel("Tracked", ink: P.secondary)
                  Text(duration(desk.trackedMinutes(p))).font(Typo.display(20, medium: false)).monospacedDigit().foregroundStyle(P.ink)
                }
              }
            }
            .padding(.top, 2)
          }
        }
        .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 16)
      }
      .background { FolderShape(tabH: tabH, tint: tint) }
      .contentShape(.rect)
    }
    .buttonStyle(PressScale(scale: 0.985))
    .accessibilityElement(children: .combine)
    .accessibilityAction(named: "Project actions", onMenu)
  }

  @ViewBuilder private func recurring(_ p: ProjectRow) -> some View {
    let r = desk.recurringCard(p)
    FlowRow(spacing: 6) {
      RecurringChip(text: r.chip, filled: true)
      if let state = r.state { SoftBadge(text: state.uppercased(), fill: .white) }
    }
    HStack(alignment: .bottom, spacing: 12) {
      VStack(alignment: .leading, spacing: 3) {
        FigureLabel("Next invoice", ink: P.secondary)
        Text(r.next.isEmpty ? "—" : r.next).font(Typo.display(15)).foregroundStyle(P.ink)
      }
      Spacer(minLength: 0)
      VStack(alignment: .trailing, spacing: 3) {
        FigureLabel("Billed", ink: P.secondary)
        MoneyText(desk.money(r.billed), size: 20)
      }
    }
    .padding(.top, 2)
  }
}

/* A member's face: their photo, their drawn avatar, else their initial. */
struct PersonFace: View {
  var person: Person
  var size: CGFloat = 22

  var body: some View {
    Group {
      if let img = Pictures.image(person.avatarPhoto) ?? Self.drawn(person.avatar) {
        Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          P.sky
          Text(String(person.name.prefix(1)).uppercased()).font(Typo.sans(size * 0.42, medium: true)).foregroundStyle(P.ink)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(Circle())
    .accessibilityLabel(person.name)
  }

  private static func drawn(_ id: String?) -> UIImage? {
    guard let id, !id.isEmpty, let url = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: "avatars") else { return nil }
    return UIImage(contentsOfFile: url.path)
  }
}

/* the folder drawn behind the card: the tab, the step under it, the body */
private struct FolderShape: View {
  var tabH: CGFloat
  var tint: Tint
  private let edge = Color.black.opacity(0.13)

  var body: some View {
    GeometryReader { g in
      let tabW = g.size.width * 0.62
      ZStack(alignment: .topLeading) {
        UnevenRoundedRectangle(topLeadingRadius: Radius.lg, topTrailingRadius: Radius.lg, style: .continuous)
          .fill(tint.edge)
          .overlay(UnevenRoundedRectangle(topLeadingRadius: Radius.lg, topTrailingRadius: Radius.lg, style: .continuous).strokeBorder(edge, lineWidth: 1))
          .frame(width: tabW, height: tabH + 2)
        Rectangle().fill(tint.edge).frame(width: 22, height: 20).offset(y: tabH)
        RoundedRectangle(cornerRadius: Radius.lg, style: .continuous)
          .fill(tint.paper)
          .overlay(RoundedRectangle(cornerRadius: Radius.lg, style: .continuous).strokeBorder(edge, lineWidth: 1))
          .frame(height: max(0, g.size.height - tabH))
          .offset(y: tabH)
      }
    }
    .compositingGroup()
    .shadow(color: .black.opacity(0.08), radius: 3, y: 1)
  }
}

/* The design system's ClientCard: the avatar, the name and the contact; under
   a rule, Outstanding and Unbilled, and the project count. */
struct ClientCardView: View {
  var name: String
  var client: ClientRow?
  var none = false
  var line: String
  var figures: DeskStore.ClientFigures
  var corner: (icon: String, label: String, action: () -> Void)?
  var onOpen: () -> Void
  @Environment(DeskStore.self) private var desk

  var body: some View {
    Button(action: onOpen) {
      VStack(alignment: .leading, spacing: 14) {
        HStack(alignment: .top, spacing: 12) {
          ClientAvatar(client: client, none: none, size: 36)
          VStack(alignment: .leading, spacing: 3) {
            Text(name).font(Typo.display(17)).tracking(-0.17).foregroundStyle(P.ink).lineLimit(1)
            if !line.isEmpty { Text(line).font(Typo.supporting).foregroundStyle(P.muted).lineLimit(1) }
          }
          Spacer(minLength: corner == nil ? 0 : 36)
        }
        Rule()
        FlowRow(spacing: 22) {
          VStack(alignment: .leading, spacing: 3) {
            FigureLabel("Outstanding")
            HStack(spacing: 8) {
              MoneyText(desk.money(figures.outstanding), size: 20)
                .foregroundStyle(figures.outstanding > 0 ? (figures.overdue ? P.redInk : P.ink) : P.muted)
              if figures.overdue { StatusDot(status: .overdue) }
            }
          }
          VStack(alignment: .leading, spacing: 3) {
            FigureLabel("Unbilled")
            MoneyText(desk.money(figures.unbilled), size: 20)
          }
        }
        .overlay(alignment: .bottomTrailing) {
          SoftBadge(text: "\(figures.projects) \(figures.projects == 1 ? "project" : "projects")", icon: "folder")
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(20)
      .paper(Radius.lg, elevation: .sm)
      .contentShape(.rect)
    }
    .buttonStyle(PressScale(scale: 0.985))
    .overlay(alignment: .topTrailing) {
      if let corner {
        Button(action: corner.action) {
          Icon(corner.icon, size: 16).foregroundStyle(P.ink).frame(width: 32, height: 32).contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(corner.label)
        .padding(12)
      }
    }
  }
}

/* A KPI card (the design system's KpiCard) with an optional footer: a
   label, a figure, a caption, on white or a tint paper. */
struct WorkKpi<Footer: View>: View {
  var label: String
  var value: String
  var caption: String?
  var icon: String?
  var fill: Color = P.paper
  var plainValue = false
  @ViewBuilder var footer: Footer

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 6) {
        if let icon { Icon(icon, size: 14).foregroundStyle(P.muted) }
        Text(label).font(Typo.supportingMedium).foregroundStyle(P.secondary)
      }
      if plainValue {
        Text(value).font(Typo.display(17)).foregroundStyle(P.ink).lineLimit(2)
      } else {
        MoneyText(value, size: 24)
      }
      if let caption { Text(caption).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(2) }
      footer
    }
    .frame(maxWidth: .infinity, minHeight: 110, alignment: .topLeading)
    .padding(16)
    .paper(Radius.lg, fill: fill, elevation: .xs, edge: fill == P.paper ? P.hairline : Color.black.opacity(0.05))
    .accessibilityElement(children: .contain)
  }
}

extension WorkKpi where Footer == EmptyView {
  init(label: String, value: String, caption: String? = nil, icon: String? = nil, fill: Color = P.paper, plainValue: Bool = false) {
    self.init(label: label, value: value, caption: caption, icon: icon, fill: fill, plainValue: plainValue) { EmptyView() }
  }
}

/* "Label   value" rows with rules, the Details tab's way. */
struct FactRows: View {
  var facts: [(String, String)]
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      ForEach(Array(facts.enumerated()), id: \.offset) { i, f in
        if i > 0 { Rule() }
        HStack(alignment: .firstTextBaseline, spacing: 12) {
          Text(f.0).font(Typo.supporting).foregroundStyle(P.muted).frame(width: 108, alignment: .leading)
          Text(f.1).font(Typo.body).foregroundStyle(P.ink).frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 9)
        .accessibilityElement(children: .combine)
      }
    }
  }
}

/* An adaptive grid with the web's minimum card width; one column on a phone. */
struct CardGrid<Content: View>: View {
  var min: CGFloat
  var spacing: CGFloat
  @ViewBuilder var content: Content
  @Environment(\.phone) private var phone

  var body: some View {
    if phone {
      LazyVStack(spacing: spacing) { content }
    } else {
      LazyVGrid(columns: [GridItem(.adaptive(minimum: min), spacing: spacing, alignment: .top)], alignment: .leading, spacing: spacing) { content }
    }
  }
}
