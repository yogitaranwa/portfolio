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

  const BANDS = [
    { start: 0,    end: 420,  name: 'BASE CAMP' },
    { start: 420,  end: 1900, name: 'FOREST' },
    { start: 1900, end: 3400, name: 'ALPINE MEADOW' },
    { start: 3400, end: 4900, name: 'ROCK & DUSK' },
    { start: 4900, end: 6300, name: 'GLACIER' },
    { start: 6300, end: 7000, name: 'SUMMIT RIDGE' },
  ];
  const FADE = 300;

  // camp ticks on the rail
  [[0, 'BASE'], [1400, 'I'], [2900, 'II'], [4700, 'III'], [6100, 'IV'], [7000, 'V']].forEach(([m, label]) => {
    const i = document.createElement('i');
    i.style.top = `${(m / 7000) * 100}%`;
    i.dataset.m = m;
    i.title = `${label} · ${m} m`;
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
    anchors.unshift({ y: 0, alt: 0 });
    anchors.push({ y: document.documentElement.scrollHeight + 1e6, alt: 7000 });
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
      const yPx = yFix !== null ? yFix : (m / 7000) * maxScroll + off;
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

  function altAt(y) {
    for (let i = 1; i < anchors.length; i++) {
      if (y <= anchors[i].y) {
        const a = anchors[i - 1], b = anchors[i];
        const t = clamp((y - a.y) / Math.max(1, b.y - a.y), 0, 1);
        return a.alt + (b.alt - a.alt) * t;
      }
    }
    return 7000;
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
    const p = alt / 7000;
    railFill.style.height = `${p * 100}%`;
    if (narrow) railFill.style.width = `${p * 100}%`;
    altNum.textContent = Math.round(alt).toLocaleString('en-US');
    cursorAlt.textContent = `${Math.round(alt).toLocaleString('en-US')} m`;
    const band = BANDS.reduce((acc, b) => (alt >= b.start ? b : acc), BANDS[0]);
    if (altBand.textContent !== band.name) altBand.textContent = band.name;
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
  window.AltState = { alt: function(){ return alt; }, band: function(){ return bandKey; } };

  let lastPainted = -1e9, lastBand = -1;
  function frame() {
    altTarget = scrollAlt();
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
        var bandName = BANDS[idx].name;
        if (bandName !== live.dataset.last) {
          live.dataset.last = bandName;
          live.textContent = bandName.toLowerCase() + ', ' + Math.round(alt).toLocaleString('en-US') + ' metres';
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
