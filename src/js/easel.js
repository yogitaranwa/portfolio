/* easel.js — graphite on paper, drawn with the pointer and kept on this device.
   Strokes are stored as points, not pixels, so what you drew comes back on the
   next visit and can still be undone. */
(function(){
  var frame = document.getElementById('easel-frame');
  if (!frame) return;
  var cv = document.getElementById('easel-ink');
  if (!cv) return;
  var ctx = cv.getContext('2d');
  var W = 1200, H = 520;

  var K = 'altitude.easel.v1';
  var strokes = [];
  var redo = [];
  var tool = 'draw';
  var width = 2.4;
  var current = null;
  var saveTimer = 0;

  var status = document.getElementById('easel-status');
  var btns = {
    draw: document.getElementById('easel-draw'),
    erase: document.getElementById('easel-erase'),
    undo: document.getElementById('easel-undo'),
    clear: document.getElementById('easel-clear')
  };

  /* ── storage ───────────────────────────────────────────── */
  function load(){
    try {
      var raw = localStorage.getItem(K);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && data.strokes && data.strokes.length) strokes = data.strokes;
    } catch (e) { strokes = []; }
  }
  function save(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      try {
        /* keep the payload small enough for a phone's storage quota */
        var keep = strokes.slice(-140);
        localStorage.setItem(K, JSON.stringify({strokes: keep}));
        if (status) status.textContent = 'KEPT · ' + keep.length + (keep.length === 1 ? ' STROKE' : ' STROKES');
      } catch (e) {
        if (status) status.textContent = 'NOT KEPT · STORAGE BLOCKED';
      }
    }, 700);
  }

  /* ── drawing ───────────────────────────────────────────── */
  function strokePath(s){
    if (!s.pts.length) return;
    ctx.save();
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(28,26,24,.9)';
    for (var i = 1; i < s.pts.length; i++){
      var a = s.pts[i - 1], b = s.pts[i];
      var w = s.w * (b[2] || 1);
      ctx.beginPath();
      ctx.lineWidth = Math.max(.4, w);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    /* a soft second pass, the way graphite sits unevenly on paper */
    if (!s.erase && s.pts.length > 2){
      ctx.globalAlpha = .18;
      ctx.lineWidth = Math.max(.5, s.w * 2.1);
      ctx.beginPath();
      ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      for (var j = 1; j < s.pts.length; j++) ctx.lineTo(s.pts[j][0], s.pts[j][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function redraw(){
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < strokes.length; i++) strokePath(strokes[i]);
  }

  /* ── pointer ───────────────────────────────────────────── */
  function local(e){
    var r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  }

  var lastPt = null, lastT = 0;

  function begin(e){
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    var p = local(e);
    current = {w: tool === 'erase' ? width * 7 : width, erase: tool === 'erase', pts: [[p[0], p[1], 1]]};
    lastPt = p; lastT = performance.now();
  }

  function move(e){
    if (!current) return;
    var p = local(e);
    var now = performance.now();
    var dist = Math.hypot(p[0] - lastPt[0], p[1] - lastPt[1]);
    if (dist < 1.2) return;
    var speed = dist / Math.max(1, now - lastT) * 1000;
    /* fast strokes are lighter, slow ones bite: pressure from speed */
    var press = Math.max(.45, Math.min(1.35, 1.35 - speed / 2600));
    current.pts.push([p[0], p[1], press]);
    strokePath({w: current.w, erase: current.erase, pts: current.pts.slice(-2)});
    lastPt = p; lastT = now;
  }

  function end(){
    if (!current) return;
    if (current.pts.length > 1){
      strokes.push(current);
      redo.length = 0;
      save();
      if (status) status.textContent = 'KEPT · ' + strokes.length + (strokes.length === 1 ? ' STROKE' : ' STROKES');
    }
    current = null;
  }

  cv.addEventListener('pointerdown', begin);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', end);

  /* ── controls ──────────────────────────────────────────── */
  function setTool(t){
    tool = t;
    if (btns.draw) btns.draw.classList.toggle('is-on', t === 'draw');
    if (btns.erase) btns.erase.classList.toggle('is-on', t === 'erase');
    cv.style.cursor = t === 'erase' ? 'cell' : 'crosshair';
  }
  if (btns.draw) btns.draw.addEventListener('click', function(){ setTool('draw'); });
  if (btns.erase) btns.erase.addEventListener('click', function(){ setTool('erase'); });
  if (btns.undo) btns.undo.addEventListener('click', function(){
    if (!strokes.length) return;
    redo.push(strokes.pop());
    redraw();
    save();
  });
  if (btns.clear) btns.clear.addEventListener('click', function(){
    strokes = [];
    redo = [];
    redraw();
    save();
    if (status) status.textContent = 'CLEARED';
  });

  addEventListener('keydown', function(e){
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA)$/.test(t.tagName))) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key.toLowerCase();
    if (k === 'b') setTool('draw');
    else if (k === 'e') setTool('erase');
    else if (k === 'z'){ if (btns.undo) btns.undo.click(); }
    else if (k === ']') width = Math.min(9, width + .8);
    else if (k === '[') width = Math.max(.8, width - .8);
  });

  load();
  redraw();
  setTool('draw');
  if (status) status.textContent = strokes.length ? 'KEPT · ' + strokes.length + (strokes.length === 1 ? ' STROKE' : ' STROKES') : 'NOTHING YET';

  if (window.AltDev && window.AltDev.debug) {
    window.__easel = {
      state: function(){ return {strokes: strokes.length, stored: (function(){ try { return !!localStorage.getItem(K); } catch (e) { return false; } })(), tool: tool}; },
      clear: function(){ if (btns.clear) btns.clear.click(); }
    };
  }
})();
