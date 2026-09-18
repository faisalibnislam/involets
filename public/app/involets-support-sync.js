/* Support, shared for real.

   involets-support-store.js drew one conversation with two surfaces and kept
   it in local storage, which meant the two surfaces were always the same
   browser. They are two people now. This file refills window.IVSUP in place
   with the same members involets-support.jsx already calls, backed by
   support_tickets / support_messages / support_notes.

   Three things carry over unchanged because they were right:
     - status is written from the reader's point of view (us / you / closed);
     - each side keeps its own read mark, which is what the badges count;
     - internal notes are staff-only — here that is a row policy, not a habit.

   Like involets-backend.js, this installs nothing when there is no backend,
   so the DC still opens off disk on the seeded local queue.

   Load after involets-support-store.js and involets-backend.js. */

(function start() {
  /* Both namespaces are filled by other files loading in parallel, so wait
     for them rather than assuming an order. */
  if (!window.IVDB || !window.IVSUP || !window.IVACC) { setTimeout(start, 40); return; }

  var SUP = window.IVSUP;
  var sb = null;
  var me = null;
  var staff = false;
  var tickets = [];
  var subs = [];
  var rev = 0;

  function bump() {
    rev += 1;
    subs.slice().forEach(function (fn) { try { fn(rev); } catch (e) {} });
  }

  window.IVDB.ready.then(function (online) {
    if (!online) return;                     // local storage keeps the queue
    sb = window.IVDB.client();
    install();
    window.IVDB.subscribe(function () {
      me = window.IVDB.auth.me();
      staff = window.IVDB.auth.isStaff();
      if (me) refresh();
    });
  });

  function ms(v) { return v ? new Date(v).getTime() : 0; }
  function stamp(v) { return window.IVACC.stamp(v ? new Date(v) : new Date()); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  /* One read for the whole queue: the policies decide whether that is your
     own threads or all of them, so this file does not branch on role. */
  async function refresh() {
    if (!sb) return;
    var [t, m, n] = await Promise.all([
      sb.from('support_tickets').select('*').order('updated_at', { ascending: false }),
      sb.from('support_messages').select('*').order('at', { ascending: true }),
      sb.from('support_notes').select('*').order('at', { ascending: true }),
    ]);

    var byTicket = {};
    (m.data || []).forEach(function (row) {
      (byTicket[row.ticket_id] = byTicket[row.ticket_id] || []).push({
        id: row.id, side: row.side, author: row.author, body: row.body,
        at: ms(row.at), when: stamp(row.at), attachments: row.attachments || [],
      });
    });

    var notesBy = {};
    (n.data || []).forEach(function (row) {
      (notesBy[row.ticket_id] = notesBy[row.ticket_id] || []).push({
        id: row.id, author: row.author, body: row.body, when: stamp(row.at),
      });
    });

    tickets = (t.data || []).map(function (row) {
      return {
        id: row.id, subject: row.subject, status: row.status, priority: row.priority,
        assignee: row.assignee, who: row.who || {}, context: row.context || {},
        messages: byTicket[row.id] || [], notes: notesBy[row.id] || [],
        opened: stamp(row.opened_at), updated: stamp(row.updated_at),
        at: ms(row.updated_at),
        readUser: ms(row.read_user), readStaff: ms(row.read_staff),
      };
    });

    bump();
  }

  function find(id) { return tickets.filter(function (t) { return t.id === id; })[0] || null; }

  function install() {
    SUP.all = function () {
      return tickets.slice().sort(function (a, b) { return b.at - a.at; });
    };
    SUP.mine = function (email) {
      var e = String(email || '').toLowerCase();
      return SUP.all().filter(function (t) { return String(t.who.email || '').toLowerCase() === e; });
    };
    SUP.byId = find;
    SUP.refresh = refresh;

    Object.defineProperty(SUP, 'rev', { get: function () { return rev; }, configurable: true });
    SUP.subscribe = function (fn) {
      subs.push(fn);
      return function () { subs = subs.filter(function (f) { return f !== fn; }); };
    };

    SUP.markRead = function (id, side) {
      var t = find(id);
      if (!t) return null;
      var now = Date.now();
      if (side === 'staff') t.readStaff = now; else t.readUser = now;
      bump();
      var patch = side === 'staff' ? { read_staff: new Date(now) } : { read_user: new Date(now) };
      sb.from('support_tickets').update(patch).eq('id', id);
      return t;
    };

    /* ---- the freelancer's side ---- */

    SUP.open = async function (input) {
      var who = input.who || { name: me.name, email: me.email };
      /* The id comes from the shared counter, not from this browser: a ticket
         number is quoted to staff, so it has to be unique across the queue. */
      var got = await sb.rpc('next_ticket_id');
      var id = got.data || ('T-' + Date.now());

      var now = new Date();
      await sb.from('support_tickets').insert({
        id: id, user_id: me.id,
        subject: String(input.subject || '').trim() || 'A question about Involets',
        status: 'us', priority: input.priority || 'normal',
        who: who, context: input.context || {},
        read_user: now, read_staff: null,
      });

      await sb.from('support_messages').insert({
        id: uid('g'), ticket_id: id, side: 'user', author: who.name,
        body: String(input.body || '').trim(), attachments: input.attachments || [],
      });

      window.IVMAIL.send({
        to: who.email, name: who.name, kind: 'ticket',
        subject: 'We have your message · ' + id,
        lines: [
          'Thank you for writing in. Your ticket is ' + id + ': “' + input.subject + '”.',
          'You will get an email when we reply, and the thread lives in the Support app on your desk.',
        ],
        action: { label: 'Open the ticket', kind: 'ticket', ref: id },
        ref: id,
      });

      await refresh();
      return find(id);
    };

    SUP.reply = async function (id, side, body, attachments, author) {
      var t = find(id);
      if (!t) return null;
      var text = String(body || '').trim();
      if (!text && !(attachments || []).length) return t;

      await sb.from('support_messages').insert({
        id: uid('g'), ticket_id: id, side: side,
        author: author || (side === 'staff' ? SUP.STAFF : t.who.name),
        body: text, attachments: attachments || [],
      });

      var now = new Date();
      var patch = { status: side === 'staff' ? 'you' : 'us' };
      if (side === 'staff') patch.read_staff = now; else patch.read_user = now;
      await sb.from('support_tickets').update(patch).eq('id', id);

      /* Only the staff reply is worth an email: the freelancer is already
         looking at the thread they just wrote in. */
      if (side === 'staff') {
        window.IVMAIL.send({
          to: t.who.email, name: t.who.name, kind: 'reply',
          subject: 'Involets replied · ' + id,
          lines: [
            (author || SUP.STAFF) + ' answered your ticket “' + t.subject + '”.',
            text.length > 220 ? text.slice(0, 217) + '…' : text,
          ],
          action: { label: 'Read the reply', kind: 'ticket', ref: id },
          ref: id,
        });
      }

      await refresh();
      return find(id);
    };

    SUP.setStatus = async function (id, status, byStaff) {
      var t = find(id);
      if (!t) return null;
      await sb.from('support_tickets').update({ status: status }).eq('id', id);

      if (status === 'closed' && byStaff) {
        window.IVMAIL.send({
          to: t.who.email, name: t.who.name, kind: 'ticket',
          subject: 'Ticket closed · ' + id,
          lines: [
            '“' + t.subject + '” is marked as settled.',
            'If it comes back, reopen the ticket and it lands straight back with us.',
          ],
          action: { label: 'Open the ticket', kind: 'ticket', ref: id },
          ref: id,
        });
      }
      await refresh();
      return find(id);
    };

    SUP.reopen = function (id, side) {
      return SUP.reply(
        id, side,
        side === 'staff' ? 'Reopening this.' : 'This has come back, so I am reopening it.',
        [], undefined
      );
    };

    SUP.setPriority = async function (id, priority) {
      await sb.from('support_tickets').update({ priority: priority }).eq('id', id);
      await refresh();
      return find(id);
    };

    SUP.assign = async function (id, who) {
      await sb.from('support_tickets').update({ assignee: who || null }).eq('id', id);
      await refresh();
      return find(id);
    };

    /* A note never reaches the person the ticket belongs to — the policy on
       support_notes is what enforces that, not this call. */
    SUP.addNote = async function (id, body, author) {
      if (!String(body || '').trim()) return find(id);
      await sb.from('support_notes').insert({
        id: uid('n'), ticket_id: id, author: author || SUP.STAFF, body: String(body).trim(),
      });
      await refresh();
      return find(id);
    };

    /* Staff watch the queue rather than reloading it: a ticket opened on
       somebody else's desk should land on the console while it is open. */
    if (window.IVDB.auth.isStaff()) {
      sb.channel('support')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'support_messages' }, refresh)
        .subscribe();
    }
  }
})();
