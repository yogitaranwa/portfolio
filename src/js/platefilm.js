/* platefilm.js — the climb as one unbroken move through her own photographs.

   Nine plates, one camera. Each plate is drawn full frame and the camera
   pushes through it: the frame expands continuously, the next plate is already
   behind it, and the two dissolve while both are moving in the same direction,
   so there is never a cut and never a still card sliding past another.

   The parallax inside a plate is real movement, not a pan: the lower the pixel,
   the closer it is, so the ground and the foreground travel further than the
   sky as the camera drifts. Each plate carries its own horizon height, because
   the glacier has no sky at all and the meadow's horizon sits high.

   One grade runs across every plate: a light contrast curve, warm highlights,
   cool shadows, a vignette and a little grain. No plate is pushed separately.

   The loop closes on the dawn range the film opened with, so the day turns
   over instead of stopping on a missing shot.

   Lazy and optional, like the rest of the scene code: nothing is fetched until
   the band is close, and reduced motion, no WebGL or a lost context falls back
   to the clip that was in this band before. */
(function () {
  'use strict';

  var band = document.querySelector('[data-platefilm]');
  if (!band) return;
  var canvas = band.querySelector('.vband__3d');
  var copy = band.querySelector('.vband__copy');
  if (!canvas) return;

  /* the nine beats, in climb order: while the film is on screen the rail
     names the beat you are in rather than a height nobody measured */
  var BEATS = ['DAWN', 'BASE', 'MEADOW', 'FOREST', 'FAR FOREST', 'NEAR ROCK', 'ROCK', 'GLACIER', 'SUMMIT'];
  var railNum = document.getElementById('alt-num');
  var railBand = document.getElementById('alt-band');
  var rootEl = document.documentElement;

  function rail(p) {
    var r = band.getBoundingClientRect();
    var live = r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5;
    if (!live) { rootEl.removeAttribute('data-film-live'); return; }
    rootEl.setAttribute('data-film-live', '');
    var i = Math.min(BEATS.length - 1, Math.max(0, Math.floor(p * BEATS.length)));
    if (railNum && railNum.textContent !== String(i + 1)) railNum.textContent = String(i + 1);
    if (railBand && railBand.textContent !== BEATS[i]) railBand.textContent = BEATS[i];
  }

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var coarse = window.matchMedia('(hover: none), (pointer: coarse)');
  var started = false, failed = false;

  /* Each entry: the two sources we ship, and where that plate's horizon sits
     (0 = bottom of frame, 1 = top). Everything below the horizon is treated as
     near ground and travels further than the sky above it. */
  var PLATES = [
    { name: 'hero-wide',      big: 'hero-wide-3200',      small: 'hero-wide-1280',      focus: 0.55, horizon: 0.42 },
    { name: 'base-mid-wide',  big: 'base-mid-wide-3200',  small: 'base-mid-wide-1280',  focus: 0.2, horizon: 0.40 },
    { name: 'meadow-wide',    big: 'meadow-wide-2800',    small: 'meadow-wide-1280',    focus: -0.85, horizon: 0.62 },
    { name: 'forest-wide',    big: 'forest-wide-3200',    small: 'forest-wide-1280',    focus: 0.3, horizon: 0.30 },
    { name: 'forest-far-wide', big: 'forest-far-wide-2800', small: 'forest-far-wide-1280', focus: 0.0, horizon: 0.55 },
    { name: 'rock-near-wide', big: 'rock-near-wide-2800', small: 'rock-near-wide-1280', focus: -0.2, horizon: 0.52 },
    { name: 'rock-wide',      big: 'rock-wide-3200',      small: 'rock-wide-1280',      focus: 0.2, horizon: 0.30 },
    { name: 'glacier-wide',   big: 'glacier-wide-2800',   small: 'glacier-wide-1280',   focus: 0.4, horizon: 0.98 },
    { name: 'summit-wide',    big: 'summit-wide-2800',    small: 'summit-wide-1280',    focus: 0.9, horizon: 0.62 }
  ];

  /* the dawn range returns as the last window: the day turns over */
  var FILM = PLATES.concat([PLATES[0]]);

  function fallback(reason) {
    if (failed) return;
    failed = true;
    band.setAttribute('data-platefilm-off', '');
    canvas.remove();
    document.dispatchEvent(new CustomEvent('platefilm:off'));
    if (window.console && console.info) console.info('platefilm off:', reason);
  }

  function ready() {
    if (reduce.matches) return false;
    var c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  }

  function progress() {
    var r = band.getBoundingClientRect();
    var span = r.height - window.innerHeight;
    if (span <= 0) return 0;
    return Math.min(1, Math.max(0, -r.top / span));
  }

  function boot() {
    if (started || failed) return;
    started = true;
    if (!ready()) { fallback('no webgl or reduced motion'); return; }
    /* while the film runs, films.js must leave the old summit clip alone */
    band.setAttribute('data-terrain3d-off', '');
    import('/src/js/vendor/three.module.min.js').then(function (THREE) {
      build(THREE).catch(function (err) {
        if (window.console && console.warn) console.warn('platefilm', err);
        fallback('build failed');
      });
    }).catch(function () { fallback('three failed to load'); });
  }

  function build(THREE) {
    return new Promise(function (resolve, reject) {
      var mobile = coarse.matches || window.innerWidth < 700;
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      renderer.setClearColor(0x0a1018, 1);
      var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
      renderer.setPixelRatio(dpr);

      var scene = new THREE.Scene();
      var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

      var VERT = [
        'varying vec2 vUv;',
        'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
      ].join('\n');

      var FRAG = [
        'precision highp float;',
        'varying vec2 vUv;',
        'uniform sampler2D uTex;',
        'uniform float uOpacity, uScale, uLateral, uVertical, uHorizon, uFog, uGrain, uTime, uLight;',
        'uniform vec3 uFogColor;',
        'uniform vec2 uAspect;',
        'uniform vec2 uOffset;',
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'void main(){',
        /* depth: 0 in the sky above this plate's horizon, 1 on the near ground */
        '  float d = smoothstep(uHorizon + 0.22, uHorizon - 0.18, vUv.y);',
        '  vec2 uv = (vUv - 0.5) * uAspect + 0.5 + uOffset;',
        /* the camera's drift, weighted by depth, is the parallax */
        '  uv.x += uLateral * (0.18 + d * 0.82);',
        '  uv.y += uVertical * (0.18 + d * 0.82);',
        /* the push: everything expands from the centre, always forward */
        '  uv = (uv - 0.5) / uScale + 0.5;',
        '  vec3 c = texture2D(uTex, uv).rgb;',
        /* one grade for the whole film */
        '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
        '  c = mix(c, c * (0.86 + 0.34 * smoothstep(0.06, 0.94, l)), 0.55);',
        '  c += vec3(0.016, 0.008, -0.004) * smoothstep(0.45, 1.0, l);',
        '  c += vec3(-0.006, 0.002, 0.012) * (1.0 - smoothstep(0.0, 0.45, l));',
        '  c = mix(c, uFogColor, uFog);',
        '  float v = length((vUv - 0.5) * vec2(1.06, 1.0));',
        '  c *= 1.0 - 0.42 * pow(smoothstep(0.28, 0.78, v), 1.7);',
        '  c += (hash(vUv * 940.0 + uTime * 0.37) - 0.5) * uGrain;',
        '  c = mix(c, c * 1.06, uLight);',
        '  gl_FragColor = vec4(c, uOpacity);',
        '}'
      ].join('\n');

      var geo = new THREE.PlaneGeometry(2, 2);
      var windows = [];
      var loaded = 0;

      FILM.forEach(function (plate, i) {
        var mat = new THREE.ShaderMaterial({
          uniforms: {
            uTex: { value: null },
            uOpacity: { value: 0 },
            uScale: { value: 1 },
            uLateral: { value: 0 },
            uVertical: { value: 0 },
            uHorizon: { value: plate.horizon },
            uFog: { value: 0 },
            uGrain: { value: mobile ? 0.012 : 0.02 },
            uTime: { value: 0 },
            uLight: { value: 0 },
            uFogColor: { value: new THREE.Color(0x0a1018) },
            uAspect: { value: new THREE.Vector2(1, 1) },
            uOffset: { value: new THREE.Vector2(0, 0) }
          },
          vertexShader: VERT,
          fragmentShader: FRAG,
          transparent: true,
          depthTest: false,
          depthWrite: false
        });
        var mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        scene.add(mesh);
        windows.push({ mesh: mesh, mat: mat, plate: plate, index: i });

        /* the full-size encode is the source; the GPU copy is capped, and a
           browser without avif falls back to the 1280 webp for that plate */
        var big = '/assets/img/' + plate.big + '.avif';
        var small = '/assets/img/' + plate.small + '.webp';
        var cap = mobile ? 1280 : 2048;
        loadTexture(big, small, cap).then(function (tex) {
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
          tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
          mat.uniforms.uTex.value = tex;
          mat.userData.texAspect = (tex.image && tex.image.width) ? tex.image.width / tex.image.height : (16 / 9);
          applyAspects();
          loaded++;
          if (loaded >= 2) canvas.classList.add('is-on');
          if (loaded >= FILM.length) band.setAttribute('data-platefilm-on', '');
        }).catch(function () {});
      });

      function loadTexture(bigUrl, smallUrl, cap) {
        return new Promise(function (res, rej) {
          function upload(src) {
            var img = new Image();
            img.decoding = 'async';
            img.onload = function () {
              try {
                var w = Math.min(img.naturalWidth, cap);
                var h = Math.round(w * img.naturalHeight / img.naturalWidth);
                var bmp = document.createElement('canvas');
                bmp.width = w; bmp.height = h;
                bmp.getContext('2d').drawImage(img, 0, 0, w, h);
                var tex = new THREE.CanvasTexture(bmp);
                tex.needsUpdate = true;
                res(tex);
              } catch (e) { rej(e); }
            };
            img.onerror = function () { rej(new Error('img ' + src)); };
            img.src = src;
          }
          var probe = new Image();
          probe.onload = function () { upload(bigUrl); };
          probe.onerror = function () { upload(smallUrl); };
          probe.src = bigUrl;
        });
      }

      /* each plate lives a little over one step, so neighbours cross-dissolve */
      function frame(prog, t) {
        var n = FILM.length;
        var step = 1 / n;
        windows.forEach(function (w, i) {
          var centre = (i + 0.5) * step;
          var half = step * 0.675;
          var u = (prog - (centre - half)) / (2 * half);
          if (u < -0.35 || u > 1.35) { w.mat.uniforms.uOpacity.value = 0; return; }
          var uu = Math.min(1, Math.max(0, u));
          var a = smoothstep(0.0, 0.26, uu) * (1 - smoothstep(0.74, 1.0, uu));
          /* the last window holds at full for the loop's end, no fade to black */
          if (i === n - 1 && uu > 0.74) a = 1;
          /* the film opens already full: no fade-up as the band arrives */
          if (i === 0 && uu < 0.26) a = 1;
          var dir = i % 2 ? -1 : 1;
          w.mat.uniforms.uOpacity.value = a;
          /* the last window is the dawn range coming back: it still pushes
             forward, but settles wide so the close is the whole range, not a
             crop of it */
          w.mat.uniforms.uScale.value = (i === n - 1) ? 1.10 + 0.18 * uu : 1.10 + 0.50 * uu;
          w.mat.uniforms.uLateral.value = dir * (0.024 + 0.012 * Math.sin(t * 0.6 + i));
          w.mat.uniforms.uVertical.value = 0.012 * Math.sin(t * 0.42 + i * 1.7);
          /* fog pulls toward the band's dark ground as a plate hands over */
          w.mat.uniforms.uFog.value = 0.16 * (1 - a);
          w.mat.uniforms.uTime.value = t;
          w.mat.uniforms.uLight.value = 0;
        });
        renderer.render(scene, camera);
      }

      function smoothstep(a, b, x) {
        var t = Math.min(1, Math.max(0, (x - a) / (b - a)));
        return t * t * (3 - 2 * t);
      }

      /* the plates are 16:9 and the screen is not: crop to cover rather than
         stretch, so a portrait phone gets a true slice of the frame instead of
         a tall, squeezed mountain. */
      function applyAspects() {
        var w = band.clientWidth || window.innerWidth;
        var h = window.innerHeight;
        var sa = w / h;
        windows.forEach(function (win) {
          var ta = win.mat.userData.texAspect || (16 / 9);
          /* a portrait screen gets a narrow horizontal slice, so each plate
             also takes a small vertical window placed on its own subject:
             lower for the meadow's flowers, higher for the summit's ridge */
          if (sa < ta) {
            win.mat.uniforms.uAspect.value.set(sa / ta, 0.86);
            win.mat.uniforms.uOffset.value.set(0, (win.plate.focus || 0) * 0.07);
          } else {
            win.mat.uniforms.uAspect.value.set(1, ta / sa);
            win.mat.uniforms.uOffset.value.set(0, 0);
          }
        });
      }

      function resize() {
        var w = band.clientWidth || window.innerWidth;
        var h = window.innerHeight;
        renderer.setSize(w, h, false);
        applyAspects();
      }

      var visible = false, raf = 0, t0 = performance.now();
      function loop() {
        raf = 0;
        var p = progress();
        var t = (performance.now() - t0) / 1000;
        if (copy) copy.style.opacity = String(Math.max(0, 1 - p / 0.05));
        rail(p);
        frame(p, t);
        if (visible) raf = requestAnimationFrame(loop);
      }
      function kick() { if (!raf && visible) raf = requestAnimationFrame(loop); }

      resize();
      frame(progress(), 0);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          visible = entries[0].isIntersecting;
          if (visible) kick();
        }, { rootMargin: '60% 0px' }).observe(band);
      } else { visible = true; kick(); }

      window.addEventListener('resize', function () { resize(); kick(); });
      window.addEventListener('scroll', kick, { passive: true });
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fallback('context lost'); });

      resolve();
    });
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) { io.disconnect(); boot(); }
    }, { rootMargin: '120% 0px' });
    io.observe(band);
  } else {
    boot();
  }
})();
