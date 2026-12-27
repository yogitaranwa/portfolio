/* Rope Team — seven crossings on a snow bridge, one partner, one hidden temperament.
   BELAY (hold the rope) or GO (cross now). Both go and a plank goes. Three planks is the bridge.
   The number that matters at the end is not minutes saved, it is how many of the partner's
   choices you read correctly. */
(function () {
  const cv = document.getElementById('rope');
  if (!cv) return;
  const g = cv.getContext('2d');
  const readEl = document.getElementById('rope-read');
  const W = 720, H = 420;
  const ink = '#070b0e', snow = '#eef3f2', ice = '#9dc3d8', ember = '#e9a15a', moss = '#9ab07a';

  const CROSSINGS = 7;
  const TEMPERS = ['Steady', 'Testing', 'Mirror'];

  let st = null, raf = 0, last = 0;
  let hitstop = 0, trauma = 0;
  const parts = [];

  function reset(seed) {
    const temper = TEMPERS[Math.floor(Math.random() * TEMPERS.length)];
    st = {
      temper,
      planks: 3,
      cross: 1,
      minutes: 0,
      reads: 0,
      prevMine: null,
      waiting: false,       // waiting for the player's choice this crossing
      reveal: 0,            // ms of reveal time left
      lastMine: null,
      lastTheirs: null,
      over: false,
      won: false,
      log: [],
    };
    if (readEl) readEl.textContent = '0';
    hitstop = 0; trauma = 0; parts.length = 0;
  }

  function theirChoice() {
    if (st.temper === 'Steady') return Math.random() < 0.78 ? 'belay' : 'go';
    if (st.temper === 'Testing') return Math.random() < 0.45 ? 'belay' : 'go';
    // Mirror copies what you did last time, and opens by trusting you
    return st.prevMine === 'go' ? 'go' : 'belay';
  }

  function play(mine) {
    if (!st || st.over || !st.waiting) return;
    st.waiting = false;
    const theirs = theirChoice();
    st.lastMine = mine; st.lastTheirs = theirs;
    // read = you correctly anticipated them (exploited their belay, or protected against their go)
    if ((theirs === 'belay' && mine === 'go') || (theirs === 'go' && mine === 'belay')) {
      st.reads++;
      if (readEl) readEl.textContent = st.reads;
    }
    if (mine === 'go' && theirs === 'belay') { st.minutes += 3; }
    else if (mine === 'belay' && theirs === 'belay') { st.minutes += 1; }
    else if (mine === 'belay' && theirs === 'go') { st.minutes += 0; }
    else {
      // both go: the bridge loses a plank, and from crossing four it loses two
      st.planks -= st.cross >= 4 ? 2 : 1;
      hitstop = 0.05; trauma = .5;
      burst(W / 2, H - 120, 18, snow);
    }
    st.prevMine = mine;
    st.log.push({ mine, theirs });
    if (st.planks <= 0) { st.over = true; st.won = false; hitstop = 0.09; trauma = .7; return; }
    if (st.cross >= CROSSINGS) { st.over = true; st.won = true; return; }
    st.cross++;
    st.reveal = 900;
    st.waiting = true;      // next crossing is live straight away
  }

  function burst(x, y, n, colour) {
    for (let i = 0; i < n && parts.length < 120; i++)
      parts.push({ x, y, vx: (Math.random() - .5) * 200, vy: -Math.random() * 160, life: .6, colour });
  }

  function draw(dt) {
    const shake = trauma > 0 ? trauma * trauma * 8 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

    g.fillStyle = ink; g.fillRect(-20, -20, W + 40, H + 40);
    // the bridge
    const planksY = H - 150;
    for (let i = 0; i < 3; i++) {
      const x = 90 + i * 200;
      const gone = i >= st.planks;
      g.fillStyle = gone ? 'rgba(238,243,242,.07)' : 'rgba(238,243,242,.16)';
      g.fillRect(x, planksY, 160, 16);
    }
    // rope from you to your partner
    g.strokeStyle = ember; g.lineWidth = 3;
    g.beginPath(); g.moveTo(150, planksY - 40); g.quadraticCurveTo(W / 2, planksY + 90, W - 150, planksY - 40); g.stroke();
    // two climbers
    g.fillStyle = snow;
    g.beginPath(); g.arc(150, planksY - 52, 12, 0, 7); g.fill();
    g.fillStyle = ice;
    g.beginPath(); g.arc(W - 150, planksY - 52, 12, 0, 7); g.fill();

    // last reveal
    if (st.lastMine && st.reveal > 0) {
      g.fillStyle = 'rgba(238,243,242,.85)'; g.font = '400 17px "JetBrains Mono", monospace'; g.textAlign = 'center';
      g.fillText('you ' + st.lastMine.toUpperCase() + ' · they ' + st.lastTheirs.toUpperCase(), W / 2, planksY + 120);
    }

    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt * 1.5;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.colour; g.fillRect(p.x, p.y, 3, 3); g.globalAlpha = 1;
    }

    // hud
    g.textAlign = 'left'; g.fillStyle = snow; g.font = '400 15px "JetBrains Mono", monospace';
    g.fillText('CROSSING ' + Math.min(st.cross, CROSSINGS) + ' / ' + CROSSINGS, 22, 34);
    g.textAlign = 'right'; g.fillStyle = 'rgba(238,243,242,.6)';
    g.fillText('PLANKS ' + Math.max(0, st.planks) + ' · ' + st.minutes + ' MIN', W - 22, 34);

    // the partner's last choices, so reading them happens on screen and not in your head
    const hist = st.log.slice(-4);
    for (let i = 0; i < 4; i++) {
      const x = 22 + i * 26, y = 52;
      const e = hist[i];
      g.fillStyle = !e ? 'rgba(238,243,242,.10)' : (e.theirs === 'belay' ? ice : ember);
      g.fillRect(x, y, 18, 10);
    }
    // Mirror announces itself once it is actually copying you
    let mirrors = 0;
    for (let i = 1; i < st.log.length; i++) if (st.log[i].theirs === st.log[i - 1].mine) mirrors++;
    if (st.log.length >= 3 && mirrors >= 2) {
      g.fillStyle = 'rgba(154,176,122,.9)'; g.font = '400 12px "JetBrains Mono", monospace'; g.textAlign = 'left';
      g.fillText('MIRRORS YOU', 132, 62);
    }

    if (!st.over && st.waiting) {
      g.textAlign = 'center'; g.fillStyle = 'rgba(238,243,242,.75)'; g.font = '400 15px "JetBrains Mono", monospace';
      g.fillText('BELAY OR GO', W / 2, 96);
    }
    if (st.over) {
      g.fillStyle = 'rgba(7,11,14,.74)'; g.fillRect(0, 0, W, H);
      g.textAlign = 'center';
      g.fillStyle = st.won ? moss : ember; g.font = '400 34px Georgia, serif';
      g.fillText(st.won ? 'across' : 'the bridge went', W / 2, H / 2 - 40);
      g.fillStyle = snow; g.font = '400 17px "JetBrains Mono", monospace';
      g.fillText('you read them ' + st.reads + ' of ' + CROSSINGS, W / 2, H / 2 + 4);
      g.fillStyle = 'rgba(238,243,242,.7)'; g.font = '400 15px "JetBrains Mono", monospace';
      g.fillText('they were ' + st.temper.toLowerCase() + ' · ' + st.minutes + ' min saved', W / 2, H / 2 + 40);
      g.fillStyle = 'rgba(238,243,242,.5)';
      g.fillText('SPACE TO ROPE UP AGAIN', W / 2, H / 2 + 78);
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (hitstop > 0) { hitstop -= dt; draw(dt); return; }
    if (st.reveal > 0) st.reveal -= dt * 1000;
    if (trauma > 0) trauma = Math.max(0, trauma - 1.6 * dt);
    draw(dt);
  }

  function start() { reset(); st.waiting = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }

  window.addEventListener('keydown', e => {
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { if (st.waiting) { play('belay'); e.preventDefault(); } }
    else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') { if (st.waiting) { play('go'); e.preventDefault(); } }
    else if (e.code === 'Space' || e.key === 'Enter') { if (!st || st.over) { start(); e.preventDefault(); } }
  });
  cv.addEventListener('pointerdown', e => {
    if (st.over) { start(); return; }
    const r = cv.getBoundingClientRect();
    play((e.clientX - r.left) < r.width / 2 ? 'belay' : 'go');
  });

  reset(); st.waiting = false; raf = requestAnimationFrame(frame);
  if (window.AltDev && window.AltDev.local) window.__rope = { start, play, get state() { return st; } };
})();
