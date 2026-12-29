/* loader.js — the cabinet hall.
   One classic script on /arcade. It knows the name of every cabinet and does
   nothing else until one is opened: then it imports that game's module, mounts
   it in the dialog and throws it away on close. The rest of the site never pays
   for a game nobody played. */
(function () {
  'use strict';

  var dialog = document.getElementById('ag');
  var body = document.getElementById('ag-body');
  var titleEl = document.getElementById('ag-title');
  var kickerEl = document.getElementById('ag-kicker');
  var live = document.getElementById('ag-live');
  var closeBtn = document.getElementById('ag-close');
  if (!dialog || !body) return;

  var GAMES = {
    chronophoto: { title: 'Chronophoto', kicker: '01 · DAILY · FIVE PHOTOGRAPHS' },
    benchmark: { title: 'Human Benchmark', kicker: '02 · REACTION TIME AND SEQUENCE MEMORY' },
    troll: { title: 'Spot the Troll', kicker: '03 · EIGHT PROFILES' },
    polygons: { title: 'The Parable of the Polygons', kicker: '04 · A BOARD OF TWO SHAPES' },
    trust: { title: 'The Evolution of Trust', kicker: '05 · COOPERATE OR CHEAT' },
    wiki: { title: 'The Wiki Game', kicker: '06 · LINKS ONLY' },
    factory: { title: 'Factory Balls', kicker: '07 · ORDER MATTERS' },
    patterns: { title: 'Dark Patterns Detective', kicker: '08 · FIVE TRICKS IN ONE CHECKOUT' },
    higher: { title: 'Higher', kicker: '09 · ENDLESS · ONE TAP A ROUND' },
    route80: { title: 'Route 80', kicker: '10 · MY WORK · A ROUTE THROUGH THE BOARDS' },
    artifact: { title: 'Spot the Artifact', kicker: '11 · MY WORK · REAL RENDER OUTPUT' },
    realrender: { title: 'Real or Rendered', kicker: '12 · MY WORK · PHOTOGRAPH OR OUTPUT' },
    pipeline: { title: 'The Pipeline', kicker: '13 · MY WORK · THE ORDER THAT RAN' },
    continuity: { title: 'Continuity Hunt', kicker: '14 · MY WORK · TWO FRAMES' },
    twelve: { title: 'Twelve Passes', kicker: '15 · ONE SHOT · TWELVE PASSES' }
  };

  /* One line, plain words, at the top of every cabinet: what you are trying to
     do and what your first move is. Written per game, not per layout. */
  var GOALS = {
    chronophoto: 'Five photographs, one year each. Drag the slider to the year you think it was taken, then lock it in.',
    benchmark: 'Two tests: press as soon as the screen turns green, then repeat the pattern of tiles in the same order.',
    troll: 'Eight profiles. For each one, decide whether it is a real person or a troll, then read the tells.',
    polygons: 'Drag the shapes around and move the tolerance sliders. Nothing to win: the segregation figure is the point.',
    trust: 'Play fixed strategies: cooperate or cheat each round, then change the rules and see what the same players do.',
    wiki: 'Start at the first article and reach the target using links only, in as few clicks as you can.',
    factory: 'Paint, mask and belt the ball until it matches the design. The order you use the tools in is the puzzle.',
    patterns: 'One invented checkout hides five dark patterns. Find each trick and name it.',
    higher: 'Two numbers. Tap the bigger one. A right answer keeps the run alive; a wrong one ends it.',
    route80: 'Place each of my design boards on the right stretch of the route.',
    artifact: 'A real Renderello output. Click the place where the paste broke.',
    realrender: 'Six images. For each, say whether it is a photograph or a pipeline output.',
    pipeline: 'Put my seven Renderello stages back in the order that actually ran.',
    continuity: 'Two frames from one render. Click what changed that had no business changing.',
    twelve: 'One shot, twelve passes. Apply each pass with your hands in the order a renderer applies them; one out of order breaks the frame, so undo it and try again.'
  };

  var UNITS = { pts: 'pts', '/8': '/ 8', '%': '%', clicks: 'clicks', moves: 'moves', '/5': '/ 5' };

  var current = null; // { id, cleanup }
  var opener = null;

  function announce(text) {
    if (!live) return;
    live.textContent = '';
    window.setTimeout(function () {
      live.textContent = text;
    }, 40);
  }

  function readBest(id) {
    try {
      var raw = localStorage.getItem('arcade.' + id + '.best');
      var value = raw === null ? NaN : Number(raw);
      return Number.isFinite(value) ? value : null;
    } catch (err) {
      return null;
    }
  }

  function paintBests() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-best]'), function (node) {
      var id = node.getAttribute('data-best');
      var value = readBest(id);
      var cab = node.closest('[data-cab]');
      var unit = cab ? cab.getAttribute('data-unit') : '';
      if (value === null) {
        node.textContent = '—';
        return;
      }
      if (unit === 'pts') node.textContent = Number(value).toLocaleString('en-US');
      else if (unit === 'clicks') node.textContent = value + (value === 1 ? ' click' : ' clicks');
      else if (unit === '/8' || unit === '/5') node.textContent = value + ' ' + unit;
      else if (unit) node.textContent = value + ' ' + unit;
      else node.textContent = value;
    });
  }

  function teardown() {
    if (current && typeof current.cleanup === 'function') {
      try {
        current.cleanup();
      } catch (err) {
        /* a game that fails to clean up must not keep the dialog open */
      }
    }
    current = null;
    body.textContent = '';
    var stale = dialog.querySelector('.ag__goal');
    if (stale) stale.remove();
    document.documentElement.classList.remove('ag-open');
    if (window.CursorLayer) window.CursorLayer.restore();
  }

  function fail(message) {
    body.textContent = '';
    var box = document.createElement('div');
    box.className = 'gm gm--error';
    var line = document.createElement('p');
    line.textContent = message;
    box.appendChild(line);
    body.appendChild(box);
  }

  function open(id) {
    var meta = GAMES[id];
    if (!meta) return;
    opener = document.querySelector('[data-play="' + id + '"]');
    titleEl.textContent = meta.title;
    kickerEl.textContent = meta.kicker;
    body.textContent = '';
    body.appendChild(
      Object.assign(document.createElement('p'), {
        className: 'gm__loading mono',
        textContent: 'OPENING THE CABINET…'
      })
    );
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.documentElement.classList.add('ag-open');
    if (window.CursorLayer) window.CursorLayer.mount(dialog);

    var api = {
      announce: announce,
      best: function (gameId) {
        var value = readBest(gameId || id);
        return value === null ? 0 : value;
      },
      saveBest: function (value, gameId, opts) {
        var key = typeof gameId === 'string' ? gameId : id;
        var lower = !!(opts && opts.lower);
        var previous = readBest(key);
        var better = previous === null || (lower ? value < previous : value > previous);
        if (better) {
          try {
            localStorage.setItem('arcade.' + key + '.best', String(value));
          } catch (err) {
            /* storage refused: the run still counts for this sitting */
          }
        }
        paintBests();
        return { best: better ? value : previous, isNew: better };
      },
      reduce: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      close: function () {
        dialog.close();
      }
    };

    import('/src/js/arcade/games/' + id + '.js')
      .then(function (mod) {
        var loading = body.querySelector('.gm__loading');
        if (loading) loading.remove();
        var cleanup = mod.mount(body, api);
        /* the goal lives in the dialog, not in the game body: every cabinet clears
           its body on re-render, and the goal has to survive that */
        if (GOALS[id] && !dialog.querySelector('.ag__goal')) {
          var goal = document.createElement('p');
          goal.className = 'ag__goal';
          goal.textContent = GOALS[id];
          dialog.insertBefore(goal, body);
        }
        current = { id: id, cleanup: cleanup };
        var heading = body.querySelector('h3');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({ preventScroll: true });
        }
      })
      .catch(function (err) {
        current = null;
        fail('This cabinet did not open. Reload the page and try again.');
        if (window.console && window.console.warn) window.console.warn('cabinet failed', id, err);
      });
  }

  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-play]');
    if (!trigger) return;
    event.preventDefault();
    open(trigger.getAttribute('data-play'));
  });

  closeBtn.addEventListener('click', function () {
    dialog.close();
  });

  dialog.addEventListener('close', function () {
    teardown();
    paintBests();
    if (opener && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
  });

  /* a click on the backdrop closes, the way the rest of the site behaves */
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) dialog.close();
  });

  paintBests();
  window.addEventListener('storage', paintBests);
})();
