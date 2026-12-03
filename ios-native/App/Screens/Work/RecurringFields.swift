import SwiftUI

/* A recurring project's schedule as the editor holds it (the desk's
 * REC_BLANK and recurringReady): every, days, amount, the first invoice,
 * how it ends, the payment terms and the invoice line. */
struct RecurringDraft: Equatable {
  var every = "month"
  var days = "30"
  var amount = ""
  var start = Clock.localDay
  var ends = "never"
  var endAfter = "12"
  var endOn = ""
  var terms: Int?            // nil: the business's default
  var line = "{project}, {month}"

  init() {}

  init(_ s: ScheduleInfo) {
    every = s.every; days = String(Int(s.days ?? 30)); amount = String(format: "%.2f", s.amount)
    start = s.start.isEmpty ? Clock.localDay : s.start
    if let n = s.endAfter, n > 0 { ends = "after"; endAfter = String(Int(n)) } else if let on = s.endOn { ends = "on"; endOn = on }
    terms = s.terms.map { Int($0) }
    line = s.line.isEmpty ? "{project}, {month}" : s.line
  }

  private static func isDate(_ s: String) -> Bool { s.count == 10 && Clock.date(s) != nil }

  var ready: Bool {
    guard Money.parse(amount) > 0, Self.isDate(start) else { return false }
    if every == "days" && (Int(days) ?? 0) < 1 { return false }
    if ends == "after" && (Int(endAfter) ?? 0) < 1 { return false }
    if ends == "on" && !(Self.isDate(endOn) && endOn >= start) { return false }
    return true
  }

  /* recurring:save's arguments */
  func args(zone: String) -> [String: Any] {
    let z = zone.contains("/") || zone == "UTC" ? zone : TimeZone.current.identifier
    var a: [String: Any] = ["every": every, "amount": Money.parse(amount), "start": start,
                            "line": line.isEmpty ? "{project}, {month}" : line, "zone": z]
    if every == "days" { a["days"] = Double(max(1, Int(days) ?? 30)) }
    if ends == "after" { a["endAfter"] = Double(max(1, Int(endAfter) ?? 1)) }
    if ends == "on", !endOn.isEmpty { a["endOn"] = endOn }
    if let terms { a["terms"] = Double(terms) }
    return a
  }
}

/* The desk's RecurringFields. */
struct RecurringFields: View {
  @Binding var draft: RecurringDraft
  @Environment(DeskStore.self) private var desk

  private static let terms: [(Int?, String)] = [(nil, ""), (0, "On receipt"), (7, "7 days"), (14, "14 days"), (30, "30 days"), (60, "60 days")]

  var body: some View {
    VStack(alignment: .leading, spacing: 16) {
      MoneyField(label: "Amount per invoice", placeholder: "500.00", text: $draft.amount, suffix: desk.business.code,
                 hint: "Before tax. Your tax rate from Settings is added on each invoice.")
      VStack(alignment: .leading, spacing: 8) {
        Text("Repeats").font(Typo.supportingMedium).foregroundStyle(P.ink)
        Segmented(options: [("week", "Weekly"), ("month", "Monthly"), ("days", "Every few days")], selection: $draft.every, small: true)
        if draft.every == "days" {
          PillField("Every how many days", placeholder: "30", text: $draft.days, keyboard: .numberPad).frame(maxWidth: 200).padding(.top, 4)
        }
      }
      VStack(alignment: .leading, spacing: 6) {
        DateField(label: "First invoice", date: isoBinding(\.start))
        FieldHint(draft.every == "month" ? "Then the same day each month, or the last day of a shorter month." : "Each invoice is dated the first day of its period.")
      }
      VStack(alignment: .leading, spacing: 8) {
        Text("Ends").font(Typo.supportingMedium).foregroundStyle(P.ink)
        Segmented(options: [("never", "Never"), ("after", "After a number"), ("on", "On a date")], selection: $draft.ends, small: true)
        if draft.ends == "after" {
          PillField("Number of invoices", placeholder: "12", text: $draft.endAfter, keyboard: .numberPad).frame(maxWidth: 200).padding(.top, 4)
        }
        if draft.ends == "on" {
          DateField(label: "Last invoice on or before", date: isoBinding(\.endOn)).padding(.top, 4)
        }
      }
      PickerField(label: "Payment terms",
                  options: Self.terms.map { ($0.0 ?? -1, $0.0 == nil ? "Your default (" + desk.business.paymentTerms.lowercased() + ")" : $0.1) },
                  selection: Binding(get: { draft.terms ?? -1 }, set: { draft.terms = $0 < 0 ? nil : $0 }))
      VStack(alignment: .leading, spacing: 6) {
        PillField("Invoice line", placeholder: "{project}, {month}", text: $draft.line)
        FieldHint("{month} becomes October 2026, {period} becomes 1 Oct – 31 Oct 2026, and {project} is the project's name.")
      }
      Text(note)
        .font(Typo.supporting).foregroundStyle(P.ink).fixedSize(horizontal: false, vertical: true)
        .padding(.horizontal, 12).padding(.vertical, 10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(P.accentSurface, in: RoundedRectangle(cornerRadius: Radius.md, style: .continuous))
    }
  }

  private var note: String {
    guard draft.ready else {
      return "Give it an amount and a first date, and every invoice it makes will wait in Invoices as a draft for you to review and send."
    }
    let every = draft.every == "week" ? "every week" : (draft.every == "days" ? "every \(Int(draft.days) ?? 30) days" : "every month")
    let lead = draft.start < Clock.localDay
      ? "The draft for the period you are in now is made when you save; the periods before it are offered on the project page. After that, "
      : "The first draft is dated \(Clock.short(draft.start)), then "
    return lead + every + ". Each one waits in Invoices as a draft for you to review and send. Recurring projects do not track time."
  }

  private func isoBinding(_ key: WritableKeyPath<RecurringDraft, String>) -> Binding<Date> {
    Binding(get: { Clock.localFormatter.date(from: draft[keyPath: key]) ?? Date() },
            set: { draft[keyPath: key] = Clock.localFormatter.string(from: $0) })
  }
}
