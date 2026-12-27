/* pointer.js — the scene answers the pointer, and the answer changes with height.

   4,300 m and below, the ground is dry: dust lifts and settles behind the pointer.
   From 4,300 to 5,900 m there is water on the ledge: rings spread from it.
   Above 5,900 m it is snow: a boot print is left behind and slowly fills in.

   It is one canvas, one preallocated pool and one frame loop that only runs while
   something is still moving. A mouse spawns on the way past; a finger spawns only
   while it is down on the scene, and stops the moment the page starts scrolling,
   so a vertical drag is always a scroll. Nothing here calls preventDefault and
   every listener is passive: scrolling, pinch zoom and the pond's own drag keep
   working exactly as they did.

   Off under prefers-reduced-motion, off on the entry screen, off while the
   document is hidden. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;

  var cv = document.createElement('canvas');
  cv.className = 'trail';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  if (window.CursorLayer) window.CursorLayer.register(cv);
  var ctx = cv.getContext('2d', { alpha: true });

  var W = 0, H = 0, dpr = 1;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  addEventListener('resize', size);

  /* ── the pool: fixed size, reused, never grown ───────────────────────── */
  var MAX = 44;
  var p = [];
  for (var i = 0; i < MAX; i++) {
    p.push({ live: false, x: 0, y: 0, r: 0, life: 0, ttl: 1, rot: 0, drift: 0, kind: 0 });
  }
  var cursor = 0;
  function take() {
    for (var n = 0; n < MAX; n++) {
      var q = p[cursor];
      cursor = (cursor + 1) % MAX;
      if (!q.live) return q;
    }
    var q2 = p[cursor];
    cursor = (cursor + 1) % MAX;
    return q2;
  }

  var KIND_DUST = 0, KIND_RING = 1, KIND_BOOT = 2;
  var accent = { 0: '236,206,168', 1: '206,232,246', 2: '242,245,242' };

  /* ── where we are: the climb reports its altitude, inner pages declare a band */
  var alt = 0;
  document.addEventListener('altitude:band', function (e) {
    if (e.detail && typeof e.detail.alt === 'number') alt = e.detail.alt;
  });
  var bandEl = document.querySelector('[data-page-band]');
  var BAND_ALT = { base: 0, forest: 1400, meadow: 2900, rock: 4700, glacier: 6100, summit: 7000 };
  if (bandEl) alt = BAND_ALT[bandEl.getAttribute('data-page-band')] || 0;

  function kind() {
    /* ask the climb where it is, rather than trusting an event that may have
       fired before this file was parsed */
    if (window.AltState && typeof window.AltState.alt === 'function') {
      var a = window.AltState.alt();
      if (typeof a === 'number' && a > 0) alt = a;
    }
    if (alt >= 5900) return KIND_BOOT;
    if (alt >= 4300) return KIND_RING;
    return KIND_DUST;
  }

  /* ── spawning ────────────────────────────────────────────────────────── */
  var lastX = -1e9, lastY = -1e9;
  var coarse = matchMedia('(pointer: coarse)').matches;
  var finger = 1;                 /* a fingertip is not a 1 px cursor */

  function blocked(target) {
    return !!(target && target.closest &&
      target.closest('a, button, input, textarea, select, .cab, .ridge, .pond__frame, .easel__frame, .lightbox, .pnav, .floatnav, .senses, .crs__track'));
  }

  function spawn(x, y, force) {
    var dx = x - lastX, dy = y - lastY;
    var step = coarse ? 26 : 16;
    if (!force && dx * dx + dy * dy < step * step) return;
    lastX = x; lastY = y;

    var k = kind();
    var q = take();
    q.live = true;
    q.kind = k;
    q.x = x; q.y = y;
    q.life = 1;

    if (k === KIND_DUST) {
      q.r = (2 + Math.random() * 5) * finger;
      q.ttl = 34 + Math.random() * 22;          /* frames, ~0.6 to 0.9 s at 60 */
      q.drift = (Math.random() - .5) * .5;
      q.rot = 0;
    } else if (k === KIND_RING) {
      q.r = 3 * finger;
      q.ttl = 46;
      q.drift = 0;
      q.rot = 0;
    } else {
      /* a boot print alternates left and right of the line of travel */
      q.r = 7 * finger;
      q.ttl = 190;                              /* snow keeps a print for ~3 s */
      q.drift = 0;
      q.rot = Math.atan2(dy, dx) + Math.PI / 2;
    }
    if (!loop) start();
  }

  /* ── input: mouse, pen, and a finger only while it is down ───────────── */
  var touching = false, scrolling = false;

  addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') {
      if (!touching || scrolling) return;
      spawn(e.clientX, e.clientY, false);
      return;
    }
    if (blocked(e.target)) return;
    spawn(e.clientX, e.clientY, false);
  }, { passive: true });

  addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') { if (!blocked(e.target)) spawn(e.clientX, e.clientY, true); return; }
    if (blocked(e.target)) return;             /* the pond, the easel and the game keep their drag */
    touching = true;
    scrolling = false;
    finger = 1.35;
    lastX = e.clientX; lastY = e.clientY;
    spawn(e.clientX, e.clientY, true);
  }, { passive: true });

  function endTouch() { touching = false; scrolling = false; }
  addEventListener('pointerup', endTouch, { passive: true });
  addEventListener('pointercancel', endTouch, { passive: true });
  /* the page moving under a finger means the gesture is a scroll, not a mark */
  addEventListener('scroll', function () {
    if (touching) { scrolling = true; }
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (!touching || !e.touches || e.touches.length > 1) return;
    /* a mostly vertical drag is the browser's scroll: stop marking at once */
    var t = e.touches[0];
    if (Math.abs(t.clientY - lastY) > Math.abs(t.clientX - lastX) * 1.4) scrolling = true;
  }, { passive: true });

  /* ── drawing ─────────────────────────────────────────────────────────── */
  var loop = 0, live = 0;

  function start() {
    if (loop) return;
    loop = requestAnimationFrame(frame);
  }

  function frame() {
    loop = 0;
    ctx.clearRect(0, 0, W, H);
    live = 0;
    for (var i = 0; i < MAX; i++) {
      var q = p[i];
      if (!q.live) continue;
      live++;
      q.life -= 1 / q.ttl;
      if (q.life <= 0) { q.live = false; continue; }

      var col = accent[q.kind];
      if (q.kind === KIND_DUST) {
        var a = q.life * q.life * .5;
        q.y -= .35; q.x += q.drift;
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
        ctx.arc(q.x, q.y, q.r * (1.25 - q.life * .35), 0, 6.2832);
        ctx.fill();
      } else if (q.kind === KIND_RING) {
        var grow = (1 - q.life) * 26 * finger;
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(' + col + ',' + (q.life * .42).toFixed(3) + ')';
        ctx.lineWidth = 1 + q.life * 1.2;
        ctx.arc(q.x, q.y, q.r + grow, 0, 6.2832);
        ctx.stroke();
      } else {
        var a2 = Math.min(1, q.life * 2.2) * .5;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.rot);
        ctx.fillStyle = 'rgba(' + col + ',' + a2.toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(0, 0, q.r * .62, q.r * 1.15, 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }
    if (live) loop = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, W, H);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && loop) { cancelAnimationFrame(loop); loop = 0; }
  });

  reduce.addEventListener && reduce.addEventListener('change', function () {
    if (reduce.matches) { if (loop) cancelAnimationFrame(loop); loop = 0; ctx.clearRect(0, 0, W, H); cv.style.display = 'none'; }
    else cv.style.display = '';
  });

  if (window.AltDev && window.AltDev.debug) {
    window.__pointer = {
      state: function () { return { alt: alt, kind: kind(), live: live, touching: touching, scrolling: scrolling, loop: !!loop }; },
      spawn: spawn
    };
  }
})();
