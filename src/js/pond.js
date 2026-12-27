/* pond.js — a still pool on the ledge at 4,700 m.
   Drag the surface and it answers: rings spread, the wind from the weather layer
   stirs it, and a hard pull cracks the ice. Nothing here is scripted animation;
   the surface is a wave simulation you are pushing around. */
(function(){
  var cv = document.getElementById('pond-canvas');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var W = 1200, H = 420;
  var COLS = 110, ROWS = 36;
  var prev = new Float32Array(COLS * ROWS);
  var curr = new Float32Array(COLS * ROWS);
  var damp = .985;

  var cracks = [];
  var wind = 0, windT = 0;
  var running = true, visible = true, last = 0;

  function idx(x, y){ return y * COLS + x; }

  function drop(px, py, power){
    var cx = Math.round(px / W * (COLS - 1));
    var cy = Math.round(py / H * (ROWS - 1));
    if (cx < 1 || cy < 1 || cx > COLS - 2 || cy > ROWS - 2) return;
    for (var dy = -2; dy <= 2; dy++){
      for (var dx = -2; dx <= 2; dx++){
        var d = Math.hypot(dx, dy);
        if (d > 2.4) continue;
        var i = idx(cx + dx, cy + dy);
        prev[i] = Math.max(-1.1, Math.min(1.1, prev[i] - power * (1 - d / 2.6)));
      }
    }
  }

  function step(){
    for (var y = 1; y < ROWS - 1; y++){
      for (var x = 1; x < COLS - 1; x++){
        var i = idx(x, y);
        var v = (prev[i - 1] + prev[i + 1] + prev[i - COLS] + prev[i + COLS]) * .5 - curr[i];
        curr[i] = v * damp;
      }
    }
    var t = prev; prev = curr; curr = t;
  }

  function draw(now){
    /* the water itself */
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0c2634');
    g.addColorStop(.55, '#123a4a');
    g.addColorStop(1, '#061620');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* the surface: one polyline per row, lifted by the height field */
    for (var y = 1; y < ROWS - 1; y += 2){
      var first = true, peak = 0;
      ctx.beginPath();
      for (var x = 1; x < COLS - 1; x++){
        var h = prev[idx(x, y)];
        if (Math.abs(h) > peak) peak = Math.abs(h);
        var px = x / (COLS - 1) * W;
        var py = y / (ROWS - 1) * H + h * 15;
        if (first){ ctx.moveTo(px, py); first = false; }
        else ctx.lineTo(px, py);
      }
      var a = .035 + Math.min(.42, peak * .85);
      ctx.strokeStyle = 'rgba(198,232,244,' + a.toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    /* light on the crests */
    ctx.globalCompositeOperation = 'lighter';
    for (var yy = 2; yy < ROWS - 2; yy += 3){
      for (var xx = 2; xx < COLS - 2; xx += 2){
        var hv = prev[idx(xx, yy)];
        if (hv > .16){
          var px2 = xx / (COLS - 1) * W;
          var py2 = yy / (ROWS - 1) * H + hv * 15;
          ctx.fillStyle = 'rgba(226,244,252,' + Math.min(.42, hv * 1.2).toFixed(3) + ')';
          ctx.fillRect(px2, py2, 2.2, 1.4);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    /* cracks */
    var t = now / 1000;
    cracks = cracks.filter(function(c){ return t - c.t < 7; });
    for (var ci = 0; ci < cracks.length; ci++){
      var c = cracks[ci];
      var fade = Math.max(0, 1 - (t - c.t) / 7);
      ctx.strokeStyle = 'rgba(236,248,252,' + (fade * .8).toFixed(3) + ')';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(c.pts[0][0], c.pts[0][1]);
      for (var pi = 1; pi < c.pts.length; pi++) ctx.lineTo(c.pts[pi][0], c.pts[pi][1]);
      ctx.stroke();
    }
  }

  function frame(now){
    requestAnimationFrame(frame);
    if (!running || !visible) { last = now; return; }
    var dt = Math.min(48, now - last) / 16.67; last = now;

    /* the wind that is already blowing on the page */
    if (now - windT > 420){
      windT = now;
      var w = window.__weather && window.__weather.state ? window.__weather.state() : null;
      wind = w ? w.wind : 0;
    }
    if (Math.abs(wind) > .05 && Math.random() < .5){
      var edge = Math.random() < .5 ? 1 : COLS - 2;
      prev[idx(edge, 1 + Math.floor(Math.random() * (ROWS - 3)))] += wind * .022;
    }

    if (!reduce) step();
    draw(now);
  }

  /* ── dragging the surface ─────────────────────────────── */
  var down = false, lastPt = null, lastT = 0, crackT = 0;

  function local(e){
    var r = cv.getBoundingClientRect();
    return {x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height)};
  }

  cv.addEventListener('pointerdown', function(e){
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    down = true;
    var p = local(e);
    lastPt = p; lastT = performance.now();
    drop(p.x, p.y, .55);
  });

  cv.addEventListener('pointermove', function(e){
    if (!down) return;
    var p = local(e);
    var now = performance.now();
    var dx = p.x - lastPt.x, dy = p.y - lastPt.y;
    var dist = Math.hypot(dx, dy);
    var speed = dist / Math.max(1, now - lastT) * 1000;
    drop(p.x, p.y, Math.min(1.1, .16 + dist * .022));
    /* a hard pull cracks the ice */
    if (speed > 850 && now - crackT > 260){
      crackT = now;
      var pts = [[p.x, p.y]];
      var ang = Math.random() * 6.2832;
      for (var s = 0; s < 4; s++){
        ang += (Math.random() - .5) * 1.1;
        var len = 18 + Math.random() * 46;
        var nx = pts[pts.length - 1][0] + Math.cos(ang) * len;
        var ny = pts[pts.length - 1][1] + Math.sin(ang) * len;
        pts.push([nx, ny]);
      }
      cracks.push({pts: pts, t: now / 1000});
      if (cracks.length > 26) cracks.shift();
      if (window.Senses) Senses.thud();
    }
    lastPt = p; lastT = now;
  });

  function up(){ down = false; lastPt = null; }
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', up);

  /* only run while the pond is on screen */
  if ('IntersectionObserver' in window){
    new IntersectionObserver(function(es){
      visible = es[0].isIntersecting;
    }, {threshold: .05}).observe(cv);
  }
  document.addEventListener('visibilitychange', function(){ running = !document.hidden; });

  /* a few idle rings so the water is never dead */
  for (var i = 0; i < 3; i++) drop(W * (.3 + Math.random() * .4), H * (.35 + Math.random() * .3), .3);

  requestAnimationFrame(frame);

  if (window.AltDev && window.AltDev.debug) {
    window.__pond = {
      state: function(){
        var sum = 0;
        for (var i = 0; i < prev.length; i++) sum += Math.abs(prev[i]);
        return {energy: +(sum / prev.length).toFixed(5), cracks: cracks.length, wind: +wind.toFixed(2), visible: visible};
      },
      drop: function(x, y, p){ drop(x, y, p || 2); }
    };
  }

  /* the pond is drag-only, so there is a second way in: a button, and R while the
     pond has focus. Both do exactly what a centred drag does. */
  var alt = document.getElementById('pond-ripple');
  function ripple(){
    if (!cv) return;
    var r = cv.getBoundingClientRect();
    var cx = r.width / 2, cy = r.height / 2;
    if (typeof window.__pondDrop === 'function') { window.__pondDrop(cx, cy); return; }
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + cx, clientY: r.top + cy, bubbles: true, pointerType: 'mouse' }));
    cv.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + cx, clientY: r.top + cy, bubbles: true, pointerType: 'mouse' }));
  }
  if (alt) alt.addEventListener('click', ripple);
  addEventListener('keydown', function(e){
    if ((e.key === 'r' || e.key === 'R') && document.activeElement === alt) { e.preventDefault(); ripple(); }
  });
})();
