/* cursor-layer.js — the drawn cursor can be covered by an overlay, and then the
   page has no pointer at all. Overlays call mount() with their own element when
   they open and restore() when they close.
   Two cases, and they need different treatment. An ordinary overlay is just a
   positioned panel, so raising the cursor's z-index puts it back on top and the
   cursor keeps its viewport coordinates. A modal <dialog> lives in the top layer,
   where no z-index reaches, so the cursor has to move inside it to paint at all;
   that costs it its viewport coordinates, which is why it is done only there. */
(function () {
  'use strict';
  var els = [];
  window.CursorLayer = {
    register: function (el) {
      if (el && els.indexOf(el) < 0) els.push(el);
    },
    mount: function (container) {
      if (!container) return;
      var topLayer = container.tagName === 'DIALOG';
      els.forEach(function (el) {
        el.style.zIndex = '2147483000';
        if (topLayer) container.appendChild(el);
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
