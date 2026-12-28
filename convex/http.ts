/* HTTP routes on this deployment's site URL. Convex Auth publishes its
   token-signing keys here (/.well-known/…), which is how Convex checks the
   tokens it issued. */
import { httpRouter } from "convex/server";
import { auth } from "./auth";
import { getMe, getInvoices, getInvoice, getCustomers, postCustomer, postInvoice, postStatus, notFound } from "./publicApi";
import { getServer, postRegister, postRevoke, postToken } from "./oauth";

const http = httpRouter();
auth.addHttpRoutes(http);

/* The public API (convex/publicApi.ts, convex/publicWrite.ts). */
http.route({ path: "/api/v1/me", method: "GET", handler: getMe });
http.route({ path: "/api/v1/invoices", method: "GET", handler: getInvoices });
http.route({ pathPrefix: "/api/v1/invoices/", method: "GET", handler: getInvoice });
http.route({ path: "/api/v1/customers", method: "GET", handler: getCustomers });
http.route({ path: "/api/v1/customers", method: "POST", handler: postCustomer });
http.route({ path: "/api/v1/invoices", method: "POST", handler: postInvoice });
http.route({ pathPrefix: "/api/v1/invoices/", method: "POST", handler: postStatus });
http.route({ pathPrefix: "/api/v1/", method: "GET", handler: notFound });
http.route({ pathPrefix: "/api/v1/", method: "POST", handler: notFound });

/* Connect, Allow (convex/oauth.ts). The Allow page is public/oauth/authorize.html. */
http.route({ path: "/.well-known/oauth-authorization-server", method: "GET", handler: getServer });
http.route({ path: "/oauth/register", method: "POST", handler: postRegister });
http.route({ path: "/oauth/token", method: "POST", handler: postToken });
http.route({ path: "/oauth/revoke", method: "POST", handler: postRevoke });

export default http;
