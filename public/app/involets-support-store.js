/* Support: one conversation, two sides.

   A ticket is not a form submission — it is a thread. The freelancer writes
   from the Support app on their desk; staff answer from the console; both read
   the same messages in the same order, and each side has its own unread mark
   and its own notifications. Email notifications go through IVMAIL, which is
   the outbox the console shows and the inbox preview the user reads.

   Statuses are written from the reader's point of view, because "open" alone
   never says whose move it is:
     us     — waiting on Involets
     you    — waiting on the freelancer
     closed — settled; either side can reopen it

   window.IVSUP, local storage, key involet.support.v1 */
(function () {
  if (window.IVSUP) return;

  var KEY = 'involet.support.v1';
  var STAFF = 'Dana Ijeoma';

  var stamp = (window.IVACC && window.IVACC.stamp) || function () { return new Date().toISOString(); };
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var state = null;
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) state = JSON.parse(raw);
  } catch (e) { state = null; }

  var subs = [];
  var rev = 0;
  function save() {
    rev += 1;
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    subs.slice().forEach(function (fn) { try { fn(rev); } catch (e) {} });
  }

  var ago = function (mins) { return Date.now() - mins * 60000; };
  function msg(side, author, body, mins, attachments) {
    var at = ago(mins);
    return {
      id: uid('g'), side: side, author: author, body: body,
      at: at, when: stamp(new Date(at)), attachments: attachments || [],
    };
  }

  /* The seed is a queue in the middle of a working week: two threads waiting
     on Involets, one waiting on the freelancer, one settled. */
  if (!state) {
    state = {
      seq: 1049,
      tickets: [
        {
          id: 'T-1046', subject: 'An invoice PDF exports with the wrong tax label',
          status: 'us', priority: 'high', assignee: STAFF,
          who: { name: 'Mira Alvarez', email: 'mira@studio.com' },
          context: { app: 'Invoices', version: 'Involets 2.4', currency: 'USD', desk: 'Desktop · 1440×900' },
          messages: [
            msg('user', 'Mira Alvarez', 'The invoice on screen says VAT, but the PDF I send out says Tax. The client has queried it twice now, so I have been editing the PDF by hand. Screenshot attached.', 320, [{ name: 'invoice-pdf-tax-label.png', size: 184320, type: 'image/png' }]),
            msg('staff', STAFF, 'Thank you for the screenshot — that is our bug, not your settings. The label is read from the business record when the document is built, and the export is reading the default instead. I have it with the team today.', 260),
            msg('user', 'Mira Alvarez', 'Understood. Is there anything I can do in the meantime, other than editing the file?', 120),
          ],
          notes: [{ id: uid('n'), author: STAFF, body: 'Reproduced on 2.4. The export path reads business.taxLabel before the record loads. Flagged to the invoicing work.', when: stamp(new Date(ago(250))) }],
          opened: stamp(new Date(ago(320))), updated: stamp(new Date(ago(120))), at: ago(120),
          readUser: ago(115), readStaff: ago(130),
        },
        {
          id: 'T-1045', subject: 'Can I bill a fixed-price project in two halves?',
          status: 'you', priority: 'normal', assignee: STAFF,
          who: { name: 'Mira Alvarez', email: 'mira@studio.com' },
          context: { app: 'Projects', version: 'Involets 2.4', currency: 'USD', desk: 'Desktop · 1440×900' },
          messages: [
            msg('user', 'Mira Alvarez', 'A client wants to pay half up front on a fixed-price project. Can Involets do that, or should I make two projects?', 2880),
            msg('staff', STAFF, 'One project is right. On a fixed-price project the billing bar shows value, billed and remaining — invoice half now and the remaining half stays on the folder until you bill it. No second project, and the totals stay honest. Does that cover it?', 2760),
          ],
          notes: [],
          opened: stamp(new Date(ago(2880))), updated: stamp(new Date(ago(2760))), at: ago(2760),
          readUser: ago(2700), readStaff: ago(2760),
        },
        {
          id: 'T-1044', subject: 'Expense Tracker widget is empty after an update',
          status: 'us', priority: 'normal', assignee: null,
          who: { name: 'Priya Raman', email: 'priya@fieldnotes.studio' },
          context: { app: 'Expense Tracker 1.0', version: 'Involets 2.4', currency: 'GBP', desk: 'Desktop · 1280×800' },
          messages: [
            msg('user', 'Priya Raman', 'The Expense Tracker widget on my desk went blank this morning. The app itself still has all my expenses in it, so nothing is lost — it is just the widget.', 95),
          ],
          notes: [],
          opened: stamp(new Date(ago(95))), updated: stamp(new Date(ago(95))), at: ago(95),
          readUser: ago(95), readStaff: 0,
        },
        {
          id: 'T-1042', subject: 'Changing the currency on an issued invoice',
          status: 'closed', priority: 'low', assignee: STAFF,
          who: { name: 'Mira Alvarez', email: 'mira@studio.com' },
          context: { app: 'Invoices', version: 'Involets 2.3', currency: 'USD', desk: 'Desktop · 1440×900' },
          messages: [
            msg('user', 'Mira Alvarez', 'I issued an invoice in dollars and the client pays in euros. Can I change the currency on it?', 11520),
            msg('staff', STAFF, 'Not on an issued invoice — it keeps the currency it was issued in, on purpose, so the figure a client agreed to never moves underneath them. Mark it paid in dollars, or void it and issue a new one in euros. Your reports convert both ways.', 11400),
            msg('user', 'Mira Alvarez', 'That makes sense. Voided and reissued. Thank you.', 11280),
          ],
          notes: [],
          opened: stamp(new Date(ago(11520))), updated: stamp(new Date(ago(11280))), at: ago(11280),
          readUser: ago(11200), readStaff: ago(11200),
        },
      ],
    };
    save();
  }

  function find(id) { return state.tickets.filter(function (t) { return t.id === id; })[0] || null; }
  function touch(t, patch) {
    state.tickets = state.tickets.map(function (x) {
      return x.id === t.id ? Object.assign({}, x, patch, { updated: stamp(), at: Date.now() }) : x;
    });
    save();
    return find(t.id);
  }

  window.IVSUP = {
    STAFF: STAFF,
    STATUS: [
      ['us', 'Waiting on us', 'warning'],
      ['you', 'Waiting on you', 'info'],
      ['closed', 'Closed', 'success'],
    ],
    PRIORITY: [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']],
    CANNED: [
      ['Looking into it', 'Thank you for writing in. I am looking at this now and will come back to you today with either a fix or a date for one.'],
      ['Need a screenshot', 'Could you send a screenshot of the screen where you see this, with the window at its normal size? That usually tells us in one look what is going wrong.'],
      ['Fixed in the next release', 'This is fixed and goes out in the next release. Your data was never affected — the figures you already have are correct.'],
      ['Not a bug, by design', 'This one is deliberate rather than broken, and here is the reasoning:'],
      ['Closing this off', 'I am marking this as settled. If it comes back, reopen the ticket and it lands straight back with me.'],
    ],

    get rev() { return rev; },
    subscribe: function (fn) {
      subs.push(fn);
      return function () { subs = subs.filter(function (f) { return f !== fn; }); };
    },

    all: function () {
      return state.tickets.slice().sort(function (a, b) { return b.at - a.at; });
    },
    mine: function (email) {
      var e = String(email || '').toLowerCase();
      return this.all().filter(function (t) { return (t.who.email || '').toLowerCase() === e; });
    },
    byId: find,
    statusMeta: function (s) { return this.STATUS.filter(function (x) { return x[0] === s; })[0] || this.STATUS[0]; },

    /* ---- unread ----
       Each side keeps its own mark, so "3 waiting" means three threads with
       something the READER has not seen, not three open tickets. */
    unreadFor: function (side, email) {
      var list = side === 'staff' ? this.all() : this.mine(email);
      return list.filter(function (t) {
        var mark = side === 'staff' ? (t.readStaff || 0) : (t.readUser || 0);
        return t.messages.some(function (m) { return m.side !== side && m.at > mark; });
      }).length;
    },
    isUnread: function (t, side) {
      var mark = side === 'staff' ? (t.readStaff || 0) : (t.readUser || 0);
      return t.messages.some(function (m) { return m.side !== side && m.at > mark; });
    },
    markRead: function (id, side) {
      var t = find(id);
      if (!t) return null;
      var patch = side === 'staff' ? { readStaff: Date.now() } : { readUser: Date.now() };
      state.tickets = state.tickets.map(function (x) { return x.id === id ? Object.assign({}, x, patch) : x; });
      save();
      return find(id);
    },

    /* ---- the freelancer's side ---- */
    open: function (input) {
      state.seq += 1;
      var who = input.who || { name: 'Mira Alvarez', email: 'mira@studio.com' };
      var t = {
        id: 'T-' + state.seq,
        subject: String(input.subject || '').trim() || 'A question about Involets',
        status: 'us',
        priority: input.priority || 'normal',
        assignee: null,
        who: who,
        context: input.context || {},
        messages: [{
          id: uid('g'), side: 'user', author: who.name, body: String(input.body || '').trim(),
          at: Date.now(), when: stamp(), attachments: input.attachments || [],
        }],
        notes: [],
        opened: stamp(), updated: stamp(), at: Date.now(),
        readUser: Date.now(), readStaff: 0,
      };
      state.tickets = [t].concat(state.tickets);
      save();
      if (window.IVMAIL) {
        window.IVMAIL.send({
          to: who.email, name: who.name, kind: 'ticket',
          subject: 'We have your message · ' + t.id,
          lines: [
            'Thank you for writing in. Your ticket is ' + t.id + ': “' + t.subject + '”.',
            'You will get an email when we reply, and the thread lives in the Support app on your desk.',
          ],
          action: { label: 'Open the ticket', kind: 'ticket', ref: t.id },
          ref: t.id,
        });
      }
      return t;
    },

    reply: function (id, side, body, attachments, author) {
      var t = find(id);
      if (!t) return null;
      var text = String(body || '').trim();
      if (!text && !(attachments || []).length) return t;
      var entry = {
        id: uid('g'), side: side, author: author || (side === 'staff' ? STAFF : t.who.name),
        body: text, at: Date.now(), when: stamp(), attachments: attachments || [],
      };
      var patch = {
        messages: t.messages.concat([entry]),
        status: side === 'staff' ? 'you' : 'us',
      };
      if (side === 'staff') patch.readStaff = Date.now();
      else patch.readUser = Date.now();
      var next = touch(t, patch);
      if (side === 'staff' && window.IVMAIL) {
        window.IVMAIL.send({
          to: t.who.email, name: t.who.name, kind: 'reply',
          subject: 'Involets replied · ' + t.id,
          lines: [
            (author || STAFF) + ' answered your ticket “' + t.subject + '”.',
            text.length > 220 ? text.slice(0, 217) + '…' : text,
          ],
          action: { label: 'Read the reply', kind: 'ticket', ref: t.id },
          ref: t.id,
        });
      }
      return next;
    },

    setStatus: function (id, status, byStaff) {
      var t = find(id);
      if (!t) return null;
      var next = touch(t, { status: status });
      if (status === 'closed' && byStaff && window.IVMAIL) {
        window.IVMAIL.send({
          to: t.who.email, name: t.who.name, kind: 'ticket',
          subject: 'Ticket closed · ' + t.id,
          lines: [
            '“' + t.subject + '” is marked as settled.',
            'If it comes back, reopen the ticket and it lands straight back with us.',
          ],
          action: { label: 'Open the ticket', kind: 'ticket', ref: t.id },
          ref: t.id,
        });
      }
      return next;
    },
    reopen: function (id, side) {
      var t = find(id);
      if (!t) return null;
      return this.reply(id, side, side === 'staff' ? 'Reopening this.' : 'This has come back, so I am reopening it.', [], undefined) || touch(t, { status: 'us' });
    },
    setPriority: function (id, priority) {
      var t = find(id);
      return t ? touch(t, { priority: priority }) : null;
    },
    assign: function (id, who) {
      var t = find(id);
      return t ? touch(t, { assignee: who || null }) : null;
    },
    addNote: function (id, body, author) {
      var t = find(id);
      if (!t || !String(body || '').trim()) return t;
      return touch(t, {
        notes: t.notes.concat([{ id: uid('n'), author: author || STAFF, body: String(body).trim(), when: stamp() }]),
      });
    },
    counts: function () {
      var all = this.all();
      return {
        total: all.length,
        us: all.filter(function (t) { return t.status === 'us'; }).length,
        you: all.filter(function (t) { return t.status === 'you'; }).length,
        closed: all.filter(function (t) { return t.status === 'closed'; }).length,
        unassigned: all.filter(function (t) { return !t.assignee && t.status !== 'closed'; }).length,
      };
    },
  };
})();
