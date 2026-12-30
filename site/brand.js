/* /brand only: the section list, the copy buttons and the logo players. The
   page reads in full without it. */
(function () {
  'use strict';
  var all = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var one = function (s, el) { return (el || document).querySelector(s); };
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- which section is in view ----
     The last one whose heading has passed under the sticky bars. Scrolling
     only marks the list; the address changes when somebody follows a link,
     so Back returns to where they jumped from. */
  var links = all('[data-bk-to]'), label = one('[data-bk-current]'), current = '';
  var heads = all('.bk-panel h2[id]');
  function spy() {
    var line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 40 || 120;
    var now = heads[0];
    heads.forEach(function (h) { if (h.getBoundingClientRect().top <= line) now = h; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) now = heads[heads.length - 1];
    if (now.id === current) return;
    current = now.id;
    label.textContent = now.textContent;
    links.forEach(function (a) {
      if (a.getAttribute('data-bk-to') === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  var due = false;
  function soon() { if (!due) { due = true; requestAnimationFrame(function () { due = false; spy(); }); } }
  window.addEventListener('scroll', soon, { passive: true });
  window.addEventListener('resize', soon);
  spy();

  /* The pictures of the product are sized by site.js once the page is laid
     out, which moves everything under them. A link straight to a section is
     put back on it when that has settled, unless the reader has moved. */
  var moved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (t) { window.addEventListener(t, function () { moved = true; }, { passive: true, once: true }); });
  window.addEventListener('load', function () {
    var h = location.hash && document.getElementById(location.hash.slice(1));
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (h && !moved && (!nav || nav.type === 'navigate')) h.scrollIntoView({ behavior: 'instant' });
  });

  /* ---- following a link ---- They are ordinary anchors and work without
     this. It does the jump itself because the browser's own focuses the
     heading while the page is still scrolling, and one time in four Chrome
     then stops with it in the middle of the window. Here the address
     changes, the page scrolls, and the heading takes the keyboard only once
     the scroll has stopped. */
  var going = null, late = 0;
  function arrive() {
    clearTimeout(late);
    if (going) { var to = going; going = null; to.focus({ preventScroll: true }); }
  }
  window.addEventListener('scrollend', arrive);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-bk-to], .bk-up, .bk-end a[href="#top"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var hash = a.getAttribute('href'), to = document.getElementById(hash.slice(1)), d = a.closest('details');
    if (!to) return;
    e.preventDefault();
    if (d) d.open = false;
    if (location.hash !== hash) history.pushState(null, '', hash);
    going = to;
    clearTimeout(late);
    late = setTimeout(arrive, 1500);   /* no scrollend: an older browser, or already there */
    if (hash === '#top') window.scrollTo({ top: 0 }); else to.scrollIntoView();
  });

  /* ---- copying ---- */
  var say = one('[data-bk-say]');
  function put(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
      var done = document.execCommand('copy'); t.remove();
      if (done) ok(); else no(new Error('copy'));
    });
  }
  function tell(text) { say.textContent = ''; setTimeout(function () { say.textContent = text; }, 30); }
  function flash(el, word) {
    clearTimeout(el.bkTimer);
    var s = one('span', el);
    if (s && el.bkWord === undefined) { el.bkWord = s.textContent; el.style.minWidth = el.offsetWidth + 'px'; }
    if (s) s.textContent = word;
    el.classList.add('done');
    el.bkTimer = setTimeout(function () { el.classList.remove('done'); if (s) { s.textContent = el.bkWord; el.bkWord = undefined; el.style.minWidth = ''; } }, 1400);
  }
  all('[data-copy]').forEach(function (b) {
    var v = b.getAttribute('data-copy');
    b.setAttribute('aria-label', 'Copy ' + v);
    b.addEventListener('click', function () {
      put(v).then(function () { flash(b, 'Copied'); tell('Copied ' + v); }, function () { flash(b, 'Couldn’t copy'); tell('Couldn’t copy. Select the value instead.'); });
    });
  });
  all('[data-copy-link]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      put(location.origin + location.pathname + a.getAttribute('href')).then(function () { flash(a); tell('Link copied'); }, function () { location.hash = a.getAttribute('href'); });
    });
  });

  /* ---- everything that moves, moving ----
     Each one loops while it is on screen, and has a button that stops it.
     Once somebody has stopped one, or moved its slider, it stays stopped.
     With reduced motion nothing starts until it is asked to. */
  function auto(el, m, button) {
    var wanted = !still.matches, seen = false;
    var run = function () { if (wanted && seen) { if (!m.playing()) m.play(); } else if (m.playing()) { m.pause(); if (wanted && m.seek) m.seek(m.duration); } };   /* out of sight, a logo waits finished */
    if ('IntersectionObserver' in window) new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; run(); }, { threshold: .25 }).observe(el);
    else { seen = true; run(); }
    button.addEventListener('click', function () { wanted = !m.playing(); seen = true; run(); });
    return { stop: function () { wanted = false; }, go: function () { wanted = true; seen = true; } };
  }
  function face(button) {
    var play = one('[data-i="play"]', button), pause = one('[data-i="pause"]', button), word = one('span', button);
    return function (on) {
      play.toggleAttribute('hidden', on); pause.toggleAttribute('hidden', !on);
      word.textContent = on ? 'Pause' : 'Play';
    };
  }

  /* the product's own motion, and the three timings: a dot sent across and
     back at each speed. The loops are CSS, started by .run. */
  var live = one('.bk-live'), dots = one('.bk-moves'), dotsButton = one('[data-dots-toggle]');
  if (!still.matches && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (l) { live.classList.toggle('near', l[l.length - 1].isIntersecting); live.classList.toggle('run', live.classList.contains('near') && !live.bkHeld); }).observe(live);
  }
  var dotsTimer = 0, dotsFace = face(dotsButton);
  dotsButton.hidden = false;
  auto(dots, {
    playing: function () { return !!dotsTimer; },
    play: function () { live.bkHeld = false; if (live.classList.contains('near')) live.classList.add('run'); dotsTimer = setInterval(function () { dots.classList.toggle('across'); }, 1100); dotsFace(true); },
    pause: function () { clearInterval(dotsTimer); dotsTimer = 0; dotsFace(false); },
  }, dotsButton);
  dotsButton.addEventListener('click', function () { live.bkHeld = !dotsTimer; if (live.bkHeld) live.classList.remove('run'); });

  if (!window.IVLogoMotion) return;
  all('[data-player]').forEach(function (p) {
    var toggle = one('[data-lm-toggle]', p), replay = one('[data-lm-replay]', p), time = one('[data-lm-time]', p), scrub = one('.scrub', p), range = one('input', scrub);
    var look = face(toggle), was = null;
    /* the first drawing keeps the time and the smaller ones copy it */
    var svgs = all('[data-logo-motion]', p), rest = svgs.slice(1).map(function (svg) { return window.IVLogoMotion.mount(svg); });
    var m = window.IVLogoMotion.mount(svgs[0], function (m) {
      if (m.playing() !== was) { was = m.playing(); look(was); }
      rest.forEach(function (r, i) { r.seek(m.time()); svgs[i + 1].style.opacity = svgs[0].style.opacity; });
      var now = (m.time() / 1000).toFixed(1);
      time.textContent = now + ' s';
      range.value = m.time();
      range.setAttribute('aria-valuetext', now + ' seconds');
    });
    m.loop(p.getAttribute('data-player') === 'short' ? 1400 : 1900);
    var a = auto(one('.bk-screen', p), m, toggle);
    replay.addEventListener('click', function () { a.go(); m.replay(); });
    range.addEventListener('input', function () { a.stop(); m.seek(+range.value); });
    one('.bk-controls', p).hidden = false; scrub.hidden = false;
  });

  /* THE OPENING. The desk powers on (the blurred wallpaper sharpens as the
     bar fills, the product's ten steps at the product's pace), the logo draws
     itself, the dock's apps take turns in the window, and it starts again.
     Choosing an app ends the cycle there: the desk is the reader's then. The
     button stops it on the finished desk. */
  var hero = document.getElementById('top'), heroButton = one('[data-hero-toggle]'), heroFace = face(heroButton);
  var apps = all('[data-open]', hero), at = 0, on = false, clock = 0, shown = 0;
  var steps = JSON.parse(hero.getAttribute('data-steps')), fill = one('.bs-power .bar i', hero), line = one('.bs-power .say span', hero);
  var h = window.IVLogoMotion.mount(one('[data-logo-motion]', hero));
  function open(i, quiet) {
    at = i;
    apps.forEach(function (b, n) { b.setAttribute('aria-pressed', String(n === i)); });
    all('[data-win]', hero).forEach(function (w) {
      var me = w.getAttribute('data-win') === apps[i].getAttribute('data-open');
      w.hidden = !me; w.classList.toggle('fresh', me && !quiet && !still.matches);
    });
  }
  function next(ms, f) { clearTimeout(clock); clock = setTimeout(f, ms); }
  function step(n) {
    line.textContent = n < steps.length ? steps[n] + '\u2026' : 'Ready';
    fill.style.width = (n / steps.length * 100) + '%';
    hero.style.setProperty('--left', (1 - n / steps.length).toFixed(3));
    if (n < steps.length) next(320, function () { step(n + 1); }); else next(520, desk);
  }
  function power() {
    line.textContent = 'Powering on'; fill.style.width = '0'; hero.style.setProperty('--left', '1');
    hero.classList.add('booting'); hero.removeAttribute('data-armed');
    next(700, function () { step(0); });
  }
  function desk() {
    h.seek(0); hero.classList.remove('booting'); shown = 0;
    next(260, function () { h.play(); next(3400, turn); });
  }
  function turn() {
    shown += 1;
    if (shown > 4) { open((at + 1) % apps.length, true); power(); return; }
    open((at + 1) % apps.length); next(3200, turn);
  }
  function rest() { clearTimeout(clock); on = false; hero.classList.remove('booting'); hero.removeAttribute('data-armed'); h.seek(h.duration); heroFace(false); }
  heroButton.hidden = false;
  var a = auto(hero, { playing: function () { return on; }, play: function () { on = true; heroFace(true); power(); }, pause: rest }, heroButton);
  apps.forEach(function (b, i) { b.addEventListener('click', function () { a.stop(); rest(); open(i); }); });
}());
