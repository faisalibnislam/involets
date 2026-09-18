/* Applied as involets_business_currency_code.

   business_settings kept only the symbol. The desk held the ISO code in
   memory, so it was dropped on every reload: the Settings picker read back
   "USD" for somebody who had chosen Euro, and anything reasoning about the
   code saw nothing at all. */
alter table public.business_settings add column if not exists currency_code text;

/* The symbols already stored are unambiguous for the currencies they belong
   to, so the ones that can be read back are filled in rather than guessed at
   the next sign-in. */
update public.business_settings set currency_code = case currency
  when '$' then 'USD' when '€' then 'EUR' when '£' then 'GBP' when '¥' then 'JPY'
  when '₹' then 'INR' when '₩' then 'KRW' when '₽' then 'RUB' when '₺' then 'TRY'
  when '₦' then 'NGN' when '৳' then 'BDT' when '₪' then 'ILS' when '₫' then 'VND'
  when 'R$' then 'BRL' when 'CHF' then 'CHF' when 'zł' then 'PLN' when 'kr' then 'SEK'
  else null end
where currency_code is null;
