/* Where this deployment's site is: www.involets.com, or the dev server. */
export const SITE = (process.env.CUSTOM_AUTH_SITE_URL || "https://www.involets.com").replace(/\/$/, "");
