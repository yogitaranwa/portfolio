/* polygons.js — the parable of the polygons.
   A board of two shapes. Each one is happy when at least a share of its
   neighbours are the same shape as it. Move the unhappy ones somewhere better
   and watch how small that share has to be before the board separates. */
import { el, clear, clamp, shuffle } from '../shell.js';

const COLS = 12;
const ROWS = 10;
const EMPTY_SHARE = 0.12;

const tri = () =>
  el('span', { class: 'pg__shape pg__shape--tri', 'aria-hidden': 'true' });
const sq = () =>
  el('span', { class: 'pg__shape pg__shape--sq', 'aria-hidden': 'true' });

function sameShare(cells, i) {
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  let total = 0;
  let same = 0;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const value = cells[ny * COLS + nx];
      if (value === null) continue;
      total += 1;
      if (value === cells[i]) same += 1;
    }
  }
  return total === 0 ? 0 : same / total;
}

export function segregation(cells) {
  const filled = cells.filter((c) => c !== null);
  if (!filled.length) return 0;
  const sum = cells.reduce((acc, value, i) => (value === null ? acc : acc + sameShare(cells, i)), 0);
  return sum / filled.length;
}

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--polygons' }));
  const game = root.firstChild;

  let tolerance = 0.33;
  let cells = [];
  let selected = null;
  let cursor = 0;
  let moves = 0;

  function shuffleBoard() {
    cells = new Array(COLS * ROWS).fill(0).map(() => {
      if (Math.random() < EMPTY_SHARE) return null;
      return Math.random() < 0.5 ? 0 : 1;
    });
    selected = null;
    moves = 0;
  }

  function happy(i) {
    if (cells[i] === null) return true;
    return sameShare(cells, i) >= tolerance - 1e-9;
  }

  function unhappyList() {
    const out = [];
    for (let i = 0; i < cells.length; i += 1) if (cells[i] !== null && !happy(i)) out.push(i);
    return out;
  }

  function empties() {
    const out = [];
    for (let i = 0; i < cells.length; i += 1) if (cells[i] === null) out.push(i);
    return out;
  }

  function move(from, to) {
    if (cells[to] !== null || cells[from] === null) return false;
    cells[to] = cells[from];
    cells[from] = null;
    moves += 1;
    return true;
  }

  function autoMove(count) {
    let done = 0;
    for (let n = 0; n < count; n += 1) {
      const unhappy = shuffle(unhappyList());
      let moved = false;
      for (const from of unhappy) {
        const gaps = shuffle(empties());
        for (const to of gaps) {
          const before = sameShare(cells, from);
          const type = cells[from];
          cells[to] = type;
          cells[from] = null;
          const after = sameShare(cells, to);
          if (after > before) {
            moves += 1;
            done += 1;
            moved = true;
            break;
          }
          cells[from] = type;
          cells[to] = null;
        }
        if (moved) break;
      }
      if (!moved) break;
    }
    return done;
  }

  game.append(
    el('p', { class: 'gm__note' }, 'Two kinds of shape, one board. A shape is happy when at least the share you set below of its neighbours are the same shape. Move the unhappy ones.'),
    el('div', { class: 'pg__controls' }, [
      el('label', { class: 'pg__tol', for: 'pg-tol' }, [
        el('span', { class: 'mono', text: 'A SHAPE IS HAPPY WHEN' }),
        el('b', { id: 'pg-tolout', text: '33%' }),
        el('span', { class: 'mono', text: 'OF ITS NEIGHBOURS MATCH' }),
      ]),
      el('input', {
        id: 'pg-tol',
        class: 'pg__slider',
        type: 'range',
        min: 0,
        max: 70,
        step: 1,
        value: 33,
        'aria-describedby': 'pg-metric',
      }),
    ]),
    el('div', { class: 'pg__readout' }, [
      el('div', { class: 'pg__metric' }, [
        el('span', { class: 'mono', text: 'SEGREGATION' }),
        el('b', { id: 'pg-metric', text: '0%' }),
        el('span', { class: 'pg__bar' }, [el('i', { id: 'pg-bar' })]),
      ]),
      el('div', { class: 'pg__metric pg__metric--happy' }, [
        el('span', { class: 'mono', text: 'UNHAPPY SHAPES' }),
        el('b', { id: 'pg-unhappy', text: '0' }),
      ]),
      el('div', { class: 'pg__metric' }, [
        el('span', { class: 'mono', text: 'MOVES' }),
        el('b', { id: 'pg-moves', text: '0' }),
      ]),
    ]),
    el('p', { class: 'pg__legend mono' }, [
      el('span', { class: 'pg__key' }, [tri(), 'TRIANGLES']),
      el('span', { class: 'pg__key' }, [sq(), 'SQUARES']),
      el('span', { class: 'pg__key' }, [el('span', { class: 'pg__shape pg__shape--empty' }), 'EMPTY']),
    ])
  );

  const board = el('div', {
    class: 'pg__board',
    role: 'group',
    'aria-label': 'The board. Arrow keys move, space picks up or puts down a shape.',
    style: { '--cols': String(COLS) },
  });
  game.append(board);

  const message = el('p', { class: 'pg__message', role: 'status', 'aria-live': 'polite' });
  const actions = el('div', { class: 'gm__actions' }, [
    el('button', {
      class: 'btn',
      type: 'button',
      text: 'Shuffle the board',
      onclick: () => {
        shuffleBoard();
        paint();
        api.announce('Board shuffled.');
      },
    }),
    el('button', {
      class: 'btn',
      type: 'button',
      text: 'Move 20 unhappy shapes',
      onclick: () => {
        const moved = autoMove(20);
        paint();
        api.announce(moved ? `Moved ${moved} shapes to somewhere they are happier.` : 'Nothing left to improve.');
      },
    }),
    el('button', {
      class: 'btn',
      type: 'button',
      text: 'Drain the board',
      onclick: () => {
        cells = new Array(COLS * ROWS).fill(null);
        moves = 0;
        selected = null;
        paint();
        api.announce('Board cleared. Every shape removed.');
      },
    }),
  ]);
  game.append(actions, message);

  function cellLabel(i) {
    const value = cells[i];
    if (value === null) return `Empty cell, row ${Math.floor(i / COLS) + 1}, column ${(i % COLS) + 1}`;
    const kind = value === 0 ? 'triangle' : 'square';
    return `${kind}, ${happy(i) ? 'happy' : 'unhappy'}, row ${Math.floor(i / COLS) + 1}, column ${(i % COLS) + 1}`;
  }

  function paint() {
    clear(board);
    const unhappy = new Set(unhappyList());
    cells.forEach((value, i) => {
      const isSelected = selected === i;
      const cell = el('button', {
        class:
          'pg__cell' +
          (value === null ? ' is-empty' : '') +
          (value === 0 ? ' is-tri' : '') +
          (value === 1 ? ' is-sq' : '') +
          (unhappy.has(i) ? ' is-unhappy' : '') +
          (isSelected ? ' is-picked' : '') +
          (cursor === i ? ' is-cursor' : ''),
        type: 'button',
        dataset: { i: String(i) },
        'aria-label': cellLabel(i),
        'aria-pressed': isSelected ? 'true' : 'false',
      });
      if (value === 0) cell.append(tri());
      if (value === 1) cell.append(sq());
      if (unhappy.has(i)) cell.append(el('span', { class: 'pg__unhappy', 'aria-hidden': 'true' }));
      board.append(cell);
    });

    const seg = segregation(cells);
    const pct = Math.round(seg * 100);
    const un = unhappyList().length;
    game.querySelector('#pg-metric').textContent = pct + '%';
    game.querySelector('#pg-bar').style.width = pct + '%';
    game.querySelector('#pg-unhappy').textContent = String(un);
    game.querySelector('#pg-moves').textContent = String(moves);
    game.querySelector('#pg-tolout').textContent = Math.round(tolerance * 100) + '%';

    if (moves === 0 && un > 0) {
      message.textContent = 'Pick up an unhappy shape and put it down somewhere with more of its own kind.';
    } else if (un === 0) {
      message.textContent = 'Every shape is happy. Look at the segregation figure: this is what a mild preference does to a whole board.';
    } else if (seg > 0.85) {
      message.textContent = 'Eighty-five per cent of neighbours match. Nobody asked for a separated board; the rule did it.';
    } else {
      message.textContent = `${un} shapes are still unhappy. The segregation figure only moves when they do.`;
    }
  }

  function pick(i) {
    if (cells[i] === null) return false;
    selected = i;
    paint();
    const label = cells[i] === 0 ? 'Triangle' : 'Square';
    api.announce(`${label} picked up. Move to an empty cell and press space to put it down.`);
    return true;
  }

  function drop(i) {
    if (selected === null || cells[i] !== null) return false;
    const from = selected;
    selected = null;
    move(from, i);
    cursor = i;
    paint();
    api.announce(`${cells[i] === 0 ? 'Triangle' : 'Square'} placed. Segregation ${Math.round(segregation(cells) * 100)} per cent.`);
    focusCell(i);
    return true;
  }

  function focusCell(i) {
    const node = board.querySelector(`[data-i="${i}"]`);
    if (node) node.focus({ preventScroll: true });
  }

  board.addEventListener('click', (event) => {
    const cell = event.target.closest('.pg__cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    cursor = i;
    if (cells[i] === null) drop(i);
    else if (selected === i) {
      selected = null;
      paint();
    } else pick(i);
  });

  /* drag: a press that moves becomes a drag; a press that does not is left to the
     click handler, so one gesture never counts twice */
  let dragFrom = null;
  let dragStart = null;
  let dragging = false;

  board.addEventListener('pointerdown', (event) => {
    const cell = event.target.closest('.pg__cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    if (cells[i] === null) return;
    dragFrom = i;
    dragStart = { x: event.clientX, y: event.clientY };
    dragging = false;
  });

  board.addEventListener('pointermove', (event) => {
    if (dragFrom === null || dragging) return;
    const moved = Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y);
    if (moved < 10) return;
    dragging = true;
    pick(dragFrom);
  });

  board.addEventListener('pointerup', (event) => {
    if (!dragging) {
      dragFrom = null;
      return;
    }
    dragging = false;
    dragFrom = null;
    const node = document.elementFromPoint(event.clientX, event.clientY);
    const cell = node && node.closest ? node.closest('.pg__cell') : null;
    if (!cell) return;
    const i = Number(cell.dataset.i);
    if (cells[i] === null) drop(i);
  });

  board.addEventListener('pointercancel', () => {
    dragFrom = null;
    dragging = false;
  });

  board.addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (keys.includes(event.key)) {
      event.preventDefault();
      const x = cursor % COLS;
      const y = Math.floor(cursor / COLS);
      let nx = x;
      let ny = y;
      if (event.key === 'ArrowLeft') nx = clamp(x - 1, 0, COLS - 1);
      if (event.key === 'ArrowRight') nx = clamp(x + 1, 0, COLS - 1);
      if (event.key === 'ArrowUp') ny = clamp(y - 1, 0, ROWS - 1);
      if (event.key === 'ArrowDown') ny = clamp(y + 1, 0, ROWS - 1);
      if (event.key === 'Home') nx = 0;
      if (event.key === 'End') nx = COLS - 1;
      cursor = ny * COLS + nx;
      paint();
      focusCell(cursor);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      const target = event.target.closest('.pg__cell');
      if (!target) return;
      event.preventDefault();
      const i = Number(target.dataset.i);
      cursor = i;
      if (selected === null) {
        if (cells[i] === null) api.announce('That cell is empty. Pick up a shape first.');
        else pick(i);
      } else if (selected === i) {
        selected = null;
        paint();
        focusCell(i);
      } else if (cells[i] === null) {
        drop(i);
      } else {
        pick(i);
      }
    }
  });

  const slider = game.querySelector('#pg-tol');
  slider.addEventListener('input', () => {
    tolerance = Number(slider.value) / 100;
    paint();
  });
  slider.addEventListener('change', () => {
    api.announce(`Tolerance ${Math.round(tolerance * 100)} per cent. ${unhappyList().length} shapes are unhappy.`);
  });

  shuffleBoard();
  paint();
  return () => clear(root);
}
