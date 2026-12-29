/* light and dark, chosen once and remembered.
   Loaded in the head, before the stylesheets, so the class is on <html> before
   the first paint and nothing flashes the wrong theme. */
(function () {
  var KEY = 'yk-theme';
  var root = document.documentElement;

  function stored() {
    try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null; }
    catch (e) { return null; }
  }

  /* Dark is the site. A stored choice wins; until the light set is finished,
     a visitor's system preference is deliberately not consulted, so nobody
     lands on a half-built light theme. Re-enable the matchMedia line below
     when light is complete and audited. */
  function preferred() {
    var s = stored();
    if (s) return s;
    return 'dark';
  }

  function sync(theme) {
    var light = theme === 'light';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute('aria-pressed', light ? 'true' : 'false');
      b.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
      var label = b.querySelector('.pnav__theme-txt');
      if (label) label.textContent = light ? 'Dark' : 'Light';
    }
  }

  function paint(theme) {
    var light = theme === 'light';
    root.classList.toggle('light', light);
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', light ? '#f5f2ec' : '#0b0a12');
    sync(theme);
  }

  function set(theme) {
    try { localStorage.setItem(KEY, theme); } catch (e) {}
    paint(theme);
  }

  paint(preferred());

  function wire() {
    sync(root.classList.contains('light') ? 'light' : 'dark');
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-theme-toggle]') : null;
      if (!b) return;
      e.preventDefault();
      set(root.classList.contains('light') ? 'dark' : 'light');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();

  window.__theme = {
    set: set,
    current: function () { return root.classList.contains('light') ? 'light' : 'dark'; }
  };
})();
