/* ambience.js — the mountain, heard. Nothing is fetched: wind is filtered
   noise, birds are two quick sine glides, the summit is one clean tone.
   Silence is the default. Sound only starts from the SENSES switch (a real
   gesture), and that same switch is the mute control: press it off and the
   graph fades to nothing. */
(function () {
  var Senses = window.Senses;
  if (!Senses) return;
  var button = document.querySelector('[data-s=sound]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var FLOOR = 2066, TOP = 7790, SPAN = TOP - FLOOR;
  var ctx = null, master = null, wind = null, windFilter = null, tone = null, toneGain = null;
  var built = false, started = false;
  var velocity = 0, lastY = scrollY, lastT = 0, birdAt = 3, clock = 0;

  function altitude() {
    if (window.AltState && typeof window.AltState.alt === 'function') return window.AltState.alt();
    return FLOOR;
  }
  function zone() {
    if (window.AltState && typeof window.AltState.band === 'function') return window.AltState.band();
    return 'base';
  }

  /* brown noise: a loop long enough that the ear cannot find the seam */
  function noise() {
    var n = Math.floor(ctx.sampleRate * 4), buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    var data = buffer.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) {
      var white = Math.random() * 2 - 1;
      last = (last + 0.021 * white) / 1.021;
      data[i] = last * 3.4;
    }
    return buffer;
  }

  function build() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    var source = ctx.createBufferSource();
    source.buffer = noise();
    source.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    wind = ctx.createGain();
    wind.gain.value = 0;
    source.connect(windFilter);
    windFilter.connect(wind);
    wind.connect(master);
    source.start();

    tone = ctx.createOscillator();
    tone.type = 'sine';
    tone.frequency.value = 396;
    toneGain = ctx.createGain();
    toneGain.gain.value = 0;
    tone.connect(toneGain);
    toneGain.connect(master);
    tone.start();
    built = true;
    return true;
  }

  function chirp() {
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    var f = 1900 + Math.random() * 1500;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(f * (1.25 + Math.random() * 0.45), t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.17);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05 + Math.random() * 0.05, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  function on() {
    return !!(Senses.isOn && Senses.isOn('sound'));
  }

  function start() {
    if (!built && !build()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!started) {
      started = true;
      lastT = performance.now();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.9, ctx.currentTime, 1.4);
    }
  }
  function stop() {
    if (!built) return;
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
  }

  /* the switch is the mute: any press is a gesture, so this is where the
     audio context is allowed to exist */
  button && button.addEventListener('click', function () {
    setTimeout(function () { on() ? start() : stop(); }, 0);
  });

  addEventListener('scroll', function () {
    var now = performance.now();
    var dt = Math.max(16, now - (lastT || now));
    var v = Math.abs(scrollY - lastY) / dt;
    lastY = scrollY;
    lastT = now;
    velocity = velocity * 0.72 + v * 0.28;
  }, { passive: true });

  function step() {
    if (!started || !built || !on()) return;
    var dt = Math.min(0.25, (performance.now() - lastT0) / 1000);
    lastT0 = performance.now();
    clock += dt;
    var alt = altitude();
    var t = Math.max(0, Math.min(1, (alt - FLOOR) / SPAN));
    var z = zone();
    var quiet = z === 'glacier' ? 0.28 : z === 'summit' ? 0.55 : 1;
    var gust = 0.06 + 0.16 * Math.pow(t, 1.35) + Math.min(0.13, velocity * 0.16);
    wind.gain.setTargetAtTime(gust * quiet * (reduce.matches ? 0.6 : 1), ctx.currentTime, 0.35);
    windFilter.frequency.setTargetAtTime(240 + 980 * t + Math.min(500, velocity * 260), ctx.currentTime, 0.4);
    /* one clean tone, only on the summit ridge */
    var top = alt >= 7000 ? Math.min(1, (alt - 7000) / 500) : 0;
    toneGain.gain.setTargetAtTime(0.055 * top, ctx.currentTime, 1.6);
    /* birds belong to the forest, and to nothing above it */
    if (z === 'forest') {
      if (clock > birdAt) {
        chirp();
        birdAt = clock + 2.2 + Math.random() * 4.4;
      }
    } else {
      birdAt = clock + 1.6;
    }
  }
  var lastT0 = performance.now();
  setInterval(step, 120);
})();
