/* Convex checks the tokens Convex Auth issues against this deployment's own
   site URL — the issuer is this deployment, nobody else. */
export default {
  providers: [
    {
      domain: process.env.CONVEX_SITE_URL,
      applicationID: "convex",
    },
  ],
};
