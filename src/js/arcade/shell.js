/* shell.js — the small set of helpers every cabinet shares.
   Plain ES module, loaded only when a game is opened. Nothing here touches the
   network, the DOM outside the cabinet body, or storage other than localStorage. */

export const SVGNS = 'http://www.w3.org/2000/svg';

/** Create an element. props: class, text, html, attrs, style, on{event}, dataset. */
export function el(tag, props, children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'style') Object.assign(node.style, value);
      else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2), value);
      } else if (key in node && key !== 'list') node[key] = value;
      else node.setAttribute(key, value === true ? '' : value);
    }
  }
  for (const child of [].concat(children || [])) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function svg(tag, attrs, children) {
  const node = document.createElementNS(SVGNS, tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'text') node.textContent = value;
      else if (key.startsWith('on') && typeof value === 'function') {
        node.addEventListener(key.slice(2), value);
      } else node.setAttribute(key, value);
    }
  }
  for (const child of [].concat(children || [])) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export const reduceMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Best runs live on the device, in the same spirit as the climb's best. */
export const store = {
  get(id, fallback = 0) {
    try {
      const raw = localStorage.getItem('arcade.' + id + '.best');
      const value = raw === null ? NaN : Number(raw);
      return Number.isFinite(value) ? value : fallback;
    } catch (err) {
      return fallback;
    }
  },
  set(id, value) {
    try {
      localStorage.setItem('arcade.' + id + '.best', String(value));
    } catch (err) {
      /* private mode, a full quota: the game still plays, the best is just not kept */
    }
    return value;
  },
  drop(id) {
    try {
      localStorage.removeItem('arcade.' + id + '.best');
    } catch (err) {
      /* nothing to do */
    }
  },
};

/** A stable seed for one local day, so the daily set is the same all day. */
export function todayKey(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: small, fast, good enough to shuffle a photo set. */
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, random = Math.random) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

export const num = (value) => Number(value).toLocaleString('en-US');

/** A heading row every cabinet uses: title, one line of state, an optional action. */
export function gameHead(title, note) {
  return el('div', { class: 'gm__head' }, [
    el('h3', { class: 'gm__title', text: title }),
    note ? el('p', { class: 'gm__note mono', text: note }) : null,
  ]);
}

/** Progress dots or a plain counter, used by the round-based cabinets. */
export function counter(text) {
  return el('span', { class: 'gm__count mono', text });
}

/** Distance score for a click on an image: 100 inside the marked spot, then down
    to zero a third of the frame away. Coordinates are 0..1 on the image. */
export function spotScore(x, y, target) {
  const d = Math.hypot(x - target.x, y - target.y);
  if (d <= target.r) return 100;
  const falloff = 0.3;
  return Math.max(0, Math.round(100 * (1 - (d - target.r) / falloff)));
}
