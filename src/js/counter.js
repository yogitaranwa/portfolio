/* Visit counter: one quiet line in the footer. Never blocks render, never shows a zero
   or an error, and disappears entirely if the function is cold, slow or missing. */
(function () {
  var el = document.querySelector('[data-visits]');
  if (!el) return;
  var ctrl = new AbortController();
  var timer = setTimeout(function () { ctrl.abort(); }, 4000);
  fetch('/api/visit', { signal: ctrl.signal, headers: { accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error('no'); return r.json(); })
    .then(function (d) {
      clearTimeout(timer);
      if (!d || !Number.isFinite(d.total) || d.total < 1) return;
      el.textContent = d.total.toLocaleString('en-IN') + (d.total === 1 ? ' visit' : ' visits');
      el.hidden = false;
    })
    .catch(function () { clearTimeout(timer); });
})();
