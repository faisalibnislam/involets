/* HTTP routes on this deployment's site URL. Convex Auth publishes its
   token-signing keys here (/.well-known/…), which is how Convex checks the
   tokens it issued. */
import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { getMe, getInvoices, notFound } from "./publicApi";

const http = httpRouter();
auth.addHttpRoutes(http);

/* The public API, read-only (convex/publicApi.ts). */
http.route({ path: "/api/v1/me", method: "GET", handler: getMe });
http.route({ path: "/api/v1/invoices", method: "GET", handler: getInvoices });
http.route({ pathPrefix: "/api/v1/", method: "GET", handler: notFound });

export default http;
