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
        '<button class="lb__btn lb__btn--lens" type="button" data-lb="lens" aria-pressed="false" aria-label="Magnifier">Loupe</button>' +
        '<label class="lb__lensrange"><span class="sr-only">Magnifier strength</span>' +
          '<input type="range" min="1.5" max="5" step="0.5" value="2.2" aria-label="Magnifier strength" /></label>' +
        '<button class="lb__btn lb__btn--close" type="button" data-lb="close" aria-label="Close the viewer">Close ✕</button>' +
      '</div>' +
    '</div>' +
    '<div class="lb__stage"><img class="lb__img" alt="" /><i class="lb__lens" aria-hidden="true"></i></div>' +
    '<p class="lb__hint mono">WHEEL OR PINCH TO ZOOM · DRAG TO PAN · DOUBLE CLICK TO RESET · ESC TO CLOSE</p>';

  var img = dlg.querySelector('.lb__img');
  var cap = dlg.querySelector('#lb-cap');
  var stage = dlg.querySelector('.lb__stage');
  var lens = dlg.querySelector('.lb__lens');
  var lensBtn = dlg.querySelector('[data-lb="lens"]');
  var lensRange = dlg.querySelector('.lb__lensrange input');
  var lensOn = false, lensZoom = 2.2;

  var scale = 1, tx = 0, ty = 0, pointers = new Map(), pinchStart = null, opener = null;
  var pressAt = null, panned = false, pressEl = null;

  /* the magnifier: a round loupe that follows the pointer over the picture and
     shows the same file at lensZoom, so a full-length board can be read without
     zooming the whole page. Off by default; the bar keeps its state and its
     strength, and it works with a thumb on a phone. */
  function paintLens(cx, cy) {
    if (!lensOn) { lens.classList.remove('is-on'); return; }
    var r = img.getBoundingClientRect();
    if (!r.width || cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) {
      lens.classList.remove('is-on');
      return;
    }
    var size = lens.offsetWidth || 220;
    var half = size / 2;
    if (r.width <= size || r.height <= size) {
      /* a picture smaller than the lens: park the loupe on its middle */
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    } else {
      cx = Math.min(Math.max(cx, r.left + half), r.right - half);
      cy = Math.min(Math.max(cy, r.top + half), r.bottom - half);
    }
    var u = (cx - r.left) / r.width;
    var v = (cy - r.top) / r.height;
    var bw = r.width * lensZoom, bh = r.height * lensZoom;
    lens.style.backgroundImage = 'url("' + (img.currentSrc || img.src) + '")';
    lens.style.backgroundSize = bw + 'px ' + bh + 'px';
    lens.style.backgroundPosition = (-(u * bw - size / 2)) + 'px ' + (-(v * bh - size / 2)) + 'px';
    lens.style.left = (cx - size / 2) + 'px';
    lens.style.top = (cy - size / 2) + 'px';
    lens.classList.add('is-on');
  }

  function setLens(on) {
    lensOn = !!on;
    dlg.classList.toggle('has-lens', lensOn);
    lensBtn.setAttribute('aria-pressed', lensOn ? 'true' : 'false');
    lensBtn.textContent = lensOn ? 'Loupe on' : 'Loupe';
    if (!lensOn) lens.classList.remove('is-on');
  }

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
    /* a phone fits a five-page board to a 205px strip: open at twice the fit
       so the page text is actually readable, and let Fit be the way back */
    if (window.innerWidth <= 640 && img.naturalWidth && img.naturalWidth > 1400) {
      scale = 2;
      tx = 0;
      ty = 0;
      apply();
    }
    setLens(false);
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
    document.documentElement.classList.add('lb-open');
    if (window.CursorLayer) window.CursorLayer.mount(dlg);
    /* the board is a sheet of paper: it arrives like a turned page */
    if (window.LeafIn) window.LeafIn.play(stage);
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
      if (kind === 'lens') setLens(!lensOn);
      return;
    }
    /* closing is handled on pointerup, from the element the press started on:
       pointer capture retargets clicks to the stage, so a click on the image
       would otherwise read as a click on the backdrop and close the viewer */
  });

  if (lensRange) {
    lensRange.addEventListener('input', function () {
      lensZoom = parseFloat(lensRange.value) || 2.2;
      if (lensOn) paintLens(lastX, lastY);
    });
  }
  var lastX = -1, lastY = -1;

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
    lastX = event.clientX; lastY = event.clientY;
    if (lensOn) {
      /* with the loupe on the press inspects, it does not pan or close */
      event.preventDefault();
      paintLens(event.clientX, event.clientY);
      return;
    }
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
    lastX = event.clientX; lastY = event.clientY;
    if (lensOn) { paintLens(event.clientX, event.clientY); return; }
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
  stage.addEventListener('pointerleave', function () { lens.classList.remove('is-on'); });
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

  /* the boards themselves: the showcase posts and the home ribbon. A board is a
     picture, so it opens as one, full page and zoomable, instead of sending the
     visitor to another tab for a 900px file or to Instagram to see it bigger. */
  var MASTER = {
    forest: '2800', meadow: '2800', rock: '3200', glacier: '2800',
    summit: '2800', hero: '3200', 'base-mid': '3200'
  };

  Array.prototype.forEach.call(document.querySelectorAll('a.post'), function (a) {
    var inner = a.querySelector('img');
    if (!inner) return;
    var line = a.querySelector('.post__line');
    var label = (line && line.textContent.trim()) || inner.getAttribute('alt') || '';
    a.removeAttribute('target');
    a.removeAttribute('rel');
    a.setAttribute('aria-haspopup', 'dialog');
  });

  /* the ribbon is built by living.js after this file runs, so the ribbon boards are
     handled by delegation and picked up whenever they appear */
  function masterFor(fig) {
    var inner = fig.querySelector('img');
    if (!inner) return null;
    var src = inner.currentSrc || inner.src;
    var m = src.match(/\/assets\/img\/([a-z-]+?)-wide-800\./);
    return (m && MASTER[m[1]]) ? '/assets/img/' + m[1] + '-wide-' + MASTER[m[1]] + '.avif' : src;
  }

  function markRibbon() {
    Array.prototype.forEach.call(document.querySelectorAll('.ribbon figure'), function (fig) {
      if (fig.getAttribute('data-lb-ready')) return;
      fig.setAttribute('data-lb-ready', '1');
      fig.setAttribute('role', 'button');
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('aria-haspopup', 'dialog');
      var inner = fig.querySelector('img');
      fig.setAttribute('aria-label', 'Open this plate full page');
      if (inner) inner.setAttribute('alt', inner.getAttribute('alt') || 'A painted plate from the climb');
    });
  }
  markRibbon();
  if ('MutationObserver' in window) {
    new MutationObserver(markRibbon).observe(document.body, { childList: true, subtree: true });
  }

  document.addEventListener('click', function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    var fig = t.closest('.ribbon figure');
    if (fig) {
      event.preventDefault();
      var src = masterFor(fig);
      if (src) open(src, 'A painted plate from the climb', '', fig);
      return;
    }
    var post = t.closest('a.post');
    if (post) {
      event.preventDefault();
      var inner = post.querySelector('img');
      if (!inner) return;
      var line = post.querySelector('.post__line');
      var label = (line && line.textContent.trim()) || inner.getAttribute('alt') || '';
      open(inner.currentSrc || inner.src, inner.getAttribute('alt') || label, label, post);
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var fig = event.target && event.target.closest && event.target.closest('.ribbon figure');
    if (!fig) return;
    event.preventDefault();
    var src = masterFor(fig);
    if (src) open(src, 'A painted plate from the climb', '', fig);
  });

  /* the sketchbook's plates: the site board is painted as a background image on
     the book's half-page, so it opens in this same viewer, full size, rather
     than staying a 900px thumbnail */
  document.addEventListener('click', function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    var box = t.closest('.half__box');
    /* the page-turn zones cover the spread at z-index 8, above the board, so a
       click on the board arrives as a click on a zone: look under the point for
       the board itself and open that, leaving the zones to turn pages elsewhere */
    if (!box && t.closest('.book__zone')) {
      var under = document.elementsFromPoint(event.clientX, event.clientY) || [];
      for (var i = 0; i < under.length; i++) {
        var hit = under[i].closest && under[i].closest('.half__box');
        if (hit) { box = hit; break; }
      }
    }
    if (!box) return;
    var bg = getComputedStyle(box).backgroundImage || '';
    var m = /url\(["']?([^"')]+)["']?\)/.exec(bg);
    if (!m) return;
    event.preventDefault();
    event.stopPropagation();
    var src = m[1].replace(/-1000\.webp$/, '.webp');
    open(src, 'A board of this site itself, every page captured', 'This site, drawn before it was built.', box);
  }, true);

  /* my design boards: the anchors on the showcase page and the figures on the home page */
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
