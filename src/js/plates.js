/* plates.js — the stage only downloads the mountain you have climbed to.

   Each plate's sources sit in the markup as data-srcset/data-src. This promotes
   one when its band is about to arrive, so a phone at base camp fetches the two
   hero layers and nothing else. A hard load, a deep link or the screenshot
   renderer promotes everything at once, because those all need the whole scene.

   Before this, every plate downloaded at once: 3.6 MB of wide crops on a 390 px
   screen that could only ever show one of them. */
(function () {
  var plates = [].slice.call(document.querySelectorAll('.plate[data-band]'));
  if (!plates.length) return;

  var ALL = /[?&](still|at|sec)=/.test(location.search);

  function load(plate) {
    if (!plate || plate.dataset.loaded) return;
    plate.dataset.loaded = '1';
    [].forEach.call(plate.querySelectorAll('source[data-srcset]'), function (s) {
      s.srcset = s.dataset.srcset;
      s.removeAttribute('data-srcset');
    });
    [].forEach.call(plate.querySelectorAll('img[data-src]'), function (img) {
      if (img.dataset.srcset) {
        img.srcset = img.dataset.srcset;
        img.removeAttribute('data-srcset');
      }
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
  }

  function loadAround(i) {
    if (ALL) { plates.forEach(load); return; }
    load(plates[i]);
    load(plates[i - 1]);
    load(plates[i + 1]);
  }

  /* app.js announces the band it is in; the stage answers */
  document.addEventListener('altitude:band', function (e) {
    loadAround(e.detail && typeof e.detail.i === 'number' ? e.detail.i : 0);
  });

  /* no event yet (an inner page, or a browser that never scrolled): the first
     plate is the one on screen, so it can never wait for one */
  load(plates[0]);
  window.addEventListener('load', function () {
    setTimeout(function () { loadAround(0); }, 900);
    setTimeout(function () { if (!plates[1] || !plates[1].dataset.loaded) loadAround(0); }, 2400);
  });
})();
