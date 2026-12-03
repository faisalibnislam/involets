import SwiftUI

/* An invoice as the web's InvoiceRow draws it on phone (compact, wrapping):
 * the number, the client's logo, the client and project, the contact's face
 * and the ⋯; under them the status badge and the amount. Rows sit in a white
 * card separated by rules. */
struct InvoiceRowView: View {
  var invoice: InvoiceRow
  var onMenu: (() -> Void)?
  @Environment(DeskStore.self) private var desk
  @Environment(DeskNav.self) private var nav

  var body: some View {
    let status = PaperStatus(desk.status(invoice))
    Button { nav.push(.invoice(invoice.id), in: .invoices); if nav.app != .invoices { nav.show(.invoice(invoice.id)) } } label: {
      VStack(alignment: .leading, spacing: 8) {
        HStack(alignment: .top, spacing: 10) {
          Text(invoice.id).font(Typo.bodyMedium).foregroundStyle(P.ink).frame(minWidth: 72, alignment: .leading)
          ClientLogo(client: desk.client(invoice.clientId), size: 24)
          VStack(alignment: .leading, spacing: 1) {
            Text(desk.clientName(invoice.clientId).isEmpty ? "No client" : desk.clientName(invoice.clientId))
              .font(Typo.body).foregroundStyle(P.ink).lineLimit(1)
            Text(invoice.project).font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1)
          }
          Spacer(minLength: 4)
          if let onMenu {
            Button(action: onMenu) { Icon("ellipsis", size: 18).foregroundStyle(P.muted).frame(width: 32, height: 32) }
              .buttonStyle(.plain)
              .accessibilityLabel("More for \(invoice.id)")
          }
        }
        HStack {
          StatusBadge(status)
          Spacer()
          Text(desk.money(invoice.total, invoice.currency))
            .font(Typo.sans(15, medium: status == .draft)).monospacedDigit().foregroundStyle(P.ink)
        }
      }
      .padding(.horizontal, 10).padding(.vertical, 12)
      .contentShape(.rect)
    }
    .buttonStyle(RowPress())
    .accessibilityElement(children: .combine)
  }
}

/* A time entry as the web's TimeEntryRow: the project's colour, what it was
   and the project · client, the length; it wraps on phone with the
   description on its own line. */
struct TimeEntryRowView: View {
  var entry: EntryRow
  var onTap: (() -> Void)?
  @Environment(DeskStore.self) private var desk

  var body: some View {
    let project = desk.project(entry.projectId)
    let tint = Tint.of(project?.tint)
    Button { onTap?() } label: {
      HStack(alignment: .top, spacing: 14) {
        RoundedRectangle(cornerRadius: 3, style: .continuous).fill(tint.edge).frame(width: 4).padding(.vertical, 2)
        VStack(alignment: .leading, spacing: 3) {
          Text(entry.description.isEmpty ? (project?.name ?? "No project") : entry.description)
            .font(Typo.body).foregroundStyle(P.ink).lineLimit(2)
          Text([project?.name, desk.clientName(project?.clientId)].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
            .font(Typo.supporting).foregroundStyle(P.secondary).lineLimit(1)
        }
        Spacer(minLength: 8)
        VStack(alignment: .trailing, spacing: 3) {
          HStack(spacing: 6) {
            if entry.running { Circle().fill(P.green).frame(width: 7, height: 7) }
            Text(hhmm(entry.mins)).font(Typo.sans(15, medium: true)).monospacedDigit().foregroundStyle(P.ink)
          }
          if !entry.billable {
            Text("Not billable").font(Typo.label).foregroundStyle(P.muted)
          } else if entry.billed {
            Text("Billed").font(Typo.label).foregroundStyle(P.muted)
          }
        }
      }
      .padding(.horizontal, 12).padding(.vertical, 11)
      .contentShape(.rect)
    }
    .buttonStyle(RowPress())
    .disabled(onTap == nil)
    .accessibilityElement(children: .combine)
  }
}

/* A client's logo: its picture, or its initial on the one blue, rounded. */
struct ClientLogo: View {
  var client: ClientRow?
  var size: CGFloat = 24

  var body: some View {
    Group {
      if let img = Pictures.image(client?.logo) {
        Image(uiImage: img).resizable().aspectRatio(contentMode: .fill)
      } else {
        ZStack {
          P.accentSurface
          Text(String((client?.name ?? "?").prefix(1)).uppercased())
            .font(Typo.sans(size * 0.46, medium: true)).foregroundStyle(P.ink)
        }
      }
    }
    .frame(width: size, height: size)
    .clipShape(.rect(cornerRadius: size * 0.28, style: .continuous))
    .accessibilityHidden(true)
  }
}

/* A list row's press: the accent wash while held. */
struct RowPress: ButtonStyle {
  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .background(configuration.isPressed ? P.accentWash : .clear)
  }
}

/* Rows in a white card with rules between them, the web's list card. */
struct RowCard<Item: Identifiable, Row: View>: View {
  var items: [Item]
  @ViewBuilder var row: (Item) -> Row

  var body: some View {
    VStack(spacing: 0) {
      ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
        row(item)
        if i < items.count - 1 { Rule().padding(.horizontal, 10) }
      }
    }
    .clipShape(.rect(cornerRadius: Radius.lg, style: .continuous))
    .paper(Radius.lg, elevation: .sm)
  }
}
