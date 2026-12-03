import SwiftUI

/* An invoice's or a project's state, as the web's status badges draw it:
 * a pill 22 tall in the state's surface with black words (red for overdue)
 * and its icon or dot. */
enum PaperStatus: String {
  case draft, sent, paid, overdue, unbilled, partial, billed, running, archived

  init(_ raw: String) { self = PaperStatus(rawValue: raw) ?? .draft }

  var title: String {
    switch self {
    case .draft: "Draft"
    case .sent: "Sent"
    case .paid: "Paid"
    case .overdue: "Overdue"
    case .unbilled: "Unbilled"
    case .partial: "Partially billed"
    case .billed: "Billed"
    case .running: "Running"
    case .archived: "Archived"
    }
  }

  var surface: Color {
    switch self {
    case .draft, .archived: P.grey1
    case .sent: P.accentSurface
    case .paid, .billed: P.paidSurface
    case .overdue: P.overdueSurface
    case .unbilled, .partial: P.unbilledSurface
    case .running: P.runningSurface
    }
  }

  var dot: Color {
    switch self {
    case .draft, .archived: P.draftDot
    case .sent: P.blue
    case .paid, .billed, .running: P.green
    case .overdue: P.redInk
    case .unbilled, .partial: P.yellow
    }
  }

  var icon: String? {
    switch self {
    case .paid, .billed: "check"
    case .draft: "file-text"
    case .sent: "send"
    case .overdue: "triangle-alert"
    default: nil
    }
  }
}

/* the uppercase badge the desk puts on invoice rows: PAID, DRAFT */
struct StatusBadge: View {
  var status: PaperStatus

  init(_ status: PaperStatus) { self.status = status }
  init(_ raw: String) { self.status = PaperStatus(raw) }

  var body: some View {
    HStack(spacing: 4) {
      if let icon = status.icon { Icon(icon, size: 12) } else { Circle().fill(status.dot).frame(width: 7, height: 7) }
      Text(status.title).textCase(.uppercase).tracking(0.5)
    }
    .font(Typo.sans(11, medium: true, relativeTo: .caption2))
    .foregroundStyle(status == .overdue ? P.redInk : P.ink)
    .padding(.horizontal, 9)
    .frame(height: 22)
    .background(status.surface, in: Capsule())
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(status.title)
  }
}

/* the sentence-case status with a dot (StatusIndicator): "Unbilled", "Running" */
struct StatusDot: View {
  var status: PaperStatus
  var body: some View {
    HStack(spacing: 6) {
      Circle().fill(status.dot).frame(width: 7, height: 7)
      Text(status.title)
    }
    .font(Typo.supportingMedium)
    .foregroundStyle(status == .overdue ? P.redInk : P.ink)
    .padding(.horizontal, 9)
    .frame(height: 24)
    .background(status.surface, in: Capsule())
  }
}

/* A small count, red with a white ring, for bells and icons. */
struct CountDot: View {
  var count: Int?
  var body: some View {
    Group {
      if let count, count > 0 {
        Text("\(count)").font(Typo.sans(11, medium: true)).monospacedDigit().foregroundStyle(.white)
          .padding(.horizontal, 5).frame(minWidth: 18, minHeight: 18)
          .background(P.red, in: Capsule())
      } else {
        Circle().fill(P.red).frame(width: 8, height: 8)
      }
    }
    .overlay(Capsule().strokeBorder(.white, lineWidth: 2))
  }
}
