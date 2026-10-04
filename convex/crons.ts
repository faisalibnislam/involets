/* The jobs the server runs on its own.

   Recurring invoices: every hour, at seven past, drafted for every schedule
   whose next period has begun in its owner's own time zone (convex/
   recurring.ts, run). Hourly rather than daily because a period begins at
   midnight somewhere every hour. */
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.hourly("recurring invoices", { minuteUTC: 7 }, internal.recurring.run);

export default crons;
