/* scores.js — one wall for the three games, read straight from what each of them
   already stores. No backend, no account, nothing leaves the device. */
(function(){
  var wall = document.getElementById('wall');
  if (!wall) return;

  var GAMES = {
    crev:  {key: 'altitude.crev.best',  target: 600, unit: 'm'},
    snow:  {key: 'altitude.snow.best',  target: 200, unit: 'pts'},
    higher: {key: 'arcade.higher.best', target: 20, unit: 'in a row'},
    twelve: {key: 'arcade.twelve.best', target: 12, unit: 'of 12'}
  };

  function read(key){
    try { var v = parseInt(localStorage.getItem(key), 10); return isNaN(v) ? 0 : v; }
    catch (e) { return 0; }
  }

  var rows = {};
  Array.prototype.forEach.call(wall.querySelectorAll('.wall__row'), function(li){
    rows[li.dataset.game] = {
      el: li,
      val: li.querySelector('.wall__val b'),
      bar: li.querySelector('.wall__bar i')
    };
  });

  var last = {};

  function paint(){
    Object.keys(GAMES).forEach(function(k){
      var g = GAMES[k], r = rows[k];
      if (!r) return;
      var v = read(g.key);
      if (v === last[k]) return;
      last[k] = v;
      r.val.textContent = v.toLocaleString('en-US');
      var pct = Math.max(0, Math.min(1, v / g.target));
      r.bar.style.width = (pct * 100).toFixed(1) + '%';
      r.el.classList.toggle('is-set', v > 0);
      r.el.classList.toggle('is-cleared', v >= g.target);
    });
  }

  paint();
  /* the games write localStorage as you play; pick that up without a reload */
  setInterval(paint, 700);
  addEventListener('storage', paint);
  document.addEventListener('visibilitychange', paint);
})();
