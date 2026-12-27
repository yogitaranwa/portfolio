/* cursor-layer.js — the drawn cursor can be covered by an overlay, and then the
   page has no pointer at all. Overlays call mount() with their own element when
   they open, which moves every cursor layer inside that element so it paints
   above it, and restore() when they close. */
(function () {
  'use strict';
  var els = [];
  window.CursorLayer = {
    register: function (el) {
      if (el && els.indexOf(el) < 0) els.push(el);
    },
    mount: function (container) {
      if (!container) return;
      els.forEach(function (el) {
        el.style.zIndex = '2147483000';
        container.appendChild(el);
      });
    },
    restore: function () {
      els.forEach(function (el) {
        el.style.zIndex = '';
        document.body.appendChild(el);
      });
    }
  };
})();
