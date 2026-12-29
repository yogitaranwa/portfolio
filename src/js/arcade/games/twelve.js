/* twelve.js — Twelve Passes: one shot, twelve render passes, in real 3D.
   A rally car on a snow road, built in three.js out of primitives: no models,
   no textures on disk, nothing fetched but the renderer itself, and that only
   when the cabinet opens. The frame starts flat. Each of the twelve passes is
   a tool you apply with your hands, and the frame changes in front of you:
   grain, grooves, ice, contact shade, sky, shadow, reflection, glow, spray,
   shafts, streak, grade. Apply one out of order and the frame breaks where it
   stands; undo it and try again. All twelve in renderer order finishes the shot.
   Nothing is stored outside the device. */
import { el, clear } from '../shell.js';

const PASSES = [
  { id: 'noise', name: 'Procedural noise', line: 'Snow stops being flat white and starts having grain.' },
  { id: 'normal', name: 'Normal maps', line: 'Tyre tracks get a groove: one lit edge, one dark edge.' },
  { id: 'rough', name: 'Roughness map', line: 'Ice takes a specular streak. Rubber does not.' },
  { id: 'ao', name: 'Ambient occlusion', line: 'Shade gathers where surfaces meet: under the trees, under the car.' },
  { id: 'hdri', name: 'HDRI sky', line: 'A real sky gradient replaces the flat fill, and the light turns warm.' },
  { id: 'shadow', name: 'Soft shadows', line: 'The tree line lays its shadow across the road.' },
  { id: 'reflect', name: 'Planar reflection', line: 'The road turns to lake ice and holds the mountains upside down.' },
  { id: 'sss', name: 'Subsurface scattering', line: 'Light goes into the snow and comes back out, so the snow glows.' },
  { id: 'particles', name: 'Particles', line: 'Snow leaves the wheels.' },
  { id: 'volume', name: 'Volumetric light', line: 'Low sun comes through the trees in shafts.' },
  { id: 'blur', name: 'Motion blur', line: 'The road streaks, and the speed reads.' },
  { id: 'grade', name: 'Colour grade', line: 'One grade over the whole frame, and it is a film.' },
];

const REASON = {
  noise: 'There is nothing to put grain on yet.',
  normal: 'Grooves need a surface with grain in it. This one is flat.',
  rough: 'Roughness needs a surface to be rough or smooth against.',
  ao: 'Nothing is casting yet, so the shade has nowhere to gather.',
  hdri: 'A sky over a frame with no surfaces lit by it does nothing.',
  shadow: 'There is no environment light for a shadow to sit in, so it goes black.',
  reflect: 'A reflection needs something above it to reflect.',
  sss: 'Light cannot scatter into snow that is not lit yet.',
  particles: 'Spray without a shadow or a light reads as dots on a flat page.',
  volume: 'Shafts need a sky and a shadow to come through.',
  blur: 'Blur over flat colour smears the whole frame and nothing else.',
  grade: 'A grade over a flat frame grades nothing. It just stains it.',
};

const CYCLE = '0f1b24';

export function mount(root, api) {
  root.append(el('div', { class: 'gm gm--twelve3' }));
  const game = root.firstChild;

  const barLeft = el('span', { class: 'mono', text: 'TWELVE PASSES' });
  const barRight = el('span', { class: 'mono', text: '0 OF 12 APPLIED' });
  const glCanvas = el('canvas', { class: 'tw3__gl' });
  const blurCanvas = el('canvas', { class: 'tw3__blur', 'aria-hidden': 'true' });
  const refCanvas = el('canvas', { class: 'tw3__ref', 'aria-hidden': 'true' });
  const frameTag = el('span', { class: 'tw3__tag mono', text: 'THE SHOT' });
  const brokenTag = el('span', { class: 'tw3__broken mono', text: 'OUT OF ORDER' });
  const frame = el('div', { class: 'tw3__frame' }, [glCanvas, refCanvas, blurCanvas, frameTag, brokenTag]);
  const compareBtn = el('button', {
    class: 'tw3__compare mono', type: 'button', text: 'HOLD TO SEE FLAT COLOUR',
  });
  frame.append(compareBtn);

  const sayName = el('p', { class: 'tw3__now-name', text: 'Flat colour' });
  const sayLine = el('p', { class: 'tw3__now-line', text: 'One shot, twelve passes. Every pass is a tool below: apply them in the order a renderer applies them and the frame comes real. One out of order breaks the frame.' });
  const tools = el('div', { class: 'tw3__tools', role: 'group', 'aria-label': 'The twelve passes' });
  const dots = el('div', { class: 'tw3__dots', 'aria-hidden': 'true' });
  const undoBtn = el('button', { class: 'btn', type: 'button', text: 'Undo last pass', disabled: true });
  const restartBtn = el('button', { class: 'btn btn--solid', type: 'button', text: 'Another frame' });
  const result = el('div', { class: 'tw3__result' });

  game.append(
    el('div', { class: 'gm__bar' }, [barLeft, barRight]),
    el('div', { class: 'tw3__stagewrap' }, [frame]),
    el('div', { class: 'tw3__say' }, [sayName, sayLine]),
    tools,
    dots,
    el('div', { class: 'gm__actions' }, [undoBtn, restartBtn]),
    result
  );

  const buttons = new Map();
  PASSES.forEach((pass, i) => {
    const btn = el('button', { class: 'tw3__tool', type: 'button', 'data-pass': pass.id }, [
      el('span', { class: 'tw3__tool-num mono', text: String(i + 1).padStart(2, '0') }),
      el('span', { class: 'tw3__tool-name', text: pass.name }),
    ]);
    btn.addEventListener('click', () => choose(pass.id));
    buttons.set(pass.id, btn);
    tools.append(btn);
  });

  let applied = [];
  let broken = null;
  let finished = false;
  let mistakes = 0;
  let holdFlat = false;
  let api3 = null;
  let dead = false;
  let compareHeld = false;

  function paintChrome() {
    barRight.textContent = applied.length + ' OF 12 APPLIED';
    buttons.forEach((btn, id) => {
      const on = applied.includes(id);
      btn.classList.toggle('is-on', on);
      btn.disabled = on || finished;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dots.textContent = '';
    PASSES.forEach((pass, i) => {
      const dot = el('span', { class: 'tw3__dot' + (i < applied.length ? ' is-on' : '') });
      dots.append(dot);
    });
    undoBtn.disabled = applied.length === 0 || finished;
    frame.classList.toggle('is-broken', !!broken);
    brokenTag.style.display = broken ? '' : 'none';
    if (broken) brokenTag.textContent = 'OUT OF ORDER · UNDO';
  }

  function setSay(name, line) {
    sayName.textContent = name;
    sayLine.textContent = line;
  }

  function paintFrame() {
    if (!api3) return;
    api3.setPasses(applied, { broken, holdFlat: compareHeld && holdFlat });
  }

  function choose(id) {
    if (finished || !api3) return;
    if (applied.includes(id)) return;
    const pass = PASSES.find((p) => p.id === id);
    const expected = PASSES[applied.length];
    if (broken) return;
    if (id === expected.id) {
      applied = applied.concat(id);
      setSay(pass.name, pass.line);
      api.announce('Pass ' + applied.length + ' of 12, ' + pass.name + '. ' + pass.line);
      paintChrome();
      paintFrame();
      if (applied.length === 12) finish();
      return;
    }
    /* out of order: the pass lands anyway, and the frame shows what that costs */
    mistakes += 1;
    broken = id;
    applied = applied.concat(id);
    setSay(pass.name + ' — too early', 'The frame breaks: ' + REASON[id] + ' Undo it and try again.');
    api.announce('Out of order. ' + REASON[id] + ' Undo and try again.');
    paintChrome();
    paintFrame();
  }

  function undo() {
    if (!applied.length || finished) return;
    const last = applied[applied.length - 1];
    applied = applied.slice(0, -1);
    if (broken === last) broken = null;
    setSay('Undone', 'Back to ' + applied.length + ' of 12. The next pass is ' + PASSES[applied.length].name + '.');
    paintChrome();
    paintFrame();
  }

  function finish() {
    finished = true;
    const clean = Math.max(0, 12 - mistakes);
    const best = api.saveBest(clean, 'twelve');
    setSay('The shot is finished', 'Twelve passes, in order. ' + (mistakes === 0 ? 'No wrong passes: the frame never broke.' : mistakes + (mistakes === 1 ? ' wrong pass' : ' wrong passes') + ' along the way.'));
    result.textContent = '';
    result.append(
      el('p', { class: 'tw3__score mono', text: mistakes === 0 ? 'CLEAN RUN · 12 OF 12' : clean + ' OF 12 · ' + mistakes + (mistakes === 1 ? ' WRONG PASS' : ' WRONG PASSES') }),
      el('p', { class: 'tw3__lead', text: 'This is the same shot the cabinet opened with, twelve passes later. Hold the frame to see where it started.' }),
      el('p', { class: 'tw3__fine mono', text: 'BEST ON THIS DEVICE: ' + best.best + ' OF 12 PASSES LANDED CLEAN' })
    );
    paintChrome();
    api.announce('The shot is finished in twelve passes, with ' + mistakes + (mistakes === 1 ? ' wrong pass.' : ' wrong passes.'));
  }

  function restart() {
    applied = [];
    broken = null;
    finished = false;
    mistakes = 0;
    result.textContent = '';
    setSay('Flat colour', 'One shot, twelve passes. Apply them in renderer order; a pass out of order breaks the frame.');
    paintChrome();
    paintFrame();
    api.announce('A fresh frame. Twelve passes, starting from flat colour.');
  }

  undoBtn.addEventListener('click', undo);
  restartBtn.addEventListener('click', restart);
  compareBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    compareHeld = true;
    frame.classList.add('is-compare');
    paintFrame();
  });
  const release = () => {
    if (!compareHeld) return;
    compareHeld = false;
    frame.classList.remove('is-compare');
    paintFrame();
  };
  compareBtn.addEventListener('pointerup', release);
  compareBtn.addEventListener('pointercancel', release);
  compareBtn.addEventListener('pointerleave', release);

  game.addEventListener('keydown', (e) => {
    if (e.key === 'z' || e.key === 'Z') { undo(); }
    if (e.key === 'r' || e.key === 'R') { restart(); }
  });

  paintChrome();

  let cleanup3 = null;
  import('/src/js/vendor/three.module.min.js')
    .then((THREE) => {
      if (dead) return;
      cleanup3 = init(THREE);
    })
    .catch((err) => {
      if (window.console && window.console.warn) window.console.warn('twelve passes failed', err);
      setSay('The renderer did not start', 'This browser refused a 3D context. Reload the page, or open this cabinet in another browser.');
    });

  function init(THREE) {
    const stage = frame;
    const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.innerWidth < 700 ? 1.75 : 2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 500);
    const world = buildWorld(THREE, scene, camera, renderer, { glCanvas, frame, blurCanvas });
    const bctx = blurCanvas.getContext('2d');
    const rctx = refCanvas.getContext('2d');

    let passes = [];
    let opts = { broken: null, holdFlat: false };
    let raf = 0;
    let last = performance.now();
    let width = 0;
    let height = 0;

    function size() {
      const r = stage.getBoundingClientRect();
      const w = Math.max(320, Math.round(r.width));
      const h = Math.max(200, Math.round(r.height));
      if (w === width && h === height) return;
      width = w; height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = camera.aspect < 1.25 ? 54 : (camera.aspect < 1.6 ? 44 : 38);
      camera.updateProjectionMatrix();
      blurCanvas.width = Math.max(160, Math.round(w * 0.55));
      blurCanvas.height = Math.max(100, Math.round(h * 0.55));
      refCanvas.width = w;
      refCanvas.height = h;
    }
    size();
    const ro = new ResizeObserver(size);
    ro.observe(stage);

    function drawReflection() {
      const q = world.roadQuad();
      const w = refCanvas.width;
      const h = refCanvas.height;
      const axis = world.horizonY() * h;
      rctx.setTransform(1, 0, 0, 1, 0, 0);
      rctx.clearRect(0, 0, w, h);
      rctx.save();
      rctx.beginPath();
      rctx.moveTo(q[0][0] * w, q[0][1] * h);
      rctx.lineTo(q[1][0] * w, q[1][1] * h);
      rctx.lineTo(q[2][0] * w, q[2][1] * h);
      rctx.lineTo(q[3][0] * w, q[3][1] * h);
      rctx.closePath();
      rctx.clip();
      rctx.globalAlpha = 0.55;
      rctx.translate(0, axis * 2);
      rctx.scale(1, -1);
      rctx.drawImage(glCanvas, 0, 0, w, h);
      rctx.restore();
      rctx.globalAlpha = 1;
    }

    function setPasses(list, o) {
      passes = list.slice();
      opts = o || { broken: null, holdFlat: false };
      world.configure(passes, opts);
    }

    function frameLoop(now) {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      world.tick(dt, now / 1000, passes);
      renderer.render(scene, camera);

      if (passes.includes('reflect') && !opts.holdFlat) {
        drawReflection();
        refCanvas.style.opacity = '1';
      } else {
        refCanvas.style.opacity = '0';
      }

      if (passes.includes('blur') && !opts.holdFlat) {
        const bw = blurCanvas.width;
        const bh = blurCanvas.height;
        bctx.setTransform(1, 0, 0, 1, 0, 0);
        bctx.clearRect(0, 0, bw, bh);
        const ghost = [[5, 2.6, 0.09], [3, 1.6, 0.13], [1.4, 0.8, 0.2], [0, 0, 0.66]];
        ghost.forEach((g) => {
          bctx.globalAlpha = g[2];
          bctx.drawImage(glCanvas, g[0], g[1], bw, bh);
        });
        bctx.globalAlpha = 1;
        blurCanvas.style.opacity = '1';
      } else {
        blurCanvas.style.opacity = '0';
      }
      raf = requestAnimationFrame(frameLoop);
    }
    raf = requestAnimationFrame(frameLoop);

    api3 = { setPasses };
    if (window.location.search.indexOf('tw3debug') >= 0) {
      window.__tw3 = { stats: () => world.stats(), passes: () => passes.slice() };
    }
    paintFrame();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
      world.dispose();
    };
  }

  return function cleanup() {
    dead = true;
    if (cleanup3) cleanup3();
  };
}

/* ── the shot: a rally car on a snow road, built from primitives ────────── */
function buildWorld(THREE, scene, camera, renderer, ui) {
  const { glCanvas, frame, blurCanvas } = ui;
  const flat = {
    snow: 0xe9eef2, road: 0x28313a, car: 0xf2f4f6, stripe: 0x2f6f9e,
    dark: 0x1a2026, tree: 0x24443c, rock: 0xb9c9d8, sky: 0xdfe8ee,
  };

  /* --- procedural textures, drawn once, no files ------------------------ */
  function grainTex(size, amount, alpha) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, size, size);
    const img = g.getImageData(0, 0, size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 255 - Math.random() * amount;
      img.data[i] = n; img.data[i + 1] = n; img.data[i + 2] = n;
      img.data[i + 3] = 255 * alpha + 0;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function grooveTex() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,255)';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i += 1) {
      const x = Math.random() * s;
      const w = 1 + Math.random() * 5;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const grad = g.createLinearGradient(x, 0, x + w * 2, 0);
      grad.addColorStop(0, 'rgba(' + (128 + 46 * dir) + ',128,255,.9)');
      grad.addColorStop(1, 'rgba(' + (128 - 46 * dir) + ',128,255,.9)');
      g.fillStyle = grad;
      g.fillRect(x, 0, w * 2, s);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function iceTex() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i += 1) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 6 + Math.random() * 60;
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(40,40,40,.55)');
      grad.addColorStop(1, 'rgba(40,40,40,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function radialTex(inner, outer) {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  }

  function envTex(warm) {
    const w = 256;
    const h = 128;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, h);
    if (warm) {
      grad.addColorStop(0, '#4d6f96');
      grad.addColorStop(0.42, '#a8c2d8');
      grad.addColorStop(0.56, '#ffe6c4');
      grad.addColorStop(1, '#f6efe4');
    } else {
      grad.addColorStop(0, '#cfd9e0');
      grad.addColorStop(1, '#eef2f5');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /* --- sky: a sphere we can swap from flat fill to a gradient ----------- */
  const skyGeo = new THREE.SphereGeometry(240, 24, 16);
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 32; skyCanvas.height = 128;
  const sg = skyCanvas.getContext('2d');
  const sgrad = sg.createLinearGradient(0, 0, 0, 128);
  sgrad.addColorStop(0, '#7ea3c4');
  sgrad.addColorStop(0.45, '#b9d3e6');
  sgrad.addColorStop(0.72, '#f2e2cc');
  sgrad.addColorStop(1, '#f7efe3');
  sg.fillStyle = sgrad;
  sg.fillRect(0, 0, 32, 128);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyMat = new THREE.MeshBasicMaterial({ color: flat.sky, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  /* --- lights ---------------------------------------------------------- */
  const ambient = new THREE.AmbientLight(0xffffff, 0.85);
  const hemi = new THREE.HemisphereLight(0xdce9f2, 0xf6f9fb, 0.5);
  const sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(-26, 16, -46);
  sun.castShadow = false;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -30;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.radius = 2.4;
  sun.target.position.set(4, 0, -14);
  sun.shadow.bias = -0.0009;
  const fill = new THREE.DirectionalLight(0xffffff, 0.25);
  fill.position.set(20, 10, 22);
  scene.add(ambient, hemi, sun, fill, sun.target);

  /* --- road: a ribbon along a curve ------------------------------------ */
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 0.06, 20),
    new THREE.Vector3(-1.4, 0.06, 10),
    new THREE.Vector3(-0.2, 0.06, 1),
    new THREE.Vector3(1.9, 0.06, -9),
    new THREE.Vector3(5.2, 0.06, -21),
    new THREE.Vector3(10.5, 0.06, -36),
    new THREE.Vector3(18, 0.06, -56),
  ]);
  /* --- ground: snow with drifts ---------------------------------------- */
  const groundGeo = new THREE.PlaneGeometry(220, 220, 90, 90);
  const pos = groundGeo.attributes.position;
  /* sample the road once so drifts stay off it */
  const roadSamples = [];
  for (let i = 0; i <= 60; i += 1) roadSamples.push(curve.getPointAt(i / 60));
  const nearRoad = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < roadSamples.length; i += 1) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      const d = dx * dx + dz * dz;
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  };
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const d = nearRoad(x, -y);
    const clear = Math.min(1, Math.max(0, (d - 3.4) / 5));
    const lift = Math.sin(x * 0.22) * Math.cos(y * 0.19) * 0.5 + Math.sin(x * 0.07 + y * 0.05) * 0.9;
    pos.setZ(i, lift * clear);
  }
  groundGeo.computeVertexNormals();
  const snowGrain = grainTex(128, 46, 1);
  snowGrain.repeat.set(26, 26);
  const snowMat = new THREE.MeshStandardMaterial({ color: flat.snow, roughness: 0.94, metalness: 0 });
  const ground = new THREE.Mesh(groundGeo, snowMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  const SEG = 90;
  const HALF = 2.9;
  const rpos = [];
  const ruv = [];
  const ridx = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i <= SEG; i += 1) {
    const u = i / SEG;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const nx = -t.z, nz = t.x;
    const len = Math.hypot(nx, nz) || 1;
    for (const s of [-1, 1]) {
      rpos.push(p.x + (nx / len) * HALF * s, p.y, p.z + (nz / len) * HALF * s);
      ruv.push((s + 1) / 2, u * 14);
    }
    if (i < SEG) {
      const a = i * 2;
      ridx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2));
  roadGeo.setIndex(ridx);
  roadGeo.computeVertexNormals();
  const ice = iceTex();
  ice.repeat.set(2, 12);
  const grooves = grooveTex();
  grooves.repeat.set(1, 18);
  const roadMat = new THREE.MeshStandardMaterial({ color: flat.road, roughness: 0.9, metalness: 0.05 });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  scene.add(road);

  /* --- car -------------------------------------------------------------- */
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeef1f3, roughness: 0.35, metalness: 0.18 });
  const darkMat = new THREE.MeshStandardMaterial({ color: flat.dark, roughness: 0.6, metalness: 0.2 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: flat.stripe, roughness: 0.4, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2b3a46, roughness: 0.12, metalness: 0.55 });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff0cf });

  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  car.add(box(1.94, 0.46, 3.5, bodyMat, 0, 0.62, 0));
  car.add(box(1.78, 0.36, 2.5, bodyMat, 0, 0.99, -0.34));
  car.add(box(1.7, 0.26, 1.15, glassMat, 0, 1.02, 0.42));
  car.add(box(1.66, 0.24, 0.5, glassMat, 0, 1.0, -1.18));
  car.add(box(1.98, 0.16, 3.5, stripeMat, 0, 0.46, 0));
  car.add(box(1.995, 0.1, 1.1, new THREE.MeshStandardMaterial({ color: 0xd8452f, roughness: 0.4 }), 0, 0.62, 0.5));
  car.add(box(0.9, 0.04, 0.62, new THREE.MeshStandardMaterial({ color: 0xf7f9fa, roughness: 0.5 }), 0, 1.185, 0.15));
  car.add(box(1.9, 0.2, 0.5, darkMat, 0, 0.42, 1.6));
  car.add(box(1.86, 0.26, 1.0, bodyMat, 0, 0.8, 1.22));
  car.add(box(1.86, 0.16, 0.22, darkMat, 0, 1.16, -1.5));
  car.add(box(1.9, 0.06, 0.34, stripeMat, 0, 1.3, -1.55));
  car.add(box(0.34, 0.16, 0.1, lightMat, -0.62, 0.7, 1.78));
  car.add(box(0.34, 0.16, 0.1, lightMat, 0.62, 0.7, 1.78));
  car.add(box(0.3, 0.12, 0.08, new THREE.MeshBasicMaterial({ color: 0xd8452f }), -0.62, 0.7, -1.78));
  car.add(box(0.3, 0.12, 0.08, new THREE.MeshBasicMaterial({ color: 0xd8452f }), 0.62, 0.7, -1.78));

  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 18);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9c3cb, roughness: 0.35, metalness: 0.7 });
  const wheels = [];
  [[-0.92, 0.4, 1.18], [0.92, 0.4, 1.18], [-0.92, 0.4, -1.18], [0.92, 0.4, -1.18]].forEach((w) => {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(w[0], w[1], w[2]);
    wheel.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.copy(wheel.position);
    car.add(wheel, rim);
    wheels.push(wheel);
  });
  const carU = 0.30;
  const carP = curve.getPointAt(carU);
  const carT = curve.getTangentAt(carU);
  car.position.set(carP.x, carP.y + 0.02, carP.z);
  car.rotation.y = Math.atan2(carT.x, carT.z) + Math.PI;
  car.rotation.z = 0.03;
  scene.add(car);

  /* --- trees ------------------------------------------------------------ */
  const trees = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2f28, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: flat.tree, roughness: 0.85 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf3f7fa, roughness: 0.8 });
  const treeSpots = [];
  for (let i = 0; i < 30; i += 1) {
    const u = 0.06 + (i / 30) * 0.92;
    const base = curve.getPointAt(Math.min(0.999, u));
    const tan = curve.getTangentAt(Math.min(0.999, u));
    const nx = -tan.z, nz = tan.x;
    const len = Math.hypot(nx, nz) || 1;
    const side = i % 2 ? 1 : -1;
    const off = 5.2 + Math.random() * 12;
    const x = base.x + (nx / len) * off * side;
    const z = base.z + (nz / len) * off * side;
    const h = 3.4 + Math.random() * 3.4;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, h * 0.35, 5), trunkMat);
    trunk.position.y = h * 0.17;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(h * 0.26, h * 0.86, 6), pineMat);
    cone.position.y = h * 0.52;
    cone.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.14, h * 0.3, 6), capMat);
    cap.position.y = h * 0.9;
    tree.add(trunk, cone, cap);
    tree.position.set(x, 0, z);
    tree.rotation.y = Math.random() * Math.PI;
    trees.add(tree);
    treeSpots.push({ x, z, h });
  }
  scene.add(trees);

  /* --- mountains: two ridgelines, far and near, not a pile of cones --- */
  const mountains = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: flat.rock, roughness: 0.95, flatShading: true });
  function ridge(dist, base, amp, color, opacity) {
    const pts = [];
    const top = [];
    const N = 70;
    for (let i = 0; i <= N; i += 1) {
      const x = -260 + (i / N) * 520;
      const h = base + Math.sin(i * 0.7) * amp * 0.4 + Math.sin(i * 0.23 + 1.4) * amp + Math.sin(i * 1.7) * amp * 0.18;
      top.push(new THREE.Vector3(x, Math.max(4, h), -dist));
      pts.push(new THREE.Vector3(x, -6, -dist));
    }
    const pos = [];
    for (let i = 0; i < top.length; i += 1) {
      pos.push(pts[i].x, pts[i].y, pts[i].z, top[i].x, top[i].y, top[i].z);
    }
    const idx = [];
    for (let i = 0; i < top.length - 1; i += 1) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, 0, 0);
    mountains.add(m);
    return m;
  }
  ridge(132, 34, 26, 0xb9cde0, 1);
  ridge(96, 20, 18, 0xa4bbd0, 1);
  ridge(68, 11, 11, 0x8fa8bd, 1);
  scene.add(mountains);

  /* --- sun -------------------------------------------------------------- */
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(5.4, 40),
    new THREE.MeshBasicMaterial({ color: 0xfff2d6, transparent: true, opacity: 0.95 })
  );
  sunDisc.position.set(-30, 15, -96);
  sunDisc.lookAt(0, 2, 0);
  scene.add(sunDisc);
  const sunGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 64),
    new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,236,206,.55)', 'rgba(255,236,206,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  sunGlow.position.copy(sunDisc.position);
  sunGlow.lookAt(0, 2, 0);
  scene.add(sunGlow);

  /* --- contact shade (ao) ---------------------------------------------- */
  const aoGroup = new THREE.Group();
  const aoTex = radialTex('rgba(30,44,58,.62)', 'rgba(30,44,58,0)');
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
  const carAo = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 6.2), aoMat);
  carAo.rotation.x = -Math.PI / 2;
  carAo.position.set(car.position.x, 0.07, car.position.z);
  carAo.rotation.z = car.rotation.y;
  aoGroup.add(carAo);
  treeSpots.forEach((s) => {
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(s.h * 0.9, s.h * 0.9), aoMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(s.x, 0.05, s.z);
    aoGroup.add(disc);
  });
  aoGroup.visible = false;
  scene.add(aoGroup);

  /* --- mirror under the road (planar reflection) ----------------------- */
  const mirror = new THREE.Group();
  const mirrorMats = [];
  function addMirror(mesh) {
    const mat = mesh.material.clone();
    mat.transparent = true;
    mat.opacity = 0.5;
    mat.depthWrite = false;
    mirrorMats.push(mat);
    const clone = new THREE.Mesh(mesh.geometry, mat);
    clone.position.set(mesh.position.x, -mesh.position.y - 1.2, mesh.position.z);
    clone.rotation.copy(mesh.rotation);
    clone.scale.set(mesh.scale.x, -mesh.scale.y, mesh.scale.z);
    mirror.add(clone);
  }
  mountains.children.forEach(addMirror);
  mirror.visible = false;
  scene.add(mirror);

  /* --- snow spray ------------------------------------------------------- */
  const FL = 220;
  const flPos = new Float32Array(FL * 3);
  const flVel = new Float32Array(FL * 3);
  const flLife = new Float32Array(FL);
  for (let i = 0; i < FL; i += 1) {
    flLife[i] = Math.random();
    flPos[i * 3] = 0; flPos[i * 3 + 1] = -99; flPos[i * 3 + 2] = 0;
  }
  const flGeo = new THREE.BufferGeometry();
  flGeo.setAttribute('position', new THREE.BufferAttribute(flPos, 3));
  const flMat = new THREE.PointsMaterial({
    size: 0.28, color: 0xffffff, transparent: true, opacity: 0.85,
    map: radialTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'),
    depthWrite: false, sizeAttenuation: true,
  });
  const flakes = new THREE.Points(flGeo, flMat);
  flakes.visible = false;
  scene.add(flakes);

  /* --- light shafts ----------------------------------------------------- */
  const shafts = new THREE.Group();
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffeccb, transparent: true, opacity: 0.3, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  for (let i = 0; i < 7; i += 1) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(1.6 + i * 0.35, 30, 5, 1, true), shaftMat);
    shaft.position.set(-19 + i * 2.6, 9.5, -7 - i * 2.4);
    shaft.rotation.set(-0.62, 0.14 * i, 0.3);
    shafts.add(shaft);
  }
  shafts.visible = false;
  scene.add(shafts);

  scene.fog = null;

  /* --- configuration per applied pass ---------------------------------- */
  const warmEnv = envTex(true);
  const coolEnv = envTex(false);

  function configure(list, opts) {
    const has = (id) => list.includes(id);
    const broken = !!opts.broken;

    /* surfaces */
    snowMat.map = has('noise') ? snowGrain : null;
    snowMat.normalMap = has('normal') ? snowGrain : null;
    if (snowMat.normalMap) snowMat.normalScale.set(0.6, 0.6);
    snowMat.roughnessMap = has('rough') ? ice : null;
    snowMat.roughness = has('rough') ? 0.8 : 0.95;
    snowMat.emissive = new THREE.Color(has('sss') ? 0xf3f8ff : 0x000000);
    snowMat.emissiveIntensity = has('sss') ? (broken ? 0.42 : 0.12) : 0;
    snowMat.needsUpdate = true;

    roadMat.map = has('noise') ? snowGrain : null;
    roadMat.normalMap = has('normal') ? grooves : null;
    if (roadMat.normalMap) roadMat.normalScale.set(1.8, 1.8);
    roadMat.roughnessMap = has('rough') ? ice : null;
    roadMat.roughness = has('reflect') ? 0.16 : (has('rough') ? 0.55 : 0.9);
    roadMat.metalness = has('reflect') ? 0.62 : (has('rough') ? 0.12 : 0.05);
    roadMat.envMapIntensity = has('reflect') ? 1.6 : 1;
    roadMat.color.set(has('reflect') ? 0x55636f : flat.road);
    roadMat.transparent = false;
    roadMat.opacity = 1;
    roadMat.needsUpdate = true;

    /* light and sky */
    const lit = has('hdri');
    ambient.intensity = lit ? 0.26 : 0.85;
    hemi.intensity = lit ? 0.38 : 0.35;
    sun.intensity = lit ? 2.0 : 1.15;
    sun.color.set(lit ? 0xffd9a6 : 0xffffff);
    fill.intensity = lit ? 0.18 : 0.25;
    scene.environment = lit ? warmEnv : coolEnv;
    scene.background = null;
    skyMat.map = lit ? skyTex : null;
    skyMat.color.set(lit ? 0xffffff : flat.sky);
    skyMat.needsUpdate = true;
    sunDisc.visible = lit;
    sunGlow.visible = lit;
    scene.fog = lit ? new THREE.Fog(0xdbe8f2, 140, 300) : null;

    /* shadow */
    sun.castShadow = has('shadow');
    ground.receiveShadow = true;
    road.receiveShadow = true;
    sun.shadow.needsUpdate = true;

    aoGroup.visible = has('ao');
    mirror.visible = has('reflect');
    flakes.visible = has('particles');
    shafts.visible = has('volume');

    /* the canvas grade and streak live in CSS and the 2D layer */
    const grade = has('grade');
    glCanvas.style.filter = grade
      ? (broken ? 'contrast(1.5) saturate(2.1) hue-rotate(-8deg)' : 'contrast(1.1) saturate(1.16) sepia(.1) brightness(.98)')
      : (broken ? 'contrast(1.28) saturate(1.6)' : 'none');
    frame.classList.toggle('is-graded', grade);
    blurCanvas.style.opacity = has('blur') ? '1' : '0';
  }

  /* --- motion ----------------------------------------------------------- */
  let clockT = 0;
  const back = new THREE.Vector3(-carT.x, 0, -carT.z).normalize();
  const right = new THREE.Vector3(-back.z, 0, back.x).normalize();
  const baseCam = new THREE.Vector3()
    .copy(carP)
    .addScaledVector(back, -5.6)
    .addScaledVector(right, 3.0)
    .setY(1.55);
  const look = new THREE.Vector3().copy(carP).addScaledVector(back, 0.6).setY(1.02);

  function tick(dt, t, list) {
    clockT += dt;
    const speed = list.includes('blur') ? 1.9 : 1;
    const sway = Math.sin(clockT * 0.28 * speed) * 0.5;
    camera.position.set(baseCam.x + sway * 0.5, baseCam.y + Math.sin(clockT * 0.42) * 0.05, baseCam.z);
    camera.lookAt(look.x, look.y + Math.sin(clockT * 0.35) * 0.04, look.z);
    if (list.includes('particles')) {
      const arr = flGeo.attributes.position.array;
      for (let i = 0; i < FL; i += 1) {
        flLife[i] += dt * (0.8 + (i % 7) * 0.06);
        if (flLife[i] > 1) {
          flLife[i] = 0;
          arr[i * 3] = car.position.x + (Math.random() - 0.5) * 1.9;
          arr[i * 3 + 1] = 0.25 + Math.random() * 0.2;
          arr[i * 3 + 2] = car.position.z - 1.9;
          flVel[i * 3] = (Math.random() - 0.5) * 1.6;
          flVel[i * 3 + 1] = 0.7 + Math.random() * 1.5;
          flVel[i * 3 + 2] = -1.2 - Math.random() * 2.4;
        }
        arr[i * 3] += flVel[i * 3] * dt;
        arr[i * 3 + 1] += flVel[i * 3 + 1] * dt;
        arr[i * 3 + 2] += flVel[i * 3 + 2] * dt;
        flVel[i * 3 + 1] -= dt * 1.4;
      }
      flGeo.attributes.position.needsUpdate = true;
    }
    if (list.includes('volume')) shafts.rotation.y = Math.sin(clockT * 0.1) * 0.03;
    if (list.includes('sss')) sunGlow.material.opacity = 0.5 + Math.sin(clockT * 0.9) * 0.05;
  }

  function dispose() {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { Object.keys(m).forEach((k) => { const v = m[k]; if (v && v.isTexture) v.dispose(); }); m.dispose(); });
      }
    });
    warmEnv.dispose(); coolEnv.dispose();
  }

  function roadQuad() {
    const near = curve.getPointAt(0.06);
    const far = curve.getPointAt(0.62);
    const nt = curve.getTangentAt(0.06);
    const ft = curve.getTangentAt(0.62);
    const nn = new THREE.Vector3(-nt.z, 0, nt.x).normalize();
    const fn = new THREE.Vector3(-ft.z, 0, ft.x).normalize();
    const pts = [
      near.clone().addScaledVector(nn, -HALF), near.clone().addScaledVector(nn, HALF),
      far.clone().addScaledVector(fn, HALF), far.clone().addScaledVector(fn, -HALF),
    ];
    return pts.map((v) => {
      const p = v.clone().project(camera);
      return [(p.x * 0.5 + 0.5), (-p.y * 0.5 + 0.5)];
    });
  }

  function stats() {
    let tris = 0;
    let meshes = 0;
    let textures = 0;
    let texBytes = 0;
    const seen = new Set();
    scene.traverse((o) => {
      if (o.isMesh || o.isPoints) {
        meshes += 1;
        const g = o.geometry;
        if (g && g.index) tris += g.index.count / 3;
        else if (g && g.attributes.position) tris += g.attributes.position.count / 3;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          Object.keys(m).forEach((k) => {
            const v = m[k];
            if (v && v.isTexture && !seen.has(v.uuid)) {
              seen.add(v.uuid);
              textures += 1;
              const img = v.image;
              if (img && img.width) texBytes += img.width * img.height * 4;
            }
          });
        });
      }
    });
    return {
      triangles: Math.round(tris),
      objects: meshes,
      textures,
      textureMB: +(texBytes / 1048576).toFixed(2),
      shadowMap: sun.shadow.mapSize.x + 'x' + sun.shadow.mapSize.y,
      drawCalls: renderer.info.render.calls,
      renderedTriangles: renderer.info.render.triangles,
      programs: renderer.info.programs ? renderer.info.programs.length : -1,
    };
  }

  function horizonY() {
    const far = curve.getPointAt(0.999);
    const tan = curve.getTangentAt(0.999);
    const p = far.clone().addScaledVector(tan, 900).project(camera);
    return (-p.y * 0.5 + 0.5);
  }

  return { configure, tick, dispose, roadQuad, horizonY, stats };
}
