/* climb.js — the final pitch, 6,100 m to 7,000 m.
   The swing bar stays. Every fourth hold is a rest ledge, grips come in three
   types you can tell apart by silhouette, and the weather moves on its own clock.
   Miss and you lose a grip; lose all three and you drop to the last camp you passed. */
(function(){
  var ridge = document.getElementById('ridge');
  if (!ridge) return;
  var cv = document.getElementById('ridge-canvas');
  var ctx = cv.getContext('2d');
  var W = 1200, H = 620;
  var gAlt = document.getElementById('game-alt');
  var gLives = document.getElementById('game-lives');
  var gBest = document.getElementById('game-best');
  var overlay = document.getElementById('ridge-overlay');
  var startBtn = document.getElementById('ridge-start');

  var K_BEST = 'altitude.climb.best';
  function readNum(k, d){ try { var v = parseInt(localStorage.getItem(k), 10); return isNaN(v) ? d : v; } catch (e) { return d; } }
  function writeNum(k, v){ try { localStorage.setItem(k, String(v)); } catch (e) {} }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BASE = 6100, TOP = 7000, CAMPS = [6100, 6400, 6700, 7000];
  var STEP = 1 / 60;
  var GRACE = .09;            /* 90 ms late-grab window, in bar units */
  var TYPES = {
    solid:     { name: 'SOLID',     win: 1.00, speed: 1.00 },
    crumbling: { name: 'CRUMBLING', win: .88, speed: 1.06 },
    icy:       { name: 'ICY',       win: .76, speed: 1.14 }
  };

  var S = {
    playing: false, height: BASE, cam: BASE, grips: 3, best: readNum(K_BEST, 0),
    holds: [], idx: 0, marker: 0, dir: 1, sweeping: false,
    window: { at: .5, w: .34 }, holdMs: 0,
    gust: 0, gustT: 0, gustNext: 7000, telegraph: 0,
    whiteout: 0, whiteoutDone: false,
    elapsed: 0, hitstop: 0, trauma: 0, flash: 0, failT: 0,
    toast: '', toastT: 0, card: '', cardT: 0, accent: '224,138,94',
    planted: 0, slips: 0, atSummit: false
  };

  if (gBest) gBest.textContent = Math.max(0, S.best).toLocaleString('en-US');

  /* ── the route: her work, hold by hold ─────────────────────────────────
     Every non-ledge hold carries the name of something she actually shipped,
     in the order it was built. The face is the CV: nineteen holds, one flag. */
  var PROJECTS = [
    'MARKETDRIFT', 'AGRIHIVE', 'STORYTAG', 'GANCHIBI', 'POWERPARITY',
    'CODELOOM', 'SEMANTICWORTH', 'DYNAMICATLAS', 'ARTGRID', 'DOCUEXTRACT',
    'MARWARI OCR', 'SOCIALSCOUT', 'METEOVORTEX', 'MESHPIXELS', 'DRAMASAGA',
    'KUBERNETES LOCUTOR', 'RENDELLO'
  ];

  function buildRoute(){
    S.holds = [];
    var h = BASE, i = 0, plain = 0;
    var order = ['solid', 'solid', 'crumbling', 'icy'];
    while (h < TOP){
      var step = 60;
      var zig = Math.sin(i * .9) * 190;
      var ledge = (i + 1) % 4 === 0;
      var type = ledge ? 'solid' : order[plain % order.length];
      var name = ledge ? 'REST LEDGE' : PROJECTS[plain % PROJECTS.length];
      if (!ledge) plain++;
      S.holds.push({
        h: Math.min(TOP, h + step),
        x: 600 + zig + (Math.random() * 60 - 30),
        gain: step,
        ledge: ledge,
        type: type,
        name: name,
        wide: ledge ? .52 : .34
      });
      h += step; i++;
    }
    S.idx = 0;
  }

  function pxFor(metres){ return H * .62 - (metres - S.cam) * .78; }

  function say(text, ms){ S.toast = text; S.toastT = ms || 1600; }
  function card(text, ms){ S.card = text; S.cardT = ms || 900; }

  function hold(){ return S.holds[Math.min(S.idx, S.holds.length - 1)]; }

  function newWindow(){
    var h = hold();
    var wide = h ? h.wide : .34;
    var type = h && !h.ledge ? TYPES[h.type] : TYPES.solid;
    var gustMul = S.gust > 0 ? (S.gust > 0 ? 1.2 : 1) : 1;
    var w = .34 * type.win * (wide / .34);
    w = Math.max(.17, Math.min(.55, w));
    S.window = { at: .28 + Math.random() * .44, w: w };
    S.holdMs = 0;
  }

  function paintHud(){
    if (gAlt) gAlt.textContent = Math.round(S.height).toLocaleString('en-US');
    if (gLives) gLives.textContent = '●'.repeat(Math.max(0, S.grips)) + '○'.repeat(Math.max(0, 3 - S.grips));
    var climbed = Math.max(0, Math.round(S.height) - BASE);
    if (climbed > S.best){
      S.best = climbed; writeNum(K_BEST, S.best);
      if (gBest) gBest.textContent = S.best.toLocaleString('en-US');
      if (window.Senses) Senses.chime();
    }
  }

  function start(){
    reset(true);
    S.playing = true;
    ridge.classList.add('is-playing');
    if (overlay) overlay.style.pointerEvents = 'none';
    say('PRESS WHEN THE MARKER IS IN THE GREEN', 2400);
  }
  if (startBtn) startBtn.addEventListener('click', start);

  function reset(full){
    S.grips = 3; S.slips = 0; S.planted = 0; S.marker = 0; S.dir = 1; S.sweeping = false;
    S.atSummit = false; S.trauma = 0; S.flash = 0; S.toast = ''; S.toastT = 0;
    S.card = ''; S.cardT = 0; S.gust = 0; S.gustT = 0; S.gustNext = 7000; S.telegraph = 0;
    S.whiteout = 0; S.whiteoutDone = false; S.whiteoutAt = 22 + Math.random() * 8;
    S.elapsed = 0; S.hitstop = 0; S.failT = 0;
    S.accent = '224,138,94'; S.holdMs = 0;
    if (full){ S.height = BASE; S.cam = BASE; buildRoute(); }
    newWindow();
    paintHud();
    ridge.classList.remove('is-won');
  }

  /* ── fail and plant ────────────────────────────────────── */
  function slip(){
    var h = hold();
    if (h && h.ledge) { plant(); return; }                 /* a ledge cannot fail */
    if (S.elapsed < 15) { plant(); return; }               /* the first 15 s cannot fail */
    S.slips++; S.grips--;
    S.trauma = Math.min(1, S.trauma + .55);                /* trauma 0.55 */
    S.flash = 1; S.hitstop = .09; S.failT = .6;            /* 90 ms hitstop, then slide + fall */
    if (window.Senses) Senses.thud();
    say('SLIPPED · THE ICE DID NOT HOLD', 1600);
    S.height = Math.max(BASE, S.height - 45);
    S.idx = Math.max(0, S.idx - 1);
    if (S.grips <= 0){
      var camp = BASE;
      for (var i = 0; i < CAMPS.length; i++) if (CAMPS[i] <= S.height) camp = CAMPS[i];
      S.height = camp; S.cam = camp; S.grips = 3;
      buildRoute();
      say('BACK TO ' + camp.toLocaleString('en-US') + ' M · THREE FRESH GRIPS', 2600);
    }
    paintHud();
    newWindow();
  }

  function plant(){
    var h = hold();
    if (!h) return;
    S.planted++;
    if (window.Senses) Senses.tick();
    S.height = Math.min(TOP, S.height + h.gain);
    S.idx++;
    S.flash = .6;
    paintHud();
    for (var c = 0; c < CAMPS.length; c++){
      if (Math.round(S.height) === CAMPS[c] && CAMPS[c] !== BASE){
        card(CAMPS[c] === TOP ? 'SUMMIT · 7,000 M' : 'CAMP · ' + CAMPS[c].toLocaleString('en-US') + ' M', 900);
        S.accent = CAMPS[c] === TOP ? '242,193,78' : '150,240,190';
      }
    }
    if (S.height >= TOP - 1){
      S.height = TOP; S.atSummit = true; S.playing = false;
      var sum = document.getElementById('ridge-summary');
      if (sum){
        var mins = Math.floor(S.elapsed / 60);
        var secs = Math.round(S.elapsed % 60);
        sum.textContent = S.planted + ' holds planted · ' + S.slips + ' slips · ' +
          (mins ? mins + 'm ' : '') + secs + 's';
      }
      var live = document.getElementById('game-live');
      if (live && sum){
        live.textContent = 'Summit reached. ' + sum.textContent + '.';
      }
      ridge.classList.add('is-won');
      ridge.classList.remove('is-playing');
      if (window.Senses) Senses.chime();
      paintHud();
      return;
    }
    newWindow();
  }

  function press(){
    if (!S.playing || S.hitstop > 0) return;
    if (!S.sweeping){ S.sweeping = true; S.marker = 0; S.dir = 1; return; }
    var d = Math.abs(S.marker - S.window.at);
    var inside = d <= S.window.w / 2;
    var assisted = !inside && d <= S.window.w / 2 + GRACE;   /* 90 ms late-grab, snapped in */
    if (inside || assisted) plant(); else slip();
    S.sweeping = false; S.marker = 0; S.dir = 1;
  }

  /* ── input ─────────────────────────────────────────────── */
  cv.tabIndex = 0;
  cv.setAttribute('role', 'application');
  cv.setAttribute('aria-label', 'Ice climb. Press space or tap when the marker is in the green window.');
  cv.addEventListener('pointerdown', function(e){ e.preventDefault(); try { cv.focus({preventScroll: true}); } catch (err) { cv.focus(); } press(); });
  addEventListener('keydown', function(e){
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    var r = ridge.getBoundingClientRect();
    if (!(r.top < innerHeight && r.bottom > 0)) return;
    if (S.playing){ if (e.code === 'Space'){ e.preventDefault(); press(); } }
    else if (e.key === 'Enter' && !S.atSummit){ e.preventDefault(); start(); }
  });

  /* ── simulation: fixed 60 Hz, max 3 steps a frame ──────── */
  function step(dt){
    if (S.hitstop > 0){ S.hitstop -= dt; return; }
    if (S.failT > 0) S.failT = Math.max(0, S.failT - dt);

    S.elapsed += dt;
    S.trauma = Math.max(0, S.trauma - dt * 1.6);
    S.flash = Math.max(0, S.flash - dt * 2.4);
    if (S.toastT > 0) S.toastT -= dt * 1000;
    if (S.cardT > 0) S.cardT -= dt * 1000;

    /* camera follows with a dead zone of 15% of the stage */
    var target = S.height;
    var drift = (S.cam - target) * .78;
    if (Math.abs(drift) > H * .15 * .78 || S.failT > 0){
      S.cam += (target - S.cam) * (1 - Math.exp(-6 * dt));
    }

    if (!S.playing) return;

    /* weather: a gust every 6 to 9 s, telegraphed 500 ms early */
    S.gustNext -= dt * 1000;
    var h = hold();
    if (h && h.ledge){ S.gust = 0; S.telegraph = 0; }
    else {
      if (S.gustNext <= 500 && S.gustNext > 0 && S.telegraph <= 0) S.telegraph = .5;
      if (S.telegraph > 0) S.telegraph -= dt;
      if (S.gustNext <= 0){
        S.gust = .8; S.gustNext = 6000 + Math.random() * 3000;
        say('GUST · THE SWING RUNS', 1200);
      }
      if (S.gust > 0) S.gust = Math.max(0, S.gust - dt);
    }

    /* one whiteout per run, 2 s, never in the first 20 s */
    if (!S.whiteoutDone && S.elapsed > S.whiteoutAt && S.height > 4700){
      S.whiteout = 2; S.whiteoutDone = true;
      say('WHITEOUT · 2 S', 1400);
    }
    if (S.whiteout > 0) S.whiteout = Math.max(0, S.whiteout - dt);

    /* the grip you are standing on can fail on its own clock */
    if (!S.sweeping && S.playing){
      S.holdMs += dt * 1000;
      if (h && !h.ledge){
        if (h.type === 'crumbling' && S.holdMs > 900){ say('THE HOLD CRUMBLED', 1400); slip(); return; }
        if (h.type === 'icy' && S.holdMs > 900){ say('THE ICE SLID', 1400); slip(); return; }
      }
    }

    if (S.sweeping){
      var speed = .85 * (1 + (S.gust > 0 ? .2 : 0)) * (h && !h.ledge ? TYPES[h.type].speed : 1);
      if (S.failT > 0) speed *= .4;                       /* timeScale 0.4 during the fall */
      S.marker += S.dir * dt * speed;
      if (S.marker >= 1){ S.marker = 1; S.dir = -1; }
      if (S.marker <= 0){ S.marker = 0; S.dir = 1; }
    }
  }

  /* the cabinet only draws while it is on screen: before this, the whole pitch
     was redrawn 60 times a second even from the other end of the page */
  var onScreen = false;
  if ('IntersectionObserver' in window){
    new IntersectionObserver(function(es){
      for (var i = 0; i < es.length; i++) onScreen = es[i].isIntersecting;
    }, { rootMargin: '200px 0px' }).observe(ridge);
  } else onScreen = true;

  var prev = performance.now(), acc = 0;
  function frame(now){
    var dt = Math.min(.1, (now - prev) / 1000); prev = now;
    if (!onScreen && !S.playing){ acc = 0; requestAnimationFrame(frame); return; }
    acc += dt;
    var n = 0;
    while (acc >= STEP && n < 3){ step(STEP); acc -= STEP; n++; }
    if (n === 3) acc = 0;
    draw(now);
    requestAnimationFrame(frame);
  }

  /* ── drawing ───────────────────────────────────────────── */
  var iceGrad = null;
  function draw(now){
    ctx.clearRect(0, 0, W, H);
    if (!iceGrad){
      iceGrad = ctx.createLinearGradient(0, 0, 0, H);
      iceGrad.addColorStop(0, '#12303f'); iceGrad.addColorStop(.55, '#1c4759'); iceGrad.addColorStop(1, '#0a1a23');
    }
    ctx.fillStyle = iceGrad; ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (!reduce && S.trauma > .01){
      var m = S.trauma * S.trauma * 8;                 /* trauma squared, 8 px max */
      ctx.translate((Math.random() - .5) * m, (Math.random() - .5) * m);
    }
    if (S.failT > 0){
      var pull = 1 - .15 * (1 - S.failT / .6);         /* camera pulls back 15% during the fall */
      ctx.translate(W / 2, H / 2); ctx.scale(pull, pull); ctx.translate(-W / 2, -H / 2);
    }

    /* ice texture */
    ctx.globalAlpha = .12; ctx.strokeStyle = '#dff0fa'; ctx.lineWidth = 1.2;
    var off = (S.cam % 200) * .78;
    for (var i = -2; i < 30; i++){
      var y = i * 34 + off;
      ctx.beginPath(); ctx.moveTo(0, y);
      for (var x = 0; x <= W; x += 60) ctx.lineTo(x, y + Math.sin(x * .006 + i) * 14);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* camps */
    for (var c = 0; c < CAMPS.length; c++){
      var cy = pxFor(CAMPS[c]);
      if (cy < -40 || cy > H + 40) continue;
      ctx.strokeStyle = 'rgba(224,138,94,.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(90, cy); ctx.lineTo(W - 90, cy); ctx.stroke();
      ctx.fillStyle = 'rgba(224,138,94,.9)';
      ctx.font = '600 13px ui-monospace, monospace';
      ctx.fillText(CAMPS[c].toLocaleString('en-US') + ' M' + (CAMPS[c] === 7000 ? ' · SUMMIT' : ' · CAMP'), 100, cy - 8);
    }

    /* best line: a thin labelled line across the stage */
    if (S.best > 0){
      var by = pxFor(BASE + S.best);
      if (by > -20 && by < H + 20){
        ctx.strokeStyle = 'rgba(242,193,78,.55)'; ctx.lineWidth = 1;
        ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.moveTo(90, by); ctx.lineTo(W - 90, by); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(242,193,78,.85)'; ctx.font = '600 11px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillText('BEST ' + S.best.toLocaleString('en-US') + ' M', W - 96, by - 6);
        ctx.textAlign = 'left';
      }
    }

    /* holds ahead, silhouettes per type, ledges drawn as bars */
    var vis = S.whiteout > 0 ? .4 : 1;                  /* whiteout cuts visibility to 40% */
    var from = Math.max(0, S.idx - 2), to = Math.min(S.holds.length, S.idx + 9);
    for (var k = from; k < to; k++){
      var h = S.holds[k];
      var hy = pxFor(h.h);
      if (hy < -30 || hy > H + 30) continue;
      var isTarget = (k === S.idx);
      ctx.save(); ctx.translate(h.x, hy);
      ctx.globalAlpha = isTarget ? 1 : vis;
      if (isTarget){
        var pulse = .5 + Math.sin(now / 220) * .5;
        ctx.shadowColor = 'rgba(255,255,255,.85)'; ctx.shadowBlur = 18 + pulse * 22;
        ctx.strokeStyle = 'rgba(255,255,255,' + (.45 + pulse * .45) + ')'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, 22 + pulse * 6, 0, 6.2832); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      if (h.ledge){                                      /* rest ledge: a wide flat bar */
        ctx.fillStyle = isTarget ? '#ffffff' : 'rgba(206,232,246,.72)';
        ctx.fillRect(-34, -4, 68, 9);
        ctx.fillStyle = 'rgba(150,240,190,.9)';
        ctx.fillRect(-34, 5, 68, 2);
      } else if (h.type === 'crumbling'){                /* crumbling: cracked, dashed outline */
        ctx.strokeStyle = isTarget ? '#ffffff' : 'rgba(232,206,196,.75)'; ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-6, -8); ctx.lineTo(8, -6); ctx.lineTo(16, 5); ctx.lineTo(2, 12); ctx.closePath();
        ctx.stroke(); ctx.setLineDash([]);
        if (isTarget && S.holdMs > 400){                 /* cracks at 400 ms */
          ctx.strokeStyle = 'rgba(255,150,120,.85)'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(0, 2); ctx.lineTo(6, -4); ctx.stroke();
        }
      } else if (h.type === 'icy'){                      /* icy: a diamond with a slide tick */
        ctx.fillStyle = isTarget ? '#ffffff' : 'rgba(157,195,216,.8)';
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(13, 0); ctx.lineTo(0, 14); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
        if (isTarget && S.holdMs > 600){
          ctx.strokeStyle = 'rgba(157,195,216,.9)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-4, 18); ctx.lineTo(4, 18); ctx.stroke();
        }
      } else {                                           /* solid: the familiar blob */
        ctx.fillStyle = isTarget ? '#ffffff' : 'rgba(206,232,246,.62)';
        ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-6, -8); ctx.lineTo(8, -6); ctx.lineTo(16, 5); ctx.lineTo(2, 12); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      /* the name of the thing you are about to grab, and of the two ahead */
      if (k >= S.idx && k <= S.idx + 2){
        var ahead = k - S.idx;
        ctx.globalAlpha = isTarget ? .92 : (.42 - ahead * .12);
        ctx.fillStyle = isTarget ? '#f2f5f2' : 'rgba(206,232,246,.85)';
        ctx.font = (isTarget ? '600 12px ' : '500 10px ') + 'ui-monospace, monospace';
        ctx.fillText(h.name, 30, hy + 4);
        ctx.globalAlpha = 1;
      }
    }

    /* climber */
    var climberY = pxFor(S.height);
    var last = S.holds[Math.max(0, S.idx - 1)];
    var cx = last ? last.x : 600;
    if (S.failT > 0 && S.failT > .2) climberY += (0.6 - S.failT) * 120;   /* the slide, then the fall */
    ctx.save();
    ctx.translate(cx, climberY);
    var swing = S.sweeping ? Math.sin(now / 90) * .5 : 0;
    ctx.strokeStyle = '#e9a15a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(-26 + swing * 22, -56); ctx.stroke();
    ctx.fillStyle = 'rgba(242,245,242,.95)';
    ctx.beginPath(); ctx.arc(0, 18, 7, 0, 6.2832); ctx.fill();
    ctx.restore();

    /* weather: gust streaks, telegraphed 500 ms before the gust lands */
    if (S.telegraph > 0 || S.gust > 0){
      var ga = S.gust > 0 ? .22 : .12;
      ctx.globalAlpha = ga; ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 1.4;
      for (var s = 0; s < 16; s++){
        var sy = ((now / 6 + s * 90) % H);
        var sx = ((now / 3 + s * 160) % (W + 300)) - 150;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 70, sy - 10); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (S.whiteout > 0){
      var wa = Math.min(.62, S.whiteout) * .62;
      var wg2 = ctx.createLinearGradient(0, 0, 0, H);
      wg2.addColorStop(0, 'rgba(238,246,250,' + wa + ')');
      wg2.addColorStop(.5, 'rgba(238,246,250,' + (wa * .55) + ')');
      wg2.addColorStop(1, 'rgba(238,246,250,' + wa + ')');
      ctx.fillStyle = wg2; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    /* the flag, once it is planted: the finish has to be a thing you can see */
    if (S.atSummit){
      var fy = pxFor(TOP) - 6;
      ctx.strokeStyle = '#f2f5f2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W - 250, fy + 54); ctx.lineTo(W - 250, fy - 46); ctx.stroke();
      ctx.fillStyle = '#e9a15a';
      ctx.beginPath();
      ctx.moveTo(W - 250, fy - 46);
      ctx.lineTo(W - 196, fy - 30);
      ctx.lineTo(W - 250, fy - 14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(242,245,242,.9)';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText('7,000 M', W - 250, fy + 74);
    }

    /* swing bar */
    var bx = 140, bw = W - 280, by = H - 78, bh = 26;
    ctx.fillStyle = 'rgba(4,10,14,.72)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(242,245,242,.22)'; ctx.lineWidth = 1;
    ctx.strokeRect(bx + .5, by + .5, bw - 1, bh - 1);
    var wx = bx + (S.window.at - S.window.w / 2) * bw;
    var ww = S.window.w * bw;
    var wg = ctx.createLinearGradient(wx, 0, wx + ww, 0);
    wg.addColorStop(0, 'rgba(120,220,160,.32)');
    wg.addColorStop(.5, 'rgba(150,240,190,.58)');
    wg.addColorStop(1, 'rgba(120,220,160,.32)');
    ctx.fillStyle = wg; ctx.fillRect(wx, by + 2, ww, bh - 4);
    ctx.strokeStyle = 'rgba(150,240,190,.9)'; ctx.strokeRect(wx + .5, by + .5, ww - 1, bh - 1);
    var mx = bx + S.marker * bw;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx - 1.5, by - 8, 3, bh + 16);
    ctx.beginPath(); ctx.moveTo(mx - 7, by - 10); ctx.lineTo(mx + 7, by - 10); ctx.lineTo(mx, by - 2); ctx.closePath(); ctx.fill();

    var cur = hold();
    var gripName = cur ? (cur.ledge ? 'REST LEDGE' : TYPES[cur.type].name) : '';
    ctx.fillStyle = 'rgba(242,245,242,.62)';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText(S.sweeping ? 'NOW' : 'PRESS SPACE / TAP TO START THE SWING', bx, by - 22);
    ctx.textAlign = 'right';
    ctx.fillText(gripName + (S.gust > 0 ? ' · GUST' : ''), bx + bw, by - 22);
    ctx.textAlign = 'left';

    /* camp milestone card, 900 ms */
    if (S.cardT > 0){
      var ka = Math.min(1, S.cardT / 260);
      ctx.globalAlpha = ka;
      ctx.font = '600 17px ui-monospace, monospace';
      var cw = ctx.measureText(S.card).width;
      ctx.fillStyle = 'rgba(4,10,14,.86)';
      ctx.fillRect(W / 2 - cw / 2 - 22, 96, cw + 44, 46);
      ctx.strokeStyle = 'rgba(' + S.accent + ',.9)'; ctx.lineWidth = 1.5;
      ctx.strokeRect(W / 2 - cw / 2 - 22.5, 96.5, cw + 43, 45);
      ctx.fillStyle = '#f2f5f2'; ctx.textAlign = 'center';
      ctx.fillText(S.card, W / 2, 126);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }

    if (S.toastT > 0){
      ctx.globalAlpha = Math.min(1, S.toastT / 400);
      ctx.font = '600 15px ui-monospace, monospace';
      var tw = ctx.measureText(S.toast).width;
      ctx.fillStyle = 'rgba(4,10,14,.82)';
      ctx.fillRect(W / 2 - tw / 2 - 18, 26, tw + 36, 40);
      ctx.fillStyle = '#f2f5f2'; ctx.textAlign = 'center';
      ctx.fillText(S.toast, W / 2, 52);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
    }

    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(' + S.accent + ',.95)';
    ctx.fillText('GRIP ' + '●'.repeat(Math.max(0, S.grips)) + '○'.repeat(Math.max(0, 3 - S.grips)), 100, 40);

    if (S.flash > 0){
      ctx.fillStyle = 'rgba(255,120,90,' + (S.flash * .16) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  reset(true);
  requestAnimationFrame(frame);

  if (window.AltDev && window.AltDev.debug) {
    window.__climb = {
      state: function(){
        return { playing: S.playing, height: Math.round(S.height), grips: S.grips, best: S.best,
          marker: +S.marker.toFixed(3), window: S.window, sweeping: S.sweeping,
          grip: (hold() || {}).type, ledge: !!(hold() || {}).ledge, gust: S.gust > 0,
          whiteout: S.whiteout > 0, planted: S.planted, slips: S.slips, summit: S.atSummit,
          toast: S.toast, card: S.card, elapsed: +S.elapsed.toFixed(1) };
      },
      press: function(){ press(); },
      start: function(){ start(); },
      perfect: function(){ if (!S.sweeping) press(); S.marker = S.window.at; press(); },
      skipTo: function(m){ S.height = m; S.cam = m; newWindow(); paintHud(); }
    };
  }
})();
