/* films.js — the three real clips.

   The clips ship at two sizes: the full 2560x1440 encode and a 1280x720 encode.
   Which one a visitor gets is decided here, before any byte is requested:

     - a phone, or any screen under 900 px wide, gets 720p
     - Save-Data, a 2G/3G connection or a device reporting 2 GB or less gets 720p
     - prefers-reduced-motion, or Save-Data on, gets the poster and no video at all

   The poster is always in the markup, so the frame is never empty while this
   decides. Nothing is fetched until the clip is close to the viewport. */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var conn = navigator.connection || {};
  var saveData = !!conn.saveData;
  var slow = /^(slow-)?2g$|^3g$/.test(conn.effectiveType || '');
  var small = Math.min(screen.width, innerWidth) < 900;
  var lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2;
  var pick720 = small || saveData || slow || lowMem;

  function sourceFor(v) {
    var full = v.getAttribute('data-src');
    if (!full) return null;
    if (!pick720) return full;
    return full.replace(/\.mp4$/, '-720.mp4');
  }

  function hydrate(v) {
    if (v.dataset.hydrated) return;
    var src = sourceFor(v);
    if (!src) return;
    v.dataset.hydrated = '1';
    v.preload = 'auto';
    v.src = src;
  }

  var hero = document.getElementById('hero-video');
  if (hero && !(reduce.matches || saveData)) {
    hydrate(hero);
    hero.loop = false;
    hero.style.transition = 'opacity .55s ease';
    hero.addEventListener('timeupdate', function () {
      if (!hero.duration) return;
      hero.style.opacity = (hero.duration - hero.currentTime < .55) ? '0' : '1';
    });
    hero.addEventListener('ended', function () {
      try { hero.currentTime = 0; } catch (e) {}
      hero.style.opacity = '1';
      hero.play().catch(function () {});
    });
    document.addEventListener('altitude:entered', function () { hero.play().catch(function () {}); });
    hero.play().catch(function () {});
  }

  /* band films: no loop, freeze on the last frame, mark done */
  var bands = document.querySelectorAll('.vband__video');
  Array.prototype.forEach.call(bands, function (v) {
    v.loop = false;
    /* the summit band draws itself now: its clip is the fallback, so it only
       hydrates when the terrain has stepped aside */
    if (v.closest('[data-terrain3d],[data-platefilm]') && !v.closest('[data-platefilm-off],[data-terrain3d-off]')) {
      v.dataset.hydrated = 'skip';
      v.style.display = 'none';
      /* when the terrain steps aside it says so, and the clip comes back
         through this one path, source and play included */
      function on3dOff() {
        v.dataset.hydrated = '';
        v.style.display = '';
        v.addEventListener('ended', function () { v.classList.add('is-done'); });
        if (reduce.matches || saveData) return;
        hydrate(v);
        v.play().catch(function () {});
      }
      document.addEventListener('terrain3d:off', on3dOff);
      document.addEventListener('platefilm:off', on3dOff);
      return;
    }
    v.addEventListener('ended', function () { v.classList.add('is-done'); });
    if (reduce.matches || saveData) { v.dataset.hydrated = 'skip'; return; }
  });

  /* only fetch a clip when it is within one screen of arriving */
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var v = entries[i].target;
        if (entries[i].isIntersecting) hydrate(v);
        else if (v.dataset.hydrated === '1' && !v.paused) v.pause();
      }
    }, { rootMargin: '100% 0px' });
    Array.prototype.forEach.call(bands, function (v) { io.observe(v); });
  } else {
    Array.prototype.forEach.call(bands, hydrate);
  }
})();
