/* Applied as involets_invoice_next_backfill.

   invoice_next defaulted to 1 on accounts that already had invoices. The app
   guards against reissuing a number — nextNumber() takes whichever is higher,
   the counter or one past the highest already used — but Settings then showed
   a "1" that did not match the number the next invoice would actually get. */
update public.business_settings b
set invoice_next = greatest(b.invoice_next, sub.next_n)
from (
  select user_id, max(n) + 1 as next_n
  from (
    select i.user_id,
           (regexp_replace(i.id, '^[^0-9]*', ''))::bigint as n
    from public.invoices i
    where i.id ~ '^[^0-9]*[0-9]+$'
  ) parsed
  group by user_id
) sub
where sub.user_id = b.user_id;
