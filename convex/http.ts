/* HTTP routes on this deployment's site URL. Convex Auth publishes its
   token-signing keys here (/.well-known/…), which is how Convex checks the
   tokens it issued. */
import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { receive } from "./move";

const http = httpRouter();
auth.addHttpRoutes(http);
/* TEMPORARY — the move from Supabase (convex/move.ts). */
http.route({ path: "/move/receive", method: "POST", handler: receive });

export default http;
