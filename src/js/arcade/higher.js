/* Higher Ground — two shots from the climb side by side, tap the one taken higher.
   No new art: the band plates the site already ships, and their real altitudes.
   No fail state, a wrong answer only breaks the streak. */
(function () {
  const cv = document.getElementById('higher');
  if (!cv) return;
  const g = cv.getContext('2d');
  const streakEl = document.getElementById('hg-streak');
  const W = 720, H = 420;

  // the bands the site is built on, with the altitude each plate stands for
  const BANDS = [
    { name: 'base camp', alt: 0, img: '/assets/img/meadow-wide-800.webp' },
    { name: 'forest', alt: 1400, img: '/assets/img/forest-wide-800.webp' },
    { name: 'glacier', alt: 2900, img: '/assets/img/glacier-wide-800.webp' },
    { name: 'rock', alt: 4700, img: '/assets/img/rock-wide-800.webp' },
    { name: 'summit ridge', alt: 6100, img: '/assets/img/summit-wide-800.webp' },
    { name: 'the last pitch', alt: 7000, img: '/assets/img/hero-wide-800.webp' },
  ];

  const ROUNDS = 8;
  const imgs = {};
  BANDS.forEach(b => { const i = new Image(); i.src = b.img; imgs[b.img] = i; });

  let st = null, raf = 0;

  function pairFor(round) {
    // gaps close as the rounds go on: wide first, then tight, then deliberately ambiguous
    const gaps = [2, 2, 2, 1, 1, 1, 1, 1];   // never more than the band count allows
    const g2 = Math.min(gaps[Math.min(round, gaps.length - 1)], BANDS.length - 1);
    const maxA = BANDS.length - 1 - g2;        // highest index that still has a partner above it
    const a = Math.floor(Math.random() * (maxA + 1));
    return [BANDS[a], BANDS[a + g2]];
  }

  function reset() {
    st = { round: 0, right: 0, streak: 0, bestStreak: 0, closest: null, picked: null, reveal: 0, pair: pairFor(0), side: Math.random() < .5 ? 'l' : 'r' };
    if (streakEl) streakEl.textContent = '0';
  }

  function choose(side) {
    if (!st || st.reveal > 0) return;
    const [a, b] = st.pair;
    const higherIsLeft = a.alt > b.alt;
    const pickedHigher = (side === 'l') === higherIsLeft;
    const gap = Math.abs(a.alt - b.alt);
    st.picked = side;
    st.reveal = 1500;
    if (pickedHigher) {
      st.right++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
      if (streakEl) streakEl.textContent = String(st.streak);
    } else {
      st.streak = 0;
      if (streakEl) streakEl.textContent = '0';
      st.closest = st.closest === null ? gap : Math.min(st.closest, gap);
    }
  }

  function next() {
    st.round++;
    st.reveal = 0; st.picked = null;
    if (st.round >= ROUNDS) { st.done = true; return; }
    st.pair = pairFor(st.round);
    st.side = Math.random() < .5 ? 'l' : 'r';
  }

  function drawPanel(x, w, band) {
    const img = imgs[band.img];
    g.save(); g.beginPath(); g.rect(x, 60, w, H - 160); g.clip();
    if (img && img.complete && img.naturalWidth) {
      const s = Math.max(w / img.width, (H - 160) / img.height);
      const dw = img.width * s, dh = img.height * s;
      g.drawImage(img, x + (w - dw) / 2, 60 + (H - 160 - dh) / 2, dw, dh);
    } else { g.fillStyle = '#0d1418'; g.fillRect(x, 60, w, H - 160); }
    g.fillStyle = 'rgba(4,7,10,.35)'; g.fillRect(x, 60, w, H - 160);
    g.restore();
  }

  function draw(dt) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#070b0e'; g.fillRect(0, 0, W, H);
    if (!st.pair) { st.pair = pairFor(0); }
    const [a, b] = st.pair;
    const left = st.side === 'l' ? a : b;
    const right = st.side === 'l' ? b : a;
    drawPanel(16, W / 2 - 24, left);
    drawPanel(W / 2 + 8, W / 2 - 24, right);

    g.strokeStyle = 'rgba(238,243,242,.2)'; g.lineWidth = 2;
    g.strokeRect(16, 60, W / 2 - 24, H - 160);
    g.strokeRect(W / 2 + 8, 60, W / 2 - 24, H - 160);

    // hud
    g.textAlign = 'left'; g.fillStyle = '#eef3f2'; g.font = '400 15px "JetBrains Mono", monospace';
    g.fillText('ROUND ' + Math.min(st.round + 1, ROUNDS) + ' / ' + ROUNDS, 22, 34);
    g.textAlign = 'right'; g.fillStyle = 'rgba(238,243,242,.6)';
    g.fillText('RIGHT ' + st.right + (st.closest !== null ? ' · CLOSEST MISS ' + st.closest + ' M' : ''), W - 22, 34);

    if (st.reveal > 0) {
      // the reveal: both altitudes, animated up
      const t = 1 - Math.max(0, st.reveal - 900) / 600;
      const la = Math.round(left.alt * Math.min(1, t));
      const ra = Math.round(right.alt * Math.min(1, t));
      g.textAlign = 'center';
      g.fillStyle = '#e9a15a'; g.font = '400 26px Georgia, serif';
      g.fillText(la + ' M', 16 + (W / 2 - 24) / 2, H - 118);
      g.fillText(ra + ' M', W / 2 + 8 + (W / 2 - 24) / 2, H - 118);
      g.fillStyle = '#eef3f2'; g.font = '400 16px "JetBrains Mono", monospace';
      g.fillText(left.name + '  ·  ' + right.name, W / 2, H - 78);
      g.fillStyle = 'rgba(238,243,242,.6)'; g.font = '400 13px "JetBrains Mono", monospace';
      g.fillText('CLICK OR SPACE FOR THE NEXT PAIR', W / 2, H - 48);
    } else if (st.done) {
      g.fillStyle = 'rgba(7,11,14,.8)'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center'; g.fillStyle = '#eef3f2'; g.font = '400 34px Georgia, serif';
      g.fillText(st.right + ' of ' + ROUNDS, W / 2, H / 2 - 24);
      g.fillStyle = 'rgba(238,243,242,.75)'; g.font = '400 16px "JetBrains Mono", monospace';
      g.fillText('best streak ' + st.bestStreak + (st.closest !== null ? ' · closest miss ' + st.closest + ' m' : ''), W / 2, H / 2 + 16);
      g.fillStyle = 'rgba(238,243,242,.5)'; g.fillText('SPACE TO PLAY AGAIN', W / 2, H / 2 + 52);
    } else {
      g.textAlign = 'center'; g.fillStyle = 'rgba(238,243,242,.7)'; g.font = '400 15px "JetBrains Mono", monospace';
      g.fillText('WHICH ONE WAS TAKEN HIGHER?', W / 2, H - 70);
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (st.reveal > 0) { st.reveal -= dt * 1000; if (st.reveal <= 0 && !st.done) next(); }
    draw(dt);
  }
  let last = performance.now();

  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    const side = (e.clientX - r.left) < r.width / 2 ? 'l' : 'r';
    if (st.reveal > 0) { st.reveal = 0; next(); } else if (st.done) { reset(); } else { choose(side); }
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { if (st.reveal > 0) { st.reveal = 0; next(); } else choose('l'); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { if (st.reveal > 0) { st.reveal = 0; next(); } else choose('r'); e.preventDefault(); }
    else if (e.code === 'Space' || e.key === 'Enter') { if (st.done) { reset(); } else if (st.reveal > 0) { st.reveal = 0; next(); } e.preventDefault(); }
  });

  reset(); raf = requestAnimationFrame(frame);
  if (window.AltDev && window.AltDev.local) window.__higher = { choose, get state() { return st; }, reset };
})();
