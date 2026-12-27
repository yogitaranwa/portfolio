/* carousel.js — LinkedIn posts and Instagram cards.
   Native horizontal scroll + scroll-snap does the moving; this adds arrows, dots,
   mouse drag and keyboard, and hides all of it when a row does not overflow. */
(function(){
  var rows = [].slice.call(document.querySelectorAll('[data-crs]'));
  if (!rows.length) return;
  var rm = matchMedia('(prefers-reduced-motion: reduce)');

  rows.forEach(function(crs){
    var track  = crs.querySelector('[data-crs-track]');
    if (!track) return;
    var ui     = crs.querySelector('[data-crs-ui]');
    var prev   = crs.querySelector('[data-crs-prev]');
    var next   = crs.querySelector('[data-crs-next]');
    var dotsBox= crs.querySelector('[data-crs-dots]');
    var count  = crs.querySelector('[data-crs-count]');
    var cards  = [].slice.call(track.children);
    if (!cards.length) return;

    /* dots follow the positions the row can actually settle on, so none of them
       point past the end when the last screenful already shows the final card */
    var dots = [];
    function positions(){
      var s = step();
      if (!s) return 1;
      return Math.max(1, Math.ceil(maxScroll() / s - 0.02) + 1);
    }
    function buildDots(){
      var n = positions();
      if (dots.length === n) return;
      if (dotsBox){
        dotsBox.textContent = '';
        dots = [];
        for (var i = 0; i < n; i++){
          (function(i){
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'crs__dot';
            b.setAttribute('aria-label', 'Go to position ' + (i + 1));
            b.addEventListener('click', function(){ go(i); });
            dotsBox.appendChild(b);
            dots.push(b);
          })(i);
        }
      }
    }

    function gap(){
      var cs = getComputedStyle(track);
      var g = parseFloat(cs.columnGap || cs.gap);
      return isNaN(g) ? 0 : g;
    }
    function step(){ return cards[0].getBoundingClientRect().width + gap(); }
    function maxScroll(){ return Math.max(0, track.scrollWidth - track.clientWidth); }
    function index(){
      var s = step(), m = maxScroll();
      if (!s) return 0;
      if (m > 4 && track.scrollLeft >= m - 2) return positions() - 1;
      return Math.max(0, Math.round(track.scrollLeft / s));
    }
    function go(i){
      var i2 = Math.max(0, Math.min(Math.max(0, positions() - 1), i));
      var x = Math.min(i2 * step(), maxScroll());
      try { track.scrollTo({left: x, behavior: rm.matches ? 'auto' : 'smooth'}); }
      catch (e) { track.scrollLeft = x; }
    }
    function update(){
      var m = maxScroll(), s = track.scrollLeft;
      if (prev) prev.disabled = s <= 2;
      if (next) next.disabled = s >= m - 2;
      crs.classList.toggle('has-left', s > 2);
      crs.classList.toggle('has-right', s < m - 2);
      var idx = Math.min(dots.length - 1, Math.max(0, index()));
      dots.forEach(function(d, i){ d.setAttribute('aria-current', i === idx ? 'true' : 'false'); });
      if (count) count.textContent = (idx + 1) + ' / ' + dots.length;
    }
    function measure(){
      buildDots();
      var over = maxScroll() > 4;
      crs.classList.toggle('is-on', over);
      if (!over && prev && next){ prev.disabled = true; next.disabled = true; }
      update();
    }

    if (prev) prev.addEventListener('click', function(){ go(index() - 1); });
    if (next) next.addEventListener('click', function(){ go(index() + 1); });

    var tick = false;
    track.addEventListener('scroll', function(){
      if (tick) return;
      tick = true;
      requestAnimationFrame(function(){ tick = false; update(); });
    }, {passive: true});

    track.addEventListener('keydown', function(e){
      var k = e.key;
      if (k === 'ArrowRight'){ e.preventDefault(); go(index() + 1); }
      else if (k === 'ArrowLeft'){ e.preventDefault(); go(index() - 1); }
      else if (k === 'Home'){ e.preventDefault(); go(0); }
      else if (k === 'End'){ e.preventDefault(); go(positions() - 1); }
    });

    /* mouse drag — touch and trackpads already scroll natively */
    var down = false, startX = 0, startLeft = 0, moved = false, suppress = false;
    track.addEventListener('pointerdown', function(e){
      if (e.pointerType === 'touch' || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
      track.style.scrollSnapType = 'none';
    });
    track.addEventListener('pointermove', function(e){
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5){
        moved = true;
        if (track.setPointerCapture){ try { track.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (!moved) return;
      track.scrollLeft = startLeft - dx;
    });
    function endDrag(){
      if (!down) return;
      down = false;
      track.style.scrollSnapType = '';
      if (moved){
        suppress = true;
        go(Math.round(track.scrollLeft / step()));
        setTimeout(function(){ suppress = false; }, 80);
      }
      moved = false;
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerleave', endDrag);
    track.addEventListener('click', function(e){
      if (suppress){ e.preventDefault(); e.stopPropagation(); }
    }, true);
    track.addEventListener('dragstart', function(e){ e.preventDefault(); });

    measure();
    addEventListener('resize', measure);
    addEventListener('load', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    setTimeout(measure, 400);
  });
})();
