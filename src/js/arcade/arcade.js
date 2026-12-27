/* Base camp arcade — two playable pieces.
   Everything is vanilla canvas; no libraries, no build step. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : +v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} }
  };

  const ink = '#070b0e', snow = '#eef3f2', ice = '#9dc3d8', ember = '#e9a15a';

  /* ── shared: crisp canvas at DPR ───────────────────────── */
  function fit(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.width, h = cv.height;
    cv.style.width = '100%';
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, W: w, H: h };
  }
  function onscreen(cv) {
    return new Promise(res => {
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { io.disconnect(); res(); } });
      }, { threshold: .35 });
      io.observe(cv);
    });
  }

  /* ══ 01 · CREVASSE RUN ═════════════════════════════════ */
  (function crevasse() {
    const cv = $('#crev');
    if (!cv) return;
    const { g, W, H } = fit(cv);
    const bestEl = $('#crev-best');
    let best = store.get('altitude.crev.best', 0);
    if (bestEl) bestEl.textContent = best;

    const GROUND = H - 96;
    const PX = 190;              // player's fixed screen x
    let raf = 0, playing = false, dead = false, started = false;
    let world, speed, y, vy, gaps, score, shake, t0;
    let hold = false;          // jump held: apex gravity applies
    let groundedAt = 0;        // ms timestamp of the last frame on the ground (coyote)
    let bufferedAt = -1e9;     // ms timestamp of the last jump press (buffer)
    let hitstop = 0;           // seconds of frozen simulation on death

    function reset() {
      world = 0; speed = 300; y = GROUND; vy = 0; gaps = []; score = 0; shake = 0;
      hitstop = 0; bufferedAt = -1e9; groundedAt = performance.now();
      for (let x = 520; x < 1600; x += rnd(230, 340)) gaps.push({ x, w: gapWidth(300) });
      dead = false;
    }

    /* gap width from the full-jump airtime, so a full jump always lands with margin
       and a half jump does not (spec: 0.55 to 0.80 of speed x 0.61 s) */
    function gapWidth(sp) { return Math.round(sp * 0.61 * rnd(55, 80) / 100); }

    function jump() {
      if (!started) { started = true; playing = true; reset(); t0 = performance.now(); loop(); return; }
      if (dead) { reset(); dead = false; playing = true; t0 = performance.now(); loop(); return; }
      const onGround = y >= GROUND - .5 || (performance.now() - groundedAt) < 100;  // 100 ms coyote
      if (onGround) { vy = -640; groundedAt = -1e9; }
      else { bufferedAt = performance.now(); }                                     // 120 ms buffer
    }

    function release() { hold = false; if (vy < 0) vy *= .45; }                     // release cuts the rise

    function hitTest() {
      const feet = y;
      const px = world + PX;
      for (const gp of gaps) {
        if (px > gp.x && px < gp.x + gp.w && feet > GROUND - 8) return true;
      }
      return false;
    }

    function step(dt) {
      speed = Math.min(700, 300 * (1 + 0.05 * Math.floor(score / 100)));
      world += speed * dt;
      // apex float: gravity x0.55 near the top of the arc while held, 2,100 elsewhere,
      // terminal 1,400. A held jump lasts about 0.7 s, a tap about 0.61 s.
      const grav = (hold && Math.abs(vy) < 140) ? 2100 * 0.55 : 2100;
      vy = Math.min(1400, vy + grav * dt);
      y = Math.min(GROUND, y + vy * dt);
      if (y >= GROUND) {
        vy = 0; y = GROUND; groundedAt = performance.now();
        if (performance.now() - bufferedAt < 120) { bufferedAt = -1e9; vy = -640; groundedAt = -1e9; }
      }
      const prevScore = score;
      score = Math.floor(world / 10);
      if (best > 0 && prevScore < best && score >= best && window.Senses) Senses.chime();

      const last = gaps[gaps.length - 1];
      if (last && last.x < world + 2400) {
        gaps.push({ x: last.x + Math.max(260, speed * 1.25), w: gapWidth(speed) });
      }
      gaps = gaps.filter(gp => gp.x + gp.w > world - 400);

      if (hitTest()) {
        dead = true; playing = false; shake = 1; hitstop = 0.09;   // 90 ms freeze, per spec
        const wasBest = score > best;
        if (wasBest) { best = score; store.set('altitude.crev.best', best); if (bestEl) bestEl.textContent = best; }
        if (window.Senses) { wasBest ? Senses.chime() : Senses.thud(); }
      }
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      // sky
      const sky = g.createLinearGradient(0, 0, 0, GROUND);
      sky.addColorStop(0, '#071018'); sky.addColorStop(.55, '#12222c'); sky.addColorStop(1, '#2a3f47');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);

      // moon
      g.fillStyle = 'rgba(238,243,242,.85)';
      g.beginPath(); g.arc(W - 96, 74, 22, 0, 7); g.fill();
      g.fillStyle = 'rgba(238,243,242,.10)';
      g.beginPath(); g.arc(W - 96, 74, 52, 0, 7); g.fill();

      // far peaks
      g.fillStyle = 'rgba(157,195,216,.20)';
      g.beginPath(); g.moveTo(0, GROUND - 30);
      for (let x = 0; x <= W; x += 24) {
        const k = (x + world * .06) / 260;
        g.lineTo(x, GROUND - 92 - Math.abs(Math.sin(k)) * 96 - Math.cos(k * 2.3) * 18);
      }
      g.lineTo(W, GROUND); g.lineTo(0, GROUND); g.fill();

      // near ridge, parallax
      g.fillStyle = 'rgba(12,26,33,.9)';
      g.beginPath(); g.moveTo(0, GROUND - 10);
      for (let x = 0; x <= W; x += 30) {
        const k = (x + world * .16) / 190;
        g.lineTo(x, GROUND - 34 - Math.abs(Math.sin(k)) * 46);
      }
      g.lineTo(W, GROUND); g.lineTo(0, GROUND); g.fill();

      // ground + crevasses
      const gr = g.createLinearGradient(0, GROUND, 0, H);
      gr.addColorStop(0, '#e7eef0'); gr.addColorStop(1, '#b9c9cd');
      g.fillStyle = gr;
      g.fillRect(0, GROUND, W, H - GROUND);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, GROUND, W, 2);
      g.fillStyle = '#0b1b22';
      for (const gp of gaps) {
        const sx = gp.x - world;
        if (sx > W + 40 || sx + gp.w < -40) continue;
        // telegraph: a 1 px hairline and 6 falling grains for the 400 ms before it opens
        if (sx - PX > 120) {
          g.strokeStyle = 'rgba(11,27,34,.7)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(sx, GROUND - 1); g.lineTo(sx + gp.w, GROUND - 1); g.stroke();
          for (let i = 0; i < 6; i++) {
            const k = ((performance.now() / 260) + i / 6) % 1;
            g.fillStyle = 'rgba(238,243,242,' + ((1 - k) * .7).toFixed(2) + ')';
            g.fillRect(sx + (i + .5) * (gp.w / 6), GROUND - 2 + k * 24, 2, 3);
          }
          continue;
        }
        const cg = g.createLinearGradient(0, GROUND, 0, H);
        cg.addColorStop(0, '#0e2833'); cg.addColorStop(1, '#020a0e');
        g.fillStyle = cg;
        g.fillRect(sx, GROUND - 2, gp.w, H - GROUND + 2);
        g.fillStyle = 'rgba(157,195,216,.55)';
        g.fillRect(sx, GROUND - 2, 3, H - GROUND);
        g.fillRect(sx + gp.w - 2, GROUND - 2, 2, H - GROUND);
        g.fillStyle = '#0b1b22';
      }
      // track marks
      g.strokeStyle = 'rgba(11,27,34,.18)'; g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const sx = ((i * 90 - world * .6) % (W + 120)) - 60;
        g.moveTo(sx, GROUND + 22); g.lineTo(sx + 26, GROUND + 22);
      }
      g.stroke();

      // best flag at the best distance, pings when passed
      if (best > 0) {
        const fx = best * 10 - world;
        if (fx > -30 && fx < W + 30) {
          g.strokeStyle = 'rgba(242,193,78,.9)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(fx, GROUND); g.lineTo(fx, GROUND - 36); g.stroke();
          g.fillStyle = 'rgba(242,193,78,.9)';
          g.beginPath(); g.moveTo(fx, GROUND - 36); g.lineTo(fx + 16, GROUND - 30); g.lineTo(fx, GROUND - 24); g.closePath(); g.fill();
          g.font = '600 10px ui-monospace, monospace'; g.textAlign = 'left';
          g.fillStyle = 'rgba(242,193,78,.8)'; g.fillText('BEST', fx + 20, GROUND - 28);
        }
      }

      // player
      const px = PX, py = y;
      g.save();
      g.translate(px, py);
      g.fillStyle = ink;
      g.beginPath(); g.arc(0, -46, 9, 0, 7); g.fill();          // head
      g.beginPath(); g.moveTo(-9, -36); g.lineTo(9, -36);
      g.lineTo(7, -8); g.lineTo(-7, -8); g.closePath(); g.fill(); // body
      g.strokeStyle = ink; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-6, -8); g.lineTo(-14, 2); g.moveTo(6, -8); g.lineTo(14, 2); g.stroke(); // legs
      g.strokeStyle = ember; g.lineWidth = 3;
      g.beginPath(); g.moveTo(8, -34); g.lineTo(24, -52); g.stroke();  // axe
      g.restore();

      // hud
      g.font = '600 15px ui-monospace, monospace';
      g.fillStyle = snow; g.textAlign = 'left';
      g.fillText(String(score).padStart(4, '0') + ' M', 22, 34);
      g.fillStyle = 'rgba(238,243,242,.45)';
      g.fillText('BEST ' + String(best).padStart(4, '0'), 22, 56);

      if (dead) {
        g.fillStyle = 'rgba(6,10,13,.62)'; g.fillRect(0, 0, W, H);
        g.textAlign = 'center';
        g.fillStyle = snow; g.font = '400 34px Georgia, serif';
        g.fillText('You fell in.', W / 2, H / 2 - 10);
        g.font = '600 13px ui-monospace, monospace';
        g.fillStyle = 'rgba(238,243,242,.6)';
        g.fillText('TAP OR SPACE TO CLIMB AGAIN', W / 2, H / 2 + 24);
      }
      if (!started) {
        g.fillStyle = 'rgba(6,10,13,.34)'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(4,8,11,.86)';
        const bw = 420, bh = 116, bx = (W - bw) / 2, by = H / 2 - 74;
        g.beginPath();
        if (g.roundRect) g.roundRect(bx, by, bw, bh, 10); else g.rect(bx, by, bw, bh);
        g.fill();
        g.strokeStyle = 'rgba(157,195,216,.30)'; g.lineWidth = 1; g.stroke();
        g.textAlign = 'center'; g.fillStyle = snow; g.font = '400 30px Georgia, serif';
        g.fillText('Crevasses open as you run.', W / 2, H / 2 - 30);
        g.font = '600 12px ui-monospace, monospace';
        g.fillStyle = 'rgba(238,243,242,.62)';
        g.fillText('TAP OR SPACE TO JUMP', W / 2, H / 2 + 4);
      }
      if (shake > 0) shake = Math.max(0, shake - .06);
    }

    let prev = 0;
    function loop(now) {
      if (!playing) { draw(); return; }
      const dt = Math.min(.05, (now - prev) / 1000 || 0); prev = now;
      if (hitstop > 0) { hitstop -= dt; draw(); raf = requestAnimationFrame(loop); return; }
      step(dt); draw();
      if (playing) raf = requestAnimationFrame(loop);
    }

    const demo = !!(window.AltDev && window.AltDev.demo);
    if (demo) {
      started = true; playing = true; reset();
      world = 1520; y = GROUND - 74; vy = -60; score = Math.floor(world / 10);
      prev = performance.now(); draw();
      setInterval(() => { if (playing && y >= GROUND - 1) jump(); }, 620);
    }
    cv.addEventListener('pointerdown', e => { e.preventDefault(); hold = true; jump(); });
    cv.addEventListener('pointerup', () => release());
    window.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
      const r = cv.getBoundingClientRect();
      if (r.top > window.innerHeight || r.bottom < 0) return;
      e.preventDefault(); if (!e.repeat) hold = true; jump();
    });
    window.addEventListener('keyup', e => {
      if (e.code === 'Space' || e.code === 'ArrowUp') release();
    });
    if (!demo) { reset(); draw(); }
    onscreen(cv).then(() => { if (!started) draw(); });

    if (window.AltDev && window.AltDev.debug) {
      window.__crev = {
        state: () => ({ world: Math.round(world), speed: Math.round(speed), score, dead, y: Math.round(y), vy: Math.round(vy), gaps: gaps.length }),
        jump: () => { hold = true; jump(); },
        release: () => release(),
        nextGap: () => { const px = world + PX; const n = gaps.find(gp => gp.x + gp.w > px); return n ? { x: Math.round(n.x - px), w: Math.round(n.w) } : null; },
        start: () => { started = true; playing = true; reset(); t0 = performance.now(); loop(); return true; }
      };
    }
  })();

  /* ══ 02 · SNOWBALL ═════════════════════════════════════ */
  (function snowball() {
    const cv = $('#snow');
    if (!cv) return;
    const { g, W, H } = fit(cv);
    const bestEl = $('#snow-best');
    const K_BEST = 'altitude.snow.best', K_RUNS = 'altitude.snow.runs';

    const readNum = (k, d) => { try { const v = localStorage.getItem(k); const n = v === null ? NaN : parseFloat(v); return isFinite(n) ? n : d; } catch { return d; } };
    const writeNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };
    const readRuns = () => { try { const v = JSON.parse(localStorage.getItem(K_RUNS) || '[]'); return Array.isArray(v) ? v.filter(n => isFinite(n)).slice(0, 5) : []; } catch { return []; } };
    const writeRuns = a => { try { localStorage.setItem(K_RUNS, JSON.stringify(a.slice(0, 5))); } catch {} };
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    let best = readNum(K_BEST, 0);
    if (bestEl) bestEl.textContent = best;

    /* ── spec §4 numbers ─────────────────────────────────── */
    const GROUND = H - 58;
    const START = { x: 84, y: GROUND - 44 };
    const GRAV = 1800, RAD = 7;
    const A0 = -55 * Math.PI / 180, ARANGE = 35 * Math.PI / 180, ASPEED = Math.PI / 2;
    const CHARGE_MS = 450, SPD0 = 700, SPD1 = 1400;
    const WIND_MAX = 80, THROWS = 20, ROUND_MS = 60000, STREAK_MS = 1600;
    const ROWS = [{ x: 330 }, { x: 470 }, { x: 610 }];
    const TR = 21;                      // 42 px wide target

    let phase = 'idle';                 // idle | aim | flight | over
    let ang = A0, charging = false, chargeT0 = 0, charge = 0;
    let ball = null, wind = 0, score = 0, throwsLeft = THROWS;
    let hits = 0, streak = 0, bestStreak = 0, lastHitAt = -1e9, mult = 1;
    let roundT0 = 0, elapsed = 0, trauma = 0, hitstop = 0, runs = [];
    let tNow = 0, paused = false;

    /* pooled particles: 60 slots, reused, nothing allocated in the loop */
    const P = new Float32Array(60 * 6);   // x, y, vx, vy, life, kind
    let pHead = 0;
    function burst(x, y, n, kind) {
      for (let i = 0; i < n; i++) {
        const o = (pHead++ % 60) * 6;
        P[o] = x; P[o + 1] = y;
        P[o + 2] = rnd(-90, 90); P[o + 3] = rnd(-150, -20);
        P[o + 4] = 1; P[o + 5] = kind;
      }
    }
    function stepParticles(dt) {
      for (let i = 0; i < 60; i++) {
        const o = i * 6;
        if (P[o + 4] <= 0) continue;
        P[o + 4] -= dt * 1.6;
        P[o] += P[o + 2] * dt; P[o + 1] += P[o + 3] * dt;
        P[o + 3] += 900 * dt;
      }
    }

    function makeTargets() {
      return ROWS.map((r, i) => ({
        x: r.x, y: GROUND - 60 - i * 46, r: TR,
        alive: true, tele: 0, squash: 0, hitAt: -1e9, drift: rnd(.4, .9), ph: rnd(0, 6)
      }));
    }
    let targets = makeTargets();

    function reset() {
      phase = 'aim'; score = 0; throwsLeft = THROWS; hits = 0; streak = 0; bestStreak = 0;
      mult = 1; lastHitAt = -1e9; ball = null; charge = 0; charging = false; ang = A0;
      trauma = 0; hitstop = 0; elapsed = 0; roundT0 = performance.now(); tNow = 0;
      wind = rnd(-WIND_MAX, WIND_MAX); targets = makeTargets(); runs = readRuns();
    }

    function startRound() { reset(); ensureLoop(); }

    function speedFor(c) { return SPD0 + (SPD1 - SPD0) * c; }

    function throwNow(angle, c) {
      const sp = speedFor(c);
      ball = { x: START.x, y: START.y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp, bounced: false, dead: 0, trail: [] };
      throwsLeft--; phase = 'flight'; charging = false; charge = 0;
    }

    function endThrow() {
      ball = null;
      if (throwsLeft <= 0) return finish();
      phase = 'aim';
      wind = rnd(-WIND_MAX, WIND_MAX);       // wind only changes between throws
      if (streak && performance.now() - lastHitAt > STREAK_MS) { streak = 0; mult = 1; }
    }

    function finish() {
      phase = 'over';
      runs = readRuns(); runs.push(score); runs.sort((a, b) => b - a); runs = runs.slice(0, 5);
      writeRuns(runs);
      if (score > best) { best = score; writeNum(K_BEST, best); if (bestEl) bestEl.textContent = best; if (window.Senses) Senses.chime(); }
    }

    function step(dt) {
      if (hitstop > 0) { hitstop -= dt; return; }
      tNow += dt;
      if (phase === 'aim' || phase === 'flight') elapsed += dt;
      if (charging) charge = Math.min(1, (performance.now() - chargeT0) / CHARGE_MS);

      /* targets drift and respawn with a 350 ms telegraph */
      for (const t of targets) {
        t.y = GROUND - 60 - Math.sin(tNow * t.drift + t.ph) * 26 - (t.r === TR ? 0 : 0);
        if (!t.alive) { t.tele -= dt; if (t.tele <= 0) { t.alive = true; t.squash = 0; } }
        if (t.squash > 0) t.squash = Math.max(0, t.squash - dt * 11);
      }
      stepParticles(dt);
      trauma = Math.max(0, trauma - dt * 1.6);

      if (phase === 'flight' && ball) {
        ball.vy += GRAV * dt;
        ball.x += (ball.vx + wind) * dt;
        ball.y += ball.vy * dt;
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 40) ball.trail.shift();

        for (const t of targets) {
          if (!t.alive) continue;
          if (Math.hypot(ball.x - t.x, ball.y - t.y) < t.r * 1.15) {
            t.alive = false; t.tele = .35; t.hitAt = tNow; t.squash = 1;
            const now = performance.now();
            streak = (now - lastHitAt < STREAK_MS) ? streak + 1 : 1;
            lastHitAt = now;
            bestStreak = Math.max(bestStreak, streak);
            mult = Math.min(5, streak);
            score += 100 * mult; hits++;
            hitstop = 0.05;                       // 50 ms, light hit
            trauma = Math.min(1, trauma + .18);
            burst(ball.x, ball.y, 10, 1);
            if (window.Senses) Senses.chime(mult);
            ball = null; endThrow();
            break;
          }
        }

        if (ball && ball.y > GROUND - RAD) {
          if (!ball.bounced) {
            ball.y = GROUND - RAD; ball.vy = -Math.abs(ball.vy) * 0.35; ball.vx *= 0.72;
            ball.bounced = true; ball.dead = 0.4;         // dead 400 ms after the bounce
            burst(ball.x, GROUND, 4, 0);
            if (window.Senses) Senses.thud();
          } else { ball = null; endThrow(); }
        }
        if (ball && ball.bounced) { ball.dead -= dt; if (ball.dead <= 0) { ball = null; endThrow(); } }
        if (ball && (ball.x > W + 40 || ball.x < -40 || ball.y > H + 40)) { ball = null; endThrow(); }
      }

      if ((phase === 'aim' || phase === 'flight') && (elapsed * 1000 > ROUND_MS || throwsLeft <= 0 && !ball)) {
        if (!ball && throwsLeft <= 0) finish();
        else if (elapsed * 1000 > ROUND_MS) finish();
      }
    }

    function predict(angle, c) {
      const sp = speedFor(c);
      const s = { x: START.x, y: START.y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp };
      const dt = 1 / 60, pts = [];
      for (let i = 0; i < 300; i++) {
        s.vy += GRAV * dt; s.x += (s.vx + wind) * dt; s.y += s.vy * dt;
        if (i % 3 === 0) pts.push({ x: s.x, y: s.y });
        if (s.y > GROUND - RAD) { pts.push({ x: s.x, y: GROUND - RAD, land: true }); break; }
        if (s.x > W + 60 || s.x < -60) break;
      }
      return pts;
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0d1c26'); sky.addColorStop(.45, '#24404d'); sky.addColorStop(1, '#5d7d88');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(W * .72, GROUND - 150, 10, W * .72, GROUND - 150, 340);
      glow.addColorStop(0, 'rgba(233,161,90,.26)'); glow.addColorStop(1, 'rgba(233,161,90,0)');
      g.fillStyle = glow; g.fillRect(0, 0, W, H);

      g.fillStyle = 'rgba(238,243,242,.16)';
      g.beginPath(); g.moveTo(0, GROUND - 40);
      for (let x = 0; x <= W; x += 24) g.lineTo(x, GROUND - 104 - Math.abs(Math.sin(x / 210)) * 54);
      g.lineTo(W, GROUND); g.lineTo(0, GROUND); g.fill();
      g.fillStyle = 'rgba(10,22,28,.85)';
      g.beginPath(); g.moveTo(0, GROUND - 10);
      for (let x = 0; x <= W; x += 30) g.lineTo(x, GROUND - 44 - Math.abs(Math.cos(x / 140)) * 26);
      g.lineTo(W, GROUND); g.lineTo(0, GROUND); g.fill();
      const sl = g.createLinearGradient(0, GROUND, 0, H);
      sl.addColorStop(0, '#eef4f5'); sl.addColorStop(1, '#c3d2d6');
      g.fillStyle = sl; g.fillRect(0, GROUND, W, H - GROUND);
      g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, GROUND, W, 2);

      g.save();
      if (!reduce && trauma > .01) {
        const m = trauma * trauma * 8;
        g.translate((Math.random() - .5) * m, (Math.random() - .5) * m);
      }

      /* wind: 40 drifting streaks and a 10 px arrow */
      const dir = wind >= 0 ? 1 : -1, strength = Math.abs(wind) / WIND_MAX;
      g.strokeStyle = 'rgba(238,243,242,' + (.10 + strength * .22) + ')'; g.lineWidth = 1.2;
      for (let i = 0; i < 40; i++) {
        const sy = (i * 53 % (H - 40)) + 8;
        const sx = ((tNow * (40 + strength * 120) * dir + i * 97) % (W + 200)) - 100;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + 16 * dir, sy - 1.5); g.stroke();
      }
      g.strokeStyle = 'rgba(238,243,242,.75)'; g.lineWidth = 2;
      const ax = W - 108, ay = 96, al = 10 + strength * 22;
      g.beginPath(); g.moveTo(ax - al * dir, ay); g.lineTo(ax + al * dir, ay); g.stroke();
      g.beginPath(); g.moveTo(ax + al * dir, ay);
      g.lineTo(ax + al * dir - 7 * dir, ay - 4); g.lineTo(ax + al * dir - 7 * dir, ay + 4); g.closePath(); g.fill();
      g.font = '600 10px ui-monospace, monospace'; g.textAlign = 'center';
      g.fillStyle = 'rgba(238,243,242,.55)'; g.fillText('WIND', ax, ay + 20); g.textAlign = 'left';

      /* targets: three depth rows, silhouettes tell the row apart */
      for (const t of targets) {
        if (!t.alive) {
          if (t.tele > 0) {                      // 350 ms snow puff where the next one appears
            const k = 1 - t.tele / .35;
            g.strokeStyle = 'rgba(238,243,242,' + (.35 * (1 - k)) + ')'; g.lineWidth = 2;
            g.beginPath(); g.arc(t.x, t.y, 8 + k * 26, 0, 7); g.stroke();
          }
          continue;
        }
        const sq = t.squash > 0 ? 1 + Math.sin(t.squash * Math.PI) * .2 : 1;
        g.save(); g.translate(t.x, t.y); g.scale(1 / sq, sq);
        g.strokeStyle = 'rgba(238,243,242,.85)'; g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, t.r, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(238,243,242,.4)'; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, t.r * .62, 0, 7); g.stroke();
        g.fillStyle = 'rgba(233,161,90,.9)';
        g.beginPath(); g.arc(0, 0, t.r * .26, 0, 7); g.fill();
        g.restore();
        if (tNow - t.hitAt < 1.1) {
          g.font = '700 15px ui-monospace, monospace'; g.textAlign = 'center';
          g.fillStyle = '#f6d8b4';
          g.fillText('+' + (100 * mult), t.x, t.y - t.r - 18 - (tNow - t.hitAt) * 34);
          g.textAlign = 'left';
        }
      }

      /* thrower, crouching with the charge (never a power bar) */
      const crouch = charging ? 6 + charge * 10 : 0;
      g.fillStyle = ink;
      g.beginPath(); g.arc(START.x, START.y - 42 + crouch * .5, 8, 0, 7); g.fill();
      g.fillRect(START.x - 8, START.y - 34 + crouch * .5, 16, 30 - crouch * .5);
      g.fillStyle = snow;
      g.beginPath(); g.arc(START.x + 12, START.y - 22 + crouch * .6, 5, 0, 7); g.fill();

      /* aim: first 60% of the arc, landing ring fades in over the last 100 ms */
      if (phase === 'aim' && charging) {
        const pts = predict(ang, charge);
        const cut = Math.max(1, Math.floor(pts.length * .6));
        g.strokeStyle = 'rgba(238,243,242,.5)'; g.lineWidth = 2;
        g.setLineDash([4, 6]);
        g.beginPath(); g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < cut; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke(); g.setLineDash([]);
        const land = pts[pts.length - 1];
        const left = CHARGE_MS - (performance.now() - chargeT0);
        if (land && land.land && left < 100) {
          const a = 1 - Math.max(0, left) / 100;
          g.strokeStyle = 'rgba(233,161,90,' + (.35 + a * .55) + ')'; g.lineWidth = 2;
          g.beginPath(); g.arc(land.x, land.y, 12 + a * 6, 0, 7); g.stroke();
        }
      }

      if (ball) {
        for (let i = 1; i < ball.trail.length; i++) {
          const a = i / ball.trail.length;
          g.strokeStyle = 'rgba(238,243,242,' + (a * .45) + ')'; g.lineWidth = 1 + a * 3;
          g.beginPath(); g.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y); g.lineTo(ball.trail[i].x, ball.trail[i].y); g.stroke();
        }
        g.fillStyle = '#fff'; g.beginPath(); g.arc(ball.x, ball.y, RAD, 0, 7); g.fill();
        g.strokeStyle = 'rgba(157,195,216,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(ball.x, ball.y, RAD, 0, 7); g.stroke();
      }

      for (let i = 0; i < 60; i++) {
        const o = i * 6;
        if (P[o + 4] <= 0) continue;
        g.fillStyle = 'rgba(255,255,255,' + Math.min(1, P[o + 4]) * .9 + ')';
        g.beginPath(); g.arc(P[o], P[o + 1], P[o + 5] ? 2.4 : 1.8, 0, 7); g.fill();
      }
      g.restore();

      /* HUD: score with the streak underline, best always beside it */
      g.font = '600 15px ui-monospace, monospace'; g.textAlign = 'left';
      g.fillStyle = snow; g.fillText('SCORE ' + String(score).padStart(4, '0'), 22, 32);
      const sw = g.measureText('SCORE 0000').width;
      if (streak > 1) {
        const k = Math.max(0, 1 - (performance.now() - lastHitAt) / STREAK_MS);
        g.fillStyle = 'rgba(242,193,78,.9)'; g.fillRect(22, 38, sw * k, 3);
        g.fillStyle = '#f2c14e'; g.font = '600 12px ui-monospace, monospace';
        g.fillText('x' + mult, 22 + sw + 10, 34);
      }
      g.font = '600 12px ui-monospace, monospace';
      g.fillStyle = 'rgba(238,243,242,.55)';
      g.fillText('BEST ' + best, 22, 56);
      const left = Math.max(0, ROUND_MS / 1000 - elapsed);
      g.textAlign = 'right';
      g.fillText(throwsLeft + ' THROWS · ' + left.toFixed(0) + 'S', W - 22, 56);
      g.textAlign = 'left';

      if (phase === 'idle') {
        g.textAlign = 'center'; g.fillStyle = snow; g.font = '400 26px Georgia, serif';
        g.fillText('Snowball', W / 2, H / 2 - 40);
        g.font = '600 13px ui-monospace, monospace'; g.fillStyle = 'rgba(238,243,242,.75)';
        g.fillText('PRESS SPACE TO START · HOLD TO CHARGE · RELEASE TO THROW', W / 2, H / 2);
        g.textAlign = 'left';
      }

      if (phase === 'over') {
        g.fillStyle = 'rgba(6,10,13,.82)'; g.fillRect(0, 0, W, H);
        g.textAlign = 'center'; g.fillStyle = snow; g.font = '400 32px Georgia, serif';
        g.fillText('Round over', W / 2, 92);
        g.font = '600 22px ui-monospace, monospace'; g.fillStyle = '#f2c14e';
        g.fillText('SCORE ' + score, W / 2, 132);
        g.font = '600 13px ui-monospace, monospace'; g.fillStyle = 'rgba(238,243,242,.8)';
        const acc = THROWS - throwsLeft > 0 ? Math.round(hits / (THROWS - throwsLeft) * 100) : 0;
        g.fillText('BEST ' + best + '   ·   ACCURACY ' + acc + '%   ·   LONGEST STREAK ' + bestStreak, W / 2, 162);
        g.fillStyle = 'rgba(238,243,242,.55)'; g.font = '600 11px ui-monospace, monospace';
        g.fillText('TOP RUNS', W / 2, 198);
        g.font = '600 13px ui-monospace, monospace';
        runs.forEach((r, i) => {
          g.fillStyle = i === 0 ? '#f2c14e' : 'rgba(238,243,242,.75)';
          g.fillText((i + 1) + '.  ' + r, W / 2, 220 + i * 20);
        });
        g.fillStyle = 'rgba(238,243,242,.6)'; g.font = '600 12px ui-monospace, monospace';
        g.fillText('PRESS SPACE TO PLAY AGAIN', W / 2, H - 24);
        g.textAlign = 'left';
      }
      if (paused && phase !== 'over' && phase !== 'idle') {
        g.fillStyle = 'rgba(6,10,13,.55)'; g.fillRect(0, 0, W, H);
        g.textAlign = 'center'; g.fillStyle = snow; g.font = '600 14px ui-monospace, monospace';
        g.fillText('PAUSED', W / 2, H / 2); g.textAlign = 'left';
      }
    }

    /* ── fixed 60 Hz loop, max 3 steps, render interpolated ── */
    let raf = 0, acc = 0, prev = 0, running = false;
    const STEP = 1 / 60;
    function frame(now) {
      if (!running) return;
      const dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now;
      if (!paused) {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n < 3) { step(STEP); acc -= STEP; n++; }
        if (n === 3) acc = 0;
      }
      draw();
      raf = requestAnimationFrame(frame);
    }
    function ensureLoop() {
      if (running) return;
      running = true; prev = performance.now(); acc = 0;
      raf = requestAnimationFrame(frame);
    }

    function setAngFromPoint(p) {
      const a = Math.atan2(-(p.y - START.y), Math.max(20, p.x - START.x));
      ang = clamp(a, A0 - ARANGE, A0 + ARANGE);
    }
    const pos = e => {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
    };

    /* pointer: hold anywhere to charge, drag to aim, release to throw */
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      try { cv.focus({ preventScroll: true }); } catch (err) { cv.focus(); }
      ensureLoop();
      if (phase === 'over' || phase === 'idle') { startRound(); return; }
      if (phase !== 'aim') return;
      setAngFromPoint(pos(e));
      charging = true; chargeT0 = performance.now(); charge = 0;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    });
    cv.addEventListener('pointermove', e => { if (charging && phase === 'aim') setAngFromPoint(pos(e)); });
    cv.addEventListener('pointerup', e => {
      if (!charging || phase !== 'aim') return;
      charging = false;
      const c = clamp((performance.now() - chargeT0) / CHARGE_MS, 0, 1);
      throwNow(ang, c);
    });
    cv.addEventListener('pointercancel', () => { charging = false; charge = 0; });

    /* keyboard: A/D or arrows aim at 90 deg/s, space charges, release throws */
    cv.tabIndex = 0;
    cv.setAttribute('role', 'application');
    cv.setAttribute('aria-label', 'Snowball. A and D or arrow keys aim, hold space to charge, release to throw.');
    const held = { left: false, right: false };
    cv.addEventListener('focus', () => { cv.style.outline = '2px solid rgba(233,161,90,.9)'; cv.style.outlineOffset = '2px'; });
    cv.addEventListener('blur', () => {
      cv.style.outline = '';
      held.left = held.right = false;
      if (charging) { charging = false; charge = 0; }
      if (phase === 'aim' || phase === 'flight') paused = true;
    });
    cv.addEventListener('focus', () => { paused = false; });
    cv.addEventListener('keydown', e => {
      const k = e.code;
      if (k === 'Space' || k === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        ensureLoop();
        if (phase === 'idle' || phase === 'over') { startRound(); return; }
        if (phase === 'aim' && !charging) { charging = true; chargeT0 = performance.now(); charge = 0; }
        return;
      }
      if (k === 'ArrowLeft' || k === 'KeyA') { held.left = true; e.preventDefault(); }
      if (k === 'ArrowRight' || k === 'KeyD') { held.right = true; e.preventDefault(); }
    });
    cv.addEventListener('keyup', e => {
      const k = e.code;
      if (k === 'Space' || k === 'Enter') {
        e.preventDefault();
        if (charging && phase === 'aim') {
          charging = false;
          const c = clamp((performance.now() - chargeT0) / CHARGE_MS, 0, 1);
          throwNow(ang, c);
        }
        return;
      }
      if (k === 'ArrowLeft' || k === 'KeyA') held.left = false;
      if (k === 'ArrowRight' || k === 'KeyD') held.right = false;
    });
    addEventListener('blur', () => { if (phase === 'aim' || phase === 'flight') paused = true; });
    addEventListener('focus', () => { paused = false; });

    /* aim steering runs on its own fixed step so the angle is never frame-dependent */
    setInterval(() => {
      if (paused || phase !== 'aim') return;
      const d = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      if (d) ang = clamp(ang + d * ASPEED / 60, A0 - ARANGE, A0 + ARANGE);
    }, 1000 / 60);

    ensureLoop();
    draw();

    if (window.AltDev && window.AltDev.debug) {
      window.__snow = {
        state: () => ({ phase, score, throwsLeft, hits, streak, mult, best, wind, charge, ang, elapsed, hits_played: THROWS - throwsLeft }),
        throwAt: (deg, c) => { if (phase === 'idle' || phase === 'over') startRound(); ang = deg * Math.PI / 180; throwNow(ang, c); return true; },
        targets: () => targets.map(t => ({ x: Math.round(t.x), y: Math.round(t.y), r: t.r, alive: t.alive })),
        predict: (deg, c) => predict(deg * Math.PI / 180, c),
        start: () => { startRound(); return true; }
      };
    }
  })();
})();
