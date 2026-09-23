/* What an invoice consumed, kept with the invoice.
 *
 * Raising an invoice does two things: it marks the time entries it bills as
 * billed, and it adds their value to the project's billed figure. Rolling
 * one back has to undo both — and could not, because the record of WHICH
 * entries it billed (entryIds), what it posted to the project (posted) and
 * which project that was (projectId) lived only in the browser that raised
 * it. None of the three reached this table, so after a reload a rollback
 * gave the project its value back and left every entry still marked billed:
 * the project read as unbilled while the invoice builder offered nothing but
 * time tracked since.
 *
 * jsonb rather than a join table: these are a note the invoice keeps about
 * its own past, read only when it is rolled back, never queried across.
 */
alter table public.invoices
  add column if not exists entry_ids jsonb not null default '[]'::jsonb,
  add column if not exists posted jsonb,
  add column if not exists project_id text;

comment on column public.invoices.entry_ids is
  'Ids of the time entries this invoice billed, so rolling it back can unbill exactly those.';
comment on column public.invoices.posted is
  '{minutes, amount} this invoice added to its project, so a rollback returns exactly what was taken.';
comment on column public.invoices.project_id is
  'The project this invoice billed. `project` holds its name, which a rename would break.';

/* Invoices raised before this have no record, and one cannot be invented:
   which entries were billed is not derivable from the lines. The desk
   handles those — IV.rollbackInvoice unbills the project's newest billed
   entries up to the minutes the invoice charged for, and IV.reconcileBilled
   brings entries back in line with the project's own billed figure. */
