/* weather.js — one snow field for the whole site, on every page.
   The pointer parts it and leaves a wake, a fast move sends a gust, a drag pulls
   it along. Density and speed follow altitude: calm at base, thin and quick at
   the summit. The camera and the mic, when switched on, drive the same field. */
(function(){
  var d = document;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduce.matches) return;                    /* fully off for reduced motion */

  var c = d.createElement('canvas');
  c.className = 'weather';
  c.setAttribute('aria-hidden', 'true');
  d.body.appendChild(c);
  var x = c.getContext('2d', {alpha: true});

  var W = 0, H = 0, dpr = 1;
  var flakes = [];
  var pointer = {x: -9999, y: -9999, px: -9999, py: -9999, vx: 0, vy: 0, live: false};
  var drag = {on: false, x: 0, y: 0, dx: 0, dy: 0};
  var gust = {x: 0, y: 0, power: 0};
  var progress = 0;
  var wind = 0;
  var audio = {level: 0, blow: 0};
  var cam = null;
  var running = true, raf = 0, last = 0;

  var MAX = matchMedia('(pointer: coarse)').matches ? 90 : 170;
  var bursts = [];

  /* a puff of snow, thrown up where the scenery was pressed */
  function burst(px, py, n){
    n = n || 12;
    for (var i = 0; i < n; i++){
      var f = {
        x: px + (Math.random() - .5) * 30,
        y: py + (Math.random() - .5) * 16,
        r: .8 + Math.random() * 2.2,
        vy: -.7 - Math.random() * 1.9,
        vx: (Math.random() - .5) * 1.6,
        a: .35 + Math.random() * .45,
        ph: Math.random() * 6.283,
        m: .6 + Math.random() * .8,
        life: 1
      };
      flakes.push(f);
      bursts.push(f);
    }
    if (flakes.length > MAX * 1.9) flakes.splice(0, flakes.length - Math.round(MAX * 1.9));
  }

  function count(){ return Math.round(MAX * (1 - .42 * progress)); }

  function seed(){
    flakes = [];
    var n = count();
    for (var i = 0; i < n; i++) flakes.push(make(true));
  }

  function make(anywhere){
    var a = .14 + Math.random() * .5;
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -10,
      r: .6 + Math.random() * 1.9,
      vy: .10 + Math.random() * .42,
      vx: -.10 + Math.random() * .20,
      a: a,
      /* the colour string is built once per flake, not once per flake per frame:
         at 170 flakes that was 170 strings and 170 fillStyle changes a frame */
      c: 'rgba(255,250,246,' + a + ')',
      ph: Math.random() * 6.283,
      m: .5 + Math.random() * .9
    };
  }

  function size(){
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = c.clientWidth || innerWidth;
    H = c.clientHeight || innerHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }
  size();
  addEventListener('resize', size);

  function readProgress(){
    var v = parseFloat(getComputedStyle(d.documentElement).getPropertyValue('--sp'));
    if (isNaN(v)){
      var max = d.body.scrollHeight - innerHeight;
      v = max > 0 ? (scrollY / max) : .35;
    }
    progress = Math.max(0, Math.min(1, v));
  }

  addEventListener('pointermove', function(e){
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.live = true;
  }, {passive: true});
  addEventListener('pointerleave', function(){ pointer.live = false; pointer.x = pointer.y = -9999; });
  addEventListener('pointerdown', function(e){
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.dx = drag.dy = 0;
  });
  addEventListener('pointerup', function(){ drag.on = false; drag.dx = drag.dy = 0; });
  addEventListener('pointercancel', function(){ drag.on = false; drag.dx = drag.dy = 0; });
  addEventListener('pointermove', function(e){
    if (!drag.on) return;
    drag.dx = drag.dx * .6 + (e.clientX - drag.x) * .4;
    drag.dy = drag.dy * .6 + (e.clientY - drag.y) * .4;
    drag.x = e.clientX; drag.y = e.clientY;
  }, {passive: true});

  d.addEventListener('visibilitychange', function(){
    running = !d.hidden;
    if (running){ last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
    else if (raf){ cancelAnimationFrame(raf); raf = 0; }
  });

  function readSenses(){
    var S = window.Senses;
    if (!S) return;
    cam = S.camera ? S.camera() : null;
    var a = S.audio ? S.audio() : null;
    if (a){ audio.level = a.level; audio.blow = a.blow; }
    if (cam && cam.active){
      pointer.x = cam.x; pointer.y = cam.y; pointer.live = true;
      if (cam.motion > .16){ gust.x = 0; gust.y = 0; gust.power = Math.min(1, gust.power + cam.motion); }
    }
  }

  function frame(now){
    raf = requestAnimationFrame(frame);
    if (!running) return;
    var dt = Math.min(48, now - last) / 16.67; last = now;
    readProgress();
    readSenses();

    var pvx = pointer.x - pointer.px, pvy = pointer.y - pointer.py;
    if (pointer.live && (Math.abs(pvx) > .01 || Math.abs(pvy) > .01)){
      pointer.vx = pointer.vx * .7 + pvx * .3;
      pointer.vy = pointer.vy * .7 + pvy * .3;
      var sp = Math.hypot(pointer.vx, pointer.vy);
      if (sp > 26){
        gust.power = Math.min(1, gust.power + Math.min(.5, sp / 240));
        gust.x = pointer.vx / sp; gust.y = pointer.vy / sp;
      }
    }
    pointer.px = pointer.x; pointer.py = pointer.y;
    gust.power *= Math.pow(.94, dt);

    wind = Math.sin(now / 5200) * .55 + Math.sin(now / 1900) * .18;
    var boost = audio.level * .8 + audio.blow * 1.6;
    var speed = (.35 + 1.15 * progress) * (1 + boost * .9);

    x.clearRect(0, 0, W, H);

    for (var i = 0; i < flakes.length; i++){
      var f = flakes[i];
      f.y += f.vy * speed * dt * 1.35;
      f.x += (f.vx + wind * .55 * (1 + progress * .6) + Math.sin(now / 900 + f.ph) * .16) * dt * speed;

      if (pointer.live){
        var dx = f.x - pointer.x, dy = f.y - pointer.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < 24000){
          var dist = Math.sqrt(d2) || 1;
          var push = (155 - dist) / 155;
          if (push > 0){
            f.x += dx / dist * push * 2.6 * dt;
            f.y += dy / dist * push * 1.7 * dt;
          }
        }
      }

      if (gust.power > .01){
        var g = gust.power * (18 + 30 * f.m) * dt;
        f.x += gust.x * g;
        f.y += gust.y * g * .55;
      }

      if (drag.on && (drag.dx || drag.dy)){
        var ddx = f.x - drag.x, ddy = f.y - drag.y;
        if (ddx * ddx + ddy * ddy < 40000){
          f.x += drag.dx * .22 * f.m * dt;
          f.y += drag.dy * .22 * f.m * dt;
        }
      }

      if (audio.blow > .05){
        f.x += (audio.blow * 2.6 + audio.level * 1.2) * dt * f.m;
        f.y -= audio.blow * .9 * dt;
      }

      if (f.life !== undefined){
        f.life -= dt * .014;
        f.vy *= .985;
      } else if (f.y > H + 8){ f.y = -8; f.x = Math.random() * W; }
      if (f.x < -12) f.x = W + 12;
      if (f.x > W + 12) f.x = -12;

      x.beginPath();
      x.arc(f.x, f.y, f.r, 0, 6.2832);
      x.fillStyle = f.c;
      x.fill();
    }

    if (bursts.length){
      for (var b = bursts.length - 1; b >= 0; b--){
        if (flakes.indexOf(bursts[b]) === -1 || bursts[b].life <= 0){
          var at = flakes.indexOf(bursts[b]);
          if (at > -1) flakes.splice(at, 1);
          bursts.splice(b, 1);
        }
      }
    }

    if (drag.on){ drag.dx *= .82; drag.dy *= .82; }
    if (flakes.length !== count() && Math.random() < .08){
      if (flakes.length < count()) flakes.push(make(false));
      else flakes.pop();
    }
  }

  last = performance.now();
  raf = requestAnimationFrame(frame);

  window.__weather = {
    state: function(){
      return {
        flakes: flakes.length, progress: +progress.toFixed(3), wind: +wind.toFixed(3),
        gust: +gust.power.toFixed(3), gustDir: [+gust.x.toFixed(2), +gust.y.toFixed(2)],
        pointer: pointer.live ? [Math.round(pointer.x), Math.round(pointer.y)] : null,
        dragging: drag.on, audio: {level: +audio.level.toFixed(3), blow: +audio.blow.toFixed(3)},
        camActive: !!(cam && cam.active)
      };
    },
    burst: burst,
    sample: function(x, y, r){
      r = r || 90;
      var n = 0;
      for (var i = 0; i < flakes.length; i++){
        var dx = flakes[i].x - x, dy = flakes[i].y - y;
        if (dx * dx + dy * dy < r * r) n++;
      }
      return n;
    }
  };

  if (location.search.indexOf('still=1') > -1){
    if (raf) cancelAnimationFrame(raf);
    raf = 0; running = false;
    readProgress();
    for (var j = 0; j < flakes.length; j++){
      var q = flakes[j];
      x.beginPath(); x.arc(q.x, q.y, q.r, 0, 6.2832);
      x.fillStyle = 'rgba(255,250,246,' + q.a + ')'; x.fill();
    }
  }
})();
