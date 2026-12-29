/* recruiter.js — the scene flattens into one page of CV.

   Press R on any page, or sit still on Work or Experience for eight seconds, and
   the mountain steps back: the same facts, set as a sheet that prints on one A4
   page and reads on a phone. Escape, R again, the close button, or a click on the
   paper's edge puts the scene back exactly where it was.

   The sheet is in the markup on every page (it is built from one partial), so this
   file never fetches anything and the mode works with the network off. */
(function () {
  var cv = document.getElementById('cv');
  if (!cv) return;

  var body = document.body;
  var open = false;
  var restoreY = 0;
  var idleTimer = 0;
  var IDLE_MS = 8000;
  var idlePages = ['page-projects', 'page-experience'];
  var idleEligible = idlePages.some(function (c) { return body.classList.contains(c); }) ||
    body.classList.contains('is-home');

  /* the sheet is a dialog when it is opened over a page; on pages/cv.html the
     same article is the whole page, so it stays a plain article there */
  var isCvPage = body.classList.contains('page-cv');
  var lastFocus = null;
  var nameEl = cv.querySelector('.cv__name');
  if (nameEl && !nameEl.id) nameEl.id = 'cv-name';

  /* nothing behind the sheet may be reached while it is open: inert is the one
     mechanism all three engines agree on, and it takes the background out of
     both the tab order and the accessibility tree in one move */
  function backgroundInert(on) {
    if (isCvPage) return;
    Array.prototype.forEach.call(body.children, function (el) {
      if (el === cv) return;
      if (on) {
        if (el.__inertBefore === undefined) el.__inertBefore = el.inert === true;
        el.inert = true;
      } else if (el.__inertBefore !== undefined) {
        el.inert = el.__inertBefore;
      }
    });
  }

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cvbtn';
  btn.setAttribute('aria-label', 'Open the CV (R)');
  btn.innerHTML = '<span>CV</span>';

  /* On a phone the trigger cannot float: a fixed pill lands on whatever text is
     under it, which at 390 meant the Higher heading. It moves into the nav row
     instead, where it is still one tap away and covers nothing. */
  var mqPhone = window.matchMedia ? window.matchMedia('(max-width: 640px)') : null;
  function placeBtn() {
    var phone = mqPhone && mqPhone.matches;
    var nav = document.querySelector('.pnav') || document.querySelector('.floatnav');
    if (phone && nav) {
      btn.className = 'cvbtn cvbtn--nav';
      if (btn.parentNode !== nav) nav.insertBefore(btn, nav.children[1] || null);
    } else {
      btn.className = 'cvbtn';
      if (btn.parentNode !== document.body) document.body.appendChild(btn);
    }
  }
  placeBtn();
  window.addEventListener('load', placeBtn);
  window.addEventListener('resize', placeBtn);
  if (mqPhone) {
    if (mqPhone.addEventListener) mqPhone.addEventListener('change', placeBtn);
    else if (mqPhone.addListener) mqPhone.addListener(placeBtn);
  }

  var close = document.createElement('button');
  close.type = 'button';
  close.className = 'cv__close';
  close.setAttribute('aria-label', 'Close the CV (Esc)');
  close.innerHTML = '✕';
  cv.appendChild(close);

  function show(source) {
    if (open) return;
    open = true;
    restoreY = window.scrollY || 0;
    lastFocus = document.activeElement;
    cv.hidden = false;
    body.classList.add('is-cv');
    /* the CV is one sheet: it turns in like a page, same as the sketchbook */
    if (window.LeafIn) window.LeafIn.play(cv);
    if (!isCvPage) {
      cv.setAttribute('role', 'dialog');
      cv.setAttribute('aria-modal', 'true');
      if (nameEl && nameEl.id) cv.setAttribute('aria-labelledby', nameEl.id);
      cv.removeAttribute('aria-label');
      backgroundInert(true);
    }
    if (window.CursorLayer) window.CursorLayer.mount(cv);
    document.documentElement.style.setProperty('--cv-from', source || 'key');
    close.focus({ preventScroll: true });
    try { history.replaceState(null, '', location.pathname + location.search + '#cv'); } catch (e) {}
    document.dispatchEvent(new CustomEvent('recruiter:open'));
  }

  function hide() {
    if (!open) return;
    open = false;
    body.classList.remove('is-cv');
    cv.hidden = true;
    if (window.CursorLayer) window.CursorLayer.restore();
    if (!isCvPage) {
      cv.removeAttribute('role');
      cv.removeAttribute('aria-modal');
      cv.removeAttribute('aria-labelledby');
      cv.setAttribute('aria-label', 'Curriculum vitae');
      backgroundInert(false);
    }
    if (lastFocus && document.contains(lastFocus) && lastFocus.focus) {
      lastFocus.focus({ preventScroll: true });
    }
    window.scrollTo(0, restoreY);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    document.dispatchEvent(new CustomEvent('recruiter:close'));
  }

  btn.addEventListener('click', function () { show('button'); });
  close.addEventListener('click', hide);
  cv.addEventListener('click', function (e) { if (e.target === cv) hide(); });

  /* belt and braces: if a browser ignores inert, keep Tab inside the sheet */
  addEventListener('keydown', function (e) {
    if (e.key === 'Tab' && open && !isCvPage) {
      var focusable = Array.prototype.filter.call(
        cv.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])'),
        function (el) { return el.getBoundingClientRect().height > 0; });
      if (focusable.length) {
        var first = focusable[0], last = focusable[focusable.length - 1];
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      }
    }
  });

  addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
    if (typing) return;
    if (isCvPage) return;
    if (e.key === 'Escape' && open) { e.preventDefault(); hide(); return; }
    if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      open ? hide() : show('key');
    }
  });

  /* the idle door: a recruiter who does not touch anything gets the sheet */
  function arm() {
    if (!idleEligible || open) return;
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (!open && !document.hidden && window.scrollY > 0) show('idle');
    }, IDLE_MS);
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    addEventListener(ev, arm, { passive: true });
  });
  arm();

  /* printing the page prints the sheet, whether or not it was open */
  addEventListener('beforeprint', function () { if (!open) { cv.hidden = false; body.classList.add('is-cv', 'is-printing'); } });
  addEventListener('afterprint', function () {
    if (!open) { body.classList.remove('is-cv', 'is-printing'); cv.hidden = true; }
  });

  if (location.hash === '#cv' && !isCvPage) show('link');

  if (window.AltDev && window.AltDev.debug) {
    window.__recruiter = { show: show, hide: hide, isOpen: function () { return open; } };
  }
})();
