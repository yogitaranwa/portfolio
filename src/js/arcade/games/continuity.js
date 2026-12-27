/* continuity.js — Continuity Hunt: two frames of the same render, and the thing
   that changed between them that should not have. Both frames are real Renderello
   stages of the same skincare product in the same scene: the shadow model was
   only supposed to touch the shadow, and it repainted the parasol and the tables. */
import { el, clear, spotScore } from '../shell.js';

const PAIR = {
  a: '/assets/arcade/work/skincare-raw.webp',
  b: '/assets/arcade/work/skincare-shadow.webp',
  aLabel: 'BiRefNet cutout, raw paste',
  bLabel: 'ShadowGenerationModel',
  source: '/assets/arcade/work/skincare-source.webp',
};

const ROUNDS = [
  {
    target: { x: 0.62, y: 0.25, r: 0.075 },
    where: 'the parasol over the middle table',
    what: 'It was yellow and it came back teal. The shadow step was asked for a shadow under one bottle and it recoloured the whole scene around it.',
  },
  {
    target: { x: 0.37, y: 0.64, r: 0.07 },
    where: 'the table tops in the foreground',
    what: 'The white tops went dark and the red chairs turned blue. Same cause: a model that was scoped to a shadow and was allowed to touch everything else.',
  },
];

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--continuity' }));
  const game = root.firstChild;

  let index = 0;
  let total = 0;
  let showing = 'a';
  let picked = null;

  function render() {
    clear(game);
    if (index >= ROUNDS.length) return finish();
    const round = ROUNDS[index];
    picked = null;
    showing = 'a';

    const img = el('img', {
      class: 'ch2__img',
      src: PAIR.a,
      alt: 'A render of a skincare bottle in a ski scene. The later frame has one change that should not be there.',
      decoding: 'async',
    });
    const layer = el('div', { class: 'ch2__layer' });
    const box = el('div', { class: 'af__box' }, [img, layer]);
    const stage = el('div', { class: 'ch2__stage', tabindex: '0', role: 'application', 'aria-label': 'The later frame. Arrow keys move the crosshair, Enter picks, or click the spot.' }, [box]);

    const toggle = el('button', {
      class: 'btn btn--solid',
      type: 'button',
      text: 'Show the later frame →',
      onclick: () => {
        showing = showing === 'a' ? 'b' : 'a';
        img.src = showing === 'a' ? PAIR.a : PAIR.b;
        toggle.textContent = showing === 'a' ? 'Show the later frame →' : '← Back to the first frame';
        caption.textContent = showing === 'a' ? 'FIRST FRAME · ' + PAIR.aLabel.toUpperCase() : 'LATER FRAME · ' + PAIR.bLabel.toUpperCase();
        api.announce(showing === 'a' ? 'First frame.' : 'Later frame. Find what changed that should not have.');
      },
    });

    const caption = el('p', { class: 'ch2__caption mono', text: 'FIRST FRAME · ' + PAIR.aLabel.toUpperCase() });
    const readout = el('p', { class: 'ch2__readout mono', text: 'TOGGLE BETWEEN THE FRAMES, THEN PICK THE CHANGE' });
    const verdict = el('div', { class: 'ch2__verdict' });

    function mark(x, y, cls) {
      layer.append(el('span', { class: 'ch2__dot ' + cls, style: { left: `${x * 100}%`, top: `${y * 100}%` } }));
    }

    function pick(x, y) {
      if (picked) return;
      if (showing !== 'b') {
        api.announce('That is the first frame. Show the later frame and pick the change there.');
        readout.textContent = 'SHOW THE LATER FRAME FIRST';
        return;
      }
      picked = { x, y };
      const score = spotScore(x, y, round.target);
      total += score;
      mark(x, y, 'is-pick');
      mark(round.target.x, round.target.y, 'is-truth');
      readout.textContent = score === 100 ? 'FOUND IT' : score > 0 ? 'CLOSE' : 'MISSED';
      api.announce(`${score === 100 ? 'Found it. ' : score > 0 ? 'Close. ' : 'Not that spot. '}${round.where}. ${round.what}`);

      const panel = el('div', { class: 'ch2__reveal' }, [
        el('p', { class: 'mono', text: `${score === 100 ? 'FOUND' : score > 0 ? 'CLOSE' : 'MISSED'} · +${score}` }),
        el('p', { class: 'af__where' }, ['What changed: ', el('b', { text: round.where })]),
        el('p', { class: 'gm__lead', text: round.what }),
        el('div', { class: 'ch2__pair' }, [
          el('figure', {}, [
            el('img', { src: PAIR.a, alt: 'The first frame', decoding: 'async' }),
            el('figcaption', { class: 'mono', text: 'BEFORE · ' + PAIR.aLabel.toUpperCase() }),
          ]),
          el('figure', {}, [
            el('img', { src: PAIR.b, alt: 'The later frame', decoding: 'async' }),
            el('figcaption', { class: 'mono', text: 'AFTER · ' + PAIR.bLabel.toUpperCase() }),
          ]),
        ]),
        el('p', { class: 'gm__note' }, 'The product itself is unchanged in both frames. That is the one thing the pipeline got right; everything around it was allowed to drift.'),
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: index + 1 >= ROUNDS.length ? 'See the score' : 'Next change',
            onclick: () => {
              index += 1;
              render();
            },
          }),
        ]),
      ]);
      verdict.append(panel);
      panel.querySelector('button').focus({ preventScroll: true });
    }

    stage.addEventListener('click', (event) => {
      const rect = img.getBoundingClientRect();
      pick(
        Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))
      );
    });

    let cursor = { x: 0.5, y: 0.5 };
    stage.addEventListener('keydown', (event) => {
      if (picked) return;
      const step = event.shiftKey ? 0.01 : 0.04;
      if (event.key === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - step);
      else if (event.key === 'ArrowRight') cursor.x = Math.min(1, cursor.x + step);
      else if (event.key === 'ArrowUp') cursor.y = Math.max(0, cursor.y - step);
      else if (event.key === 'ArrowDown') cursor.y = Math.min(1, cursor.y + step);
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        pick(cursor.x, cursor.y);
        return;
      } else return;
      event.preventDefault();
      layer.querySelectorAll('.ch2__cursor').forEach((n) => n.remove());
      mark(cursor.x, cursor.y, 'ch2__cursor');
      readout.textContent = `CROSSHAIR ${Math.round(cursor.x * 100)}% ACROSS, ${Math.round(cursor.y * 100)}% DOWN`;
    });

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `CHANGE ${index + 1} / ${ROUNDS.length}` }),
        el('span', { class: 'mono', text: `SCORE ${total} / ${ROUNDS.length * 100}` }),
      ]),
      el('p', { class: 'gm__note' }, 'Two frames from one render, before and after the shadow step. One thing changed that had no business changing. Find it in the later frame.'),
      stage,
      caption,
      el('div', { class: 'gm__actions' }, [toggle]),
      readout,
      verdict
    );
    stage.focus({ preventScroll: true });
  }

  function finish() {
    const best = api.best();
    const { isNew } = api.saveBest(total);
    game.append(
      el('div', { class: 'gm__end' }, [
        el('p', { class: 'mono', text: 'TWO CHANGES' }),
        el('p', { class: 'gm__big', text: `${total} / ${ROUNDS.length * 100}` }),
        el('p', { class: 'gm__lead', text: isNew ? 'A new best on this device.' : `Best on this device: ${best}.` }),
        el('p', { class: 'gm__fine' }, 'The rule this game is really about: a step that is allowed to touch one thing will touch more, and nobody notices until the two frames sit side by side.'),
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: 'Play again',
            onclick: () => {
              index = 0;
              total = 0;
              render();
            },
          }),
        ]),
      ])
    );
    api.announce(`Total ${total} of ${ROUNDS.length * 100}.`);
  }

  render();
  return () => clear(root);
}
