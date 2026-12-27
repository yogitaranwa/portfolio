/* Local-only switches.

   Two things here are development tools, not features: the ?debug=1 inspection
   handles (window.__crev, __climb, __pond, __easel, __terrain, __higher, __rope,
   __whiteout) and ?demo=1, which runs a cabinet by itself. Both read false unless
   the page is served from localhost or 127.0.0.1, so on the deployed site no URL
   reaches them.

   Everything else stays on everywhere. ?at, ?sec and ?off are public: they are how
   the screenshot renderer positions a page, and ?still and ?hover are its static
   and hover states. */
(function () {
  var host = location.hostname;
  var local = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '';
  var q = location.search;
  window.AltDev = {
    local: local,
    debug: local && /(?:\?|&)debug=1/.test(q),
    demo: local && /(?:\?|&)demo=1/.test(q)
  };
})();
