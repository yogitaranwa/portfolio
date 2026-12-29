/* higher.js — Higher.
   Two facts, one tap: pick the bigger number. Right, the streak climbs and the
   next pair is already there; wrong, the run ends and the retry is one tap.
   Every number on screen is real and checkable, and every reveal names its
   source and links to it. The data lives in ../data/higher-facts.json with the
   date it was read, so nothing here is invented and nothing is fetched at play
   time. */
import { el, clear, rng, shuffle } from '../shell.js';

const DATA = '/src/js/arcade/data/higher-facts.json';
const num = (n) => Number(n).toLocaleString('en-US');

export async function mount(root, api) {
  const res = await fetch(DATA);
  if (!res.ok) throw new Error('no fact sheet');
  const sheet = await res.json();
  const cats = new Map((sheet.categories || []).map((c) => [c.id, c]));
  const facts = (sheet.facts || []).filter((f) => cats.has(f.cat) && Number.isFinite(f.value));
  if (facts.length < 4) throw new Error('not enough facts');

  const say = (text) => {
    if (api && typeof api.announce === 'function') api.announce(text);
  };
  const wait = api && api.reduce ? 700 : 1500;

  let streak = 0;
  let round = 0;
  let lastCat = '';
  let locked = false;
  let timer = 0;
  let pair = null;

  const game = el('div', { class: 'gm gm--higher' });
  const streakEl = el('span', { class: 'mono', text: 'STREAK 0' });
  const roundEl = el('span', { class: 'mono', text: 'ROUND 0' });
  const bestEl = el('span', { class: 'mono', text: '' });
  const catEl = el('p', { class: 'hl__cat mono', text: '' });
  const board = el('div', { class: 'hl__board' });
  const foot = el('div', { class: 'hl__foot' });
  const stage = el('div', { class: 'hl__stage' });

  const paintBest = () => {
    const best = api && typeof api.best === 'function' ? api.best() : 0;
    bestEl.textContent = best ? `BEST ${best} IN A ROW` : 'NO BEST YET';
  };

  function deal() {
    const ids = [...cats.keys()].filter((id) => id !== lastCat);
    const pick = (ids.length ? ids : [...cats.keys()])[
      Math.floor(Math.random() * (ids.length || cats.length))
    ];
    const pool = facts.filter((f) => f.cat === pick);
    const shuffled = shuffle(pool, rng((Date.now() ^ 0x9e3779b9) >>> 0));
    let a = shuffled[0];
    let b = shuffled.find((f) => f !== a && f.value !== a.value) || shuffled[1];
    if (Math.random() < 0.5) [a, b] = [b, a];
    lastCat = pick;
    return { a, b, cat: cats.get(pick) };
  }

  function start() {
    clear(stage);
    streak = 0;
    round = 0;
    locked = false;
    paintBest();
    next();
  }

  function next() {
    if (timer) window.clearTimeout(timer);
    locked = false;
    round += 1;
    pair = deal();
    streakEl.textContent = `STREAK ${streak}`;
    roundEl.textContent = `ROUND ${round}`;
    catEl.textContent = pair.cat.label;

    clear(board);
    board.append(card(pair.a, 'a'), el('span', { class: 'hl__vs mono', 'aria-hidden': 'true', text: 'OR' }), card(pair.b, 'b'));
    clear(foot);
    foot.append(
      el('p', {
        class: 'gm__fine mono',
        text: `NUMBERS READ ${sheet.asOf} · ${pair.cat.source}`,
      })
    );
    const first = board.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function card(fact, side) {
    return el(
      'button',
      {
        class: 'hl__card',
        type: 'button',
        dataset: { side, state: 'hidden' },
        'aria-label': `${fact.name}. Pick this one if you think its number is higher.`,
        onclick: () => choose(side),
      },
      [
        el('span', { class: 'hl__name', text: fact.name }),
        el('span', { class: 'hl__val mono', text: '?' }),
        el('span', { class: 'hl__unit mono', text: pair.cat.unit }),
      ]
    );
  }

  function choose(side) {
    if (locked) return;
    locked = true;
    const chosen = side === 'a' ? pair.a : pair.b;
    const other = side === 'a' ? pair.b : pair.a;
    const right = chosen.value >= other.value;
    const cards = board.querySelectorAll('.hl__card');

    cards.forEach((node) => {
      const fact = node.dataset.side === 'a' ? pair.a : pair.b;
      const nodeRight = node.dataset.side === side ? right : !right;
      node.dataset.state = nodeRight ? 'right' : 'wrong';
      node.querySelector('.hl__val').textContent = num(fact.value);
      node.setAttribute(
        'aria-label',
        `${fact.name}: ${num(fact.value)} ${pair.cat.unit}.${nodeRight ? ' Higher.' : ' Lower.'}`
      );
      node.disabled = true;
    });

    if (right) {
      streak += 1;
      streakEl.textContent = `STREAK ${streak}`;
      if (api && typeof api.saveBest === 'function') {
        api.saveBest(streak);
        paintBest();
      }
      say(`${chosen.name} ${num(chosen.value)}, ${other.name} ${num(other.value)}. Right. Streak ${streak}.`);
      clear(foot);
      foot.append(
        el('p', { class: 'hl__right mono', text: `RIGHT · ${chosen.name.toUpperCase()} ${num(chosen.value)} ${pair.cat.unit.toUpperCase()}` }),
        sourceLine()
      );
      timer = window.setTimeout(next, wait);
    } else {
      say(`${chosen.name} ${num(chosen.value)}, ${other.name} ${num(other.value)}. That ends the run at ${streak}.`);
      end(chosen, other);
    }
  }

  function sourceLine() {
    const links = [pair.a, pair.b].map((fact) =>
      el('a', {
        class: 'hl__src',
        href: fact.url,
        target: '_blank',
        rel: 'noopener',
        text: `${fact.name} ↗`,
      })
    );
    return el('p', { class: 'hl__sources mono' }, [
      el('span', { text: 'CHECK IT: ' }),
      links[0],
      el('span', { text: ' · ' }),
      links[1],
    ]);
  }

  function end(chosen, other) {
    const best = api && typeof api.best === 'function' ? api.best() : streak;
    const line = `Higher: ${streak} in a row · yogitakumari.vercel.app/arcade`;
    clear(foot);
    foot.append(
      el('div', { class: 'gm__end' }, [
        el('p', { class: 'mono', text: `${chosen.name.toUpperCase()} WAS ${num(chosen.value)} · ${other.name.toUpperCase()} WAS ${num(other.value)}` }),
        el('p', { class: 'gm__big', text: `${streak}` }),
        el('p', { class: 'gm__lead', text: `${streak === 1 ? 'One in a row.' : `${streak} in a row.`} ${streak >= best ? 'That is the best on this device.' : `Best on this device: ${best}.`}` }),
        sourceLine(),
        el('p', { class: 'hl__share mono', text: line }),
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn',
            type: 'button',
            text: 'Copy the line',
            onclick: (event) => {
              const button = event.currentTarget;
              const done = () => {
                button.textContent = 'Copied';
                window.setTimeout(() => {
                  button.textContent = 'Copy the line';
                }, 1600);
              };
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(line).then(done, () => {});
              }
            },
          }),
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: 'Again',
            onclick: () => start(),
          }),
        ]),
        el('p', { class: 'gm__fine', text: 'Every number is read from its source and stamped with the date. Nothing here is estimated.' }),
      ])
    );
    const again = foot.querySelector('.btn--solid');
    if (again) again.focus({ preventScroll: true });
  }

  function intro() {
    clear(stage);
    streakEl.textContent = 'STREAK 0';
    roundEl.textContent = 'ROUND 0';
    catEl.textContent = '';
    clear(board);
    clear(foot);
    foot.append(
      el('div', { class: 'gm__end' }, [
        el('p', { class: 'mono', text: 'ONE TAP A ROUND' }),
        el('p', { class: 'gm__big', text: 'Higher.' }),
        el('p', { class: 'gm__lead', text: 'Two numbers, one of them bigger. Pick it. A right answer keeps the run going, a wrong one ends it, and the next run is one tap away.' }),
        el('p', { class: 'gm__fine', text: `npm downloads, GitHub stars and the size of my own repositories on GitHub. Read ${sheet.asOf} and named under every pair, so you can check any number you doubt.` }),
        el('div', { class: 'gm__actions' }, [
          el('button', { class: 'btn btn--solid', type: 'button', text: 'Start the run', onclick: () => start() }),
        ]),
      ])
    );
    const go = foot.querySelector('button');
    if (go) go.focus({ preventScroll: true });
  }

  game.append(el('div', { class: 'gm__bar' }, [streakEl, roundEl, bestEl]), catEl, board, stage, foot);
  root.append(game);
  paintBest();
  intro();

  const onKey = (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (!locked && pair) {
        event.preventDefault();
        choose(event.key === 'ArrowLeft' ? 'a' : 'b');
      }
    }
  };
  root.addEventListener('keydown', onKey);

  return () => {
    if (timer) window.clearTimeout(timer);
    root.removeEventListener('keydown', onKey);
    clear(root);
  };
}
