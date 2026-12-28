/* Involets — support, privacy and terms.
   One set of documents, two homes:

   • Signed in, they open as ordinary windows on the desk (embedded), so the
     desk never has to hand the person off to a browser tab.
   • Signed out, they are public pages on their own URLs, wrapped in site
     chrome with a way to sign in — the version a stranger, a client or a
     regulator arrives at.

   The body copy is identical in both. Only the frame around it changes. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, Button, Card, Field, Input, Textarea, Select, Divider, Alert } = DS;

const PAGES = { privacy: '/privacy', terms: '/terms', support: '/support' };
const NAMES = { privacy: 'Privacy', terms: 'Terms', support: 'Support' };

/* ---------- the signed-out bar and footer ----------
   The marketing site's nav and footer (site/layout.mjs, site/site.css), drawn
   again here for the pages the site does not build: support, privacy, terms
   and the extension page. Change both together. */
/* The site's bar (site/site.css, .nav): white, centred, at most 1440px wide (20px in when narrower),
   hanging from the top edge and rounded only at its foot, over the first panel below it. */
function SiteHeader({ page }) {
  return (
    <header
      style={{
        position: 'sticky', top: 0, zIndex: 20, width: 'calc(100% - 40px)', maxWidth: 1440, margin: '0 auto -48px', boxSizing: 'border-box',
        display: 'flex', alignItems: 'center', gap: 18, height: 48, padding: '0 8px 0 24px',
        background: 'var(--p-white)',
        border: '1px solid rgb(0 0 0 / .05)', borderTop: 'none', borderRadius: '0 0 18px 18px',
        boxShadow: '0 .5px 1px rgb(0 0 0 / .03), 0 4px 12px -5px rgb(0 0 0 / .1)',
      }}
    >
      <a href="/" aria-label="Involets home" style={{ display: 'inline-flex', alignItems: 'center', flex: '0 0 auto', color: 'var(--text-title)' }}>
        <img src="/app/logo/involets-full.svg" alt="Involets" width="110" height="22" style={{ height: 22, width: 'auto', display: 'block' }} />
      </a>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 0, overflow: 'hidden' }}>
        {['support', 'privacy', 'terms'].map((k) => (
          <a
            key={k}
            href={PAGES[k]}
            aria-current={k === page ? 'page' : undefined}
            style={{
              display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 12px',
              borderRadius: 999,
              background: k === page ? 'rgb(0 0 0 / .05)' : 'transparent',
              fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
              fontWeight: 'var(--fw-medium)',
              color: k === page ? 'var(--text-title)' : 'var(--text-secondary)',
              textDecoration: 'none', whiteSpace: 'nowrap',
            }}
          >
            {NAMES[k]}
          </a>
        ))}
      </nav>
      <a href="/app" style={{ flex: '0 0 auto', textDecoration: 'none' }}>
        <Button size="sm" iconRight="arrow-right">Sign in</Button>
      </a>
    </header>
  );
}

const FOOTER_COLUMNS = [
  ['Product', [['/features', 'All features'], ['/features/time-tracking', 'Time tracking'], ['/features/invoicing', 'Invoicing'], ['/features/clients-and-projects', 'Clients and projects'], ['/features/reports', 'Reports'], ['/features/companies', 'Companies'], ['/pricing', 'Pricing']]],
  ['More', [['/features/desktop', 'The desk'], ['/features/app-store', 'App Store'], ['/features/security', 'Security and privacy'], ['/extension', 'Chrome extension'], ['/mac', 'Mac app']]],
  ['Who it is for', [['/for/freelancers', 'Freelancers'], ['/for/agencies', 'Small agencies and studios'], ['/for/consultants', 'Consultants']]],
  ['Help', [['/help', 'Help centre'], ['/help/getting-started', 'Getting started'], ['/help/plans-and-pricing', 'Plans and billing'], ['/help/contact-support', 'Contact support'], ['/app', 'Open your desk']]],
  ['Legal', [['/privacy', 'Privacy policy'], ['/terms', 'Terms of service']]],
];

/* The nav turned over: white, centred, at most 1440px wide (20px in when narrower), flush with the bottom
   edge and rounded only at its head. */
function SiteFooter() {
  const link = { color: 'var(--text-secondary)', textDecoration: 'none' };
  return (
    <footer
      style={{
        boxSizing: 'border-box', margin: 'var(--panel-gap, 20px) var(--panel-x, 20px) 0', padding: '80px 0 48px',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-body)',
        background: 'var(--p-white)',
        borderRadius: 'var(--panel-r, 18px) var(--panel-r, 18px) 0 0',
      }}
    >
      <div style={{ maxWidth: 'calc(1440px + 2 * clamp(16px, 4vw, 48px))', margin: '0 auto', padding: '0 clamp(16px, 4vw, 48px)', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40 }}>
          <div style={{ flex: '1.6 1 220px', minWidth: 0 }}>
            <a href="/" aria-label="Involets home" style={{ display: 'inline-block' }}>
              <img src="/app/logo/involets-full.svg" alt="Involets" width="110" height="22" style={{ height: 22, width: 'auto', display: 'block' }} />
            </a>
            <p style={{ margin: '16px 0 0', maxWidth: '18rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Time tracking and invoicing for freelancers and small companies. Free for personal use; the Company plan is $6 a month, not per person.
            </p>
          </div>
          {FOOTER_COLUMNS.map(([title, links]) => (
            <div key={title} style={{ flex: '1 1 120px', minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: '.06em', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{title}</p>
              <ul style={{ listStyle: 'none', margin: '16px 0 0', padding: 0, display: 'grid', gap: 10 }}>
                {links.map(([href, label]) => <li key={href}><a href={href} style={link}>{label}</a></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginTop: 64, paddingTop: 24, borderTop: '1px solid var(--border-hairline)', color: 'var(--text-muted)' }}>
          <span>© {new Date().getFullYear()} Space Cherries LLC</span>
          <span>Made for people who bill by the hour.</span>
        </div>
      </div>
    </footer>
  );
}

/* The page's panel (the site's PANELS, site/site.css): white, in from the
   window's edges, meeting the top of the window under the hanging bar and
   rounded at its foot. The pale blue page (#E9F5FB) shows round it. */
function Panel({ children }) {
  return (
    <div style={{ flex: '1 0 auto', margin: '0 var(--panel-x, 20px)', paddingTop: 48, background: 'var(--p-white)', borderRadius: '0 0 var(--panel-r, 18px) var(--panel-r, 18px)' }}>
      {children}
    </div>
  );
}

/* ---------- the signed-out frame ---------- */
function Shell({ children, page }) {
  return (
    <div
      style={Object.assign({
        position: 'relative',
        minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
        /* The desk's cool ground, not the warm page: these documents sit either
           side of a blue-grey workspace, and a cream page beside it reads as a
           different product. The two washes are the same pair the landing
           hero uses. */
        background: '#E9F5FB',
        color: 'var(--text-body)',
      })}
    >
      <SiteHeader page={page} />
      <Panel>
        <main style={{ width: '100%', maxWidth: 760, margin: '0 auto', padding: '46px 22px 90px', boxSizing: 'border-box' }}>{children}</main>
      </Panel>
      <SiteFooter />
    </div>
  );
}

/* ---------- the in-app frame ----------
   A window already carries the title, the close button and the paper, so the
   document inside it gets nothing but a reading column. */
function Doc({ children, embedded, page }) {
  if (!embedded) return <Shell page={page}>{children}</Shell>;
  return (
    <div style={{ height: '100%', overflowY: 'auto', background: 'var(--bg-page)' }}>
      <div style={{ maxWidth: 700, margin: '0 auto', padding: '28px 34px 52px' }}>{children}</div>
    </div>
  );
}

/* A cross-reference goes to a sibling window inside the app and to a sibling
   URL outside it. */
function DocLink({ to, embedded, onOpen, children }) {
  if (embedded) {
    return (
      <button
        type="button"
        onClick={() => onOpen && onOpen(to)}
        style={{ padding: 0, border: 0, background: 'transparent', font: 'inherit', color: 'var(--text-link)', textDecoration: 'underline', cursor: 'pointer' }}
      >
        {children}
      </button>
    );
  }
  return <a href={PAGES[to]}>{children}</a>;
}

const H1 = ({ children }) => (
  <h1 style={{ margin: '0 0 10px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-display-sm)', fontWeight: 'var(--fw-regular)', letterSpacing: '-0.018em', color: 'var(--text-title)' }}>{children}</h1>
);
const Lede = ({ children }) => (
  <p style={{ margin: '0 0 34px', fontFamily: 'var(--font-subtitle)', fontSize: 'var(--fs-body-lg)', lineHeight: 1.6, color: 'var(--p-black)', textWrap: 'pretty' }}>{children}</p>
);
const H2 = ({ children }) => (
  <h2 style={{ margin: '38px 0 12px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{children}</h2>
);
const P = ({ children }) => (
  <p style={{ margin: '0 0 14px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.68, color: 'var(--text-body)', textWrap: 'pretty' }}>{children}</p>
);
const List = ({ items }) => (
  <ul style={{ margin: '0 0 14px', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
    {items.map((t, i) => (
      <li key={i} style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.62, color: 'var(--text-body)', textWrap: 'pretty' }}>{t}</li>
    ))}
  </ul>
);
const Stamp = ({ children }) => (
  <span style={{ display: 'inline-block', marginBottom: 16, fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{children}</span>
);

const useTitle = (t, embedded) => {
  React.useEffect(() => {
    if (embedded) return;
    try { document.title = t; } catch (e) { /* no document */ }
  }, [t, embedded]);
};

/* ----------------------------------------------------------- privacy --- */
function Privacy({ embedded, onOpen }) {
  useTitle('Privacy policy \u00b7 Involets', embedded);
  return (
    <Doc embedded={embedded} page="privacy">
        <article>
          <Stamp>Last updated 29 December 2026</Stamp>
          <H1>Privacy policy</H1>
          <Lede>
            Involets holds the record of your work and what you billed for it. That is
            sensitive material, so this page says plainly what we keep, what we never
            look at, and what you can take away.
          </Lede>

          <H2>Who we are</H2>
          <P>Involets is operated by Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA (www.spacecherries.com). Space Cherries LLC is responsible for the information described on this page. Where this policy says we, us or Involets, it means Space Cherries LLC.</P>

          <H2>What we hold</H2>
          <P>Your account, and the working record you create in it.</P>
          <List items={[
            'Your name, email address and password. The password is stored hashed, never in plain text. If you sign in with Google or Apple, the identifier they give your account instead of, or as well as, a password.',
            'Your working record: projects, clients, time entries, invoices, expenses, and the business details that print on a document.',
            'Your desk: which apps are on the dock, which widgets you keep, the wallpaper, your picture, and the space you last had open. It is kept with your account, so it follows you from one device to another.',
            'Your sign-ins: for each device signed in to your account, what kind of device and browser it is, when it was last used, and the approximate city and country it signed in from, worked out from its internet address. We keep the countries your account has been seen in for 90 days, to notice a sign-in that looks unusual and ask for a code.',
            'Basic technical logs: the time of a request, the error it produced, the browser that made it.',
            'If you pay for the Company plan: your plan, whether it is monthly or yearly, when it renews, and the customer and subscription references Stripe gives us. Your card details are held by Stripe, never by us.',
          ]}
          />

          <H2>What we do not do</H2>
          <P>We do not sell your data, we do not share it with advertisers, and we do not train anything on the contents of your invoices. Personal use is free and the Company plan is paid for by subscription, which is how Involets makes its money. You are not the product.</P>
          <P>Involets staff cannot read your working record. Support can see counts, dates and account state: that you have 24 projects, not what they are called. Staff can also see the emails Involets has sent you, as they appear in your inbox, because a missing or wrong email is something you may ask us about. There is no way for staff to open your desk.</P>

          <H2>Companies</H2>
          <P>A company has its own space. Everyone in a company can see and change the company's clients, projects, time entries and invoices, and can see who tracked which time and who owns which project, because working on them together is what a company space is for. They also see each other's names, email addresses and pictures, and the company's details: its name, picture, address, contact person, email, phone, website, tax ID and registration number, which are printed on its invoices. The owner and admins can change those details; everyone else sees them read-only.</P>
          <P>Your personal space stays yours. Nobody in a company you belong to can see it, and nothing moves between the two unless you put it there. If you leave a company, or are removed from it, what you wrote in the company's space stays with the company.</P>

          <H2>Payments</H2>
          <P>The Company plan is paid through Stripe, which processes the payment and keeps the card. Stripe tells us whether a subscription is active and when it renews, and we keep that. Stripe's own privacy policy covers what it holds.</P>

          <H2>Confirming your email address</H2>
          <P>We ask you to confirm your address before your desk opens, because that address is how we would reach you about your own account. Until it is confirmed the account exists but cannot sign in.</P>

          <H2>Signing in with Google</H2>
          <P>If you choose Continue with Google, Google tells us your name, your email address, that Google has confirmed that address, and an identifier for your Google account. We use them only to sign you in, and to put your name on a new account. We do not receive your Google password, and we do not ask for or receive your contacts, your files, your calendar or anything else in your Google account. We do not keep your Google profile picture.</P>
          <P>If the address Google gives us already belongs to an Involets account, that account opens. You can remove Involets from your Google account at any time, in your Google Account's security settings; your Involets account stays, and you can sign in with a password if you have set one in Settings.</P>
          <P>Involets' use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.</P>

          <H2>Two-factor authentication</H2>
          <P>If you add an authenticator app we store the shared secret it needs, the date you added it, and which of your ten recovery codes have been used. Staff can see whether two-factor is on. Nobody at Involets can see the secret or your codes, and there is no way for us to sign in as you.</P>

          <H2>Support conversations</H2>
          <P>A ticket is a conversation, so it is kept as one: your messages, our replies, anything you attach, and the desk details the ticket was written from: which screen, which version, which currency. That last part is there so we can see where something went wrong without asking you to describe your setup.</P>
          <P>Staff can add notes to a ticket that you do not see. They are for whoever picks the ticket up next, and they are part of the record we would hand over if you asked what we hold about you.</P>

          <H2>Email</H2>
          <P>We email you about your own account and nothing else: confirming your address, a reply on a ticket, a change to your security settings. There is no newsletter and no marketing list to leave.</P>

          <H2>Apps you install</H2>
          <P>Everything in the App Store is made by us and runs inside Involets. An installed app reads and writes your working record through the same rules the rest of the product follows. Nothing is sent to a third party, and no app can reach data on somebody else's desk.</P>

          <H2>The browser extension</H2>
          <P>The extension shows your own projects and the week's entries, and starts and stops a timer. It does not read the page you are on. It holds only what it needs to talk to your account: its sign-in, the space you chose, a copy of the week so it opens at once, and any timer changes made offline until they can be sent.</P>

          <H2>The Mac app</H2>
          <P>The Mac app keeps the same things as the extension, in its own folder on your Mac. To notice when your Mac has been left idle or locked while a timer runs, it asks macOS how long since you last touched the keyboard or mouse; it does not record what you type or where. It checks www.involets.com for a newer version of itself, and that check sends nothing about you.</P>

          <H2>The iPhone and iPad app</H2>
          <P>The iPhone and iPad app keeps its sign-in in the device's keychain, and in its own storage on the device the space you chose, a copy of the week for its widget and lock screen timer, and any timer changes made offline until they can be sent. Reminders you turn on are scheduled on the device, and nothing about them is sent to us. It uses the camera only to scan the code on your desk when you choose to connect that way, and your photos only for a picture or a client logo you pick.</P>

          <H2>Who else handles your data</H2>
          <P>A few companies run parts of Involets for us. Each sees only what its part needs.</P>
          <List items={[
            'Convex stores your account and your working record, and runs the code that reads and writes it.',
            'Vercel hosts the site and the desk and runs our web functions. Its analytics count page views without cookies and without following you to other sites.',
            'Resend sends the emails Involets writes to you, and to the people you invite to a company.',
            'Stripe takes payment for the Company plan, as described above.',
            'Sentry receives a report when the desk, the site, our web functions or one of the apps hits an error or crashes: what went wrong and where, your browser or device and its system version, the Involets version, and your account’s id. Never your name, your email address, what you typed or your IP address.',
            'Google and Apple, only if you choose to sign in with them.',
            'An app you connect in Settings, Connections, only if you allow it there or make a key for it. It can read the name of that space and its invoices, with each client’s name and email address, the lines on each invoice and, in a company, the name of the person whose project it is. If you allow it, it can also read the payment methods on each invoice, bank details included, create clients and invoices, and change an invoice’s status. All of this ends when you remove the app or its key.',
            'Google Fonts, only if you pick one of its typefaces for your invoices; your browser then fetches the font from Google. The typefaces printed on a PDF are fetched from jsDelivr.',
            'Frankfurter, for exchange rates, only if you use the Currency app.',
          ]}
          />

          <H2>Where it lives</H2>
          <P>On servers in the United States, run by Convex and Vercel, encrypted at rest and in transit. When you delete something it goes to the Trash; when it leaves the Trash, a copy is kept for 30 days in case it was a mistake, and is then removed for good. Deleting your account removes it and your working record; anything already in that 30-day copy goes when its 30 days are up.</P>

          <H2>What you can do</H2>
          <List items={[
            'Export everything you have entered, as a file you keep, at any time. With two-factor on, we ask for a code first.',
            'Correct anything that is wrong, from inside the app.',
            'Recover something you deleted by mistake. Projects, clients and invoices sit in the Trash on your dock until you empty it.',
            'Delete your account, at the foot of Settings, Account. Your working record goes with it.',
            'Ask what we hold about you, and get an answer within a month.',
          ]}
          />

          <H2>Cookies</H2>
          <P>Involets sets none. Your sign-in is kept in your browser's own storage on this device, and there are no advertising trackers and no analytics that follow you off the site.</P>

          <H2>Changes</H2>
          <P>If this policy changes in a way that affects you, we will say so in the app before it takes effect, not quietly on this page.</P>

          <H2>Asking us something</H2>
          <P>Write to support@involets.com, or open a ticket in the Support app. A person will answer. You can also write to Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA.</P>
        </article>

      <Divider />
      <p style={{ marginTop: 18, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Looking for the agreement instead? Read the <DocLink to="terms" embedded={embedded} onOpen={onOpen}>terms of service</DocLink>.
      </p>
    </Doc>
  );
}

/* ------------------------------------------------------------- terms --- */
function Terms({ embedded, onOpen }) {
  useTitle('Terms of service \u00b7 Involets', embedded);
  return (
    <Doc embedded={embedded} page="terms">
        <article>
          <Stamp>Last updated 27 November 2026</Stamp>
          <H1>Terms of service</H1>
          <Lede>
            The agreement between you and Space Cherries LLC, which operates Involets. It is short on purpose: personal use
            is free, the Company plan is a subscription you can cancel, you own what you put
            in it, and either of us can walk away.
          </Lede>

          <H2>Who we are</H2>
          <P>Involets is operated by Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA (www.spacecherries.com). Where these terms say we, us or Involets, they mean Space Cherries LLC.</P>

          <H2>The service</H2>
          <P>Involets is time tracking and invoicing for freelancers and small companies. We provide it as it is described on involets.com, and we try to keep it available and working.</P>

          <H2>What it costs</H2>
          <P>Personal use is free: every feature, for you on your own, with no card and no trial that ends.</P>
          <P>The Company plan costs $6 a month or $60 a year. One plan covers every company the person holding it runs, each of up to 30 people, rather than charging for each person. It is paid in advance through Stripe and renews at the end of each period until it is cancelled. The person holding the plan can cancel at any time from Settings, Plan, Manage billing, in their personal space; their companies stay open until the end of the period already paid for, and their spaces then become read-only rather than being deleted. A period already started is not refunded, except where the law says it must be.</P>
          <P>If a price changes, the person holding the plan will hear it from us at least 30 days before it applies, and an export of everything entered will still be one click away.</P>

          <H2>Your account</H2>
          <List items={[
            'One account is for one person. To work with colleagues, invite them to a company rather than sharing a login.',
            'Confirm your email address before your desk opens. It is the only way we can reach you about your own account.',
            'Keep your password to yourself; you are responsible for what happens under your account. An authenticator app is available in Settings, and we recommend it.',
            'You must be old enough to enter a contract where you live.',
          ]}
          />

          <H2>Companies</H2>
          <P>The person who starts a company is its owner, and the plan that covers it is theirs. The owner and any admins they choose can invite people and remove them, and can change the company's details; joining a company is free. Everything in a company's space is the company's: members can see and change it, and when somebody leaves, what they wrote stays with the company. The owner is responsible for who they invite and for the details the company prints on its invoices.</P>

          <H2>What you own</H2>
          <P>Everything you enter is yours. We claim no rights over your projects, your clients, your time or your invoices, and we will hand it all back as an export whenever you ask.</P>

          <H2>Apps from the App Store</H2>
          <P>Add-on apps are part of Involets and cost nothing extra, in Personal and in Company. An app marked Beta is still being worked on: it may change, it may be withdrawn, and it is offered as it is. Your working record is not at risk either way. An app writes through the same rules every other screen uses, and removing an app does not remove what you entered with it.</P>

          <H2>Invoices you send</H2>
          <P>Involets helps you make an invoice. It is not an accountant and it is not tax advice. What the document says, and whether it satisfies the rules where you work, is yours to check.</P>

          <H2>Support</H2>
          <P>Write in from the Support app and one person will answer, usually the same day. We do not promise a response time we cannot keep, and we do not charge for help.</P>

          <H2>Availability</H2>
          <P>We do not promise a particular uptime. We do keep backups, we do give notice before planned work, and if we ever have to withdraw Involets we will give you at least 90 days and a working export.</P>

          <H2>Ending it</H2>
          <P>You can close your account at any time from Settings; with two-factor on, we ask for a code first, because it cannot be undone. We can close an account that is used to break the law or to attack the service, and we will say why.</P>

          <H2>Where we stand</H2>
          <P>We are not liable for lost profits or lost business. Nothing here limits liability we cannot limit by law.</P>

          <H2>Governing law</H2>
          <P>These terms are governed by the laws of the Commonwealth of Virginia, USA.</P>

          <H2>Questions</H2>
          <P>Write to support@involets.com, or open a ticket in the Support app. By post: Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA.</P>
        </article>

      <Divider />
      <p style={{ marginTop: 18, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        What we hold and what we never look at is in the <DocLink to="privacy" embedded={embedded} onOpen={onOpen}>privacy policy</DocLink>.
      </p>
    </Doc>
  );
}

/* ----------------------------------------------------------- support --- */
const TOPICS = ['Invoices', 'Time tracking', 'Projects and clients', 'Apps and widgets', 'My account', 'Something is broken', 'Something else'];

const FAQ = [
  { q: 'Can I get back something I deleted?', a: 'Yes. Deleted projects, clients and invoices go to the Trash in your dock. Open it and put the item back. Everything that went with it comes back too.' },
  { q: 'How do I bill only part of a project?', a: 'Open the project, start an invoice, and pick the time entries you want to bill. On a fixed-price project, type the amount instead. The project keeps track of what is left.' },
  { q: 'Can I change an invoice after making it?', a: 'Roll it back from its menu in Invoices. The hours go back to unbilled, and you can make a corrected invoice from them.' },
  { q: 'Does the timer keep running if I close the tab?', a: 'Yes. The timer runs on your account, so it keeps counting after you close the tab, and the time is there when you come back.' },
  { q: 'How do I export everything?', a: 'Go to Settings, then Account, then Export, then Everything. You get CSV files of your time entries, invoices, invoice lines, projects and clients.' },
  { q: 'Who can see my work?', a: 'In your personal space, only you. In a company\'s space, the people in that company. Our support staff see counts and the state of your account. They do not see what your projects or invoices say.' },
  { q: 'What does Involets cost?', a: 'Personal use is free, with every feature and no card. The Company plan is $6 a month or $60 a year, and the price stays the same however many people you add, up to 30 in each company. Both plans include everything in the App Store.' },
  { q: 'How do I invite the people I work with?', a: 'Take the Company plan in Settings, then Plan, in your personal space, and start a company from the space menu. Then, in the company\'s space, open Settings, then People, and invite people by email. They join free, and the company appears in the space menu at the top of their desk.' },
  { q: 'What if I lose my authenticator app?', a: 'Use one of the ten recovery codes we gave you when you turned on two-factor. Each code works once, and you can make a new set in Settings at any time.' },
];

function Faq({ item }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div style={{ borderBottom: '1px solid var(--border-hairline)' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          display: 'flex', alignItems: 'center', gap: 12, width: '100%',
          padding: '16px 2px', border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left',
        }}
      >
        <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{item.q}</span>
        <span style={{ flex: '0 0 auto', color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform var(--dur-base) var(--ease-standard)' }}>
          <Icon name="chevron-down" size={17} />
        </span>
      </button>
      {open ? (
        <p style={{ margin: '0 0 18px', paddingRight: 30, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.65, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{item.a}</p>
      ) : null}
    </div>
  );
}

/* Signed in, a message already knows who sent it and which workspace it came
   from. Signed out, the form has to ask — that difference is the whole
   difference between the two versions of this page. */
function Support({ embedded, onOpen, account }) {
  /* Signed in, the session is who this is from — not a constant in this file.
     Signed out there is no session, and the form asks for an address. */
  const who = account || window.IV_SESSION || { name: 'Mira Alvarez', email: 'mira@studio.com' };
  const [topic, setTopic] = React.useState(TOPICS[0]);
  const [email, setEmail] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const [sent, setSent] = React.useState(null);

  useTitle('Support \u00b7 Involets', embedded);

  const ready = subject.trim() && body.trim() && (embedded || /.+@.+\..+/.test(email.trim()));
  const replyTo = embedded ? who.email : (email.trim() || 'the address you gave');

  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState('');
  const [website, setWebsite] = React.useState('');

  /* One queue, two ways in. On the desk the Support app's own store opens
     the ticket as you. On involets.com/support it goes to /api/support,
     carrying the desk's sign-in when this browser has one, so a signed-in
     person's ticket still lands in their Support app; signed out it is filed
     from the address typed here. Either way it is a real ticket in the
     queue staff answer, never a made-up number. */
  const send = async () => {
    if (busy || !ready) return;
    setBusy(true);
    setErr('');
    try {
      let id = null;
      const SUP = window.IVSUP;
      if (embedded && SUP && SUP.open) {
        const IV = window.IV || {};
        const t = await Promise.resolve(SUP.open({
          subject: subject.trim(),
          body: body.trim(),
          who: who,
          context: {
            app: 'Support · ' + topic,
            version: (window.IVC && window.IVC.APP_VERSION) || '',
            currency: (IV.business && IV.business.currency) || '$',
            desk: 'Desktop · ' + window.innerWidth + '×' + window.innerHeight,
          },
        }));
        id = t && t.id;
        if (!id) throw new Error('That did not send. Check your connection and try again.');
      } else {
        const headers = { 'content-type': 'application/json' };
        try {
          const tokens = JSON.parse(window.localStorage.getItem('involet.auth.v1') || 'null');
          if (tokens && tokens.token) headers.authorization = 'Bearer ' + tokens.token;
        } catch (e) { /* no storage: send it as a visitor */ }
        const r = await fetch('/api/support', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({ email: email.trim(), subject: subject.trim(), body: body.trim(), topic: topic, website: website }),
        });
        const out = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(out.error || 'That did not send. Try again in a minute.');
        id = out.id;
      }
      setSent(id || 'on its way');
      setSubject('');
      setBody('');
    } catch (e) {
      setErr(String((e && e.message) || e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Doc embedded={embedded} page="support">
      <Stamp>Support</Stamp>
      <H1>How can we help?</H1>
      <Lede>
        One person answers these, usually within a working day. Tell us what you were
        doing and what happened instead. That is almost always enough to fix it.
      </Lede>

      {sent ? (
        <div style={{ marginBottom: 32 }}>
          <Alert
            tone="success"
            title={'Sent. Your ticket is ' + sent}
            description={'A person will answer by email at ' + replyTo + ', usually within a working day.' + (embedded ? ' The thread is under Tickets.' : '')}
          />
        </div>
      ) : null}

      <Card padding="lg">
        {embedded ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--border-hairline)' }}>
            <span style={{ display: 'inline-flex', color: 'var(--text-muted)' }}><Icon name="user" size={15} /></span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
              Sending as <strong style={{ fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{who.name}</strong> · {who.email}
            </span>
          </div>
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Field htmlFor="sp-topic" label="What is this about">
            <Select id="sp-topic" value={topic} onChange={(e) => setTopic(e.target.value ? e.target.value : e)} options={TOPICS.map((t) => ({ value: t, label: t }))} />
          </Field>
          {embedded ? null : (
            <Field htmlFor="sp-email" label="Your email" hint="The address you signed up with, so we can find your account">
              <Input id="sp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@studio.com" />
            </Field>
          )}
          <Field htmlFor="sp-subject" label="Subject">
            <Input id="sp-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="An invoice will not send" />
          </Field>
          <Field htmlFor="sp-body" label="What happened" hint="What you did, and what the app did instead">
            <Textarea id="sp-body" rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder="I pressed Send on INV-142 and the screen stayed on the preview." />
          </Field>
          {/* For bots only: people never see it, and a form that fills it in
              is thanked and ignored by /api/support. */}
          {embedded ? null : (
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)}
              style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }} />
          )}
          {err ? <Alert tone="danger" title="Not sent">{err}</Alert> : null}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Button disabled={!ready || busy} iconLeft="send" onClick={send}>{busy ? 'Sending…' : 'Send message'}</Button>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              {embedded ? 'Your workspace details are attached automatically.' : 'Signed in on this browser? It goes to the Support app on your desk too.'}
            </span>
          </div>
        </div>
      </Card>

      <H2>Answers to the usual questions</H2>
      <div style={{ borderTop: '1px solid var(--border-hairline)' }}>
        {FAQ.map((f, i) => <Faq key={i} item={f} />)}
      </div>

      <H2>Other ways to reach us</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14 }}>
        {[
          { icon: 'life-buoy', title: 'From your desk', body: 'Open Support on your desk to see every ticket and its replies.' },
          { icon: 'mail', title: 'By email', body: 'Reply to any email we send you and it goes into the same ticket.' },
          { icon: 'bug', title: 'Report a bug', body: 'Use the form above and say what you expected.' },
        ].map((c) => (
          <Card key={c.title} padding="md">
            <span style={{ display: 'inline-flex', marginBottom: 10, color: 'var(--ink-lavender)' }}><Icon name={c.icon} size={19} /></span>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{c.title}</span>
            <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-muted)', textWrap: 'pretty' }}>{c.body}</span>
          </Card>
        ))}
      </div>

      <Divider />
      <p style={{ marginTop: 18, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        The small print: <DocLink to="privacy" embedded={embedded} onOpen={onOpen}>privacy policy</DocLink> and <DocLink to="terms" embedded={embedded} onOpen={onOpen}>terms of service</DocLink>.
      </p>
    </Doc>
  );
}

/* Mounted at zero size by the app so the desk can render these documents in
   its own windows; the public pages mount the components directly. */
function Loader() { return null; }

/* The blue and the wash are the product's, not this file's. Anything that
   draws a signed-out page reads them from here rather than keeping a second
   copy that drifts — see involets-ext.jsx, which is the /extension page. */
const PAGE_WASH = 'radial-gradient(90% 60% at 10% 0%, var(--paper-lavender) 0%, rgba(0,0,0,0) 60%), radial-gradient(70% 50% at 95% 4%, var(--paper-sky) 0%, rgba(0,0,0,0) 58%), var(--accent-surface)';

window.IVPAGES = { Privacy: Privacy, Terms: Terms, Support: Support, Loader: Loader, PAGE_WASH: PAGE_WASH, SiteHeader: SiteHeader, SiteFooter: SiteFooter, Panel: Panel };
})();
