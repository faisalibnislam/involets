/* The jobs the server runs on its own.

   Recurring invoices: every hour, at seven past, drafted for every schedule
   whose next period has begun in its owner's own time zone (convex/
   recurring.ts, run). Hourly rather than daily because a period begins at
   midnight somewhere every hour. */
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.hourly("recurring invoices", { minuteUTC: 7 }, internal.recurring.run);

/* The graveyard keeps removed rows for 30 days (convex/desk.ts, remove). */
crons.daily("clear the graveyard", { hourUTC: 3, minuteUTC: 17 }, internal.desk.clearGraveyard);

/* The hourly limits' counts of hours more than a day gone (convex/limits.ts). */
crons.daily("clear old limit counts", { hourUTC: 3, minuteUTC: 41 }, internal.limits.clear, {});

/* The public API's answers kept for repeated requests, a day (publicWrite.ts). */
crons.daily("clear old API answers", { hourUTC: 3, minuteUTC: 53 }, internal.publicWrite.clearReplies, {});

/* Spent codes, and connected apps not used for 90 days (oauth.ts). */
crons.daily("clear old connections", { hourUTC: 4, minuteUTC: 5 }, internal.oauth.clear, {});

export default crons;
