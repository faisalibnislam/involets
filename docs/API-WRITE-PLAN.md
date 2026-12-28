# Plan: creating customers and invoices by API, with signed events

Status: steps 1 and 2 are built on local branch `crossway-write`, not released. Events (step 3) are not built. Crossway reviewed the plan on 27 December 2026. As built, two things differ from the text below: when both sides took the same number and the API's invoice has left draft, the desk's invoice takes the next number and the person is told, rather than asked; and `tax_percent` must be the space's own rate, because that is the rate printed on the invoice (422 otherwise).

## What an open desk does today

The desk keeps its own copy of every record and saves whole invoices (`mirror` in `involets-backend.js`, `desk:save`). The iPhone, iPad and Android apps do the same. That causes three problems once something else writes invoices:

1. **A paid invoice can go back to unpaid.** A desk wakes from sleep with yesterday's copy, marks an invoice overdue because its date has passed, and saves the whole row before the new answer arrives. The payment is gone.
2. **Two invoices can get the same number.** The desk picks its next number itself. If the API takes `INV-0005` in the same moment, the desk's save finds that number and replaces the API's invoice. Recurring invoices already have this risk.
3. **A field the desk doesn't know is dropped,** because a save replaces the row.

A new invoice arriving while somebody is typing is safe already: the desk removes only rows it had seen.

## The rule

**A save can only change the version of an invoice it has seen.**

- Each invoice gets a version, `rev`, kept by the server. It goes up with every change, from the desk or the API. `desk:save` never accepts it as part of a row.
- `desk:load` also answers with `revs`, each invoice's version. The desk sends back `seen`, the versions it started from.
- If the server has a newer version, it keeps its own row and names the invoice in its answer. The desk shows the server's copy and says "INV-0042 changed somewhere else, so we kept that version." The refused copy goes to `graveyard`, so nothing is lost.
- **The same number twice:** the API's invoice moves to the next free number, never the desk's. An API draft has never been printed or sent from Involets, while a desk draft may have been downloaded and emailed without being marked sent. Its `reference` stays the same, and `invoice.updated` carries `previous_id`. If the API's invoice is already sent, paid or void, both are kept: the desk holds its own as not saved and asks the person which number it should get.
- **Telling an edit from a different invoice:** the API puts a mark in the invoice's `posted` field, which the desk and both phone apps carry back untouched. A save with the mark is an edit of that invoice, whatever else changed. A save without it is a different invoice.
- **Phone apps in use today don't send `seen`.** Their save can't undo a status the API set, or change the amounts of an API invoice that is no longer a draft. What a person set themselves they can still undo there.

### What a person sees on a phone

Both phone apps read everything again right after a save, so they never keep showing a version the server refused. (Tested on the iPhone app, and on Android's own saving code.)

- If the save holds only the refused change, the server refuses it. The apps already show the server's message: "INV-0042 changed somewhere else, so we kept that version."
- If it holds other changes too, such as a day's work from offline, those are saved, the refused one is kept in `graveyard`, and the phone shows the server's copy **without a message**. Refusing the whole save would lose the rest. A message there needs an app update.
- Undoing "paid" on a phone, for an invoice the API marked paid, is refused: "INV-0042 is already paid, so we kept it that way. To change that, open your desk on the web."

- The desk sends `seen` only after `desk:load` has answered with `revs`. Until the new functions are live they would refuse the extra field, and every save would fail.

No invoice field the phone apps read changes. They need no update.

## Keys

Making a key gains a switch, off by default: "Let it create clients and invoices". Keys made before stay read-only. A read-only key that tries to write gets 403. A company whose plan has ended also gets 403.

## Addresses

| Address | What it does |
| --- | --- |
| `GET /api/v1/customers?cursor=` | Clients: id, name, email, archived |
| `POST /api/v1/customers` | Makes a client from a name and an email. If the email is taken: 409 with `customer_id`, or the ids of all that match |
| `POST /api/v1/invoices` | Makes a **draft** from a customer, currency, dates and lines |
| `GET /api/v1/invoices/{id}` | One invoice |
| `POST /api/v1/invoices/{id}/status` | Moves it forward to `sent`, `paid` or `void`. `paid` takes an optional `paid_on` date |
| `GET`, `POST /api/v1/webhooks`, `DELETE /api/v1/webhooks/{id}` | The key's own webhooks, never anybody else's |

- Amounts come in as whole numbers in the currency's smallest unit. Anything else gets 400. The server adds up the lines and works out the tax itself.
- Every `POST` needs an `Idempotency-Key`. The same key and body within 24 hours gives the first answer again. The same key with another body gets 409.
- `reference` is optional on customers and invoices, for example `crossway:<id>`. It is unique within the space, never expires and comes back on every read. A second `POST` with the same one gets 409 with the id of the first, so a retry the next day can't make a second invoice. References are kept in a table of their own, because a field on the invoice would be dropped by a phone's save.
- `GET /api/v1/me` gains `"can": ["read"]` or `["read", "write"]`, and `tax_percent`, the space's own rate.
- Every invoice, in the list and on its own, gains `rev` and `reference`.
- `pay` on every invoice, in the list and on its own, is how it says to pay, in the order printed: `[{ kind, name, link, email, details: [{ label, value }], note }]`, or `[]`.
  - It needs its own permission: the scope `invoices:payment` for a connected app (listed in `scopes_supported`), or the switch "Let it see how clients pay you" for a key. `/me` then has `pay` in `can`; without it the field is absent. People were told a connected app can't see bank details, so no earlier permission brings it.
  - `kind` is `bank`, `payoneer`, `stripe`, `paypal`, `wise` or `other`; `name` is the title printed. `link` is always https, or null when what was typed isn't a web address. `details` holds the filled-in account fields with their printed labels, for `bank` and `wise`. The account number is in full, where the desk shows its last four digits. `link`, `email` and `note` are null when empty.
  - It is the invoice's own copy, never the saved methods. `[]` can still mean the invoice prints the general payment text from Settings, which is not given out.
- A draft made with `POST /api/v1/invoices` starts with the space's default payment methods, as New invoice does, whatever the key may read. None saved, or none marked default: none.
- `sent` only records that it was sent. Nothing is emailed until part 3.
- The API never deletes anything and never touches time entries or projects.

### Lines, tax and rounding

```json
{ "customer_id": "c12", "currency": "USD", "issued": "2026-12-27", "due": "2027-01-10", "reference": "crossway:q8",
  "lines": [ { "label": "Logo", "amount": 120000 }, { "label": "Design", "rate": 8500, "minutes": 80 } ],
  "tax_percent": 20, "expected_total": 157600 }
```

- A line has a label and either `amount`, or `rate` (per hour) and whole `minutes`. Both amounts are in the smallest unit.
- An hourly line is rate x minutes / 60, rounded on its own to the smallest unit, halves away from zero. Here that is 11333.
- Tax is `tax_percent` of the sum of the rounded lines, rounded once the same way: 131333 x 20% = 26267. Leave it out for no tax. The space's own tax setting is never added silently.
- The total is lines plus tax, always whole: 157600. If `expected_total` is given and differs, the answer is 422 with the server's total, and nothing is made.
- The desk doesn't round each line today, so the same work billed on the desk can differ by a cent.
- **An invoice the API made keeps its total everywhere.** Its lines are stored already rounded, with the subtotal, tax and total beside them, and nothing may work the total out again from hours and rate: not the desk, the phone apps, the PDF, a save, or a payment page later. Three lines of 80 minutes at $85 make 33999 ($339.99); adding first and rounding after would make $340.00.

## Events

`invoice.created`, `invoice.updated`, `invoice.sent`, `invoice.paid`, `invoice.voided` and `invoice.deleted`, whether the change came from the desk, a phone, a recurring project or the API.

```json
{ "id": "evt_…", "type": "invoice.paid", "at": 1796083200000, "space": { "id": "…" }, "rev": 7, "invoice": { "…": "as GET /api/v1/invoices gives it" } }
```

- Header `Involets-Signature: t=<seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`.
- `rev` only goes up, so a receiver can drop an older event that arrives late. The `id` stays the same when an event is sent again.
- Undoing "paid" or "sent" on the desk sends `invoice.updated` with the new status. `invoice.deleted` carries only the last `id`, `reference` and `rev`.
- A failed delivery is tried again for about 24 hours, waiting longer each time. After that the webhook shows as failing in Settings, Connections.
- Only `https` addresses, and redirects aren't followed.
- The signing secret is shown once.

## Order of work

1. The version rule, with tests for each problem above. It is worth having even without the API, because of recurring invoices.
2. The switch on keys, and the customer and invoice addresses.
3. Events, last. Crossway has no public address to receive them yet, and reads every 15 minutes until then.

## Tests

A desk with an old copy against an invoice paid by the API; the same with a phone app that sends no `seen`; both sides taking the same number, with the desk's a draft, sent and paid; a phone changing both the client and the lines of an API draft; what each phone app shows after a refusal, alone and with other changes; a repeated `reference` after a day; a taken email; a wrong `expected_total`; three lines of 80 minutes at 8500, which must show 33999 in the API's answer, on the desk, on both phone apps and in the PDF, before and after each of them saves it; an edit to an invoice nobody else touched; undoing "paid" on purpose on an up-to-date desk; saves while only half of the release is live; repeated and reused `Idempotency-Key`s; a read-only key; another company's records; amounts that aren't whole; signatures; retries; events out of order.

## For the owner to decide

1. Is it right that a change made elsewhere wins over an older copy on an open desk? The older copy is kept for 30 days and the desk says so. The alternative is asking the person each time. Crossway and this plan both recommend yes.
2. Should API invoices always start as drafts, as planned here? Crossway and this plan both recommend yes.
