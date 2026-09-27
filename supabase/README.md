# supabase/ — history

Involets ran on Supabase until September 2026 and moved to Convex (`convex/`).
These migrations are the record of what that database was: every table,
policy and function the Convex schema and functions were ported from, with the
reasoning written beside each change. Nothing reads or applies them any more.

`convex/schema.ts` says table by table how the port maps, and
`scripts/move-from-supabase.mjs` (with `scripts/supabase-export.sql`) is how
the data was carried across.
