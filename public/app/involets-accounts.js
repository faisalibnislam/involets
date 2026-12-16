/* Accounts, email verification, and the mail Involets sends.

   Three things live here because they are the same subject: who an account
   belongs to, whether that address has been proved, and what was sent to it.
   All of it is plain data with a version in the key — no JSX, so both the
   product and the console can load this before anything renders.

   window.IVACC   accounts, verification, and the 2FA record (never the code)
   window.IVMAIL  the outbox: every message the product has "sent", which is
                  also the user-side inbox preview. Nothing leaves the browser,
                  and the design says so rather than implying delivery. */
(function () {
  if (window.IVACC) return;

  var ACC_KEY = 'involet.accounts.v1';
  var MAIL_KEY = 'involet.mail.v1';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function stamp(d) {
    var t = d || new Date();
    return t.getDate() + ' ' + MONTHS[t.getMonth()] + ' ' + t.getFullYear()
      + ' · ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  }
  function id(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function read(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  /* ---------------------------------------------------------------- mail --- */
  var mail = read(MAIL_KEY, null);
  var mailSubs = [];
  var mailRev = 0;

  function mailSave() {
    mailRev += 1;
    try { window.localStorage.setItem(MAIL_KEY, JSON.stringify(mail)); } catch (e) {}
    mailSubs.slice().forEach(function (fn) { try { fn(mailRev); } catch (e) {} });
  }

  window.IVMAIL = {
    get rev() { return mailRev; },
    subscribe: function (fn) {
      mailSubs.push(fn);
      return function () { mailSubs = mailSubs.filter(function (f) { return f !== fn; }); };
    },
    all: function () { return mail.slice(); },
    to: function (address) {
      return mail.filter(function (m) { return m.to === address; });
    },
    unread: function (address) {
      return mail.filter(function (m) { return m.to === address && !m.read; }).length;
    },
    /* kind is what the message is about, so a list can group without parsing
       subject lines: 'verify' | 'ticket' | 'reply' | 'security' | 'notice' */
    send: function (m) {
      var entry = {
        id: id('m'), to: m.to, name: m.name || '', subject: m.subject,
        kind: m.kind || 'notice', lines: m.lines || [], action: m.action || null,
        ref: m.ref || null, when: stamp(), at: Date.now(), read: false,
      };
      mail = [entry].concat(mail);
      mailSave();
      return entry;
    },
    markRead: function (mid) {
      mail = mail.map(function (m) { return m.id === mid ? Object.assign({}, m, { read: true }) : m; });
      mailSave();
    },
    markAllRead: function (address) {
      mail = mail.map(function (m) { return m.to === address ? Object.assign({}, m, { read: true }) : m; });
      mailSave();
    },
  };

  /* ------------------------------------------------------------ accounts --- */
  var accounts = read(ACC_KEY, null);
  var accSubs = [];
  var accRev = 0;

  function accSave() {
    accRev += 1;
    try { window.localStorage.setItem(ACC_KEY, JSON.stringify(accounts)); } catch (e) {}
    accSubs.slice().forEach(function (fn) { try { fn(accRev); } catch (e) {} });
  }

  var key = function (email) { return String(email || '').trim().toLowerCase(); };

  /* The seed exists so both states can be tried without inventing an account:
     one desk that is ready to open, and one address that has never proved it
     is real. */
  if (!accounts) {
    accounts = {
      'mira@studio.com': { email: 'mira@studio.com', name: 'Mira Alvarez', verified: true, since: '2 March 2026', twofa: null },
      'sam@northgate.co': { email: 'sam@northgate.co', name: 'Sam Okonjo', verified: false, since: '16 September 2026', twofa: null },
    };
    accSave();
  }
  if (!mail) {
    mail = [];
    mailSave();
    /* the message the unverified account is waiting on */
    window.IVMAIL.send({
      to: 'sam@northgate.co', name: 'Sam Okonjo', kind: 'verify',
      subject: 'Confirm your email address',
      lines: [
        'Welcome to Involets. One step left: confirm this address is yours.',
        'The link below works once. There is nothing to pay and no card to enter.',
      ],
      action: { label: 'Verify my email', kind: 'verify', ref: 'sam@northgate.co' },
    });
  }

  window.IVACC = {
    get rev() { return accRev; },
    subscribe: function (fn) {
      accSubs.push(fn);
      return function () { accSubs = accSubs.filter(function (f) { return f !== fn; }); };
    },
    all: function () { return Object.keys(accounts).map(function (k) { return accounts[k]; }); },
    find: function (email) { return accounts[key(email)] || null; },
    /* A sign-up records the account before the address is proved, which is the
       whole point of the gate: the row exists, unverified. */
    ensure: function (email, name, verified) {
      var k = key(email);
      if (!k) return null;
      if (!accounts[k]) {
        accounts[k] = { email: k, name: name || '', verified: !!verified, since: stamp(new Date()).split(' · ')[0], twofa: null };
      } else if (name && !accounts[k].name) {
        accounts[k].name = name;
      }
      accSave();
      return accounts[k];
    },
    isVerified: function (email) {
      var a = accounts[key(email)];
      /* An address nobody has signed up with is not blocked — there is nothing
         to verify. A known account has to have proved itself. */
      return a ? !!a.verified : true;
    },
    markVerified: function (email) {
      var k = key(email);
      if (!accounts[k]) return null;
      accounts[k] = Object.assign({}, accounts[k], { verified: true, verifiedOn: stamp() });
      accSave();
      window.IVMAIL.send({
        to: k, name: accounts[k].name, kind: 'security',
        subject: 'Your email address is confirmed',
        lines: ['Thank you. You can sign in to your desk now.'],
      });
      return accounts[k];
    },
    sendVerification: function (email, name) {
      var k = key(email);
      if (!k) return null;
      this.ensure(k, name, false);
      return window.IVMAIL.send({
        to: k, name: (accounts[k] || {}).name || name || '', kind: 'verify',
        subject: 'Confirm your email address',
        lines: [
          'Confirm this address is yours and your desk is ready.',
          'The link below works once, and expires in an hour.',
        ],
        action: { label: 'Verify my email', kind: 'verify', ref: k },
      });
    },
    pendingVerification: function (email) {
      var k = key(email);
      return window.IVMAIL.to(k).filter(function (m) { return m.kind === 'verify'; })[0] || null;
    },

    /* ---- two-factor ----
       The record, never the arithmetic: what is stored is the shared secret,
       when it was turned on, and which recovery codes are spent. Verifying a
       code is IV2FA's job. */
    twofa: function (email) { return (accounts[key(email)] || {}).twofa || null; },
    enable2FA: function (email, secret, codes) {
      var k = key(email);
      if (!accounts[k]) this.ensure(k, '', true);
      accounts[k] = Object.assign({}, accounts[k], {
        twofa: { on: true, secret: secret, since: stamp(), codes: codes.map(function (c) { return { code: c, used: false }; }) },
      });
      accSave();
      window.IVMAIL.send({
        to: k, name: accounts[k].name, kind: 'security',
        subject: 'Two-factor authentication is on',
        lines: [
          'An authenticator app was added to your account ' + accounts[k].twofa.since + '.',
          'If this was not you, change your password and remove the app in Settings.',
        ],
      });
      return accounts[k].twofa;
    },
    disable2FA: function (email) {
      var k = key(email);
      if (!accounts[k]) return null;
      accounts[k] = Object.assign({}, accounts[k], { twofa: null });
      accSave();
      window.IVMAIL.send({
        to: k, name: accounts[k].name, kind: 'security',
        subject: 'Two-factor authentication is off',
        lines: ['The authenticator app was removed from your account. Only your password protects it now.'],
      });
      return null;
    },
    spendRecoveryCode: function (email, code) {
      var k = key(email);
      var a = accounts[k];
      if (!a || !a.twofa) return false;
      var want = String(code || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
      var hit = a.twofa.codes.filter(function (c) { return !c.used && c.code.replace(/-/g, '').toLowerCase() === want; })[0];
      if (!hit) return false;
      a.twofa = Object.assign({}, a.twofa, {
        codes: a.twofa.codes.map(function (c) { return c === hit ? Object.assign({}, c, { used: true }) : c; }),
      });
      accounts[k] = Object.assign({}, a);
      accSave();
      return true;
    },
    replaceRecoveryCodes: function (email, codes) {
      var k = key(email);
      if (!accounts[k] || !accounts[k].twofa) return null;
      accounts[k].twofa = Object.assign({}, accounts[k].twofa, {
        codes: codes.map(function (c) { return { code: c, used: false }; }),
      });
      accSave();
      return accounts[k].twofa.codes;
    },
    stamp: stamp,
  };
})();
