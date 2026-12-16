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

  /* ---- the feature pages' drawn windows ----
     Each is laid out at its design width (data-fit) and zoomed to the
     column, so the type is set at the size it is read and stays sharp. */
  [].forEach.call(document.querySelectorAll('[data-fit]'), function (el) {
    var inner = el.firstElementChild, w0 = +el.getAttribute('data-fit');
    if (!inner || !w0) return;
    /* A window is fluid, so on a narrow column it is laid out narrower
       rather than shrunk past .8 (its type would fall to a few pixels);
       the desk is a fixed 1440 by 834 and only ever scales. */
    var fluid = !el.classList.contains('shot-desk');
    var fitShot = function () {
      var w = el.clientWidth;
      if (!w) return;
      var z = Math.min(1.4, w / w0);
      if (fluid && z < .8) { z = .8; inner.style.width = (w / z) + 'px'; }
      else if (fluid) inner.style.width = w0 + 'px';
      inner.style.zoom = z;
    };
    fitShot();
    if ('ResizeObserver' in window) new ResizeObserver(fitShot).observe(el);
    else window.addEventListener('resize', fitShot);
  });

  /* ---- the hourly rate calculator (/tools/hourly-rate-calculator) ----
     The Rate Calculator app's sum (site/tools.mjs, rateFor), redone as the
     inputs change. The page arrives with the defaults already worked out. */
  [].forEach.call(document.querySelectorAll('[data-rate-calc]'), function (form) {
    var num = function (name) { var v = parseFloat(String(form.elements[name].value).replace(/[^0-9.]/g, '')); return isFinite(v) ? v : 0; };
    var out = function (name, text) { var el = form.querySelector('[data-out="' + name + '"]'); if (el) el.textContent = text; };
    var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
    var calc = function () {
      var income = num('income'), expenses = num('expenses'), weeks = Math.min(52, num('weeks')), hours = num('hours'), billable = num('billable');
      var billableHours = hours * (billable / 100) * (weeks / 12);
      var target = billableHours > 0 ? (income + expenses) / billableHours : 0;
      out('billable', billable + '%');
      out('rounded', '$' + Math.ceil(target / 5) * 5);
      out('target', '$' + target.toFixed(2));
      out('hours', billableHours.toFixed(1) + 'h');
      out('cover', money(income + expenses));
      out('yearly', money((income + expenses) * 12));
    };
    form.addEventListener('input', calc);
    calc();
  });

  /* ---- the support form (/support) ----
     The same request the old page made: /api/support, carrying the desk's
     sign-in when this browser has one, so a signed-in person's ticket lands
     in their Support app; signed out it is filed from the address typed. */
  [].forEach.call(document.querySelectorAll('[data-support]'), function (form) {
    var err = form.querySelector('.sp-err'), done = form.querySelector('.sp-done'), btn = form.querySelector('button[type="submit"]');
    var say = function (msg) { err.textContent = msg; err.hidden = !msg; };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (n) { return String(form.elements[n].value || '').trim(); };
      var email = v('email'), subject = v('subject'), body = v('body');
      if (!/.+@.+\..+/.test(email)) return say('Add the email address we should reply to.');
      if (!subject || !body) return say('Add a subject and say what happened.');
      say('');
      btn.disabled = true;
      var headers = { 'content-type': 'application/json' };
      try {
        var t = JSON.parse(localStorage.getItem('involet.auth.v1') || 'null');
        if (t && t.token) headers.authorization = 'Bearer ' + t.token;
      } catch (x) { /* no storage: send it as a visitor */ }
      fetch('/api/support', { method: 'POST', headers: headers, body: JSON.stringify({ email: email, subject: subject, body: body, topic: v('topic'), website: v('website') }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (out) { if (!r.ok) throw new Error(out.error || 'We couldn’t send that. Try again in a minute.'); return out; }); })
        .then(function (out) {
          done.querySelector('b').textContent = 'Sent. Your ticket is ' + (out.id || 'on its way');
          done.querySelector('span').textContent = 'A person will answer by email at ' + email + ', usually within a working day.';
          done.hidden = false;
          form.elements.subject.value = ''; form.elements.body.value = '';
        })
        .catch(function (x) { say(String((x && x.message) || x)); })
        .then(function () { btn.disabled = false; });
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

    var mock = stage.querySelector('.desk-mock');
    var boot = stage.querySelector('.demo-boot');
    /* The desk is 1440 wide, scaled to the stage. The stage is 40px shorter
       than 1440 by 834 would make it, and the desk inside is given the
       height that fills it, so it lays out to the window it is in (the dock
       stays on the bottom edge) rather than being cropped. */
    var fit = function () {
      var w = stage.clientWidth, s = w / 1440;
      if (!w) return;
      var h = Math.max(120, Math.round(w * 834 / 1440) - 40);
      stage.style.aspectRatio = 'auto';
      stage.style.height = h + 'px';
      var k = 'scale(' + s + ')', inner = (h / s) + 'px';
      [mock, boot, frame].forEach(function (el) {
        if (!el) return;
        el.style.transform = k;
        el.style.height = inner;
      });
    };
    fit();

    var load = function () {
      if (frame || small()) return;
      frame = document.createElement('iframe');
      frame.title = 'The Involets desk, live, with sample data';
      frame.src = '/app?demo';
      frame.setAttribute('loading', 'eager');
      frame.tabIndex = -1;
      /* The live desk shows the moment its start-up screen is on the page:
         that screen's first frame is what the stand-in already draws, so the
         swap is invisible, and the sequence then plays on into the desk. */
      var waited = 0;
      var check = setInterval(function () {
        waited += 50;
        var doc = null;
        try { doc = frame.contentDocument; } catch (e) { doc = null; }
        var ready = doc && doc.readyState !== 'loading' && doc.querySelector('#iv-boot.is-demo .card');
        if (!ready && waited < 12000) return;
        clearInterval(check);
        requestAnimationFrame(function () { requestAnimationFrame(function () { stage.classList.add('live'); }); });
        /* The button waits for the desk: over the start-up card it would
           cover the very thing being shown. */
        var settle = setInterval(function () {
          waited += 100;
          var gone = false;
          try { gone = !!frame.contentDocument.querySelector('#iv-boot.is-gone'); } catch (e) { gone = true; }
          if (!gone && waited < 20000) return;
          clearInterval(settle);
          stage.classList.add('ready');
        }, 100);
      }, 50);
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

  /* ---- the real App Store ----
     The store band's window becomes the app's own App Store (/app?store)
     when the band comes near, on a screen wide enough to use it. */
  var store = document.querySelector('[data-store]');
  if (store && !window.matchMedia('(max-width: 720px)').matches) {
    var openStore = function () {
      if (store.classList.contains('live')) return;
      var body = store.querySelector('.mw-body');
      if (!body) return;
      var f = document.createElement('iframe');
      f.title = 'The Involets App Store, live';
      f.src = '/app?store';
      body.appendChild(f);
      store.classList.add('live');
      // The store is laid out at 1040 wide and scaled to its column.
      var fitStore = function () { body.style.setProperty('--s', Math.min(1, body.clientWidth / 1040)); };
      fitStore();
      if ('ResizeObserver' in window) new ResizeObserver(fitStore).observe(body);
      else window.addEventListener('resize', fitStore);
    };
    if ('IntersectionObserver' in window) {
      // Its own name: every var in this file shares one scope, and a second
      // "io" once made this disconnect the reveal observer below.
      var storeIo = new IntersectionObserver(function (es) {
        if (es.some(function (e) { return e.isIntersecting; })) { storeIo.disconnect(); openStore(); }
      }, { rootMargin: '600px 0px' });
      storeIo.observe(store);
    } else {
      window.addEventListener('load', openStore);
    }
  }

  /* ---- the drawn desk comes alive ----
     Clocks tick from their starting second ([data-tick], "h:mm:ss" or with
     data-format="hm" "1h 24m" / "1:24"), money counts up the first time it is
     seen ([data-count]), bars grow when they scroll in ([data-reveal] gets
     .in), and two things cycle: an invoice that gets paid and apps that
     install themselves ([data-cycle]). With reduced motion everything is
     simply shown in its final state. */
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var ticks = [].slice.call(document.querySelectorAll('[data-tick]'));
  var t0 = Date.now();
  var paint = function () {
    var gone = Math.floor((Date.now() - t0) / 1000);
    ticks.forEach(function (el) {
      var s = (+el.getAttribute('data-tick') || 0) + (still ? 0 : gone);
      var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      var f = el.getAttribute('data-format');
      if (f === 'hm') el.textContent = /h/.test(el.textContent) ? h + 'h ' + pad(m) + 'm' : h + ':' + pad(m);
      else el.textContent = h + ':' + pad(m) + ':' + pad(sec);
    });
  };
  if (ticks.length) { paint(); if (!still) setInterval(paint, 1000); }

  var money = function (n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var countUp = function (el) {
    var to = +el.getAttribute('data-count');
    if (still) { el.textContent = money(to); return; }
    var start = performance.now(), dur = 1100;
    var step = function (now) {
      var p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = money(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  var seen = function (el) {
    if (el.hasAttribute('data-reveal')) el.classList.add('in');
    [].slice.call(el.querySelectorAll('[data-count]')).forEach(countUp);
    if (el.hasAttribute('data-count')) countUp(el);
  };
  var watched = [].slice.call(document.querySelectorAll('[data-reveal]')).filter(function (el) { return !el.closest('.tour-panel'); });
  if ('IntersectionObserver' in window && !still) {
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (x) { if (x.isIntersecting) { seen(x.target); io.unobserve(x.target); } });
    }, { threshold: 0.35 });
    watched.forEach(function (el) { io.observe(el); });
  } else watched.forEach(seen);

  /* ---- What is in it: the tour ----
     One feature at a time: clicking an item opens its window on the stage,
     in its colour, with its bars and figures playing again. While the tour
     is in view it moves on by itself each time the item's bar fills (a CSS
     animation, so hovering pauses it); out of view it waits. */
  var tour = document.querySelector('[data-tour]');
  if (tour) {
    var items = [].slice.call(tour.querySelectorAll('.tour-item'));
    var panels = [].slice.call(tour.querySelectorAll('.tour-panel'));
    var tourStage = tour.querySelector('.tour-stage');
    var current = 0;
    var replay = function (panel) {
      [].slice.call(panel.querySelectorAll('[data-reveal]')).forEach(function (el) {
        if (still) { el.classList.add('in'); return; }
        var hold = [].slice.call(el.querySelectorAll('*')).concat(el);
        hold.forEach(function (x) { x.style.transition = 'none'; });
        el.classList.remove('in');
        void el.offsetWidth;
        hold.forEach(function (x) { x.style.transition = ''; });
        requestAnimationFrame(function () { seen(el); });
      });
      if (still) return;
      // Figures outside a reveal count up too: money from $0.00, hours from 0:00.
      [].slice.call(panel.querySelectorAll('[data-count]')).forEach(function (el) { if (!el.closest('[data-reveal]')) countUp(el); });
      [].slice.call(panel.querySelectorAll('[data-hm]')).forEach(function (el) {
        var p = el.getAttribute('data-hm').split(':'), to = (+p[0]) * 60 + (+p[1]);
        var t0 = performance.now();
        var step = function (now) {
          var k = Math.min(1, (now - t0) / 900), m = Math.round(to * (1 - Math.pow(1 - k, 3)));
          el.textContent = Math.floor(m / 60) + ':' + pad(m % 60);
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };
    var show = function (i) {
      current = (i + items.length) % items.length;
      items.forEach(function (it, k) {
        it.classList.toggle('on', k === current);
        it.querySelector('.tour-tab').setAttribute('aria-selected', k === current ? 'true' : 'false');
        // Restart the bar: a fresh element starts its animation from the beginning.
        if (k === current) { var bar = it.querySelector('.tour-bar'); var fresh = bar.cloneNode(true); bar.parentNode.replaceChild(fresh, bar); }
      });
      panels.forEach(function (p, k) { p.classList.toggle('on', k === current); });
      tourStage.className = tourStage.className.replace(/\btint-\S+/, 'tint-' + items[current].getAttribute('data-tint'));
      replay(panels[current]);
    };
    items.forEach(function (it, k) {
      it.querySelector('.tour-tab').addEventListener('click', function () { show(k); });
    });
    tour.addEventListener('animationend', function (e) {
      if (e.animationName === 'tour-fill') show(current + 1);
    });
    if (!still && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (x) {
          if (x.intersectionRatio >= 0.5 && !tour.classList.contains('playing')) {
            tour.classList.add('playing');
            show(current);
          } else if (!x.isIntersecting) tour.classList.remove('playing');
        });
      }, { threshold: [0, 0.5] }).observe(tour);
    } else panels.forEach(function (p) { if (p.classList.contains('on')) replay(p); });
  }

  /* ---- Pricing: monthly or yearly on the Company card ---- */
  [].slice.call(document.querySelectorAll('[data-bill]')).forEach(function (card) {
    var plans = card.closest('.plans'); if (plans) plans.classList.add('armed');
    var price = card.querySelector('[data-bill-price]');
    var words = [].slice.call(card.querySelectorAll('[data-month]'));
    // The figure keeps the width of its widest value ($60), so the switch
    // beside it stays where it is when the price changes.
    var holdWidth = function () {
      var was = price.textContent, w = 0;
      price.style.minWidth = '';
      ['month', 'year'].forEach(function (k) { price.textContent = price.getAttribute('data-' + k); w = Math.max(w, price.getBoundingClientRect().width); });
      price.textContent = was;
      price.style.minWidth = Math.ceil(w) + 'px';
    };
    holdWidth();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(holdWidth);
    var btns = [].slice.call(card.querySelectorAll('[data-bill-to]'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var to = b.getAttribute('data-bill-to');
        btns.forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        price.classList.add('swap');
        setTimeout(function () {
          words.forEach(function (el) { el.textContent = el.getAttribute('data-' + to); });
          price.classList.remove('swap');
        }, still ? 0 : 180);
      });
    });
  });

  /* ---- Security: the authenticator code ----
     Each time the ring runs out, the code turns over to six new digits. */
  var totp = document.querySelector('[data-totp]');
  if (totp && !still) {
    var ring = totp.parentNode.querySelector('.run');
    if (ring) ring.addEventListener('animationiteration', function () {
      var d = String(Math.floor(Math.random() * 1e6)); while (d.length < 6) d = '0' + d;
      totp.style.opacity = '0';
      setTimeout(function () { totp.textContent = d.slice(0, 3) + ' ' + d.slice(3); totp.style.opacity = ''; }, 200);
    });
  }

  /* ---- How it works plays ----
     It waits for the visitor: nothing moves until most of the three steps
     are on screen. Then the clock runs up from 0:00:00 to its time and ticks
     on, the invoice lines count up from $0.00 with the total adding them,
     and the stamp comes down on Paid; the invoice and the stamp play again
     every 7s. Scrolled away, it goes back to its first frame, so coming back
     plays it from the start. */
  var flow = document.querySelector('[data-flow]');
  if (flow && !still && 'IntersectionObserver' in window) {
    var clock = flow.querySelector('[data-clock]');
    var amts = [].slice.call(flow.querySelectorAll('[data-amt]'));
    var sum = flow.querySelector('[data-sum]');
    var paidCard = flow.querySelector('.mini-paid');
    var hms = function (s) { return Math.floor(s / 3600) + ':' + pad(Math.floor((s % 3600) / 60)) + ':' + pad(s % 60); };
    var run = 0, timers = [];
    var flowLater = function (fn, ms) { var r = run; timers.push(setTimeout(function () { if (r === run) fn(); }, ms)); };
    var tween = function (dur, fn, done) {
      var r = run, start = performance.now();
      var step = function (now) {
        if (r !== run) return;
        var p = Math.min(1, (now - start) / dur);
        fn(1 - Math.pow(1 - p, 3));
        if (p < 1) requestAnimationFrame(step); else if (done) done();
      };
      requestAnimationFrame(step);
    };
    var vals = amts.map(function () { return 0; });
    var paintSum = function () { if (sum) sum.textContent = money(vals.reduce(function (a, b) { return a + b; }, 0)); };
    var zeroInvoice = function () {
      amts.forEach(function (el, i) { vals[i] = 0; el.textContent = money(0); });
      paintSum();
      if (paidCard) paidCard.classList.remove('stamped');
    };
    var invoice = function () {
      amts.forEach(function (el, i) {
        var to = +el.getAttribute('data-amt');
        flowLater(function () {
          tween(1000, function (e) { vals[i] = Math.round(to * e * 100) / 100; el.textContent = money(vals[i]); paintSum(); });
        }, i * 300);
      });
    };
    var stamp = function () { if (paidCard) paidCard.classList.add('stamped'); };
    var cycle = function () {
      zeroInvoice();
      flowLater(invoice, 400);
      flowLater(stamp, 2100);
      flowLater(cycle, 7000);
    };
    // First frame: zeros, a waiting stamp. Back to it whenever the steps leave.
    var reset = function () {
      run++;
      timers.forEach(clearTimeout); timers = [];
      if (clock) clock.textContent = hms(0);
      zeroInvoice();
    };
    var play = function () {
      reset();
      if (clock) {
        var to = +clock.getAttribute('data-clock');
        tween(1500, function (e) { clock.textContent = hms(Math.round(to * e)); }, function () {
          var at = to;
          var tick = function () { clock.textContent = hms(++at); flowLater(tick, 1000); };
          flowLater(tick, 1000);
        });
      }
      flowLater(invoice, 1100);
      flowLater(stamp, 2900);
      flowLater(cycle, 7000);
    };
    reset();
    flow.classList.add('armed');
    var playing = false;
    new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (x.intersectionRatio >= 0.6 && !playing) { playing = true; play(); }
        else if (!x.isIntersecting && playing) { playing = false; reset(); }
      });
    }, { threshold: [0, 0.6] }).observe(flow);
  }

  [].slice.call(document.querySelectorAll('[data-cycle]')).forEach(function (el) {
    if (still) { if (el.getAttribute('data-cycle') === 'paid') el.classList.add('on'); return; }
    var every = +el.getAttribute('data-every') || 3000;
    if (el.getAttribute('data-cycle') === 'paid') {
      setInterval(function () { el.classList.toggle('on'); }, every);
      return;
    }
    /* install: one app at a time goes Get, then busy, then Open; when every
       one is open they all go back and it starts again. */
    var apps = [].slice.call(el.children), i = 0;
    setInterval(function () {
      if (i >= apps.length) { apps.forEach(function (a) { a.classList.remove('busy', 'done'); }); i = 0; return; }
      var a = apps[i];
      a.classList.add('busy');
      setTimeout(function () { a.classList.remove('busy'); a.classList.add('done'); }, 900);
      i += 1;
    }, every);
  });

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
