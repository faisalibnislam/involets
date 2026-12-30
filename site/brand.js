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

  /* ---- the logo players ---- */
  if (!window.IVLogoMotion) return;
  all('[data-player]').forEach(function (p) {
    var toggle = one('[data-lm-toggle]', p), replay = one('[data-lm-replay]', p), time = one('[data-lm-time]', p), scrub = one('.scrub', p), range = one('input', scrub);
    var icons = { play: one('[data-i="play"]', toggle), pause: one('[data-i="pause"]', toggle) }, word = one('span', toggle);
    var show = function (m) {
      var on = m.playing();
      icons.play.toggleAttribute('hidden', on); icons.pause.toggleAttribute('hidden', !on);
      word.textContent = on ? 'Pause' : 'Play';
      time.textContent = (m.time() / 1000).toFixed(1) + ' s';
      range.value = m.time();
      range.setAttribute('aria-valuetext', (m.time() / 1000).toFixed(1) + ' seconds');
    };
    var parts = all('[data-logo-motion]', p).map(function (svg, i) { return window.IVLogoMotion.mount(svg, i === 0 ? show : null); });
    var each = function (what, arg) { parts.forEach(function (m) { m[what](arg); }); };
    toggle.addEventListener('click', function () { each(parts[0].playing() ? 'pause' : 'play'); });
    replay.addEventListener('click', function () { each('replay'); });
    range.addEventListener('input', function () { each('seek', +range.value); });
    one('.bk-controls', p).hidden = false; scrub.hidden = false;
  });

  /* The hero's logo, once, on a plain visit (site/brand.mjs, ARM). */
  var hero = document.getElementById('top');
  if (hero.hasAttribute('data-armed') && !still.matches) {
    var m = window.IVLogoMotion.mount(one('[data-logo-motion]', hero));
    m.seek(0); hero.removeAttribute('data-armed');
    setTimeout(m.play, 120);
  }
}());
