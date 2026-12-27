/* route80.js — Route 80: her own boards, placed on the right stretch of her route.
   The brief asked for travel photographs; the build has none of hers (the terrain
   plates are Pexels stock, credited as such), so the route runs through her own
   design work instead. Every board here is hers, from her portfolio repository,
   and the route is the five kinds of work the showcase actually holds. */
import { el, clear, shuffle, rng } from '../shell.js';

const STOPS = [
  { id: 'aiphoto', name: 'AI photo', note: 'Renderello: a product photograph in, a studio scene out.' },
  { id: 'app', name: 'Product UI', note: 'Mobile flows: frames, states and the bits between them.' },
  { id: 'dashboard', name: 'Data', note: 'Dashboards: the same numbers, arranged to be read.' },
  { id: 'ocr', name: 'OCR', note: 'A Hindi OCR tool, from the capture screen to the table.' },
  { id: 'print', name: 'Print', note: 'Posters and social: type, colour and a fixed frame.' },
];

const BOARDS = [
  { file: '/assets/gallery/design-aiphoto-800.webp', stop: 'aiphoto', title: 'Product photography board', what: 'Six studio product shots, lit one at a time.' },
  { file: '/assets/gallery/design-app-800.webp', stop: 'app', title: 'App flow board', what: 'Eight mobile frames, wired left to right.' },
  { file: '/assets/gallery/design-dashboard-800.webp', stop: 'dashboard', title: 'Dashboard board', what: 'A workspace with charts, a table and a summary strip.' },
  { file: '/assets/gallery/design-ocr.webp', stop: 'ocr', title: 'OCR board', what: 'The Hindi OCR tool: capture, correction, export.' },
  { file: '/assets/gallery/design-social-800.webp', stop: 'print', title: 'Poster board', what: 'A grid of posters and story cards.' },
];

const ROUNDS = 5;

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--route' }));
  const game = root.firstChild;

  let order = [];
  let index = 0;
  let total = 0;
  let results = [];
  let at = 0;          // marker position, a stop index
  let stopped = false;
  let round = null;

  function start() {
    order = shuffle(BOARDS, rng((Date.now() ^ 0x5bf03635) >>> 0)).slice(0, ROUNDS);
    index = 0;
    total = 0;
    results = [];
    render();
  }

  function render() {
    clear(game);
    if (index >= order.length) return finish();
    round = order[index];
    at = 0;
    stopped = false;

    const route = el('div', { class: 'r80__route', role: 'group', 'aria-label': 'The route, five stops' });
    STOPS.forEach((stop, i) => {
      route.append(
        el('button', {
          class: 'r80__stop',
          type: 'button',
          dataset: { stop: stop.id, i: String(i) },
          'aria-label': `Drive to stop ${i + 1}, ${stop.name}`,
          onclick: () => {
            if (stopped) return;
            at = i;
            paintRoute();
            stopHere();
          },
        }, [
          el('span', { class: 'r80__dot', 'aria-hidden': 'true' }),
          el('span', { class: 'r80__name mono', text: `${i + 1}. ${stop.name}` }),
        ])
      );
    });

    const marker = el('div', { class: 'r80__marker', 'aria-hidden': 'true' });
    route.append(marker);

    const board = el('figure', { class: 'r80__board' }, [
      el('img', { src: round.file, alt: 'One of her design boards, with the title cropped away', decoding: 'async' }),
      el('figcaption', { class: 'mono', text: 'WHERE ON THE ROUTE DOES THIS BOARD BELONG?' }),
    ]);

    const controls = el('div', { class: 'gm__actions' }, [
      el('button', { class: 'btn', type: 'button', text: '← Back', onclick: () => move(-1) }),
      el('button', { class: 'btn', type: 'button', text: 'Forward →', onclick: () => move(1) }),
      el('button', { class: 'btn btn--solid', type: 'button', text: 'Stop here', onclick: () => stopHere() }),
    ]);

    const verdict = el('div', { class: 'r80__verdict' });

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `BOARD ${index + 1} / ${ROUNDS}` }),
        el('span', { class: 'mono', text: `SCORE ${total} / ${ROUNDS * 2}` }),
      ]),
      el('p', { class: 'gm__note' }, 'Drive the marker with the arrow keys and stop where the board belongs, or press a stop. Exact is two points, one stop out is one.'),
      board,
      route,
      controls,
      verdict
    );
    paintRoute();
    route.querySelector('.r80__stop').focus({ preventScroll: true });
  }

  function paintRoute() {
    const stops = game.querySelectorAll('.r80__stop');
    stops.forEach((s, i) => {
      s.classList.toggle('is-here', i === at);
      s.setAttribute('aria-current', i === at ? 'true' : 'false');
    });
    const marker = game.querySelector('.r80__marker');
    if (marker) marker.style.left = `${((at + 0.5) / STOPS.length) * 100}%`;
  }

  function move(delta) {
    if (stopped) return;
    at = Math.min(STOPS.length - 1, Math.max(0, at + delta));
    paintRoute();
    api.announce(`Stop ${at + 1}, ${STOPS[at].name}.`);
  }

  function stopHere() {
    if (stopped) return;
    stopped = true;
    const truth = STOPS.findIndex((s) => s.id === round.stop);
    const away = Math.abs(truth - at);
    const points = away === 0 ? 2 : away === 1 ? 1 : 0;
    total += points;
    results.push({ round, truth, at, points });

    const panel = el('div', { class: 'r80__reveal' }, [
      el('p', { class: 'mono', text: points === 2 ? 'RIGHT STOP · +2' : points === 1 ? 'ONE STOP OUT · +1' : 'WRONG STRETCH · +0' }),
      el('p', { class: 'r80__title', text: round.title }),
      el('p', { class: 'gm__lead', text: round.what }),
      el('p', { class: 'gm__note' }, `It belongs at stop ${truth + 1}, ${STOPS[truth].name}. ${STOPS[truth].note}`),
      el('div', { class: 'gm__actions' }, [
        el('button', {
          class: 'btn btn--solid',
          type: 'button',
          text: index + 1 >= ROUNDS ? 'See the score' : 'Next board',
          onclick: () => {
            index += 1;
            render();
          },
        }),
      ]),
    ]);
    game.querySelector('.r80__verdict').append(panel);
    game.querySelector('.r80__board').classList.add('is-answered');
    panel.querySelector('button').focus({ preventScroll: true });
    api.announce(`${round.title}: ${points} of 2. It belongs at stop ${truth + 1}, ${STOPS[truth].name}.`);
  }

  function finish() {
    const { isNew } = api.saveBest(total);
    game.append(
      el('div', { class: 'gm__end' }, [
        el('p', { class: 'mono', text: 'FIVE BOARDS' }),
        el('p', { class: 'gm__big', text: `${total} / ${ROUNDS * 2}` }),
        el('p', { class: 'gm__lead', text: isNew ? 'A new best on this device.' : `Best on this device: ${api.best()} / ${ROUNDS * 2}.` }),
        el('ol', { class: 'r80__list' }, results.map((r) =>
          el('li', {}, [
            el('span', { class: 'mono', text: `+${r.points}` }),
            el('span', { text: r.round.title }),
            el('span', { class: 'mono', text: STOPS[r.truth].name.toUpperCase() }),
          ])
        )),
        el('p', { class: 'gm__fine' }, 'Boards are hers, from the design section of this site; the route is the five kinds of work that section holds.'),
        el('div', { class: 'gm__actions' }, [
          el('button', { class: 'btn btn--solid', type: 'button', text: 'Drive it again', onclick: start }),
        ]),
      ])
    );
    api.announce(`Total ${total} of ${ROUNDS * 2}.`);
  }

  game.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); move(1); }
    if (event.key === ' ' || event.key === 'Enter') {
      const target = event.target.closest('.r80__stop');
      if (target) return; // the stop's own click handles it
      event.preventDefault();
      stopHere();
    }
  });

  start();
  return () => clear(root);
}
