/* cinema.js — the painted mountain.
   One tall section holds a sticky stage. The scroll position through that
   section indexes a single ordered sequence of painted frames, so scrolling
   drives the world forwards and backwards with no timeline and no player.

   Loading is range-gated: only the frames around the current position are
   fetched, the decoded window is capped, and anything outside it is dropped,
   so a scrub through the whole film never keeps more than a few dozen
   bitmaps in memory. If the exact frame has not arrived yet the nearest one
   that has is drawn instead, so the stage never flashes black. */
(function () {
  var sec = document.getElementById('cine');
  if (!sec) return;
  var canvas = document.getElementById('cine-canvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var lines = [].slice.call(sec.querySelectorAll('.cine__line'));
  var countEl = document.getElementById('cine-count');
  var fillEl = document.getElementById('cine-fill');

  var N = parseInt(sec.getAttribute('data-frames'), 10) || 107;
  var HOLD = parseInt(sec.getAttribute('data-hold'), 10) || 12;
  var DIS = parseInt(sec.getAttribute('data-dissolve'), 10) || 7;
  var CYCLE = HOLD + DIS;
  var BEATS = lines.length || 6;

  /* two painted sets of the same climb: the night set the site is built on,
     and the day set the light theme reads instead. Same frame count, same
     indices, so the scroll drives either one without knowing which. */
  var BASE_DARK = '/assets/cinema/';
  var BASE_LIGHT = '/assets/cinema-day/';
  function isLight() { return document.documentElement.classList.contains('light'); }
  var BASE = isLight() ? BASE_LIGHT : BASE_DARK;
  var WINDOW = 9;      /* frames loaded either side of where you are */
  var KEEP = 26;       /* decoded frames kept in memory */

  var rm = matchMedia('(prefers-reduced-motion: reduce)');

  var tier = '';
  var cache = Object.create(null);
  var loading = Object.create(null);
  var target = 0;      /* frame index the scroll position asks for */
  var drawn = -1;      /* frame index currently on the canvas */
  var beat = -1;
  var live = false;
  var raf = 0;
  var running = false;
  var near = false;
  var inCinema = false;

  function pad3(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function framePath(i) { return BASE + tier + '/f' + pad3(i) + '.webp'; }

  function pickTier() {
    var c = navigator.connection || {};
    if (c.saveData) return 'small';
    if (innerHeight > innerWidth * 1.12) return 'tall';
    if (innerWidth < 900) return 'small';
    return 'wide';
  }

  function load(i) {
    if (i < 0 || i >= N || cache[i] || loading[i]) return;
    loading[i] = true;
    var img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      delete loading[i];
      cache[i] = img;
      if (i === target) { drawn = -1; paint(); }
    };
    img.onerror = function () { delete loading[i]; };
    img.src = framePath(i);
  }

  function evict(centre) {
    var keys = Object.keys(cache);
    if (keys.length <= KEEP) return;
    keys.sort(function (a, b) { return Math.abs(a - centre) - Math.abs(b - centre); });
    for (var k = keys.length - 1; k >= KEEP; k--) delete cache[keys[k]];
  }

  function nearest(i) {
    var best = null, bestD = Infinity;
    for (var k in cache) {
      var d = Math.abs(+k - i);
      if (d < bestD) { bestD = d; best = cache[k]; }
    }
    return best;
  }

  function fillWindow(centre) {
    for (var d = 0; d <= WINDOW; d++) {
      load(centre + d);
      if (d) load(centre - d);
    }
    evict(centre);
  }

  function size() {
    var r = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width * dpr));
    var h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      drawn = -1;
    }
  }

  function paint() {
    if (!live) return;
    size();
    var img = cache[target] || nearest(target);
    if (!img || !img.naturalWidth) return;
    var cw = canvas.width, ch = canvas.height;
    var iw = img.naturalWidth, ih = img.naturalHeight;
    var s = Math.max(cw / iw, ch / ih);
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    drawn = target;
  }

  function progress() {
    var r = sec.getBoundingClientRect();
    var span = r.height - innerHeight;
    if (span <= 0) return r.top < 0 ? 1 : 0;
    var p = -r.top / span;
    return p < 0 ? 0 : p > 1 ? 1 : p;
  }

  function update() {
    var p = progress();
    var i = Math.round(p * (N - 1));
    if (fillEl) fillEl.style.width = (p * 100).toFixed(2) + '%';
    if (i !== target) {
      target = i;
      fillWindow(target);
    }
    /* the caption changes mid dissolve, where the next world is already coming through */
    var b = Math.min(BEATS - 1, Math.floor((target + Math.round(DIS / 2)) / CYCLE));
    if (b !== beat) {
      beat = b;
      for (var k = 0; k < lines.length; k++) {
        lines[k].classList.toggle('is-on', k === b);
      }
      if (countEl) countEl.textContent = two(b + 1) + ' / ' + two(BEATS);
    }
    if (drawn !== target) paint();
    /* the altimeter belongs to the climb, not to this painted world */
    var r = sec.getBoundingClientRect();
    var inView = r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4;
    if (inView !== inCinema) { inCinema = inView; document.body.classList.toggle('in-cinema', inCinema); }
  }

  function onScroll() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; update(); });
  }

  function start() {
    if (running) return;
    running = true;
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize, { passive: true });
  }
  function stop() {
    if (!running) return;
    running = false;
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', onResize);
  }

  var rt = 0;
  function onResize() {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var t = pickTier();
      if (t !== tier) { tier = t; cache = Object.create(null); loading = Object.create(null); drawn = -1; }
      size();
      update();
    }, 180);
  }

  function enable() {
    if (live || rm.matches) return;
    tier = pickTier();
    live = true;
    sec.classList.add('is-live');
    fillWindow(0);
    update();
    start();
  }

  /* only while the section is anywhere near the viewport */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        near = entries[k].isIntersecting;
        if (near) {
          if (!rm.matches) { enable(); start(); update(); }
          /* the altimeter reads the climb, not this painted world */
          document.body.classList.add('in-cinema');
        } else {
          stop();
          document.body.classList.remove('in-cinema');
        }
      }
    }, { rootMargin: '120% 0px' });
    io.observe(sec);
  } else {
    enable();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (live) { start(); update(); }
  });

  /* reduced motion: no scrub at all, the CSS shows one still and the six lines */
  function syncMotion() {
    if (rm.matches) {
      stop();
      sec.classList.remove('is-live');
      live = false;
    } else if (!live && near) {
      enable();
    }
  }
  if (rm.addEventListener) rm.addEventListener('change', syncMotion);
  syncMotion();

  /* the theme can flip under a live stage: swap the set and reload the window
     at the same frame, so the world changes without the scroll moving */
  function followTheme() {
    var want = isLight() ? BASE_LIGHT : BASE_DARK;
    if (want === BASE) return;
    BASE = want;
    cache = Object.create(null);
    loading = Object.create(null);
    drawn = -1;
    if (live) { fillWindow(target); paint(); }
  }
  if ('MutationObserver' in window) {
    new MutationObserver(followTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  }

  /* the entry screen takes over the page at first; measure again once it leaves */
  document.addEventListener('altitude:entered', function () { if (live) { size(); update(); } });

  if (window.AltDev && window.AltDev.debug) {
    window.__cinema = {
      state: function () {
        return { target: target, drawn: drawn, beat: beat, tier: tier, cached: Object.keys(cache).length, loading: Object.keys(loading).length };
      },
      go: function (i) { target = i; fillWindow(i); paint(); }
    };
  }
})();
