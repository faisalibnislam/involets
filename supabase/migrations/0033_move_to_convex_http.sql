/* Temporary, for the move to Convex: lets the export be posted straight to
   the new backend, server to server, so it never passes through a terminal.
   Dropped again once the data is across (0034). */
create extension if not exists http with schema extensions;
