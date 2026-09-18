/* The currency the account actually chose.

   The design system's Money, MoneyInput and ProjectCard each default their
   currency to '$', and almost every place the app draws a figure never passed
   one. So Settings offered every currency in the world, wrote the choice down,
   and then printed dollars anyway — on the dashboard, in reports, on the
   invoice being sent to a client.

   Patching the call sites would leave the next one to be found later. The
   default is moved instead: these three components read IV.business.currency
   when the caller does not name one, which is exactly what "the account's
   currency" means. A caller that DOES pass one — an invoice billed in EUR by
   somebody who works in GBP — still wins, because that is a property of the
   record and not of the desk.

   Each name is replaced by an accessor rather than a value. The host
   re-evaluates the design system's bundle, and a plain assignment here was
   simply overwritten by the second evaluation; a setter wraps whatever the
   bundle assigns, however many times it assigns it. */
(function () {
  var DS = window.DaylineDesignSystem_8d2489;
  if (!DS || DS.__ivCurrencyPatched) return;

  function mine() {
    var b = window.IV && window.IV.business;
    return (b && b.currency) || '$';
  }

  /* Only fills the gap: an explicit currency, including one deliberately set
     to something falsy, is left exactly as the caller wrote it. */
  function wrap(Comp, key) {
    function Wrapped(props) {
      var p = props || {};
      if (Object.prototype.hasOwnProperty.call(p, key)) return React.createElement(Comp, p);
      var next = Object.assign({}, p);
      next[key] = mine();
      return React.createElement(Comp, next);
    }
    Wrapped.displayName = (Comp.displayName || Comp.name || 'Component') + 'WithCurrency';
    return Wrapped;
  }

  function own(name, key) {
    var raw = DS[name];
    var wrapped = typeof raw === 'function' ? wrap(raw, key) : raw;
    Object.defineProperty(DS, name, {
      configurable: true,
      enumerable: true,
      get: function () { return wrapped; },
      set: function (next) {
        /* The bundle re-assigning its own component, or somebody assigning a
           wrapper back over the top — either way, wrap the real one once. */
        if (next === wrapped) return;
        raw = next;
        wrapped = typeof next === 'function' ? wrap(next, key) : next;
      },
    });
  }

  /* Every component in the system that takes a currency and defaults it to a
     dollar sign. The list came from the bundle rather than from memory:
     starting with Money alone still left the invoice builder quoting a
     freelancer's own unbilled hours in dollars. */
  ['Money', 'MoneyInput', 'RevenueSummary', 'InvoiceLineItem', 'InvoiceRow',
    'InvoiceSummary', 'InvoicePreview', 'BillingProgress', 'ClientCard',
    'ProjectStatus', 'DailyTimeSummary', 'ProjectCard', 'TimeEntryRow',
  ].forEach(function (name) { own(name, 'currency'); });

  Object.defineProperty(DS, '__ivCurrencyPatched', { value: true, configurable: true });
}());
