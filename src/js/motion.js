/* motion.js — the whole interaction layer: cursor, click, scroll, settle, tilt, magnet.
   Everything here is transform/opacity only, rAF-throttled, and switches off under
   prefers-reduced-motion or a coarse pointer. */
(function(){
  var root = document.documentElement;
  var rm = matchMedia('(prefers-reduced-motion: reduce)');
  var touch = matchMedia('(hover: none), (pointer: coarse)').matches;
  var reduced = rm.matches;
  root.classList.add('motion-on');
  if (touch) root.classList.add('touch');

  /* ── scroll: direction + progress ─────────────────────── */
  var lastY = window.scrollY || 0, ticking = false;
  function frameScroll(){
    ticking = false;
    var y = window.scrollY || 0;
    if (Math.abs(y - lastY) > 3){
      root.dataset.dir = y > lastY ? 'down' : 'up';
      lastY = y;
    }
    var max = document.body.scrollHeight - innerHeight;
    root.style.setProperty('--sp', max > 0 ? (y / max).toFixed(4) : '0');
  }
  addEventListener('scroll', function(){ if (!ticking){ ticking = true; requestAnimationFrame(frameScroll); } }, {passive:true});
  frameScroll();

  /* ── parallax: things that are not reveals ────────────── */
  var pxEls = [].slice.call(document.querySelectorAll('.camp__figure, .gallery, .vband, .summit__inner, .arcade__strip'))
    .filter(function(el){ return !el.hasAttribute('data-reveal'); });
  var pxTicking = false;
  function frameParallax(){
    pxTicking = false;
    if (reduced) return;
    var vh = innerHeight;
    for (var i = 0; i < pxEls.length; i++){
      var el = pxEls[i], r = el.getBoundingClientRect();
      if (r.bottom < -160 || r.top > vh + 160) continue;
      var p = (r.top + r.height / 2 - vh / 2) / vh;   // -1 .. 1
      el.style.setProperty('--py', (p * -26).toFixed(1) + 'px');
    }
  }
  addEventListener('scroll', function(){ if (!pxTicking){ pxTicking = true; requestAnimationFrame(frameParallax); } }, {passive:true});
  frameParallax();

  if (touch) return;                       // no pointer theatre on a phone

  /* ── cursor: light, ring, dot, trail ──────────────────── */
  var light = document.createElement('div'); light.className = 'cur-light';
  var ring  = document.createElement('div'); ring.className  = 'cur-ring';
  var dot   = document.createElement('div'); dot.className   = 'cur-dot';
  /* the pointer is a small rabbit */
  if (window.CursorLayer) { [light, ring, dot].forEach(function (n) { window.CursorLayer.register(n); }); }
  var rabbit = document.createElement('div'); rabbit.className = 'cur-rabbit';
  rabbit.innerHTML = '<span class="cur-rabbit__b">' +
    '<svg viewBox="0 0 26 30" width="26" height="30" aria-hidden="true">' +
    '<g fill="none" stroke="#f4f7f4" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M9.4 11.2C8.4 7.4 8 4.4 9.2 2.4c1.1 1.7 1.9 4.6 2.1 8"/>' +
    '<path d="M14.2 10.6c.4-3.8 1.2-6.4 2.4-7.9.8 2 .4 5-.4 8.4"/>' +
    '<path d="M13 10.6c4.4 0 7.2 2.9 7.2 6.5 0 3.4-2.5 5.6-5.5 5.6h-2.6c-3 0-5.5-2.2-5.5-5.6 0-3.6 2.8-6.5 6.4-6.5z"/>' +
    '<path d="M7.7 17.4c-1.4.4-2 1.6-1.6 2.6"/>' +
    '</g><circle cx="15.8" cy="16.2" r="1.05" fill="#f4f7f4"/></svg></span>';
  /* the rabbit is the only pointer a person actually sees, so an overlay that
     mounts the cursor layers must carry it too, or the page loses its pointer */
  if (window.CursorLayer) window.CursorLayer.register(rabbit);
  var trail = document.createElement('canvas'); trail.className = 'cur-trail'; trail.setAttribute('aria-hidden', 'true');
  if (window.CursorLayer) window.CursorLayer.register(trail);
  document.body.appendChild(trail); document.body.appendChild(light);
  document.body.appendChild(ring);  document.body.appendChild(dot);
  document.body.appendChild(rabbit);
  var tctx = trail.getContext('2d');
  var W = 0, H = 0;
  function sizeTrail(){
    var dpr = Math.min(devicePixelRatio || 1, 2);
    W = trail.clientWidth || innerWidth; H = trail.clientHeight || innerHeight;
    trail.width = W * dpr; trail.height = H * dpr;
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  sizeTrail(); addEventListener('resize', sizeTrail);

  var mx = -100, my = -100, lx = -100, ly = -100, rx = -100, ry = -100, seen = false;
  var pts = [];
  var lastMove = -1e9, looping = false;
  addEventListener('pointermove', function(e){
    mx = e.clientX; my = e.clientY;
    lastMove = performance.now();
    if (!looping){ looping = true; requestAnimationFrame(loop); }
    if (!seen){ seen = true; lx = rx = mx; ly = ry = my; document.body.classList.add('has-cur'); }
    pts.push({x: mx, y: my, t: performance.now()});
    if (pts.length > 26) pts.shift();
  }, {passive:true});
  addEventListener('pointerleave', function(){ document.body.classList.remove('has-cur'); });
  addEventListener('pointerdown', function(){
    ring.classList.add('is-down');
    rabbit.classList.remove('is-hop');
    void rabbit.offsetWidth;
    rabbit.classList.add('is-hop');
  });
  addEventListener('pointerup',   function(){ ring.classList.remove('is-down'); });

  function loop(){
    lx += (mx - lx) * .12; ly += (my - ly) * .12;
    rx += (mx - rx) * .28; ry += (my - ry) * .28;
    light.style.transform = 'translate3d(' + lx + 'px,' + ly + 'px,0)';
    ring.style.transform  = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
    dot.style.transform   = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    rabbit.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    if (!reduced){
      tctx.clearRect(0, 0, W, H);
      var now = performance.now();
      for (var i = 1; i < pts.length; i++){
        var a = pts[i-1], b = pts[i];
        var age = (now - b.t) / 420;
        if (age > 1) continue;
        tctx.beginPath();
        tctx.moveTo(a.x, a.y); tctx.lineTo(b.x, b.y);
        tctx.lineWidth = 1.6 * (1 - age);
        tctx.strokeStyle = 'rgba(255,247,242,' + (0.30 * (1 - age)).toFixed(3) + ')';
        tctx.lineCap = 'round';
        tctx.stroke();
      }
      while (pts.length && now - pts[0].t > 460) pts.shift();
    }
    /* a still pointer is the common case: stop the loop, leave the trail clean,
       and start again on the next real move */
    if (!pts.length && performance.now() - lastMove > 420){
      tctx.clearRect(0, 0, W, H);
      looping = false;
      return;
    }
    requestAnimationFrame(loop);
  }

  /* cursor states */
  var HOT = 'a, button, .shot, .arcade__strip, .cab, .entry__go, .btn';
  var SOFT = '.cab__screen canvas, .cab__screen';
  addEventListener('pointerover', function(e){
    var t = e.target;
    if (t.closest && t.closest(SOFT)){ root.dataset.cur = 'soft'; return; }
    if (t.closest && t.closest(HOT)){ root.dataset.cur = 'hot'; return; }
    delete root.dataset.cur;
  }, {passive:true});

  /* ── click ripple ─────────────────────────────────────── */
  var layer = document.createElement('div'); layer.className = 'ripple-layer';
  document.body.appendChild(layer);
  var RIPPLE_ON = 'a, button, .shot, .cab, .cab__screen canvas, .arcade__strip, .entry__go, .btn';
  document.addEventListener('pointerdown', function(e){
    var t = e.target;
    if (!(t.closest && t.closest(RIPPLE_ON))) return;
    var el = document.createElement('span');
    el.className = 'ripple';
    el.style.left = e.clientX + 'px';
    el.style.top  = e.clientY + 'px';
    layer.appendChild(el);
    setTimeout(function(){ el.remove(); }, 620);
  }, {passive:true});

  if (reduced) return;                     // pointer theatre off beyond here

  /* ── magnetic controls ────────────────────────────────── */
  var MAG = '.btn, .entry__go, .arcade__strip';
  document.querySelectorAll(MAG).forEach(function(el){
    el.classList.add('magnet');
    el.addEventListener('pointermove', function(e){
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width/2)) / (r.width/2);
      var dy = (e.clientY - (r.top + r.height/2)) / (r.height/2);
      el.style.setProperty('--mx', (dx * 7).toFixed(2) + 'px');
      el.style.setProperty('--my', (dy * 5).toFixed(2) + 'px');
    });
    el.addEventListener('pointerleave', function(){
      el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px');
    });
  });

  /* ── plate tilt ───────────────────────────────────────── */
  document.querySelectorAll('.camp__figure').forEach(function(fig){
    fig.classList.add('tilts');
    fig.addEventListener('pointermove', function(e){
      var r = fig.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width/2)) / (r.width/2);
      var dy = (e.clientY - (r.top + r.height/2)) / (r.height/2);
      fig.style.setProperty('--ry', (dx * 1.5).toFixed(2) + 'deg');
      fig.style.setProperty('--rx', (dy * -1.2).toFixed(2) + 'deg');
    });
    fig.addEventListener('pointerleave', function(){
      fig.style.setProperty('--ry', '0deg'); fig.style.setProperty('--rx', '0deg');
    });
  });

  /* ── scroll-linked section state (cards + head) ────────── */
  var secs = [].slice.call(document.querySelectorAll('.camp, .arcade, .summit'));
  var sTicking = false;
  function frameSections(){
    sTicking = false;
    var vh = innerHeight;
    for (var i = 0; i < secs.length; i++){
      var el = secs[i], r = el.getBoundingClientRect();
      var mid = r.top + r.height/2;
      var near = Math.max(0, 1 - Math.abs(mid - vh/2) / (vh * .95));
      el.style.setProperty('--near', near.toFixed(3));
      el.classList.toggle('is-near', near > .55);
    }
  }
  addEventListener('scroll', function(){ if (!sTicking){ sTicking = true; requestAnimationFrame(frameSections); } }, {passive:true});
  frameSections();

  /* re-run when motion preference flips */
  rm.addEventListener && rm.addEventListener('change', function(){ reduced = rm.matches; });
})();
