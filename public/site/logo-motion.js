/* Plays the reveals drawn by site/logo-motion.mjs. Every frame is worked out
   from one number, the time, so it can be played, paused, scrubbed and run
   again, and any moment can be asked for by itself. loop(ms) makes it repeat,
   resting that long on the finished logo and fading out before it starts
   over. Nothing starts on its own, and at the end everything it added is taken off: the logo at rest is
   the artwork, not a last frame. */
(function () {
  'use strict';

  /* cubic-bezier(a, b, c, d) as a function of time */
  function bezier(p) {
    var at = function (a, b, t) { var u = 1 - t; return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t; };
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 22; i += 1) { if (at(p[0], p[2], t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return at(p[1], p[3], t);
    };
  }

  function mount(svg, onChange) {
    if (svg.ivMotion) { if (onChange) svg.ivMotion.listen(onChange); return svg.ivMotion; }
    var spec = JSON.parse(svg.getAttribute('data-logo-motion'));
    var rings = [].map.call(svg.querySelectorAll('[data-ring]'), function (g, i) {
      var id = g.getAttribute('data-ring'), k = spec.rings[i];
      return { g: g, id: id, hand: svg.querySelector('#' + id + ' circle'), k: k, ease: bezier(k.ease) };
    });
    var letters = [].map.call(svg.querySelectorAll('[data-letter]'), function (g, i) {
      var k = spec.letters[i];
      return { g: g, k: k, ease: bezier(k.ease) };
    });
    var time = spec.duration, playing = false, frame = 0, last = 0, heard = [], hold = 0, rested = 0;
    var FADE = 260;

    var part = function (k) { return Math.max(0, Math.min(1, (time - k.at) / k.len)); };
    function draw() {
      rings.forEach(function (r) {
        var p = part(r.k);
        if (p >= 1) { r.g.removeAttribute('mask'); return; }
        r.hand.setAttribute('stroke-dasharray', (r.ease(p) * r.k.sweep).toFixed(3) + ' 1000');
        r.g.setAttribute('mask', 'url(#' + r.id + ')');
      });
      letters.forEach(function (l) {
        var p = part(l.k);
        if (p >= 1) { l.g.removeAttribute('opacity'); l.g.removeAttribute('transform'); return; }
        var e = l.ease(p);
        l.g.setAttribute('opacity', e.toFixed(4));
        l.g.setAttribute('transform', 'translate(0 ' + ((1 - e) * l.k.rise).toFixed(3) + ')');
      });
      var left = hold - rested;
      svg.style.opacity = rested && left < FADE ? Math.max(0, left / FADE).toFixed(3) : '';
      heard.forEach(function (f) { f(api); });
    }
    function step(now) {
      if (!playing) return;
      /* a tab that slept resumes where it was rather than jumping to the end */
      var gone = Math.max(0, Math.min(64, now - last));
      last = now;
      if (time < spec.duration) time = Math.min(spec.duration, time + gone);
      else rested += gone;
      if (hold && rested >= hold) { time = 0; rested = 0; }
      if (time >= spec.duration && !hold) playing = false; else frame = requestAnimationFrame(step);
      draw();
    }
    var api = {
      duration: spec.duration,
      time: function () { return time; },
      playing: function () { return playing; },
      listen: function (f) { heard.push(f); },
      loop: function (ms) { hold = ms; },
      resting: function () { return rested; },
      play: function () {
        if (playing) return;
        rested = 0;
        if (time >= spec.duration) time = 0;
        playing = true; last = performance.now(); draw();
        frame = requestAnimationFrame(step);
      },
      pause: function () { playing = false; rested = 0; cancelAnimationFrame(frame); draw(); },
      replay: function () { cancelAnimationFrame(frame); playing = false; rested = 0; time = 0; api.play(); },
      seek: function (ms) { cancelAnimationFrame(frame); playing = false; rested = 0; time = Math.max(0, Math.min(spec.duration, ms)); draw(); },
    };
    if (onChange) heard.push(onChange);
    svg.ivMotion = api;
    return api;
  }

  window.IVLogoMotion = { mount: mount };
}());
