/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as admin from "../admin.js";
import type * as apiKeys from "../apiKeys.js";
import type * as apple from "../apple.js";
import type * as auth from "../auth.js";
import type * as billing from "../billing.js";
import type * as crons from "../crons.js";
import type * as desk from "../desk.js";
import type * as devices from "../devices.js";
import type * as http from "../http.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_apple from "../lib/apple.js";
import type * as lib_contact from "../lib/contact.js";
import type * as lib_googleid from "../lib/googleid.js";
import type * as lib_graveyard from "../lib/graveyard.js";
import type * as lib_invoiceSave from "../lib/invoiceSave.js";
import type * as lib_keys from "../lib/keys.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_mail from "../lib/mail.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_pay from "../lib/pay.js";
import type * as lib_site from "../lib/site.js";
import type * as lib_totp from "../lib/totp.js";
import type * as lib_uploads from "../lib/uploads.js";
import type * as limits from "../limits.js";
import type * as mail from "../mail.js";
import type * as migrate from "../migrate.js";
import type * as oauth from "../oauth.js";
import type * as publicApi from "../publicApi.js";
import type * as publicWrite from "../publicWrite.js";
import type * as recurring from "../recurring.js";
import type * as server from "../server.js";
import type * as sessions from "../sessions.js";
import type * as support from "../support.js";
import type * as teams from "../teams.js";
import type * as timer from "../timer.js";
import type * as twofa from "../twofa.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  admin: typeof admin;
  apiKeys: typeof apiKeys;
  apple: typeof apple;
  auth: typeof auth;
  billing: typeof billing;
  crons: typeof crons;
  desk: typeof desk;
  devices: typeof devices;
  http: typeof http;
  "lib/access": typeof lib_access;
  "lib/apple": typeof lib_apple;
  "lib/contact": typeof lib_contact;
  "lib/googleid": typeof lib_googleid;
  "lib/graveyard": typeof lib_graveyard;
  "lib/invoiceSave": typeof lib_invoiceSave;
  "lib/keys": typeof lib_keys;
  "lib/limits": typeof lib_limits;
  "lib/mail": typeof lib_mail;
  "lib/money": typeof lib_money;
  "lib/pay": typeof lib_pay;
  "lib/site": typeof lib_site;
  "lib/totp": typeof lib_totp;
  "lib/uploads": typeof lib_uploads;
  limits: typeof limits;
  mail: typeof mail;
  migrate: typeof migrate;
  oauth: typeof oauth;
  publicApi: typeof publicApi;
  publicWrite: typeof publicWrite;
  recurring: typeof recurring;
  server: typeof server;
  sessions: typeof sessions;
  support: typeof support;
  teams: typeof teams;
  timer: typeof timer;
  twofa: typeof twofa;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
