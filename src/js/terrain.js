/* terrain.js — the mountain itself answers the pointer.
   The stage leans a few pixels with the cursor and the content leans the other
   way so it reads as depth; a press on the scenery kicks up snow.

   It only writes a transform when the value actually changed, and the loop stops
   once the lean has settled, so a still pointer costs nothing. It runs on the
   home stage and on the inner pages' shared stage alike. */
(function(){
  var stage = document.getElementById('stage') || document.querySelector('.stage');
  var climb = document.getElementById('climb');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !stage) return;

  var tx = 0, ty = 0, cx = 0, cy = 0;
  var wx = 0, wy = 0;                 /* what is currently written to the DOM */
  var running = false, raf = 0;

  function write(){
    var sx = (cx * -14), sy = (cy * -9);
    if (Math.abs(sx - wx) > .02 || Math.abs(sy - wy) > .02){
      wx = sx; wy = sy;
      stage.style.transform = 'translate3d(' + sx.toFixed(2) + 'px,' + sy.toFixed(2) + 'px,0)';
      if (climb) climb.style.transform = 'translate3d(' + (cx * 4).toFixed(2) + 'px,' + (cy * 3).toFixed(2) + 'px,0)';
    }
  }

  function frame(){
    cx += (tx - cx) * .05;
    cy += (ty - cy) * .05;
    write();
    var settled = Math.abs(tx - cx) < .002 && Math.abs(ty - cy) < .002;
    if (settled){ cx = tx; cy = ty; write(); running = false; raf = 0; return; }
    raf = requestAnimationFrame(frame);
  }

  function kick(){
    if (running) return;
    running = true;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  addEventListener('pointermove', function(e){
    tx = (e.clientX / innerWidth - .5) * 2;
    ty = (e.clientY / innerHeight - .5) * 2;
    kick();
  }, {passive: true});

  document.addEventListener('visibilitychange', function(){
    if (document.hidden){ running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  });

  addEventListener('pointerdown', function(e){
    var t = e.target;
    if (t && t.closest && t.closest('a, button, canvas, input, .cab, .ridge, .pond__frame, .easel__frame, .crs__track, .lightbox')) return;
    if (window.__weather && window.__weather.burst) window.__weather.burst(e.clientX, e.clientY, 14);
    stage.style.transition = 'transform .12s ease-out';
    stage.style.transform = 'translate3d(' + (cx * -14 + 6).toFixed(2) + 'px,' + (cy * -9 - 4).toFixed(2) + 'px,0)';
    wx = cx * -14 + 6; wy = cy * -9 - 4;
    setTimeout(function(){ stage.style.transition = ''; }, 140);
  }, {passive: true});

  if (window.AltDev && window.AltDev.debug) {
    window.__terrain = {
      state: function(){ return {cx: +cx.toFixed(3), cy: +cy.toFixed(3), running: running, transform: stage.style.transform}; },
      burst: function(x, y){ if (window.__weather && window.__weather.burst) return window.__weather.burst(x, y, 12); }
    };
  }
})();
