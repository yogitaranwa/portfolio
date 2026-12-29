/* Altitude — interaction layer
   scroll engine · parallax · ambient · ridge game */
(() => {
  'use strict';
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp  = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch  = matchMedia('(hover: none)').matches;

  /* ── entry ─────────────────────────────────────────────── */
  const entry = $('#entry');
  const clock = $('#entry-clock');
  const tick = () => {
    if (!clock) return;
    const d = new Date();
    clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} IST`;
  };
  tick(); setInterval(tick, 20000);
  /* while the entry door is up it is the only thing that can be reached: it says
     aria-modal, so the rest of the page is taken out of the tab order too */
  const entryInert = (on) => {
    if (!entry) return;
    [...document.body.children].forEach(el => {
      if (el === entry || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
      el.inert = on;
    });
  };
  if (entry) { entryInert(true); requestAnimationFrame(() => entry.classList.add('is-open')); }

  let entered = false;
  const enter = () => {
    if (entered) return;
    entered = true;
    entryInert(false);
    entry.classList.add('is-done');
    /* the climb starts at the bottom of the mountain: without this the page
       could land a band or two up after the entry screen leaves the layout */
    if (!location.hash) {
      try { document.body.scrollTop = 0; window.scrollTo(0, 0); } catch (e) {}
    }
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    setTimeout(() => entry.remove(), 1000);
    document.dispatchEvent(new Event('altitude:entered'));
  };
  $('#entry-go').addEventListener('click', enter);
  entry.addEventListener('click', e => { if (e.target === entry) enter(); });
  addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') enter(); });
  addEventListener('wheel', enter, { passive: true, once: true });
  addEventListener('touchstart', enter, { passive: true, once: true });

  /* ── still / deep-link mode (screenshots, QA) ──────────── */
  const params = new URLSearchParams(location.search);
  const STILL = params.has('still');
  let STILL_ALT = null;

  /* ── scroll engine ─────────────────────────────────────── */
  const plates = $$('.plate');
  const railFill = $('#rail-fill');
  const railTicks = $('#rail-ticks');
  const altNum = $('#alt-num');
  const altBand = $('#alt-band');
  const cursorAlt = $('#cursor-alt');
  const cursor = $('#cursor');
  const ambient = $('#ambient');
  const actx = ambient.getContext('2d');

  /* the nine beats of the climb, in order: the rail marks where you are in
     the climb, not a height nobody measured */
  const BEATS = ['VALLEY', 'BASE CAMP', 'FOREST', 'ALPINE MEADOW', 'ROCK', 'ROCK & DUSK', 'GLACIER', 'SUMMIT RIDGE', 'SUMMIT'];

  /* the climb is measured in real metres: Nanda Devi's valley floor to its
     summit. The bands below are the mountain's own altitudinal zones. */
  const FLOOR = 2066, TOP = 7790, SPAN = TOP - FLOOR;
  const BANDS = [
    { start: 2066, end: 2900, name: 'RISHIGANGA VALLEY' },
    { start: 2900, end: 3700, name: 'FOREST' },
    { start: 3700, end: 4700, name: 'ALPINE MEADOW' },
    { start: 4700, end: 5900, name: 'ROCK & DUSK' },
    { start: 5900, end: 7000, name: 'GLACIER' },
    { start: 7000, end: 7790, name: 'SUMMIT RIDGE' },
  ];
  const FADE = 300;

  // one tick per beat
  BEATS.forEach((label, n) => {
    const i = document.createElement('i');
    i.style.top = `${(n / BEATS.length) * 100}%`;
    i.dataset.m = FLOOR + (n / BEATS.length) * SPAN;
    i.title = label;
    railTicks.appendChild(i);
  });
  const ticks = $$('i', railTicks);
  const live = document.getElementById('alt-live');
  /* the breakpoint is read once per resize, never inside the frame loop: a
     layout read in paint() is what turns a cheap frame into a forced reflow */
  let narrow = innerWidth <= 760;
  addEventListener('resize', () => { narrow = innerWidth <= 760; });

  let alt = 0, altTarget = 0, maxScroll = 1;
  let anchors = [];
  /* the readout turns over when a camp's header reaches the top of the page,
     not when it is halfway up it: the old 45% lead left the rail a band behind
     the camp pill the reader was looking at */
  const navH = () => (document.querySelector('.floatnav')?.offsetHeight || 0);
  const measure = () => {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const els = [...document.querySelectorAll('[data-alt]')];
    anchors = els.map(el => ({
      y: el.offsetTop - innerHeight * 0.45,
      alt: parseFloat(el.dataset.alt) || 0,
    })).sort((a, b) => a.y - b.y);
    /* the sentinel has to sit at the top of the page, not a million pixels
       above it: with -1e6 the readout interpolated from far off-screen and
       showed 630 m while the page was at 0 */
    anchors = anchors.filter(a => a.y > 0);
    anchors.unshift({ y: 0, alt: FLOOR });
    anchors.push({ y: document.documentElement.scrollHeight + 1e6, alt: TOP });
  };
  measure(); addEventListener('resize', measure);
  addEventListener('load', measure);

  if (STILL) {
    entered = true;
    document.documentElement.style.scrollBehavior = 'auto';
    document.head.insertAdjacentHTML('beforeend',
      '<style>.hero__title .line span,.entry__word{transform:none!important;transition:none!important}' +
      '[data-reveal]{transition:none!important}.grain{animation:none!important}</style>');
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    entryInert(false);
    entry.remove();
    $$('[data-reveal]').forEach(el => { el.style.transition = 'none'; el.classList.add('in'); });
    const applyStill = () => {
      measure();
      let m = 0, off = parseFloat(params.get('off')) || 0, yFix = null;
      if (params.has('at')) {
        m = parseFloat(params.get('at')) || 0;
      } else if (params.has('sec')) {
        const el = document.getElementById(params.get('sec'));
        if (el) {
          yFix = el.offsetTop + off;
          m = altAt(yFix);
        }
      }
      STILL_ALT = m;
      const yPx = yFix !== null ? yFix : ((m - FLOOR) / SPAN) * maxScroll + off;
      const main = document.getElementById('climb');
      main.style.transform = `translate3d(0,${-yPx}px,0)`;
      alt = altTarget = m;
      paint();
    };
    applyStill();
    addEventListener('load', applyStill);
    requestAnimationFrame(applyStill);
    setTimeout(applyStill, 250);
    setTimeout(applyStill, 900);
  }

  /* the band name printed beside each camp's height, e.g. "TREELINE" from
     "2,900 M · TREELINE". One source for both the pill and the rail. */
  function bandWord(metres) {
    let word = null;
    for (const el of document.querySelectorAll('[data-alt]')) {
      if (el.id === 'arcade') continue;
      if (metres >= (parseFloat(el.dataset.alt) || 0) - 1) {
        const txt = ((el.querySelector('.camp__alt') || {}).textContent || '').trim();
        const part = txt.includes('·') ? txt.split('·')[1].trim() : txt;
        if (part) word = part;
      }
    }
    return word;
  }

  function altAt(y) {
    for (let i = 1; i < anchors.length; i++) {
      if (y <= anchors[i].y) {
        const a = anchors[i - 1], b = anchors[i];
        const t = clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1);
        return a.alt + (b.alt - a.alt) * t;
      }
    }
    return TOP;
  }

  function scrollAlt() {
    if (STILL_ALT !== null) return STILL_ALT;
    return altAt(scrollY);
  }

  function paint() {
    // plate opacity + layer parallax
    plates.forEach((plate, i) => {
      const b = BANDS[i];
      const inA = i === 0 ? 1 : clamp((alt - b.start) / FADE, 0, 1);
      const outA = i === plates.length - 1 ? 1 : clamp((b.end - alt) / FADE, 0, 1);
      const o = clamp(Math.min(inA, outA), 0, 1);
      plate.style.opacity = o.toFixed(3);
      if (o < 0.01) return;
      const local = clamp((alt - b.start) / (b.end - b.start), 0, 1);
      const layers = plate.children;
      for (const l of layers) {
        if (l.classList.contains('layer--far')) {
          l.style.transform = `translate(-50%,-50%) translateY(${(local - .5) * -46}px) scale(${1.04 + local * .05})`;
        } else if (l.classList.contains('layer--mid')) {
          l.style.transform = `translate(-50%,-50%) translateY(${(local - .5) * -118}px) scale(${1.06 + local * .07})`;
        } else if (l.classList.contains('layer--near') && !l.classList.contains('layer--svg')) {
          l.style.transform = `translate(-50%,-50%) translateY(${(local - .5) * -210}px) scale(${1.1 + local * .1})`;
        } else if (l.classList.contains('layer--svg')) {
          l.style.transform = `translateY(${(1 - local) * 34}px)`;
        } else if (l.classList.contains('plate__glow')) {
          l.style.setProperty('--gx', `${30 + local * 40}%`);
          l.style.setProperty('--gy', `${62 - local * 26}%`);
        }
      }
    });

    // rail + readouts
    const p = (alt - FLOOR) / SPAN;
    railFill.style.height = `${p * 100}%`;
    if (narrow) railFill.style.width = `${p * 100}%`;
    /* the film owns the readout while it is on screen: it names the beat of
       the climb you are actually looking at */
    const campRef = window.AltState.camp();
    const beatAlt = campRef ? campRef.metres : alt;
    const bi = Math.min(BEATS.length - 1, Math.floor(((beatAlt - FLOOR) / SPAN) * BEATS.length));
    /* the rail names the camp you are in, in the same words as the camp pill,
       so the two can never disagree */
    const camp = window.AltState.camp();
    const zone = (camp && camp.zone) || bandWord(alt) || BEATS[bi];
    if (!document.documentElement.hasAttribute('data-film-live')) {
      altNum.textContent = String(bi + 1);
      cursorAlt.textContent = zone;
      if (altBand.textContent !== zone) altBand.textContent = zone;
    }
    ticks.forEach(t => t.classList.toggle('on', alt >= +t.dataset.m - 30));
  }

  /* ── ambient particles ─────────────────────────────────── */
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let W = 0, H = 0;
  const particles = [];
  function sizeCanvas() {
    W = innerWidth; H = innerHeight;
    ambient.width = W * dpr; ambient.height = H * dpr;
    actx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeCanvas(); addEventListener('resize', sizeCanvas);

  const COUNT = touch || reduce ? 0 : 110;
  for (let i = 0; i < COUNT; i++) {
    particles.push({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: .6 + Math.random() * 1.9,
      vy: .12 + Math.random() * .5,
      vx: -.25 + Math.random() * .5,
      a: .1 + Math.random() * .5,
      ph: Math.random() * Math.PI * 2,
    });
  }
  const PALETTE = {
    base:    [200, 214, 208],
    forest:  [186, 208, 186],
    meadow:  [240, 226, 160],
    rock:    [240, 186, 130],
    glacier: [206, 230, 244],
    summit:  [246, 236, 236],
  };
  let bandKey = 'base';
  let t0 = performance.now();
  function ambientLoop(now) {
    const dt = Math.min(40, now - t0); t0 = now;
    if (document.hidden) { requestAnimationFrame(ambientLoop); return; }
    if (!reduce && COUNT) {
      actx.clearRect(0, 0, W, H);
      const col = PALETTE[bandKey] || PALETTE.base;
      const speed = bandKey === 'summit' ? 2.4 : bandKey === 'glacier' ? 1.3 : bandKey === 'meadow' ? .5 : .7;
      const wind = bandKey === 'summit' ? 1.1 : .25;
      for (const p of particles) {
        p.ph += .006;
        p.y += p.vy * speed * dt * .06;
        p.x += (p.vx * .6 + Math.sin(p.ph) * .35 + wind) * dt * .04;
        if (p.y > H + 8) { p.y = -8; p.x = Math.random() * W; }
        if (p.x > W + 8) p.x = -8;
        if (p.x < -8) p.x = W + 8;
        const tw = .6 + Math.sin(p.ph * 2.2) * .4;
        actx.beginPath();
        actx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(p.a * tw * .55).toFixed(3)})`;
        actx.arc(p.x, p.y, p.r, 0, 6.2832);
        actx.fill();
      }
    }
    requestAnimationFrame(ambientLoop);
  }
  requestAnimationFrame(ambientLoop);

  /* ── reveal ────────────────────────────────────────────── */
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      const sibs = [...el.parentElement.children].filter(c => c.hasAttribute('data-reveal'));
      const idx = Math.max(0, sibs.indexOf(el));
      el.style.transitionDelay = `${Math.min(idx * 80, 420)}ms`;
      el.classList.add('in');
      io.unobserve(el);
    }
  }, { rootMargin: '0px 0px -12% 0px', threshold: .12 });
  $$('[data-reveal]').forEach(el => io.observe(el));

  /* ── video slots ───────────────────────────────────────── */
  /* films.js already refuses to load a clip under reduced motion or Save-Data;
     this guard stops this file from calling play() on the poster-only element */
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  const mayPlay = !lessMotion.matches && !saveData;
  const heroVideo = mayPlay ? $('#hero-video') : null;
  if (heroVideo) {
    const tryPlay = () => heroVideo.play().catch(() => {});
    tryPlay();
    document.addEventListener('altitude:entered', tryPlay, { once: true });
    heroVideo.addEventListener('canplay', tryPlay, { once: true });
  }
  const vios = mayPlay ? new IntersectionObserver(entries => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (v.preload === 'none') v.preload = 'auto';
        v.play().catch(() => {});
      } else v.pause();
    }
  }, { threshold: .25 }) : null;
  $$('.vband__video').forEach(v => { v.muted = true; if (vios) vios.observe(v); });

  /* ── cursor ────────────────────────────────────────────── */
  if (!touch && !STILL) {
    let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; cursor.classList.add('on'); });
    const cLoop = () => {
      cx = lerp(cx, tx, .16); cy = lerp(cy, ty, .16);
      cursor.style.transform = `translate(${cx}px,${cy}px)`;
      requestAnimationFrame(cLoop);
    };
    cLoop();
  }

  /* ── main loop ─────────────────────────────────────────── */
  /* the altitude, readable by anything that draws: the band event fires once per
     change, which is not enough for a layer that starts listening later */
  /* the camp whose header is at the top of the page: the one whose pill the
     reader is looking at. The rail reads from here, so rail and pill name the
     same band at every scroll position. */
  function topCamp() {
    /* the lowest camp whose header is still in the top half of the page: that
       is the camp whose pill the reader is looking at */
    let cur = null, best = -1e9;
    const half = innerHeight * 0.5;
    for (const el of document.querySelectorAll('[data-alt]')) {
      if (el.id === 'arcade') continue;
      const t = el.getBoundingClientRect().top;
      if (t <= half && t > best) { best = t; cur = el; }
    }
    return cur;
  }
  window.AltState = {
    alt: function(){ return alt; },
    band: function(){ return bandKey; },
    camp: function(){
      const el = topCamp();
      if (!el) return null;
      const t = el.querySelector('.camp__alt');
      const txt = ((t && t.textContent) || '').trim();
      /* some camps print a height and a band ("2,900 M · TREELINE"), the last
         two print the band alone ("GLACIER") */
      const part = txt.includes('·') ? txt.split('·')[1].trim() : txt;
      return { metres: parseFloat(el.dataset.alt) || FLOOR, zone: part || null };
    }
  };

  let lastPainted = -1e9, lastBand = -1;
  function frame() {
    /* one altitude for the plates, the rail and the 3D camera: the camp at the
       top of the page, a little inside its band so the art layers and the
       terrain are on the same band as the label */
    const campNow = window.AltState.camp();
    /* the top camp is the summit: it keeps its own height, because the summit
       light is the dawn it was built around */
    altTarget = campNow ? campNow.metres + (campNow.metres < 7000 ? 140 : 0) : scrollAlt();
    alt = (STILL || reduce) ? altTarget : lerp(alt, altTarget, .14);
    if (Math.abs(alt - altTarget) < .3) alt = altTarget;
    /* one write pass per actual change: parked at a camp the loop now costs
       nothing, where before it rewrote every layer transform 60 times a second */
    if (Math.abs(alt - lastPainted) > .05) { paint(); lastPainted = alt; }
    const idx = BANDS.reduce((acc, b, i) => (alt >= b.start ? i : acc), 0);
    const key = ['base', 'forest', 'meadow', 'rock', 'glacier', 'summit'][idx];
    if (key !== bandKey || idx !== lastBand) {
      lastBand = idx;
      bandKey = key;
      document.dispatchEvent(new CustomEvent('altitude:band', { detail: { i: idx, key: key, alt: Math.round(alt) } }));
      /* the number changes every frame, so the reader is told the band and the
         camp you have arrived at, not the metres ticking past */
      if (live) {
        var beat = Math.min(BEATS.length - 1, Math.floor(((alt - FLOOR) / SPAN) * BEATS.length));
        var bandName = BEATS[beat];
        if (bandName !== live.dataset.last) {
          live.dataset.last = bandName;
          live.textContent = bandName.toLowerCase() + ', beat ' + (beat + 1) + ' of 9';
        }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* the ridge climb now lives in climb.js */

  /* ── keyboard shortcuts ────────────────────────────────── */
  addEventListener('keydown', e => {
    if (e.key === 'Home') scrollTo({ top: 0, behavior: 'smooth' });
  });
})();

/* deep links: a legacy id in the address bar is rewritten to its slug so the URL reads
   properly, without moving the page (the alias anchor sits at the section top). */
(function () {
  var map = { 'camp-1': 'about', 'camp-2': 'experience', 'camp-3': 'work', 'camp-4': 'showcase', 'camp-5': 'summit-ridge' };
  var h = location.hash.slice(1);
  if (map[h] && history.replaceState) history.replaceState(null, '', '#' + map[h]);
})();

/* deep links must land, not just look right: the entry overlay and the lazy layout both
   eat the browser's own jump, so the jump is done here once the page can scroll. */
(function () {
  function jump() {
    var id = location.hash.slice(1);
    if (!id) return;
    var el = document.getElementById(id);
    if (!el) return;
    var nav = document.querySelector('.floatnav');
    var off = (nav ? nav.getBoundingClientRect().height : 56) + 12;
    /* the home page scrolls on <body> (body overflow:hidden makes it the scroller),
       so window.scrollTo is a no-op there and the jump has to go through the real one */
    var sc = (getComputedStyle(document.body).overflowY === 'hidden') ? document.body : (document.scrollingElement || document.documentElement);
    var cur = sc === document.body ? document.body.scrollTop : window.scrollY;
    var target = el.querySelector('h1,h2') || el;
    var y = Math.max(0, target.getBoundingClientRect().top + cur - off);
    if (sc === document.body) { document.body.scrollTop = y; } else { window.scrollTo(0, y); }
  }
  function ready() {
    jump();
    setTimeout(jump, 350);
    setTimeout(jump, 1200);
  }
  if (document.readyState === 'complete' || document.readyState === 'interactive') ready();
  else window.addEventListener('DOMContentLoaded', ready);
  window.addEventListener('load', jump);
  window.addEventListener('hashchange', jump);
})();
