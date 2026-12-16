# Chrome Web Store listing

Everything the Chrome Web Store developer dashboard asks for, in the order it
asks. Copy each block into the field it names. The package is
`store/chrome/involets-chrome-<version>.zip`, made by
`node scripts/build-extension.mjs` (the same files as
`public/involets-extension.zip`); the images are in `store/chrome/images/`.

## Package

Upload `involets-chrome-<version>.zip`, the one named for the release being
shipped (`version.json`). The manifest is at the root of the zip, which is
what the store expects.

## Store listing tab

**Title** (from the manifest): Involets

**Summary** (from the manifest, 132 characters at most):

> The timer, one click from any tab. Start, stop and see today's total without leaving what you are doing.

**Description:**

```
Involets is time tracking and invoicing for freelancers and small companies. This extension puts the Involets timer in your Chrome toolbar.

What it does
• Start and stop the timer on any of your projects from the toolbar, without leaving the tab you are on.
• See the running time on the toolbar badge, and each day of the week with its total in the popup.
• Add time you've already worked by hand.
• Press Alt+Shift+T to start or stop the timer from anywhere in Chrome.
• Switch between your personal space and any company you belong to.
• It's the same timer as on the Involets desk and in the Mac app, so you can start it in one place and stop it in another.

What you need
A free Involets account at involets.com. Sign in with your email and password, or press Connect in the popup to use the sign-in you already have on the desk.

Privacy
The extension does not read the pages you visit. It keeps your sign-in and a copy of this week's entries on this computer, and talks only to involets.com and the Involets database. Privacy policy: https://www.involets.com/privacy
```

**Category:** Productivity → Workflow & Planning

**Language:** English

**Store icon:** `images/icon-128.png` (the extension's own 128px icon)

**Screenshots** (1280 × 800): `images/screenshot-1.png`, `images/screenshot-2.png`, `images/screenshot-3.png`

**Small promo tile** (440 × 280): `images/promo-small.png`

**Marquee promo tile** (1400 × 560, optional): `images/promo-marquee.png`

**Homepage URL:** https://www.involets.com/extension

**Support URL:** https://www.involets.com/support

**Official URL:** leave empty unless www.involets.com is verified in Google Search Console under this developer account.

## Privacy practices tab

**Single purpose:**

```
Track time against your Involets projects from the browser toolbar: start and stop the Involets timer, see the running time and today's total, and add time by hand.
```

**Permission justifications:**

`storage`
```
Keeps the user's Involets sign-in, the space they chose (personal or a company), a copy of this week's entries so the popup opens instantly and works offline, and any timer changes made offline until they can be sent. Everything is stored locally with chrome.storage.local.
```

`alarms`
```
Wakes the background service worker once a minute to update the running time on the toolbar badge and to send any timer changes that were made while offline.
```

Host permission `https://www.involets.com/*` and `https://involets.com/*`
```
The Involets API: signing in, starting and stopping the timer, adding entries and reading the user's projects and today's entries.
```

Host permission `https://*.convex.cloud/*`
```
Involets' database runs on Convex. The extension calls the Involets deployment there to sign in and to refresh the user's session. The deployment's address comes from https://www.involets.com/api/config.
```

**Are you using remote code?** No, I am not using remote code.

**Data usage** — tick these, and only these:

- Personally identifiable information: the account's name and email address, shown in the popup's header.
- Authentication information: the session tokens that keep the user signed in.

Then tick all three certifications:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL:** https://www.involets.com/privacy

## Account tab (publisher)

Involets is operated by Space Cherries LLC, 5242 Elbetee Lane, Alexandria,
VA 22312, USA (www.spacecherries.com). Where the dashboard asks for the
publisher's or trader's name and address, use that. Support email:
support@involets.com.

## Distribution tab

- Visibility: Public
- Regions: all regions
- Pricing: free

## Test instructions (Account tab or "Test instructions")

Reviewers need an account to get past the sign-in screen. Make a test
account on involets.com with a few projects and some time on them, then put
its email and password in this field yourself:

```
The extension needs an Involets account. Test account: <email> / <password>.
1. Click the Involets icon in the toolbar and sign in with the account above.
2. Pick a project and press Start. The badge shows the running time.
3. Press Stop. The entry appears in today's list.
4. Press Alt+Shift+T to start and stop the timer from any tab.
```
