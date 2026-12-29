/* higher-home.js — Higher, mounted on the home page.
   The game itself lives in arcade/games/higher.js and is imported here only
   when the panel is on the page, so the rest of the site never pays for it.
   This file just hands it the live region and the device-local best. */
(function () {
  var host = document.getElementById('higher-mount');
  if (!host) return;
  var live = document.getElementById('game-live');

  function announce(text) {
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () { live.textContent = text; }, 40);
  }
  function readBest() {
    try {
      var v = parseInt(localStorage.getItem('arcade.higher.best'), 10);
      return isNaN(v) ? 0 : v;
    } catch (e) { return 0; }
  }

  import('/src/js/arcade/games/higher.js')
    .then(function (mod) {
      mod.mount(host, {
        announce: announce,
        best: readBest,
        saveBest: function (value) {
          var before = readBest();
          var better = value > before;
          if (better) {
            try { localStorage.setItem('arcade.higher.best', String(value)); } catch (e) {}
          }
          return { best: better ? value : before, isNew: better };
        },
        reduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches
      });
    })
    .catch(function () {
      host.innerHTML = '<p class="mono" style="color:var(--faint);font-size:.6rem;letter-spacing:.14em">THIS GAME DID NOT OPEN. RELOAD THE PAGE AND TRY AGAIN.</p>';
    });
})();
