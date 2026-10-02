/* Support, shared for real.

   involets-support-store.js drew one conversation with two surfaces and kept
   it in local storage, which meant the two surfaces were always the same
   browser. They are two people now. This file refills window.IVSUP in place
   with the same members involets-support.jsx already calls, backed by
   convex/support.ts.

   Three things carry over unchanged because they were right:
     - status is written from the reader's point of view (us / you / closed);
     - each side keeps its own read mark, which is what the badges count;
     - internal notes are staff-only — the server never sends them to anyone
       else, which is a rule, not a habit.

   Two things changed with the move to Convex: the thread list is a LIVE
   query, so a reply from the other side lands while the window is open with
   no realtime channel to keep; and the email a ticket event sends is sent
   by the server, not from here — a screen that forgot, or sent twice, can
   no longer be the reason a customer heard nothing or heard it twice.

   Like involets-backend.js, this installs nothing when there is no backend,
   so the DC still opens off disk on the seeded local queue.

   Load after involets-support-store.js and involets-backend.js. */

(function start() {
  /* Both namespaces are filled by other files loading in parallel, so wait
     for them rather than assuming an order. */
  if (!window.IVDB || !window.IVSUP || !window.IVACC) { setTimeout(start, 40); return; }

  var SUP = window.IVSUP;
  var client = null;
  var me = null;
  var tickets = [];
  var subs = [];
  var rev = 0;
  var live = null;

  function bump() {
    rev += 1;
    subs.slice().forEach(function (fn) { try { fn(rev); } catch (e) {} });
  }

  window.IVDB.ready.then(function (online) {
    if (!online) return;                     // local storage keeps the queue
    client = window.IVDB.client();
    install();
    window.IVDB.subscribe(function () {
      var now = window.IVDB.auth.me();
      var signedIn = !!(now && window.IVDB.hydrated && !window.IVDB.needs2fa);
      if (signedIn && (!me || me.id !== now.id)) watch();
      if (!signedIn && live) { try { live(); } catch (e) {} live = null; tickets = []; bump(); }
      me = signedIn ? now : null;
    });
  });

  function stamp(v) { return window.IVACC.stamp(v ? new Date(v) : new Date()); }

  /* A person's own threads, or every thread for staff: the server decides,
     so this file does not branch on role. */
  function watch() {
    if (live) { try { live(); } catch (e) {} }
    live = client.onUpdate('support:list', {}, function (rows) {
      tickets = (rows || []).map(function (t) {
        return {
          id: t.id, subject: t.subject, status: t.status, priority: t.priority,
          assignee: t.assignee, who: t.who || {}, context: t.context || {},
          messages: (t.messages || []).map(function (m) {
            return { id: m.id, side: m.side, author: m.author, body: m.body, at: m.at, when: stamp(m.at), attachments: m.attachments || [], via: m.via };
          }),
          notes: (t.notes || []).map(function (n) {
            return { id: n.id, author: n.author, body: n.body, when: stamp(n.at) };
          }),
          opened: stamp(t.openedAt), updated: stamp(t.updatedAt),
          at: t.updatedAt,
          readUser: t.readUser || 0, readStaff: t.readStaff || 0,
        };
      });
      bump();
    }, function () { /* signed out or untrusted: the list stays as it was */ });
  }

  function find(id) { return tickets.filter(function (t) { return t.id === id; })[0] || null; }

  /* A write, then the ticket as the live list now has it. Convex answers the
     mutation only once the query reflects it, so find() is current. */
  function then(id) { return function () { return find(id); }; }
  function warn(e) { if (window.console) console.warn('Involets (support):', (e && e.data && (e.data.message || e.data)) || (e && e.message)); return null; }

  function install() {
    SUP.all = function () {
      return tickets.slice().sort(function (a, b) { return b.at - a.at; });
    };
    SUP.mine = function (email) {
      var e = String(email || '').toLowerCase();
      return SUP.all().filter(function (t) { return String(t.who.email || '').toLowerCase() === e; });
    };
    SUP.byId = find;
    SUP.refresh = function () { return Promise.resolve(); };
    Object.defineProperty(SUP, 'rev', { get: function () { return rev; }, configurable: true });
    SUP.subscribe = function (fn) {
      subs.push(fn);
      return function () { subs = subs.filter(function (f) { return f !== fn; }); };
    };

    SUP.markRead = function (id, side) {
      var t = find(id);
      if (!t) return null;
      if (side === 'staff') t.readStaff = Date.now(); else t.readUser = Date.now();
      bump();
      client.mutation('support:markRead', { id: id, side: side === 'staff' ? 'staff' : 'user' }).catch(warn);
      return t;
    };

    SUP.open = async function (input) {
      var args = {
        subject: String(input.subject || '').trim() || 'A question about Involets',
        body: String(input.body || '').trim(),
        priority: input.priority || 'normal',
        context: input.context || {},
        attachments: input.attachments || [],
      };
      if (input.who) args.who = input.who;
      try {
        var r = await client.mutation('support:open', args);
        /* The live list may not have the new ticket yet; its number is
           enough for whoever asked. */
        return find(r.id) || { id: r.id };
      } catch (e) { return warn(e); }
    };

    SUP.reply = function (id, side, body, attachments, author) {
      var args = { id: id, side: side === 'staff' ? 'staff' : 'user', body: String(body || ''), attachments: attachments || [] };
      if (author) args.author = author;
      return client.mutation('support:reply', args).then(then(id), warn);
    };

    SUP.setStatus = function (id, status) {
      return client.mutation('support:setStatus', { id: id, status: status }).then(then(id), warn);
    };

    SUP.reopen = function (id, side) {
      return SUP.reply(
        id, side,
        side === 'staff' ? 'Reopening this.' : 'This has come back, so I am reopening it.',
        [], undefined
      );
    };

    SUP.setPriority = function (id, priority) {
      return client.mutation('support:setPriority', { id: id, priority: priority }).then(then(id), warn);
    };

    SUP.assign = function (id, who) {
      return client.mutation('support:assign', { id: id, assignee: who || null }).then(then(id), warn);
    };

    /* Staff-only on the server, whoever calls it. */
    SUP.addNote = function (id, body, author) {
      if (!String(body || '').trim()) return Promise.resolve(find(id));
      var args = { id: id, body: String(body).trim() };
      if (author) args.author = author;
      return client.mutation('support:addNote', args).then(then(id), warn);
    };
  }
})();
