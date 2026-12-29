/* reveal.js — the hero lifts the photograph and shows the drawing under it.

   One extra image, no engine. The plate carries a second sheet, the same ridge
   drawn in pencil, and the pointer moves a soft hole over it. Nothing is
   fetched and nothing is shown until a real mouse actually moves: a touch
   screen has no pointer to carry, so it keeps the still photograph and the
   extra bytes are never spent there. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var plate = document.querySelector('.plate[data-plate="0"] .plate__reveal');
  if (!plate) return;

  var raf = 0, x = 0, y = 0, armed = false;

  function paint() {
    raf = 0;
    plate.style.setProperty('--rx', x + 'px');
    plate.style.setProperty('--ry', y + 'px');
    document.documentElement.classList.add('has-reveal');
  }

  window.addEventListener('pointermove', function (event) {
    if (reduce.matches) return;
    if (event.pointerType && event.pointerType !== 'mouse') return;
    if (!armed) {
      armed = true;
      var src = plate.getAttribute('data-reveal-src');
      if (src) plate.setAttribute('src', src);
    }
    x = event.clientX;
    y = event.clientY;
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: true });

  /* the pointer leaving the window leaves the photograph whole again */
  document.addEventListener('pointerleave', function () {
    plate.style.setProperty('--rx', '-999px');
    plate.style.setProperty('--ry', '-999px');
  });
})();
