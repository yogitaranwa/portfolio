/* senses.js — four opt-in switches, all off by default:
   SOUND  quiet synthesised sound, nothing fetched
   FILM   the three clips, posters only until switched on
   CAMERA the webcam drives the weather; nothing recorded, nothing sent
   MIC    the room drives the wind; nothing recorded, nothing sent
   Everything here degrades to silence and the mouse. */
(function(){
  var d = document, root = d.documentElement;
  var KEY = 'altitude.senses.v1';
  var state = {sound: false, film: false, cam: false, mic: false};
  /* only the sound choice travels between pages; the camera and the mic are
     never switched on by a stored preference, only by a fresh press */
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved && typeof saved.sound === 'boolean') state.sound = saved.sound;
  } catch (e) {}
  function save(){ try { localStorage.setItem(KEY, JSON.stringify({sound: !!state.sound})); } catch (e) {} }

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasFilms = !!d.querySelector('video[data-src]');

  /* ── the control dock ─────────────────────────────────── */
  var dock = d.createElement('div');
  dock.className = 'senses';
  dock.setAttribute('role', 'group');
  dock.setAttribute('aria-label', 'Sound, film, camera and microphone');

  var COPY = {
    sound: ['SOUND', 'Quiet sound: wind, ticks, thuds. Off by default.'],
    film:  ['FILM', 'Plays the three clips. Posters only until you switch it on.'],
    cam:   ['CAMERA', 'Uses your webcam to move the snow. Nothing is recorded, stored or sent.'],
    mic:   ['MIC', 'Listens to the room to drive the wind. Nothing is recorded, stored or sent.']
  };
  var tab = d.createElement('button');
  tab.type = 'button';
  tab.className = 'senses__tab';
  tab.setAttribute('aria-expanded', 'false');
  tab.setAttribute('aria-label', 'Sound, film, camera and microphone');
  tab.innerHTML = '<span class="senses__dot" aria-hidden="true"></span><span>SENSES</span>';
  tab.addEventListener('click', function(){
    var open = dock.classList.toggle('is-open');
    tab.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  dock.appendChild(tab);
  var row = d.createElement('div');
  row.className = 'senses__row';
  dock.appendChild(row);

  var btns = {};
  ['sound', 'film', 'cam', 'mic'].forEach(function(k){
    if (k === 'film' && !hasFilms) return;
    var b = d.createElement('button');
    b.type = 'button';
    b.className = 'senses__btn';
    b.setAttribute('data-s', k);
    b.setAttribute('aria-pressed', 'false');
    b.title = COPY[k][1];
    b.innerHTML = '<span class="senses__dot" aria-hidden="true"></span><span class="senses__label">' + COPY[k][0] + '</span>';
    b.addEventListener('click', function(){ toggle(k); });
    row.appendChild(b);
    btns[k] = b;
  });
  var header = d.querySelector('.pnav') || d.querySelector('.floatnav');
  if (header) header.appendChild(dock);
  else d.body.appendChild(dock);

  function paint(){
    var any = Object.keys(btns).some(function(k){ return !!state[k]; });
    dock.classList.toggle('is-armed', any);
    Object.keys(btns).forEach(function(k){
      var b = btns[k];
      b.setAttribute('aria-pressed', state[k] ? 'true' : 'false');
      b.classList.toggle('is-on', !!state[k]);
      b.classList.toggle('is-blocked', !!b.dataset.blocked);
    });
  }
  function blocked(k, why){
    var b = btns[k];
    if (!b) return;
    b.dataset.blocked = '1';
    b.classList.add('is-blocked');
    b.title = why;
    var l = b.querySelector('.senses__label');
    if (l) l.textContent = COPY[k][0] + ' · BLOCKED';
  }

  /* ── sound: synthesised, no payload ───────────────────── */
  var actx = null, master = null, windGain = null, windFilter = null, windSrc = null;
  var soundReady = false;

  function audioCtx(){
    if (actx) return actx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { actx = new AC(); } catch (e) { return null; }
    master = actx.createGain();
    master.gain.value = 0;
    master.connect(actx.destination);

    var len = Math.floor(actx.sampleRate * 2);
    var buf = actx.createBuffer(1, len, actx.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * .32;
    windSrc = actx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    windFilter = actx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = .7;
    windGain = actx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSrc.start();
    soundReady = true;
    return actx;
  }

  function progress(){
    var v = parseFloat(getComputedStyle(root).getPropertyValue('--sp'));
    return isNaN(v) ? .3 : Math.max(0, Math.min(1, v));
  }

  /* wind rises with the climb and thins out at the summit */
  setInterval(function(){
    if (!soundReady || !state.sound) return;
    var p = progress();
    var thick = p < .82 ? p / .82 : 1 - (p - .82) / .18 * .55;
    var g = .05 + thick * .16;
    var f = 300 + p * 780;
    var now = actx.currentTime;
    windGain.gain.setTargetAtTime(g, now, .6);
    windFilter.frequency.setTargetAtTime(f, now, .8);
    windFilter.Q.setTargetAtTime(.7 + p * .5, now, .8);
  }, 500);

  function blip(freq, dur, type, gain, when){
    if (!actx || !state.sound) return;
    var t = actx.currentTime + (when || 0);
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain || .12, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + .02);
  }

  function tick(){
    if (!state.sound) return;
    audioCtx();
    blip(1180, .07, 'square', .05);
    blip(590, .12, 'sine', .07, .01);
  }
  function thud(){
    if (!state.sound) return;
    audioCtx();
    var t = actx.currentTime;
    var o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(52, t + .16);
    g.gain.setValueAtTime(.001, t);
    g.gain.linearRampToValueAtTime(.2, t + .01);
    g.gain.exponentialRampToValueAtTime(.0001, t + .22);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + .25);
  }
  function chime(){
    if (!state.sound) return;
    audioCtx();
    blip(880, .5, 'sine', .1);
    blip(1320, .6, 'sine', .07, .09);
    blip(1760, .7, 'sine', .045, .18);
  }

  function soundOn(on){
    var ctx = audioCtx();
    if (!ctx){
      state.sound = false; save(); blocked('sound', 'This browser has no audio support.'); paint();
      return false;
    }
    if (on){
      if (ctx.state === 'suspended') ctx.resume();
      master.gain.setTargetAtTime(.5, ctx.currentTime, .25);
    } else {
      master.gain.setTargetAtTime(0, ctx.currentTime, .15);
      setTimeout(function(){ if (!state.sound && ctx.state === 'running') ctx.suspend(); }, 420);
    }
    return true;
  }

  /* ── film: nothing is fetched until this is on ─────────── */
  var films = [].slice.call(d.querySelectorAll('video[data-src]'));
  var hero = d.getElementById('hero-video');
  var filmObserver = null;

  function filmLoad(v){
    if (!v.src && v.dataset.src){
      v.src = v.dataset.src;
      v.preload = 'auto';
      try { v.load(); } catch (e) {}
    }
  }
  function filmUnload(v){
    try { v.pause(); } catch (e) {}
    if (v.getAttribute('src')){
      v.removeAttribute('src');
      try { v.load(); } catch (e) {}
    }
  }
  function filmsOn(){
    if (filmObserver) filmObserver.disconnect();
    films.forEach(function(v){
      filmLoad(v);
      if (reduce) return;                      /* reduced motion: poster only */
      if (v.hasAttribute('data-once')){
        filmObserver = filmObserver || new IntersectionObserver(function(es){
          es.forEach(function(e){
            if (e.isIntersecting && !e.target.dataset.played){
              e.target.dataset.played = '1';
              e.target.play().catch(function(){});
            }
          });
        }, {threshold: .35});
        filmObserver.observe(v);
      }
    });
    if (hero && !reduce){
      hero.loop = false;
      hero.style.transition = 'opacity .55s ease';
      if (!hero.dataset.wired){
        hero.dataset.wired = '1';
        hero.addEventListener('timeupdate', function(){
          if (!hero.duration) return;
          hero.style.opacity = (hero.duration - hero.currentTime < .55) ? '0' : '1';
        });
        hero.addEventListener('ended', function(){
          try { hero.currentTime = 0; } catch (e) {}
          hero.style.opacity = '1';
          hero.play().catch(function(){});
        });
      }
      hero.play().catch(function(){});
    }
  }
  function filmsOff(){
    if (filmObserver){ filmObserver.disconnect(); filmObserver = null; }
    films.forEach(filmUnload);
    if (hero) hero.style.opacity = '1';
  }

  /* ── camera: motion drives the weather, locally ────────── */
  var camStream = null, camVideo = null, camSelf = null, camTimer = 0;
  var camRead = {active: false, x: 0, y: 0, motion: 0};
  var camPrev = null;

  function camStop(){
    if (camTimer){ clearInterval(camTimer); camTimer = 0; }
    if (camStream){ camStream.getTracks().forEach(function(t){ try { t.stop(); } catch (e) {} }); camStream = null; }
    if (camVideo){ camVideo.srcObject = null; }
    camRead.active = false; camRead.motion = 0;
    if (camSelf) camSelf.classList.remove('is-on');
  }

  function camStart(){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      blocked('cam', 'This browser cannot use a camera.'); state.cam = false; save(); paint(); return;
    }
    try { if (sessionStorage.getItem('altitude.camDenied')) { blocked('cam', 'Camera was refused earlier in this session. Mouse control is still on.'); state.cam = false; save(); paint(); return; } } catch (e) {}

    navigator.mediaDevices.getUserMedia({video: {width: 320, height: 240, facingMode: 'user'}, audio: false})
      .then(function(st){
        camStream = st;
        if (!camVideo){
          camVideo = d.createElement('video');
          camVideo.muted = true; camVideo.playsInline = true; camVideo.autoplay = true;
          camVideo.className = 'senses__cam';
        }
        camVideo.srcObject = st;
        var p = camVideo.play(); if (p && p.catch) p.catch(function(){});
        if (!camSelf){
          camSelf = d.createElement('div');
          camSelf.className = 'senses__self';
          camSelf.innerHTML = '<span class="mono">CAMERA · LOCAL ONLY</span>';
          var stop = d.createElement('button');
          stop.type = 'button'; stop.className = 'senses__self-stop'; stop.textContent = 'Stop';
          stop.setAttribute('aria-label', 'Stop the camera');
          stop.addEventListener('click', function(){ toggle('cam'); });
          camSelf.appendChild(stop);
          d.body.appendChild(camSelf);
        }
        camSelf.appendChild(camVideo);
        camSelf.classList.add('is-on');
        camRead.active = true;
        camTimer = setInterval(camSample, 90);
      })
      .catch(function(err){
        var name = err && err.name;
        if (name === 'NotAllowedError' || name === 'SecurityError'){
          try { sessionStorage.setItem('altitude.camDenied', '1'); } catch (e) {}
          blocked('cam', 'Camera refused. Mouse and keyboard still drive everything.');
        } else if (name === 'NotFoundError' || name === 'OverconstrainedError'){
          blocked('cam', 'No camera found on this device.');
        } else {
          blocked('cam', 'Camera could not start. Mouse and keyboard still work.');
        }
        state.cam = false; save(); paint();
      });
  }

  var camCv = null, camCx = null, camW = 40, camH = 30;
  function camSample(){
    if (!camVideo || camVideo.readyState < 2) return;
    if (!camCv){
      camCv = d.createElement('canvas'); camCv.width = camW; camCv.height = camH;
      camCx = camCv.getContext('2d', {willReadFrequently: true});
    }
    camCx.drawImage(camVideo, 0, 0, camW, camH);
    var img;
    try { img = camCx.getImageData(0, 0, camW, camH).data; } catch (e) { return; }
    var n = camW * camH, lum = new Uint8Array(n);
    for (var i = 0, j = 0; i < n; i++, j += 4){
      lum[i] = (img[j] * .299 + img[j + 1] * .587 + img[j + 2] * .114) | 0;
    }
    if (camPrev){
      var sum = 0, wx = 0, wy = 0;
      for (var y = 0; y < camH; y++){
        for (var xx = 0; xx < camW; xx++){
          var k = y * camW + xx;
          var dd = Math.abs(lum[k] - camPrev[k]);
          if (dd > 14){ sum += dd; wx += xx * dd; wy += y * dd; }
        }
      }
      var motion = Math.min(1, sum / (n * 26));
      camRead.motion = camRead.motion * .6 + motion * .4;
      if (sum > 0){
        var cx = (wx / sum) / camW, cy = (wy / sum) / camH;
        camRead.x = (1 - cx) * innerWidth;
        camRead.y = cy * innerHeight;
      }
    }
    camPrev = lum;
  }

  /* ── mic: the room drives the wind, locally ────────────── */
  var micStream = null, micCtx = null, micAnalyser = null, micData = null, micTimer = 0;
  var micRead = {level: 0, blow: 0};

  function micStop(){
    if (micTimer){ clearInterval(micTimer); micTimer = 0; }
    if (micStream){ micStream.getTracks().forEach(function(t){ try { t.stop(); } catch (e) {} }); micStream = null; }
    if (micCtx){ try { micCtx.close(); } catch (e) {} micCtx = null; }
    micAnalyser = null;
    micRead.level = 0; micRead.blow = 0;
  }

  function micStart(){
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
      blocked('mic', 'This browser cannot use a microphone.'); state.mic = false; save(); paint(); return;
    }
    try { if (sessionStorage.getItem('altitude.micDenied')) { blocked('mic', 'Microphone was refused earlier in this session. Everything else still works.'); state.mic = false; save(); paint(); return; } } catch (e) {}

    navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}})
      .then(function(st){
        micStream = st;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC){ blocked('mic', 'This browser cannot analyse sound.'); return; }
        micCtx = new AC();
        if (micCtx.state === 'suspended') micCtx.resume();
        var src = micCtx.createMediaStreamSource(st);
        micAnalyser = micCtx.createAnalyser();
        micAnalyser.fftSize = 256;
        micAnalyser.smoothingTimeConstant = .75;
        src.connect(micAnalyser);
        micData = new Uint8Array(micAnalyser.frequencyBinCount);
        micTimer = setInterval(micSample, 70);
      })
      .catch(function(err){
        var name = err && err.name;
        if (name === 'NotAllowedError' || name === 'SecurityError'){
          try { sessionStorage.setItem('altitude.micDenied', '1'); } catch (e) {}
          blocked('mic', 'Microphone refused. Everything else still works.');
        } else {
          blocked('mic', 'Microphone could not start.');
        }
        state.mic = false; save(); paint();
      });
  }

  function micSample(){
    if (!micAnalyser) return;
    micAnalyser.getByteFrequencyData(micData);
    var low = 0, high = 0, all = 0;
    for (var i = 1; i < 13; i++) low += micData[i];
    for (var j = 30; j < 90; j++) high += micData[j];
    for (var k = 1; k < 110; k++) all += micData[k];
    low /= 12 * 255; high /= 60 * 255; all /= 109 * 255;
    var blow = Math.max(0, high * 1.7 - low * .7);
    micRead.level = micRead.level * .7 + Math.min(1, all * 2.2) * .3;
    micRead.blow = micRead.blow * .6 + Math.min(1, blow * 2.4) * .4;
  }

  /* ── one switch to rule them ──────────────────────────── */
  function toggle(k){
    var b = btns[k];
    if (b && b.dataset.blocked){ return; }
    state[k] = !state[k];
    save();
    try {
      if (k === 'sound'){ soundOn(state.sound); }
      if (k === 'film'){ state.film ? filmsOn() : filmsOff(); }
      if (k === 'cam'){ state.cam ? camStart() : camStop(); }
      if (k === 'mic'){ state.mic ? micStart() : micStop(); }
    } catch (err) { blocked(k, 'That did not start in this browser. Everything else still works.'); state[k] = false; save(); }
    paint();
  }

  d.addEventListener('visibilitychange', function(){
    if (d.hidden){
      camStop(); micStop();
    } else {
      if (state.cam) camStart();
      if (state.mic) micStart();
    }
  });

  /* ── altimeter ticks between camps ────────────────────── */
  var band = d.getElementById('alt-band');
  if (band){
    var lastBand = band.textContent;
    new MutationObserver(function(){
      if (band.textContent !== lastBand){ lastBand = band.textContent; tick(); }
    }).observe(band, {childList: true, characterData: true, subtree: true});
  }

  /* ── keyboard travel: j / k between camps, a for the arcade ── */
  var camps = [].slice.call(d.querySelectorAll('[data-alt]'));
  function goTo(i){
    if (!camps.length) return;
    i = Math.max(0, Math.min(camps.length - 1, i));
    camps[i].scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
  }
  function currentCamp(){
    var best = 0, bd = 1e9;
    camps.forEach(function(c, i){
      var t = Math.abs(c.getBoundingClientRect().top - 70);
      if (t < bd){ bd = t; best = i; }
    });
    return best;
  }
  d.addEventListener('keydown', function(e){
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var k = e.key.toLowerCase();
    if (k === 'j'){ e.preventDefault(); goTo(currentCamp() + 1); }
    else if (k === 'k'){ e.preventDefault(); goTo(currentCamp() - 1); }
    else if (k === 'a'){
      var arc = d.getElementById('arcade');
      if (arc){ e.preventDefault(); arc.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'}); }
    }
  });

  /* ── cursor feedback over anything playable ───────────── */
  var PLAY = 'canvas, [data-playable], .cab, .ridge, .crs__track';
  d.addEventListener('pointerover', function(e){
    var el = e.target && e.target.closest ? e.target.closest(PLAY) : null;
    d.body.classList.toggle('is-playable', !!el);
  }, true);

  /* ── start from the stored choice ─────────────────────── */
  if (state.film) filmsOn(); else filmsOff();
  if (state.sound){
    var arm = function(){
      removeEventListener('pointerdown', arm, true);
      removeEventListener('keydown', arm, true);
      soundOn(true);
      paint();
    };
    addEventListener('pointerdown', arm, true);
    addEventListener('keydown', arm, true);
  }
  paint();

  window.Senses = {
    state: state,
    audio: function(){ return micRead; },
    camera: function(){ return camRead; },
    tick: tick,
    thud: thud,
    chime: chime,
    isOn: function(k){ return !!state[k]; }
  };
})();
