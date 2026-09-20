/* When an invoice was sent.
 *
 * The three states have always been in the check constraint on this table —
 * draft, sent, paid — and client_totals has always counted only the sent and
 * overdue ones as outstanding. What was missing was the fact itself: there
 * was a paid_at and no sent_at, so the day a document went to a client was
 * never written down. The desk held it for as long as the tab was open and
 * lost it on the next reload, which is the same as not having it.
 *
 * It is a timestamp and not a date because "sent" is a moment: two invoices
 * sent on one afternoon have an order, and a date cannot say which came
 * first.
 */
alter table public.invoices
  add column if not exists sent_at timestamptz;

/* Anything already marked sent was sent at some point before now, and the
   only honest thing to say about when is the day it was issued. Backfilled
   rather than left null so the timeline on an existing invoice has something
   to draw, and only where the status already says it went out. */
update public.invoices
   set sent_at = coalesce(issued::timestamptz, created_at)
 where sent_at is null
   and status in ('sent', 'overdue', 'paid');
