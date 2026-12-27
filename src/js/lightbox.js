/* lightbox.js — one overlay for every gallery on the site.
   Opens in place (never a new tab, never a download), zoomable around the
   pointer, draggable, pinnable on a phone, closable with Escape or the button.
   The overlay is a native dialog, so the page behind it is inert and focus
   cannot leave it; closing returns focus to whatever opened it. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var dlg = document.createElement('dialog');
  dlg.className = 'lb';
  dlg.setAttribute('aria-label', 'Image viewer');
  dlg.innerHTML =
    '<div class="lb__bar">' +
      '<p class="lb__cap mono" id="lb-cap"></p>' +
      '<div class="lb__tools">' +
        '<button class="lb__btn" type="button" data-lb="out" aria-label="Zoom out">−</button>' +
        '<button class="lb__btn" type="button" data-lb="in" aria-label="Zoom in">+</button>' +
        '<button class="lb__btn lb__btn--reset" type="button" data-lb="reset" aria-label="Reset zoom">Fit</button>' +
        '<button class="lb__btn lb__btn--close" type="button" data-lb="close" aria-label="Close the viewer">Close ✕</button>' +
      '</div>' +
    '</div>' +
    '<div class="lb__stage"><img class="lb__img" alt="" /></div>' +
    '<p class="lb__hint mono">WHEEL OR PINCH TO ZOOM · DRAG TO PAN · DOUBLE CLICK TO RESET · ESC TO CLOSE</p>';

  var img = dlg.querySelector('.lb__img');
  var cap = dlg.querySelector('#lb-cap');
  var stage = dlg.querySelector('.lb__stage');

  var scale = 1, tx = 0, ty = 0, pointers = new Map(), pinchStart = null, opener = null;
  var pressAt = null, panned = false, pressEl = null;

  function apply() {
    img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
    dlg.classList.toggle('is-zoomed', scale > 1.01);
  }

  function reset() {
    scale = 1;
    tx = 0;
    ty = 0;
    apply();
  }

  function zoomAt(factor, cx, cy) {
    var next = Math.min(8, Math.max(1, scale * factor));
    if (next === scale) return;
    var rect = stage.getBoundingClientRect();
    var px = cx - (rect.left + rect.width / 2);
    var py = cy - (rect.top + rect.height / 2);
    tx = px - (px - tx) * (next / scale);
    ty = py - (py - ty) * (next / scale);
    scale = next;
    if (scale <= 1.001) { tx = 0; ty = 0; }
    apply();
  }

  function open(src, alt, label, from) {
    opener = from || document.activeElement;
    img.src = src;
    img.alt = alt || '';
    cap.textContent = label || alt || '';
    reset();
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    document.documentElement.classList.add('lb-open');
    if (window.CursorLayer) window.CursorLayer.mount(dlg);
    var close = dlg.querySelector('[data-lb="close"]');
    if (close) close.focus({ preventScroll: true });
  }

  function close() {
    if (dlg.open && typeof dlg.close === 'function') dlg.close();
    else dlg.removeAttribute('open');
  }

  dlg.addEventListener('close', function () {
    document.documentElement.classList.remove('lb-open');
    if (window.CursorLayer) window.CursorLayer.restore();
    img.removeAttribute('src');
    if (opener && typeof opener.focus === 'function') {
      opener.focus({ preventScroll: true });
      opener = null;
    }
  });

  dlg.addEventListener('click', function (event) {
    var action = event.target.closest('[data-lb]');
    if (action) {
      var kind = action.getAttribute('data-lb');
      if (kind === 'close') close();
      if (kind === 'in') zoomAt(1.35, innerWidth / 2, innerHeight / 2);
      if (kind === 'out') zoomAt(1 / 1.35, innerWidth / 2, innerHeight / 2);
      if (kind === 'reset') reset();
      return;
    }
    /* closing is handled on pointerup, from the element the press started on:
       pointer capture retargets clicks to the stage, so a click on the image
       would otherwise read as a click on the backdrop and close the viewer */
  });

  stage.addEventListener('wheel', function (event) {
    event.preventDefault();
    zoomAt(Math.exp(-event.deltaY * 0.0016), event.clientX, event.clientY);
  }, { passive: false });

  stage.addEventListener('dblclick', function (event) {
    event.preventDefault();
    if (scale > 1.01) reset();
    else zoomAt(2.2, event.clientX, event.clientY);
  });

  stage.addEventListener('pointerdown', function (event) {
    if (pointers.size === 0) {
      pressAt = { x: event.clientX, y: event.clientY };
      panned = false;
      pressEl = event.target;
    }
    stage.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinchStart = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: scale,
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2,
      };
    }
    stage.classList.add('is-dragging');
  });

  stage.addEventListener('pointermove', function (event) {
    if (!pointers.has(event.pointerId)) return;
    if (pressAt && Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > 6) panned = true;
    var prev = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2 && pinchStart) {
      var pts = Array.from(pointers.values());
      var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var target = Math.min(8, Math.max(1, pinchStart.scale * (dist / (pinchStart.dist || 1))));
      var factor = target / scale;
      if (Math.abs(factor - 1) > 0.001) zoomAt(factor, pinchStart.cx, pinchStart.cy);
      return;
    }

    if (scale > 1.01) {
      tx += event.clientX - prev.x;
      ty += event.clientY - prev.y;
      apply();
    }
  });

  function release(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) {
      stage.classList.remove('is-dragging');
      var onBackdrop = pressEl === stage || pressEl === dlg;
      if (onBackdrop && !panned) close();
      pressEl = null;
    }
  }
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  dlg.addEventListener('keydown', function (event) {
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAt(1.35, innerWidth / 2, innerHeight / 2); }
    else if (event.key === '-' || event.key === '_') { event.preventDefault(); zoomAt(1 / 1.35, innerWidth / 2, innerHeight / 2); }
    else if (event.key === '0') { event.preventDefault(); reset(); }
    else if (event.key.indexOf('Arrow') === 0 && scale > 1.01) {
      event.preventDefault();
      var step = 60;
      if (event.key === 'ArrowLeft') tx += step;
      if (event.key === 'ArrowRight') tx -= step;
      if (event.key === 'ArrowUp') ty += step;
      if (event.key === 'ArrowDown') ty -= step;
      apply();
    }
  });

  document.body.appendChild(dlg);
  if (reduce) dlg.classList.add('lb--still');

  function bind(node, src, label, alt) {
    node.addEventListener('click', function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
      event.preventDefault();
      open(src, alt, label, node);
    });
    if (!/^(A|BUTTON)$/.test(node.tagName)) {
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open(src, alt, label, node);
        }
      });
    }
  }

  /* her design boards: the anchors on the showcase page and the figures on the home page */
  Array.prototype.forEach.call(document.querySelectorAll('a[href$=".webp"]'), function (a) {
    var fig = a.closest('figure');
    var capNode = a.querySelector('.ig__tag') || (fig && fig.querySelector('figcaption span'));
    var inner = a.querySelector('img');
    var label = (capNode && capNode.textContent.trim()) || a.getAttribute('aria-label') || '';
    var alt = (inner && inner.getAttribute('alt')) || label;
    a.removeAttribute('target');
    a.removeAttribute('rel');
    a.setAttribute('aria-haspopup', 'dialog');
    bind(a, a.getAttribute('href'), label, alt);
  });

  Array.prototype.forEach.call(document.querySelectorAll('.shot[data-src]'), function (figure) {
    var caption = figure.getAttribute('data-cap') || '';
    var inner = figure.querySelector('img');
    figure.setAttribute('aria-label', 'Open ' + (caption || 'the image') + ' full page');
    figure.setAttribute('aria-haspopup', 'dialog');
    bind(figure, figure.getAttribute('data-src'), caption, (inner && inner.getAttribute('alt')) || caption);
  });

  /* the full-page screenshots: the image itself opens too, not just its link */
  Array.prototype.forEach.call(document.querySelectorAll('.sitegrid figure'), function (figure) {
    var link = figure.querySelector('a[href$=".webp"]');
    if (!link) return;
    var inner = figure.querySelector('img');
    var caption = figure.querySelector('figcaption span');
    var label = (caption && caption.textContent.trim()) || '';
    if (inner) {
      inner.style.cursor = 'zoom-in';
      bind(inner, link.getAttribute('href'), label, inner.getAttribute('alt') || label);
    }
  });
})();
