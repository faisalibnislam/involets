/* What a new invoice is called, and when it is dated.

   The invoice builder held these as constants: number INV-0143, issued
   2026-09-07, due 2026-09-21. Those are the sample's, so every invoice a real
   account produced carried the sample's number and a date eleven days in the
   past — on the copy that goes to a client. Settings offered a prefix, a next
   number and payment terms as plain inputs with no handler at all.

   They come from the account now. The next number is whichever is higher: the
   one Settings holds, or one past the highest this account has already used —
   so the counter cannot hand out a number twice after an import or a restore,
   and a person who edits it is still obeyed. */
window.IVINV = window.IVINV || {};

(function () {
  function iso(d) {
    return d.getFullYear() + '-'
      + String(d.getMonth() + 1).padStart(2, '0') + '-'
      + String(d.getDate()).padStart(2, '0');
  }

  /* "14 days", "30 days", "On receipt" — the three Settings offers. Anything
     else is read for its leading number, and falls back to due-on-issue. */
  function daysFromTerms(terms) {
    var m = /(\d+)/.exec(String(terms || ''));
    return m ? parseInt(m[1], 10) : 0;
  }

  /* The digits are kept at the width the prefix was last used with, so INV-
     0143 is followed by INV-0144 rather than INV-144. */
  function pad(n, width) { return String(n).padStart(Math.max(1, width || 4), '0'); }

  function highestUsed(prefix) {
    var IV = window.IV;
    var best = 0;
    var width = 4;
    (IV && IV.invoices ? IV.invoices : []).forEach(function (i) {
      var id = String(i.id || '');
      if (prefix && id.indexOf(prefix) !== 0) return;
      var tail = id.slice(prefix.length);
      if (!/^\d+$/.test(tail)) return;
      width = Math.max(width, tail.length);
      best = Math.max(best, parseInt(tail, 10));
    });
    return { n: best, width: width };
  }

  function nextNumber() {
    var b = (window.IV && window.IV.business) || {};
    var prefix = b.invoicePrefix || 'INV-';
    var used = highestUsed(prefix);
    var n = Math.max(parseInt(b.invoiceNext, 10) || 1, used.n + 1);
    return prefix + pad(n, used.width);
  }

  /* Called once the invoice exists, so the counter moves past it. */
  function consume(number) {
    var IV = window.IV;
    var b = IV && IV.business;
    if (!b) return;
    var prefix = b.invoicePrefix || 'INV-';
    var tail = String(number || '').slice(prefix.length);
    if (!/^\d+$/.test(tail)) return;
    var after = parseInt(tail, 10) + 1;
    if (after > (parseInt(b.invoiceNext, 10) || 1)) {
      b.invoiceNext = after;
      if (IV.bump) IV.bump();
    }
  }

  function newMeta() {
    var b = (window.IV && window.IV.business) || {};
    var today = new Date();
    var due = new Date();
    due.setDate(due.getDate() + daysFromTerms(b.paymentTerms));
    return {
      number: nextNumber(),
      issued: iso(today),
      due: iso(due),
      tax: true,
      detail: true,
    };
  }

  Object.assign(window.IVINV, {
    iso: iso,
    daysFromTerms: daysFromTerms,
    nextNumber: nextNumber,
    consume: consume,
    newMeta: newMeta,
  });
}());
