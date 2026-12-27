/* factory.js — paint a ball to match a design, where the order of the tools is
   the puzzle. The belt turns the ball, the mask covers whichever sector is at
   the top and stays on it, and paint covers every sector that is not covered.
   Paint first and mask later and the design is ruined, visibly. */
import { el, clear, svg } from '../shell.js';

const SECTORS = 4;
const COLOURS = {
  white: '#f2f5f2',
  red: '#d4553f',
  blue: '#4a7fa8',
  gold: '#e9a15a',
};
const LABEL = { white: 'bare', red: 'red', blue: 'blue', gold: 'gold' };

const LEVELS = [
  {
    name: 'One colour',
    note: 'The whole ball, red.',
    target: ['red', 'red', 'red', 'red'],
  },
  {
    name: 'Top and bottom',
    note: 'Red at the top and the bottom, bare on the sides.',
    target: ['red', 'white', 'red', 'white'],
  },
  {
    name: 'Three colours',
    note: 'Blue on top, red on both sides, bare underneath.',
    target: ['blue', 'red', 'white', 'red'],
  },
];

function ballSvg(colours, masked, rot) {
  const cx = 60;
  const cy = 60;
  const r = 44;
  const parts = [svg('circle', { cx, cy, r: r + 6, fill: 'none', stroke: 'rgba(242,245,242,.22)', 'stroke-width': 1 })];
  for (let i = 0; i < SECTORS; i += 1) {
    // sector i sits at i quarter-turns clockwise from the top, rotated by the belt
    const a0 = (i * 90 - 90) * (Math.PI / 180);
    const a1 = ((i + 1) * 90 - 90) * (Math.PI / 180);
    const x0 = cx + r * Math.cos(a0);
    const y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy + r * Math.sin(a1);
    parts.push(
      svg('path', {
        d: `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`,
        fill: COLOURS[colours[i]],
        stroke: 'rgba(6,9,11,.35)',
        'stroke-width': 1,
      })
    );
    if (masked[i]) {
      parts.push(
        svg('path', {
          d: `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`,
          fill: 'rgba(6,9,11,.82)',
          stroke: 'rgba(157,195,216,.7)',
          'stroke-width': 1,
          'stroke-dasharray': '3 3',
        })
      );
    }
  }
  parts.push(svg('circle', { cx, cy, r: 2.4, fill: 'rgba(6,9,11,.6)' }));
  // the nozzle sits over the sector at the top
  parts.push(
    svg('path', {
      d: `M${cx - 9} 2 h18 l-4 12 h-10 z`,
      fill: 'rgba(157,195,216,.35)',
      stroke: 'rgba(157,195,216,.8)',
      'stroke-width': 1,
    })
  );
  return svg('svg', { viewBox: '0 0 120 120', class: 'fb__svg', role: 'img', 'aria-label': 'The ball, seen from the front' }, parts);
}

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--factory' }));
  const game = root.firstChild;

  let level = 0;
  let colours = [];
  let masked = [];
  let rot = 0;
  let moves = 0;
  let history = [];
  let solved = false;

  function reset(keepLevel) {
    colours = new Array(SECTORS).fill('white');
    masked = new Array(SECTORS).fill(false);
    rot = 0;
    moves = 0;
    history = [];
    solved = false;
    if (!keepLevel) level = 0;
  }

  function snapshot() {
    history.push({ colours: colours.slice(), masked: masked.slice(), rot, moves });
    if (history.length > 40) history.shift();
  }

  function paint(colour) {
    if (solved) return;
    snapshot();
    for (let i = 0; i < SECTORS; i += 1) if (!masked[i]) colours[i] = colour;
    moves += 1;
    after();
  }

  function toggleMask() {
    if (solved) return;
    snapshot();
    masked[rot] = !masked[rot];
    moves += 1;
    after();
  }

  function belt() {
    if (solved) return;
    snapshot();
    rot = (rot + 1) % SECTORS;
    moves += 1;
    after();
  }

  function clearMasks() {
    if (solved) return;
    snapshot();
    masked = new Array(SECTORS).fill(false);
    moves += 1;
    after();
  }

  function undo() {
    const last = history.pop();
    if (!last) return;
    colours = last.colours;
    masked = last.masked;
    rot = last.rot;
    moves = last.moves;
    solved = false;
    after();
  }

  function matches() {
    return LEVELS[level].target.every((c, i) => colours[i] === c);
  }

  function after() {
    if (!solved && matches()) {
      solved = true;
      masked = new Array(SECTORS).fill(false);
      api.announce(`Matched. ${moves} moves.`);
      if (level === LEVELS.length - 1) {
        api.saveBest(moves, undefined, { lower: true });
      }
    }
    render();
  }

  function render() {
    clear(game);
    const spec = LEVELS[level];

    const targetBall = ballSvg(spec.target, new Array(SECTORS).fill(false), 0);
    const workBall = ballSvg(colours, masked, rot);

    const controls = el('div', { class: 'fb__tools' }, [
      el('div', { class: 'fb__group' }, [
        el('span', { class: 'mono', text: 'PAINT' }),
        el('div', { class: 'fb__row' }, [
          el('button', { class: 'fb__paint fb__paint--red', type: 'button', text: 'Red', onclick: () => paint('red'), disabled: solved }),
          el('button', { class: 'fb__paint fb__paint--blue', type: 'button', text: 'Blue', onclick: () => paint('blue'), disabled: solved }),
          el('button', { class: 'fb__paint fb__paint--gold', type: 'button', text: 'Gold', onclick: () => paint('gold'), disabled: solved }),
        ]),
      ]),
      el('div', { class: 'fb__group' }, [
        el('span', { class: 'mono', text: 'MASK' }),
        el('div', { class: 'fb__row' }, [
          el('button', {
            class: 'btn',
            type: 'button',
            text: masked[rot] ? 'Uncover the top' : 'Cover the top',
            onclick: toggleMask,
            disabled: solved,
          }),
          el('button', { class: 'btn', type: 'button', text: 'Clear covers', onclick: clearMasks, disabled: solved }),
        ]),
      ]),
      el('div', { class: 'fb__group' }, [
        el('span', { class: 'mono', text: 'BELT' }),
        el('div', { class: 'fb__row' }, [
          el('button', { class: 'btn', type: 'button', text: 'Turn ↻', onclick: belt, disabled: solved }),
          el('button', { class: 'btn', type: 'button', text: 'Undo', onclick: undo, disabled: solved || !history.length }),
        ]),
      ]),
    ]);

    const state = el('p', { class: 'fb__state mono' }, [
      `MOVES ${moves} · TOP SECTOR ${rot + 1} OF 4 · `,
      masked.some(Boolean) ? `${masked.filter(Boolean).length} COVERED` : 'NOTHING COVERED',
    ]);

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `LEVEL ${level + 1} OF ${LEVELS.length}` }),
        el('span', { class: 'mono', text: spec.name.toUpperCase() }),
        el('span', { class: 'mono', text: `MOVES ${moves}` }),
      ]),
      el('p', { class: 'gm__lead', text: spec.note }),
      el('div', { class: 'fb__bench' }, [
        el('div', { class: 'fb__side' }, [
          el('span', { class: 'mono', text: 'TARGET' }),
          targetBall,
        ]),
        el('div', { class: 'fb__side fb__side--work' }, [
          el('span', { class: 'mono', text: 'YOUR BALL' }),
          workBall,
        ]),
      ]),
      state,
      controls
    );

    if (solved) {
      const next = level + 1 < LEVELS.length;
      game.append(
        el('div', { class: 'fb__solved' }, [
          el('p', { class: 'mono', text: 'MATCHED' }),
          el('p', { class: 'gm__big', text: `${moves} ${moves === 1 ? 'move' : 'moves'}` }),
          el('p', { class: 'gm__lead', text: next ? 'Same tools, harder design.' : 'That is the last design. The order was the whole puzzle.' }),
          el('div', { class: 'gm__actions' }, [
            next
              ? el('button', {
                  class: 'btn btn--solid',
                  type: 'button',
                  text: 'Next design →',
                  onclick: () => {
                    level += 1;
                    reset(true);
                    render();
                  },
                })
              : el('button', {
                  class: 'btn btn--solid',
                  type: 'button',
                  text: 'Start over',
                  onclick: () => {
                    reset(false);
                    render();
                  },
                }),
          ]),
        ])
      );
    }
  }

  reset(false);
  render();
  return () => clear(root);
}
