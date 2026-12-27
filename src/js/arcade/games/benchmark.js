/* benchmark.js — reaction time and sequence memory, with a percentile at the end.
   Two tests in one cabinet. The percentile tables are static reference figures
   (src/js/arcade/data/percentiles.json); nothing is measured against a server. */
import { el, clear, sleep, reduceMotion } from '../shell.js';

const DATA = '/src/js/arcade/data/percentiles.json';
const ROUNDS = 5;

function percentile(table, value) {
  if (!table || !table.length) return null;
  if (value <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    const [x1, p1] = table[i - 1];
    const [x2, p2] = table[i];
    if (value <= x2) {
      const t = (value - x1) / (x2 - x1 || 1);
      return p1 + (p2 - p1) * t;
    }
  }
  return table[table.length - 1][1];
}

const ordinal = (n) => {
  const v = Math.round(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return v + 'th';
  return v + ({ 1: 'st', 2: 'nd', 3: 'rd' }[v % 10] || 'th');
};

export async function mount(root, api) {
  const res = await fetch(DATA);
  const tables = res.ok ? await res.json() : { reaction: [], memory: [] };

  const timers = new Set();
  const later = (fn, ms) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const cancelAll = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
  };

  root.append(el('div', { class: 'gm gm--bench' }));
  const game = root.firstChild;

  const tabs = el('div', { class: 'bm__tabs', role: 'tablist', 'aria-label': 'Which test' });
  const panel = el('div', { class: 'bm__panel' });

  const tabDefs = [
    { id: 'reaction', label: 'Reaction time' },
    { id: 'memory', label: 'Sequence memory' },
  ];
  let active = 'reaction';

  const tabButtons = tabDefs.map((t) =>
    el('button', {
      class: 'bm__tab',
      type: 'button',
      role: 'tab',
      id: 'bm-tab-' + t.id,
      'aria-controls': 'bm-panel',
      'aria-selected': String(t.id === active),
      text: t.label,
      onclick: () => {
        active = t.id;
        tabButtons.forEach((b, i) => b.setAttribute('aria-selected', String(tabDefs[i].id === active)));
        cancelAll();
        draw();
      },
    })
  );
  tabButtons.forEach((b) => tabs.append(b));
  panel.id = 'bm-panel';
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', 'bm-tab-' + active);
  game.append(
    el('p', { class: 'gm__note' }, 'Two tests, one sitting. Percentiles are reference figures, not a live ranking.'),
    tabs,
    panel
  );

  function draw() {
    panel.setAttribute('aria-labelledby', 'bm-tab-' + active);
    if (active === 'reaction') reaction();
    else memory();
  }

  /* ── reaction time ─────────────────────────────────────────────────── */
  function reaction() {
    clear(panel);
    let round = 0;
    let times = [];
    let state = 'idle';
    let started = 0;

    const stage = el('button', { class: 'bm__stage', type: 'button' });
    const readout = el('p', { class: 'bm__readout mono', text: 'FIVE ROUNDS · AVERAGE AT THE END' });
    const list = el('ol', { class: 'bm__times', 'aria-label': 'Each round' });

    function paint(text) {
      stage.className = 'bm__stage is-' + state;
      clear(stage);
      stage.append(
        el('span', { class: 'bm__stage-k mono', text: text }),
        el('span', { class: 'bm__stage-b', text: {
          idle: 'Click to start',
          waiting: 'Wait for green',
          ready: 'Click',
          early: 'Too soon',
          done: 'Done',
        }[state] })
      );
    }

    function arm() {
      state = 'waiting';
      paint(`ROUND ${round + 1} OF ${ROUNDS}`);
      const delay = 1100 + Math.random() * 2600;
      later(() => {
        if (state !== 'waiting') return;
        state = 'ready';
        started = performance.now();
        paint('GO');
      }, delay);
    }

    stage.addEventListener('click', () => {
      if (state === 'idle') {
        round = 0;
        times = [];
        list.textContent = '';
        arm();
      } else if (state === 'waiting') {
        state = 'early';
        cancelAll();
        paint('TOO SOON — ROUND ' + (round + 1) + ' RESTARTS');
        later(() => {
          if (state === 'early') arm();
        }, 1100);
      } else if (state === 'ready') {
        const ms = Math.round(performance.now() - started);
        times.push(ms);
        round += 1;
        state = 'between';
        paint(ms + ' MS');
        list.append(el('li', { class: 'mono', text: `Round ${round}: ${ms} ms` }));
        api.announce(`Round ${round}: ${ms} milliseconds.`);
        if (round >= ROUNDS) {
          state = 'done';
          later(finish, 700);
        } else {
          later(arm, 900);
        }
      }
    });

    function finish() {
      const average = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
      const pct = percentile(tables.reaction, average);
      const best = api.best('benchmark-reaction');
      const isNew = average < best || best === 0;
      if (isNew) api.saveBest(average, 'benchmark-reaction');
      state = 'idle';
      clear(panel);
      panel.append(
        el('p', { class: 'mono', text: 'YOUR AVERAGE' }),
        el('p', { class: 'gm__big', text: average + ' ms' }),
        el('p', { class: 'gm__lead' }, [
          pct === null ? '' : `That is about the ${ordinal(pct)} percentile. `,
          isNew ? 'A new best on this device.' : `Best on this device: ${best} ms.`,
        ]),
        list,
        el('p', { class: 'gm__fine mono' }, [
          `Rounds: ${times.join(' · ')} ms`,
        ]),
        actions()
      );
      api.announce(`Average ${average} milliseconds.`);
    }

    function actions() {
      const again = el('button', { class: 'btn btn--solid', type: 'button', text: 'Five more' });
      again.addEventListener('click', () => {
        cancelAll();
        draw();
      });
      return el('div', { class: 'gm__actions' }, [again]);
    }

    paint('');
    panel.append(
      el('p', { class: 'bm__how' }, 'Click the pad the instant it turns green. Five rounds; click too early and that round starts again.'),
      stage,
      readout,
      list
    );
  }

  /* ── sequence memory ───────────────────────────────────────────────── */
  function memory() {
    clear(panel);
    const CELLS = 9;
    let sequence = [];
    let inputIndex = 0;
    let level = 0;
    let phase = 'idle';
    let acceptInput = false;

    const cells = [];
    const grid = el('div', { class: 'bm__grid', role: 'group', 'aria-label': 'Nine squares' });
    for (let i = 0; i < CELLS; i += 1) {
      const cell = el('button', {
        class: 'bm__cell',
        type: 'button',
        'aria-label': 'Square ' + (i + 1),
        dataset: { cell: String(i) },
      });
      cell.addEventListener('click', () => press(i));
      cells.push(cell);
      grid.append(cell);
    }

    const status = el('p', { class: 'bm__status mono', text: 'PRESS START' });
    const score = el('p', { class: 'bm__level', text: '0' });

    const flashMs = reduceMotion() ? 700 : 480;
    const gapMs = reduceMotion() ? 260 : 170;

    async function playSequence() {
      phase = 'showing';
      acceptInput = false;
      status.textContent = 'WATCH';
      await sleep(450);
      for (const cellIndex of sequence) {
        if (phase !== 'showing') return;
        cells[cellIndex].classList.add('is-lit');
        await sleep(flashMs);
        cells[cellIndex].classList.remove('is-lit');
        await sleep(gapMs);
      }
      if (phase !== 'showing') return;
      phase = 'input';
      acceptInput = true;
      inputIndex = 0;
      status.textContent = 'YOUR TURN';
      api.announce(`Your turn: repeat ${sequence.length} squares.`);
      cells[0].focus({ preventScroll: true });
    }

    function nextLevel() {
      level += 1;
      score.textContent = String(level);
      sequence.push(Math.floor(Math.random() * CELLS));
      playSequence();
    }

    function press(i) {
      if (!acceptInput) return;
      if (sequence[inputIndex] === i) {
        cells[i].classList.add('is-hit');
        window.setTimeout(() => cells[i].classList.remove('is-hit'), 180);
        inputIndex += 1;
        if (inputIndex >= sequence.length) {
          acceptInput = false;
          status.textContent = 'GOOD';
          later(nextLevel, 700);
        }
      } else {
        endGame();
      }
    }

    function endGame() {
      phase = 'done';
      acceptInput = false;
      cancelAll();
      const reached = Math.max(0, level - 1);
      const pct = percentile(tables.memory, reached);
      const best = api.best('benchmark-memory');
      const isNew = reached > best;
      if (isNew) api.saveBest(reached, 'benchmark-memory');
      clear(panel);
      panel.append(
        el('p', { class: 'mono', text: 'SEQUENCE MEMORY' }),
        el('p', { class: 'gm__big', text: reached + (reached === 1 ? ' square' : ' squares') }),
        el('p', { class: 'gm__lead' }, [
          pct === null ? '' : `That is about the ${ordinal(pct)} percentile. `,
          isNew ? 'A new best on this device.' : `Best on this device: ${best}.`,
        ]),
        el('p', { class: 'gm__fine mono' }, ['Patterns are random each run; the grid is 3 by 3.']),
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: 'Try again',
            onclick: () => {
              cancelAll();
              draw();
            },
          }),
        ])
      );
      api.announce(`You reached ${reached} squares.`);
    }

    const start = el('button', {
      class: 'btn btn--solid',
      type: 'button',
      text: 'Start',
      onclick: () => {
        start.disabled = true;
        sequence = [];
        level = 0;
        nextLevel();
      },
    });

    panel.append(
      el('p', { class: 'bm__how' }, 'A pattern of squares lights up. Repeat it. Each round adds one more; the first mistake ends the run.'),
      el('div', { class: 'bm__memtop' }, [
        el('div', {}, [el('span', { class: 'mono', text: 'SQUARES' }), score]),
        status,
        start,
      ]),
      grid
    );
  }

  draw();
  return () => {
    cancelAll();
    clear(root);
  };
}
