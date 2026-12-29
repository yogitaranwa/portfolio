/* leafin.js — a sheet arrives the way a page turns.

   The sketchbook on the home page turns its own plates by hand, with a leaf
   that swings on the spine and throws a shadow on the page it is leaving. The
   board in the viewer and the CV sheet are the same kind of object: a sheet of
   paper. They open the same way, a leaf falling from the spine with its own
   shading running across it, so the two surfaces belong to the same book
   instead of fading in like a web panel.

   Nothing here changes layout: the transform is applied and then removed, and
   under reduced motion the sheet is simply there. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var DUR = 640;
  var EASE = 'cubic-bezier(.2,.72,.24,1)';

  /* the leaf is the element itself; the shade is a child so it turns with it */
  function play(el) {
    if (!el || reduce.matches || !el.animate) return;
    var shade = el.querySelector('.leafin__shade');
    if (!shade) {
      shade = document.createElement('i');
      shade.className = 'leafin__shade';
      shade.setAttribute('aria-hidden', 'true');
      el.appendChild(shade);
    }
    var prevPos = el.style.position;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';

    var leaf = el.animate([
      { transform: 'perspective(1900px) rotateY(84deg) rotateX(-1.5deg)', transformOrigin: 'left center', filter: 'brightness(.78)' },
      { transform: 'perspective(1900px) rotateY(0deg) rotateX(0deg)', transformOrigin: 'left center', filter: 'brightness(1)' }
    ], { duration: DUR, easing: EASE, fill: 'none' });

    var veil = shade.animate([
      { opacity: 0.72 },
      { opacity: 0.34, offset: 0.42 },
      { opacity: 0 }
    ], { duration: DUR, easing: EASE, fill: 'none' });

    function done() {
      if (prevPos === 'static') el.style.position = '';
      shade.style.opacity = '0';
    }
    leaf.addEventListener('finish', done);
    leaf.addEventListener('cancel', done);
  }

  window.LeafIn = { play: play };
})();
