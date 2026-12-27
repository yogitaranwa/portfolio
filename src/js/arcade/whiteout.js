/* Whiteout — three lanes, gusts hide the route, and moving during a gust is what slips you.
   One input: left and right. One round ends when you slip. Score is metres.
   Feel rules from the arcade spec: fixed 60 Hz step, input buffered, hit-stop on a slip,
   small shake, particles pooled, best kept in localStorage. */
(function () {
  const cv = document.getElementById('whiteout');
  if (!cv) return;
  const g = cv.getContext('2d');
  const bestEl = document.getElementById('whiteout-best');
  const KEY = 'altitude.whiteout.best';

  const ink = '#070b0e', snow = '#eef3f2', ice = '#9dc3d8', ember = '#e9a15a';
  const W = 720, H = 420;
  const STEP = 1 / 60, MAX_STEPS = 3;
  const LANES = 3;
  const laneX = i => W / 2 + (i - 1) * 150;

  let best = 0;
  try { best = Number(localStorage.getItem(KEY) || 0) || 0; } catch (e) {}
  if (bestEl) bestEl.textContent = best;

  let st = null;
  let raf = 0, last = 0, acc = 0;
  let buffered = 0;           // -1 left, +1 right, consumed on the next step
  let running = false;
  let hitstop = 0;
  let trauma = 0;
  const parts = [];

  function reset() {
    st = {
      lane: 1,
      safe: 1,
      score: 0,
      phase: 'show',           // show -> gust -> judge
      t: 0,
      showMs: 1600,
      gustMs: 620,
      dead: false,
      movedInGust: false,
      ramps: 0,
    };
    buffered = 0; hitstop = 0; trauma = 0; parts.length = 0;
    pickSafe();
  }

  function pickSafe() {
    // never the same lane twice in a row, so a run cannot be survived by standing still
    let n = st.safe;
    while (n === st.safe) n = Math.floor(Math.random() * LANES);
    st.safe = n;
  }

  function move(dir) {
    if (!st || st.dead) return;
    const next = st.lane + dir;
    if (next < 0 || next >= LANES) return;
    st.lane = next;
    if (st.phase === 'gust') st.movedInGust = true;
    burst(laneX(st.lane), H - 70, 6, ice);
  }

  function burst(x, y, n, colour) {
    for (let i = 0; i < n && parts.length < 120; i++) {
      parts.push({ x, y, vx: (Math.random() - .5) * 160, vy: -Math.random() * 120, life: .5, colour });
    }
  }

  function slip() {
    st.dead = true;
    hitstop = 0.09;             // 90 ms, per the spec, on death
    trauma = .55;
    burst(laneX(st.lane), H - 70, 26, snow);
    const metres = Math.floor(st.score);
    if (metres > best) {
      best = metres;
      try { localStorage.setItem(KEY, String(best)); } catch (e) {}
      if (bestEl) bestEl.textContent = best;
    }
  }

  function step(dt) {
    if (buffered) { move(buffered); buffered = 0; }
    if (st.dead) return;
    st.t += dt * 1000;
    if (st.phase === 'show' && st.t >= st.showMs) { st.phase = 'gust'; st.t = 0; st.movedInGust = false; }
    else if (st.phase === 'gust' && st.t >= st.gustMs) {
      // the gust clears: were you in the right lane, and did you stay put?
      if (st.lane !== st.safe || st.movedInGust) { slip(); return; }
      st.score += 10; st.ramps++;
      if (st.score > best) { best = st.score; try { localStorage.setItem(KEY, String(best)); } catch (e) {} if (bestEl) bestEl.textContent = best; }
      st.phase = 'show'; st.t = 0;
      // difficulty: shorter look, longer gust, one step every three crossings
      st.showMs = Math.max(700, 1600 - st.ramps * 90);
      st.gustMs = Math.min(1000, 620 + st.ramps * 40);
      pickSafe();
    }
  }

  function draw(now) {
    const shake = trauma > 0 ? trauma * trauma * 8 : 0;
    const ox = (Math.random() - .5) * shake, oy = (Math.random() - .5) * shake;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.translate(ox, oy);

    // ground
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, ink); grd.addColorStop(1, '#0d1418');
    g.fillStyle = grd; g.fillRect(-20, -20, W + 40, H + 40);

    // lane lines
    g.strokeStyle = 'rgba(238,243,242,.12)'; g.lineWidth = 2;
    for (let i = 0; i < LANES - 1; i++) {
      const x = W / 2 + (i - .5) * 150;
      g.beginPath(); g.moveTo(x, 60); g.lineTo(x, H - 40); g.stroke();
    }

    // the route: shown during 'show', whited out during 'gust'
    const gusting = st.phase === 'gust';
    if (!gusting) {
      g.fillStyle = 'rgba(157,195,216,.22)';
      g.fillRect(laneX(st.safe) - 60, 60, 120, H - 100);
      g.fillStyle = ice;
      g.beginPath(); g.arc(laneX(st.safe), 96, 7, 0, 7); g.fill();
    }

    // player
    g.fillStyle = ember;
    g.fillRect(laneX(st.lane) - 16, H - 96, 32, 44);
    g.fillStyle = snow;
    g.beginPath(); g.arc(laneX(st.lane), H - 104, 10, 0, 7); g.fill();

    // the gust itself
    if (gusting) {
      // weather, not a flash: sheets of snow crossing the frame on a diagonal, thickening
      // toward the middle of the gust, with the lanes still faintly readable behind them
      const k = Math.min(1, st.t / 200);
      const peak = Math.min(1, st.t / (st.gustMs * .5));
      g.save();
      g.fillStyle = `rgba(238,243,242,${.62 * k})`;
      g.fillRect(-20, -20, W + 40, H + 40);
      g.globalAlpha = .55 * peak;
      for (let i = 0; i < 40; i++) {
        const sp = 260 + (i % 5) * 90;
        const x = ((i * 137 + now * .001 * sp) % (W + 300)) - 150;
        const y = ((i * 71 + now * .0016 * sp) % (H + 200)) - 100;
        g.strokeStyle = i % 3 ? 'rgba(255,255,255,.9)' : 'rgba(200,220,232,.85)';
        g.lineWidth = 1 + (i % 4) * .6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 90, y + 34); g.stroke();
      }
      g.globalAlpha = 1;
      g.restore();
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx * STEP; p.y += p.vy * STEP; p.vy += 260 * STEP; p.life -= STEP * 1.6;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      g.globalAlpha = Math.max(0, p.life);
      g.fillStyle = p.colour; g.fillRect(p.x, p.y, 3, 3);
      g.globalAlpha = 1;
    }

    // hud
    g.fillStyle = snow; g.font = '400 15px "JetBrains Mono", monospace';
    g.textAlign = 'left';
    g.fillText('METRES ' + String(Math.floor(st.score)).padStart(4, '0'), 22, 34);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(238,243,242,.55)';
    g.fillText('BEST ' + best, W - 22, 34);
    g.textAlign = 'center';

    if (st.dead) {
      g.fillStyle = 'rgba(7,11,14,.72)'; g.fillRect(0, 0, W, H);
      g.fillStyle = snow; g.font = '400 34px Georgia, serif';
      g.fillText('you slipped', W / 2, H / 2 - 6);
      g.fillStyle = 'rgba(238,243,242,.7)'; g.font = '400 15px "JetBrains Mono", monospace';
      g.fillText('SPACE TO CLIMB AGAIN · ' + Math.floor(st.score) + ' M', W / 2, H / 2 + 34);
    } else if (!running) {
      g.fillStyle = 'rgba(7,11,14,.55)'; g.fillRect(0, 0, W, H);
      g.fillStyle = snow; g.font = '400 32px Georgia, serif';
      g.fillText('whiteout', W / 2, H / 2 - 10);
      g.fillStyle = 'rgba(238,243,242,.75)'; g.font = '400 15px "JetBrains Mono", monospace';
      g.fillText('PRESS SPACE · HOLD STILL IN THE GUST', W / 2, H / 2 + 26);
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (hitstop > 0) { hitstop -= dt; draw(now); return; }   // freeze the sim, keep drawing
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < MAX_STEPS) { step(STEP); acc -= STEP; n++; }
    if (trauma > 0) trauma = Math.max(0, trauma - 1.6 * dt);
    draw(now);
  }

  function start() {
    reset();
    running = true;
    last = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { buffered = -1; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { buffered = 1; e.preventDefault(); }
    else if (e.code === 'Space' || e.key === 'Enter') {
      if (!running || (st && st.dead)) { start(); e.preventDefault(); }
    }
  });
  cv.addEventListener('pointerdown', e => {
    if (!running || (st && st.dead)) { start(); return; }
    const r = cv.getBoundingClientRect();
    buffered = (e.clientX - r.left) < r.width / 2 ? -1 : 1;
  });

  reset();
  running = false;
  raf = requestAnimationFrame(frame);
  if (window.AltDev && window.AltDev.local) window.__whiteout = { start, get state() { return st; }, get best() { return best; } };
})();
