/* Where chrome.* used to be.
 *
 * The extension's two files — popup.js and background.js — are carried into
 * this app unchanged. Everything they reach for that a browser tab does not
 * have is here instead, with the same shapes and the same promise/callback
 * duality Chrome offers, so neither file knows it has moved.
 *
 * Both web views get this. The panel uses the message half and the storage
 * half; the worker uses those plus alarms, idle and the badge. What it does
 * NOT reimplement is anything about time or entries: that logic stays in
 * background.js, which is the whole reason for running it in a web view
 * rather than porting it to Swift. One description of what "running" means.
 */
(function () {
  if (window.chrome && window.chrome.__iv) return;

  var seq = 0;
  var waiting = {};

  /* Every call out to Swift is a promise with an id, and Swift answers by
     calling __ivReply. A call that is never answered would leak, so the
     shape is deliberately small enough to read in one go. */
  function call(kind, payload) {
    return new Promise(function (resolve) {
      var id = 'r' + (seq += 1);
      waiting[id] = resolve;
      try {
        window.webkit.messageHandlers.involets.postMessage({ id: id, kind: kind, payload: payload === undefined ? null : payload });
      } catch (e) {
        delete waiting[id];
        resolve(null);
      }
    });
  }

  window.__ivReply = function (id, value) {
    var fn = waiting[id];
    if (!fn) return;
    delete waiting[id];
    fn(value);
  };

  /* chrome.storage.local answers a key, a list of keys, or everything, and
     does it as a promise OR through a callback depending on which file is
     asking. Both forms are real in the two files this has to carry. */
  function both(promise, cb) {
    if (typeof cb === 'function') { promise.then(function (v) { cb(v); }); return undefined; }
    return promise;
  }

  var storage = {
    get: function (keys, cb) {
      var list = keys == null ? null : (Array.isArray(keys) ? keys : [keys]);
      return both(call('storage.get', { keys: list }).then(function (v) { return v || {}; }), cb);
    },
    set: function (obj, cb) { return both(call('storage.set', { values: obj }), cb); },
    remove: function (keys, cb) {
      var list = Array.isArray(keys) ? keys : [keys];
      return both(call('storage.remove', { keys: list }), cb);
    },
    clear: function (cb) { return both(call('storage.clear'), cb); },
  };

  /* The listeners each side registers. The panel sends; the worker receives.
     Swift is the switchboard, because the two live in different web views
     and cannot see each other. */
  var onMessage = [];
  var onMessageExternal = [];
  var onInstalled = [];
  var onStartup = [];
  var onAlarm = [];
  var onIdle = [];
  var onCommand = [];

  function listener(list) {
    return {
      addListener: function (fn) { list.push(fn); },
      removeListener: function (fn) { var i = list.indexOf(fn); if (i !== -1) list.splice(i, 1); },
      hasListener: function (fn) { return list.indexOf(fn) !== -1; },
    };
  }

  /* Called by Swift when the panel has sent something. The worker's handler
     returns true and replies asynchronously, which is exactly how it is
     written for Chrome, so the reply is handed back by promise here. */
  window.__ivDeliver = function (msg, sender) {
    return new Promise(function (resolve) {
      var settled = false;
      var reply = function (value) { if (!settled) { settled = true; resolve(value === undefined ? null : value); } };
      var open = false;
      for (var i = 0; i < onMessage.length; i += 1) {
        try { if (onMessage[i](msg, sender || {}, reply) === true) open = true; }
        catch (e) { /* one bad listener must not silence the rest */ }
      }
      /* A listener that did not keep the channel open has already answered,
         or has nothing to say. Either way the caller is not left hanging. */
      if (!open) reply(null);
    });
  };

  window.__ivExternal = function (msg, sender) {
    return new Promise(function (resolve) {
      var settled = false;
      var reply = function (v) { if (!settled) { settled = true; resolve(v === undefined ? null : v); } };
      var open = false;
      for (var i = 0; i < onMessageExternal.length; i += 1) {
        try { if (onMessageExternal[i](msg, sender || {}, reply) === true) open = true; }
        catch (e) { /* as above */ }
      }
      if (!open) reply(null);
    });
  };

  window.__ivAlarm = function (name) { onAlarm.forEach(function (fn) { try { fn({ name: name }); } catch (e) {} }); };
  window.__ivIdle = function (state) { onIdle.forEach(function (fn) { try { fn(state); } catch (e) {} }); };
  window.__ivCommand = function (name) { onCommand.forEach(function (fn) { try { fn(name); } catch (e) {} }); };
  window.__ivFire = function (which) {
    var list = which === 'startup' ? onStartup : onInstalled;
    list.forEach(function (fn) { try { fn({ reason: which }); } catch (e) {} });
  };

  /* fetch, over the app's own connection.
   *
   * These documents are loaded from file://, and a file:// page asking for
   * https://www.involets.com is a cross-origin request with an origin of
   * "null" -- refused before it leaves, whatever the server would have said.
   * In Chrome the extension's host_permissions are what make that request
   * ordinary; there is no such grant here.
   *
   * So the request goes out through Swift instead, which is what a native
   * app does and is subject to no origin policy at all. background.js is
   * untouched: it reads res.ok, res.status and res.json(), and that is
   * exactly what comes back.
   *
   * A TRANSPORT failure still throws, as the real fetch does, because the
   * offline queue tells "no network" from "the server refused" by whether
   * there is a status attached.
   *
   * Only http(s) is taken over. Anything else -- a local file, a blob --
   * goes to the real fetch, which handles it correctly already. */
  var nativeFetch = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!/^https?:/i.test(url)) {
      if (nativeFetch) return nativeFetch(input, init);
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    var o = init || {};
    var headers = {};
    if (o.headers) {
      if (typeof o.headers.forEach === 'function' && !Array.isArray(o.headers)) {
        o.headers.forEach(function (v, k) { headers[k] = String(v); });
      } else {
        Object.keys(o.headers).forEach(function (k) { headers[k] = String(o.headers[k]); });
      }
    }
    return call('http', {
      url: url,
      method: o.method || 'GET',
      headers: headers,
      body: typeof o.body === 'string' ? o.body : null,
    }).then(function (r) {
      if (!r || r.failed) throw new TypeError('Failed to fetch');
      var text = r.text || '';
      return {
        ok: r.status >= 200 && r.status < 300,
        status: r.status,
        url: url,
        text: function () { return Promise.resolve(text); },
        json: function () {
          return new Promise(function (resolve, reject) {
            try { resolve(text ? JSON.parse(text) : null); }
            catch (e) { reject(e); }
          });
        },
      };
    });
  };

  /* The two things the panel asks of the app rather than of the browser: to
     be kept open as a window, and whether it is one at the moment. There is
     no chrome.* for this because a Chrome popup cannot be kept at all. */
  window.__ivPanel = {
    pin: function (on) { return call('panel.pin', { on: !!on }); },
    pinned: function () { return call('panel.pinned').then(function (v) { return !!v; }); },
  };

  window.chrome = {
    __iv: true,
    storage: { local: storage },
    runtime: {
      /* The extension's id is only ever tested for existence — "am I an
         extension?" — and the answer here is yes, in the sense that matters. */
      id: 'involets.macos',
      lastError: undefined,
      getURL: function (p) { return String(p || ''); },
      sendMessage: function (msg, cb) {
        var p = call('message', msg);
        if (typeof cb === 'function') { p.then(function (v) { cb(v); }); return undefined; }
        return p;
      },
      onMessage: listener(onMessage),
      onMessageExternal: listener(onMessageExternal),
      onInstalled: listener(onInstalled),
      onStartup: listener(onStartup),
    },
    action: {
      setBadgeText: function (o) { return call('badge.text', { text: (o && o.text) || '' }); },
      setBadgeBackgroundColor: function () { return Promise.resolve(); },
      setTitle: function () { return Promise.resolve(); },
    },
    alarms: {
      create: function (name, info) { return call('alarms.create', { name: name, periodInMinutes: (info && info.periodInMinutes) || 1 }); },
      clear: function (name) { return call('alarms.clear', { name: name }); },
      onAlarm: listener(onAlarm),
    },
    idle: {
      setDetectionInterval: function (s) { return call('idle.interval', { seconds: s }); },
      onStateChanged: listener(onIdle),
    },
    commands: { onCommand: listener(onCommand) },
    tabs: {
      query: function (q, cb) {
        var p = call('tabs.query', q).then(function (v) { return v || []; });
        return typeof cb === 'function' ? void p.then(cb) : p;
      },
      create: function (o, cb) {
        var p = call('tabs.create', o);
        return typeof cb === 'function' ? void p.then(cb) : p;
      },
      update: function (id, o, cb) {
        var p = call('tabs.create', o);
        return typeof cb === 'function' ? void p.then(cb) : p;
      },
    },
  };
}());
