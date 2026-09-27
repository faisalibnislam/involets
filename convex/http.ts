/* HTTP routes on this deployment's site URL. Convex Auth publishes its
   token-signing keys here (/.well-known/…), which is how Convex checks the
   tokens it issued. */
import { httpRouter } from "convex/server";
import { auth } from "./auth";

const http = httpRouter();
auth.addHttpRoutes(http);

export default http;
