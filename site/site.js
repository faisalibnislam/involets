/* The few things the marketing pages do in the browser. Everything on them
   reads without this file; it adds the live desk in the hero, closes the
   menus the way menus close, and searches the help centre. */
(function () {
  'use strict';

  /* ---- menus: <details> that close on a click elsewhere or Escape ---- */
  var menus = [].slice.call(document.querySelectorAll('details[data-menu]'));
  document.addEventListener('click', function (e) {
    menus.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    menus.forEach(function (d) { if (d.open) { d.open = false; var s = d.querySelector('summary'); if (s) s.focus(); } });
  });
  menus.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) menus.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  /* ---- the live desk in the hero ----
     The real /app, signed out, in a frame. It is the heaviest thing on the
     site (the desk compiles its modules in the page), so it is not asked for
     until the page itself has finished: the picture of the same desk stands
     in until then, and on a phone it is never loaded at all: a 1440px desk
     scaled to 360px is a picture, so the button opens the desk instead. */
  var stage = document.querySelector('[data-demo]');
  if (stage) {
    var cover = stage.querySelector('.demo-cover');
    var start = stage.querySelector('[data-demo-start]');
    var small = function () { return window.matchMedia('(max-width: 720px)').matches; };
    var frame = null;

    var fit = function () {
      if (!frame) return;
      frame.style.transform = 'scale(' + (stage.clientWidth / 1440) + ')';
    };

    var load = function () {
      if (frame || small()) return;
      frame = document.createElement('iframe');
      frame.title = 'The Involets desk, live, with sample data';
      frame.src = '/app?demo';
      frame.setAttribute('loading', 'eager');
      frame.tabIndex = -1;
      frame.addEventListener('load', function () {
        /* The desk draws itself a beat after its document loads. */
        setTimeout(function () { stage.classList.add('live'); }, 1400);
      });
      stage.insertBefore(frame, cover);
      fit();
    };

    /* A window that opens narrow and is then widened (a phone turned, a
       browser pulled wider) gets the desk once there is room for it. */
    var ready = false;
    var resized = function () { if (ready && !frame && !small()) load(); fit(); };
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(stage);
    else window.addEventListener('resize', resized);

    var later = function () {
      ready = true;
      if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 2500 });
      else setTimeout(load, 600);
    };
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later);

    if (start) {
      start.addEventListener('click', function (e) {
        if (small()) return; /* the link itself opens /app */
        e.preventDefault();
        load();
        stage.classList.add('engaged');
        frame.tabIndex = 0;
        try { frame.focus(); } catch (err) { /* not yet focusable */ }
      });
    }

    /* Signing up inside the frame works (it is the real desk), but the
       desk then belongs in the whole window, not a box on a brochure. The
       frame shares this origin, so its sign-in lands in this page's storage
       and announces itself here. */
    window.addEventListener('storage', function (e) {
      if (e.key === 'involet.auth.v1' && e.newValue) window.location.href = '/app';
    });
  }

  /* ---- help centre search ----
     The index is the article list, written into the page by the build. Every
     word typed must appear somewhere in an article's title, summary or
     keywords; titles that match rank first. */
  var input = document.querySelector('[data-help-search]');
  var list = document.querySelector('[data-help-results]');
  var data = document.getElementById('help-index');
  if (input && list && data) {
    var docs = [];
    try { docs = JSON.parse(data.textContent); } catch (err) { docs = []; }
    var norm = function (s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); };
    docs.forEach(function (d) { d._t = norm(d.title); d._all = norm(d.title + ' ' + d.summary + ' ' + (d.keywords || '') + ' ' + d.topic); });

    var render = function () {
      var q = norm(input.value).trim();
      list.innerHTML = '';
      if (!q) return;
      var words = q.split(/\s+/);
      var hits = docs.filter(function (d) { return words.every(function (w) { return d._all.indexOf(w) !== -1; }); })
        .sort(function (a, b) {
          var at = words.every(function (w) { return a._t.indexOf(w) !== -1; }) ? 0 : 1;
          var bt = words.every(function (w) { return b._t.indexOf(w) !== -1; }) ? 0 : 1;
          return at - bt;
        }).slice(0, 8);
      if (!hits.length) {
        var li = document.createElement('li');
        li.className = 'none';
        li.textContent = 'Nothing matches that. Try fewer words, or ask us from the Support page.';
        list.appendChild(li);
        return;
      }
      hits.forEach(function (d) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = d.url;
        a.textContent = d.title;
        var small = document.createElement('small');
        small.textContent = d.topic + ' · ' + d.summary;
        a.appendChild(small);
        li.appendChild(a);
        list.appendChild(li);
      });
    };
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var first = list.querySelector('a'); if (first) { e.preventDefault(); first.click(); } }
      if (e.key === 'Escape') { input.value = ''; render(); }
    });
  }
})();
