/* book.js — the sketchbook.
   The leaf that turns is a real curved surface: a chain of nested strips whose
   tangent sweeps through an arc, so the paper bends instead of pivoting like a
   flat door. A brass loupe reads the detail under the pointer.

   Nothing here is required to read the section: without JS the first spread is
   painted from the markup, and the captions are plain text. */
(function () {
  var sec = document.getElementById('book');
  if (!sec) return;
  var dataEl = document.getElementById('book-plates');
  var stage = document.getElementById('book-stage');
  var book = document.getElementById('book-book');
  if (!dataEl || !stage || !book) return;

  var PLATES;
  try { PLATES = JSON.parse(dataEl.textContent); } catch (e) { return; }
  if (!PLATES || !PLATES.length) return;

  var capEl = document.getElementById('book-cap');
  var numEl = document.getElementById('book-num');
  var prevBtn = document.getElementById('book-prev');
  var nextBtn = document.getElementById('book-next');
  var loupe = document.getElementById('book-loupe');
  var lens = loupe ? loupe.querySelector('.loupe__lens') : null;

  var rm = matchMedia('(prefers-reduced-motion: reduce)');
  var N = 16;                 /* strips in the chain */
  var BETA = 1.10;            /* peak curl, radians */
  var LIGHT = 0.45;           /* where the light sits across the arc, radians */
  var DUR = 900;              /* a full turn, ms */

  var perView = 2;
  var index = 0;              /* spread index on desktop, page index on a phone */
  var turning = null;
  var cache = {};

  function spreads() { return perView === 2 ? Math.ceil(PLATES.length / 2) : PLATES.length; }
  function pageAt(s, side) {
    if (perView === 1) return PLATES[s] || null;
    return PLATES[s * 2 + (side === 'r' ? 1 : 0)] || null;
  }

  function preload(src) {
    if (!src || cache[src]) return;
    var im = new Image();
    im.decoding = 'async';
    im.src = src;
    cache[src] = im;
  }

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  /* a page is cream paper with the plate printed inside a margin; the leaf's
     faces are composed from the same numbers so the turn never shifts */
  function pageLayout(plate, pw, ph) {
    /* no half cutouts: the plate box takes the board's own shape and is fitted
       whole inside the page less its margin, so nothing is cropped and the edge
       of the board is the edge of the box. The page keeps the same shape on
       every spread, so the book never changes shape as it is turned. */
    var M = Math.round(Math.max(22, Math.min(34, pw * 0.055)));
    var availW = Math.max(40, pw - M * 2), availH = Math.max(40, ph - M * 2);
    var iw = plate.w || 1600, ih = plate.h || 1200;
    var s = Math.min(availW / iw, availH / ih);
    var bw = iw * s, bh = ih * s;
    return { M: M, x: (pw - bw) / 2, y: (ph - bh) / 2, boxW: bw, boxH: bh, dw: bw, dh: bh };
  }

  function half(side, plate) {
    var d = el('div', 'half half--' + side);
    if (plate) {
      var pw = book.clientWidth / (perView === 2 ? 2 : 1), ph = book.clientHeight;
      var L = pageLayout(plate, pw, ph);
      var box = el('div', 'half__box');
      box.style.left = L.x + 'px'; box.style.top = L.y + 'px';
      box.style.width = L.boxW + 'px'; box.style.height = L.boxH + 'px';
      box.style.backgroundImage = 'url(' + plate.src + ')';
      d.appendChild(box);
      d.setAttribute('role', 'img');
      d.setAttribute('aria-label', plate.alt || '');
    }
    return d;
  }

  /* ── paint the spread ─────────────────────────────────────── */
  function paint() {
    Array.prototype.slice.call(stage.querySelectorAll('.half,.curl,.turnshade')).forEach(function (n) { n.remove(); });
    var l = pageAt(index, 'l'), r = pageAt(index, 'r');
    if (perView === 2) {
      stage.appendChild(half('l', l));
      stage.appendChild(half('r', r));
    } else {
      stage.appendChild(half('solo', r || l));
    }
    if (capEl) capEl.textContent = (PLATES[perView === 2 ? index * 2 : index] || {}).cap || '';
    if (numEl) numEl.textContent = two(index + 1) + ' / ' + two(spreads());
    if (prevBtn) prevBtn.disabled = index <= 0;
    if (nextBtn) nextBtn.disabled = index >= spreads() - 1;
    preload((pageAt(index, 'l') || {}).src);
    preload((pageAt(index, 'r') || {}).src);
    preload((pageAt(Math.min(spreads() - 1, index + 1), 'l') || {}).src);
    preload((pageAt(Math.min(spreads() - 1, index + 1), 'r') || {}).src);
  }

  function two(n) { return (n < 10 ? '0' : '') + n; }

  /* ── the cover-fit maths the faces and the lens share ─────── */
  /* ── the turning leaf ─────────────────────────────────────── */
  function buildCurl(dir, from, to) {
    var bw = book.clientWidth, bh = book.clientHeight;
    var pw = perView === 2 ? bw / 2 : bw;
    var ph = bh;
    var span = pw;
    var sw = span / N;

    var frontPlate = dir === 'next' ? pageAt(from, 'r') : pageAt(from, 'l');
    var backPlate = dir === 'next' ? pageAt(to, 'l') : pageAt(to, 'r');
    if (perView === 1) { frontPlate = PLATES[from]; backPlate = PLATES[to]; }
    if (!frontPlate) return null;

    var F = pageLayout(frontPlate, pw, ph);
    var B = pageLayout(backPlate || frontPlate, pw, ph);

    var curl = el('div', 'curl curl--' + dir);
    curl.style.width = pw + 'px';
    curl.style.setProperty('--n', N);
    var host = curl;
    for (var i = 0; i < N; i++) {
      var st = el('div', 'strip');
      st.style.width = sw + 'px';
      var f = el('div', 'face face--front');
      f.appendChild(plateLayer(frontPlate, F, dir === 'next' ? i * sw : pw - (i + 1) * sw));
      f.appendChild(el('div', 'shade'));
      f.appendChild(el('div', 'spec'));
      var b = el('div', 'face face--back');
      b.appendChild(plateLayer(backPlate || frontPlate, B, dir === 'next' ? pw - (i + 1) * sw : i * sw));
      b.appendChild(el('div', 'shade'));
      b.appendChild(el('div', 'spec'));
      st.appendChild(f);
      st.appendChild(b);
      host.appendChild(st);
      host = st;
    }
    var sh = el('div', 'turnshade');
    return { node: curl, shade: sh, strips: curl.querySelectorAll('.strip'), dir: dir };
  }

  /* one strip's slice of the plate: the plate is laid out to the page's plate
     box once, then slid along so this strip shows its own part of it */
  function plateLayer(plate, L, off) {
    var clip = el('div', 'face__clip');
    var box = el('div', 'face__plate');
    box.style.left = (L.x - off) + 'px';
    box.style.top = L.y + 'px';
    box.style.width = L.boxW + 'px';
    box.style.height = L.boxH + 'px';
    box.style.backgroundImage = 'url(' + plate.src + ')';
    clip.appendChild(box);
    return clip;
  }

  function applyTurn(leaf, t) {
    var th = Math.PI * t;
    /* the sheet is already curved the moment it lifts, not only at mid-turn,
       or the first third of the turn reads as a flat panel swinging over */
    var beta = BETA * (0.45 + 0.55 * Math.sin(Math.PI * t));
    var tt = th + beta;
    var td = (2 * beta) / N;
    leaf.node.style.setProperty('--tt', (tt * 180 / Math.PI).toFixed(2) + 'deg');
    /* the leaf is nearer the camera than the page it covers, so it projects
       taller: trim it by the perspective gain or its edge hangs off the book */
    var gain = 1 / (1 + (leaf.node.offsetWidth * 0.5) / 5200);
    leaf.node.style.setProperty('--sy', gain.toFixed(4));
    leaf.node.style.setProperty('--td', (td * 180 / Math.PI).toFixed(3) + 'deg');
    for (var i = 0; i < leaf.strips.length; i++) {
      var c = Math.abs(Math.cos(tt - i * td));
      leaf.strips[i].style.setProperty('--sh', ((1 - c) * 0.55).toFixed(3));
      leaf.strips[i].style.setProperty('--gl', (c * 0.35).toFixed(3));
    }
    /* the shadow the lifted leaf throws on the page it is leaving: park it at
       the leaf's own projected edge, which is what tells the eye the sheet is
       above the page rather than pasted on it */
    if (leaf.shade) {
      var lr = leaf.node.getBoundingClientRect(), br = book.getBoundingClientRect();
      var edge = leaf.dir === 'next' ? (lr.left - br.left) : (lr.right - br.left);
      var w = Math.max(40, Math.min(140, leaf.node.offsetWidth * 0.34));
      leaf.shade.style.width = w + 'px';
      leaf.shade.style.left = (leaf.dir === 'next' ? edge - w : edge) + 'px';
      leaf.shade.style.opacity = (Math.sin(Math.PI * t) * 0.85).toFixed(3);
    }
    leaf.node.style.setProperty('--shine', (0.55 + 0.45 * Math.sin(Math.PI * t)).toFixed(3));
  }

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function turn(dir) {
    if (turning) return;
    var to = dir === 'next' ? index + 1 : index - 1;
    if (to < 0 || to >= spreads()) return;

    if (rm.matches) { index = to; paint(); return; }

    /* a single page has nothing to swing over: the next page comes in */
    if (perView === 1) {
      index = to;
      paint();
      var nh = stage.querySelector('.half');
      if (nh) nh.classList.add('half--in');
      return;
    }

    var leaf = buildCurl(dir, index, to);
    if (!leaf) { index = to; paint(); return; }

    /* the halves the leaf moves over: the far page of the spread you are leaving
       on one side, the far page of the spread you are arriving at on the other */
    Array.prototype.slice.call(stage.querySelectorAll('.half')).forEach(function (n) { n.remove(); });
    if (perView === 2) {
      stage.appendChild(half(dir === 'next' ? 'l' : 'r', pageAt(dir === 'next' ? index : to, dir === 'next' ? 'l' : 'r')));
      stage.appendChild(half(dir === 'next' ? 'r' : 'l', pageAt(dir === 'next' ? to : index, dir === 'next' ? 'r' : 'l')));
    } else {
      stage.appendChild(half('solo', PLATES[to]));
    }
    stage.appendChild(leaf.shade);
    stage.appendChild(leaf.node);

    turning = { leaf: leaf, from: index, to: to, dir: dir, start: performance.now() };
    requestAnimationFrame(step);
  }

  function step(now) {
    if (!turning) return;
    var t = Math.min(1, (now - turning.start) / DUR);
    applyTurn(turning.leaf, ease(t));
    if (t < 1) { requestAnimationFrame(step); return; }
    index = turning.to;
    turning = null;
    paint();
  }

  /* ── the loupe ────────────────────────────────────────────── */
  function placeLoupe(e) {
    if (!loupe || !lens || turning || rm.matches) return;
    var r = book.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { loupe.classList.remove('is-on'); return; }

    var side = x < r.width / 2 ? 'l' : 'r';
    var plate = perView === 2 ? pageAt(index, side) : (pageAt(index, 'r') || pageAt(index, 'l'));
    if (!plate) { loupe.classList.remove('is-on'); return; }

    var pw = perView === 2 ? r.width / 2 : r.width;
    var ph = r.height;
    var lx = perView === 2 ? (side === 'l' ? x : x - r.width / 2) : x;
    var F = pageLayout(plate, pw, ph);

    var Z = 2.4;
    var R = Math.max(84, Math.min(132, r.width * 0.11));
    loupe.style.setProperty('--lr', R * 2 + 'px');
    if (!lens.firstChild) lens.appendChild(el('div', 'loupe__inner'));
    var inner = lens.firstChild;
    inner.style.width = F.boxW + 'px';
    inner.style.height = F.boxH + 'px';
    inner.style.backgroundImage = 'url(' + plate.src + ')';
    inner.style.transform = 'translate(' + (R - (lx - F.x) * Z) + 'px,' + (R - (y - F.y) * Z) + 'px) scale(' + Z + ')';
    loupe.style.transform = 'translate3d(' + (x - R) + 'px,' + (y - R) + 'px,0)';
    loupe.classList.add('is-on');
  }

  if (book) {
    book.addEventListener('pointermove', placeLoupe, { passive: true });
    book.addEventListener('pointerleave', function () { if (loupe) loupe.classList.remove('is-on'); });
  }

  /* ── input ────────────────────────────────────────────────── */
  var prevZone = sec.querySelector('.book__zone--prev');
  var nextZone = sec.querySelector('.book__zone--next');
  if (prevZone) prevZone.addEventListener('click', function () { turn('prev'); });
  if (nextZone) nextZone.addEventListener('click', function () { turn('next'); });
  if (prevBtn) prevBtn.addEventListener('click', function () { turn('prev'); });
  if (nextBtn) nextBtn.addEventListener('click', function () { turn('next'); });

  sec.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); turn('next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); turn('prev'); }
  });

  var sx = 0, sy = 0, tracking = false;
  book.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; tracking = true; }, { passive: true });
  book.addEventListener('pointerup', function (e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 'next' : 'prev');
  }, { passive: true });

  /* ── layout ───────────────────────────────────────────────── */
  function measure() {
    var want = window.innerWidth <= 760 ? 1 : 2;
    if (want !== perView) {
      perView = want;
      index = Math.min(spreads() - 1, perView === 2 ? index : index * 2);
      paint();
    }
  }

  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () { measure(); paint(); }, 180);
  }, { passive: true });

  perView = window.innerWidth <= 760 ? 1 : 2;
  paint();

  /* the plates are lazy: nothing is fetched until the book is close */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].isIntersecting) {
          PLATES.forEach(function (p) { preload(p.src); });
          io.disconnect();
        }
      }
    }, { rootMargin: '60% 0px' });
    io.observe(sec);
  }

  if (window.AltDev && window.AltDev.debug) {
    window.__book = {
      state: function () { return { index: index, perView: perView, spreads: spreads(), turning: !!turning }; },
      turn: turn,
      /* hold the leaf at a given point in the turn, for looking at it */
      freeze: function (dir, t) {
        turning = null;
        var leaf = buildCurl(dir || 'next', index, index + (dir === 'prev' ? -1 : 1));
        if (!leaf) return false;
        Array.prototype.slice.call(stage.querySelectorAll('.half')).forEach(function (n) { n.remove(); });
        if (perView === 2) {
          stage.appendChild(half('l', pageAt(index, 'l')));
          stage.appendChild(half('r', pageAt(index + 1, 'r')));
        } else {
          stage.appendChild(half('solo', PLATES[Math.min(PLATES.length - 1, index + 1)]));
        }
        stage.appendChild(leaf.shade);
        stage.appendChild(leaf.node);
        applyTurn(leaf, t === undefined ? 0.5 : t);
        return true;
      }
    };
  }
})();
