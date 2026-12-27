/* artifact.js — Spot the Artifact: real Renderello output, find where the paste broke.
   Every round is a file from Renderello's 29-30 November run, with the product
   photograph that went into it shown at the reveal. Nothing here is invented:
   the break is the one the pipeline actually left in that image. */
import { el, clear, spotScore } from '../shell.js';

const ROUNDS = [
  {
    id: 'stuffedtoy',
    image: '/assets/arcade/work/stuffedtoy-raw.webp',
    source: '/assets/arcade/work/stuffedtoy-source.webp',
    stage: 'BiRefNet cutout, raw paste',
    target: { x: 0.62, y: 0.69, r: 0.055 },
    where: 'the bottom of the toy',
    what: 'The cutout stops in a straight horizontal line. There is no contact shadow where the toy meets the table, and at this size it is closer to the camera than the people at the next table.',
    source_note: 'The source photograph: the toy fills the frame, so the cutout had no base to keep.',
  },
  {
    id: 'watch-ring',
    image: '/assets/arcade/work/watch-ring.webp',
    source: '/assets/arcade/work/watch-source.webp',
    stage: 'SDXL ring blend',
    target: { x: 0.50, y: 0.835, r: 0.05 },
    where: 'the end of the left strap',
    what: 'The strap ends in a clean vertical cut with a bright rim along the case, and the watch casts no shadow on the table it is supposed to be resting on.',
    source_note: 'The source photograph: the watch on a plain sweep, with its own soft shadow underneath.',
  },
  {
    id: 'watch-composite',
    image: '/assets/arcade/work/watch-composite.webp',
    source: '/assets/arcade/work/watch-source.webp',
    stage: 'Composite (cutout and paste)',
    target: { x: 0.94, y: 0.45, r: 0.06 },
    where: 'the tip of the right strap',
    what: 'The right strap is clipped off square at the edge of the cutout, and the leather loses its stitch line for the last centimetre.',
    source_note: 'The source photograph: the strap runs out of frame on its own, with the stitching intact.',
  },
];

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--artifact' }));
  const game = root.firstChild;

  let index = 0;
  let total = 0;
  let picked = null;
  let cursor = { x: 0.5, y: 0.5 };
  let keyboardMode = false;

  function render() {
    clear(game);
    if (index >= ROUNDS.length) return finish();
    const round = ROUNDS[index];
    picked = null;

    const img = el('img', { class: 'af__img', src: round.image, alt: 'A Renderello output. Find where the paste broke.', decoding: 'async' });
    const layer = el('div', { class: 'af__layer' });
    const box = el('div', { class: 'af__box' }, [img, layer]);
    const stage = el('div', { class: 'af__stage', tabindex: '0', role: 'application', 'aria-label': 'The image. Use the arrow keys to move the crosshair and Enter to pick, or click the spot.' }, [box]);

    const readout = el('p', { class: 'af__readout mono', text: 'CLICK THE SPOT, OR USE THE ARROW KEYS AND ENTER' });
    const verdict = el('div', { class: 'af__verdict' });

    function pointFromEvent(event) {
      const rect = img.getBoundingClientRect();
      return {
        x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      };
    }

    function mark(x, y, cls) {
      const dot = el('span', { class: 'af__dot ' + cls, style: { left: `${x * 100}%`, top: `${y * 100}%` } });
      layer.append(dot);
    }

    function pick(x, y) {
      if (picked) return;
      picked = { x, y };
      const score = spotScore(x, y, round.target);
      total += score;
      mark(x, y, 'is-pick');
      mark(round.target.x, round.target.y, 'is-truth');
      api.announce(`${score === 100 ? 'Found it. ' : score > 0 ? 'Close. ' : 'Not that spot. '}The break is at ${round.where}. ${round.what}`);
      readout.textContent = score === 100 ? 'FOUND IT' : score > 0 ? 'CLOSE' : 'MISSED';

      const panel = el('div', { class: 'af__reveal' }, [
        el('p', { class: 'mono', text: `${score === 100 ? 'FOUND' : score > 0 ? 'CLOSE' : 'MISSED'} · +${score}` }),
        el('p', { class: 'af__where' }, ['Where it broke: ', el('b', { text: round.where })]),
        el('p', { class: 'gm__lead', text: round.what }),
        el('figure', { class: 'af__source' }, [
          el('img', { src: round.source, alt: 'The product photograph that went into the pipeline', decoding: 'async' }),
          el('figcaption', { class: 'mono', text: 'THE SOURCE PHOTOGRAPH · ' + round.stage.toUpperCase() }),
        ]),
        el('p', { class: 'gm__note', text: round.source_note }),
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: index + 1 >= ROUNDS.length ? 'See the score' : 'Next image',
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
      const p = pointFromEvent(event);
      pick(p.x, p.y);
    });

    stage.addEventListener('keydown', (event) => {
      if (picked) return;
      const step = event.shiftKey ? 0.01 : 0.04;
      let moved = true;
      if (event.key === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - step);
      else if (event.key === 'ArrowRight') cursor.x = Math.min(1, cursor.x + step);
      else if (event.key === 'ArrowUp') cursor.y = Math.max(0, cursor.y - step);
      else if (event.key === 'ArrowDown') cursor.y = Math.min(1, cursor.y + step);
      else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        pick(cursor.x, cursor.y);
        return;
      } else moved = false;
      if (!moved) return;
      event.preventDefault();
      keyboardMode = true;
      stage.classList.add('is-keyboard');
      layer.querySelectorAll('.af__cursor').forEach((n) => n.remove());
      mark(cursor.x, cursor.y, 'af__cursor');
      readout.textContent = `CROSSHAIR ${Math.round(cursor.x * 100)}% ACROSS, ${Math.round(cursor.y * 100)}% DOWN`;
    });

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `IMAGE ${index + 1} / ${ROUNDS.length}` }),
        el('span', { class: 'mono', text: `SCORE ${total} / ${ROUNDS.length * 100}` }),
      ]),
      el('p', { class: 'gm__note' }, 'This is real Renderello output. Somewhere in it the pipeline left a mark: a cut edge, a missing shadow, a detail that stops. Find it.'),
      stage,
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
        el('p', { class: 'mono', text: 'THREE IMAGES' }),
        el('p', { class: 'gm__big', text: `${total} / ${ROUNDS.length * 100}` }),
        el('p', { class: 'gm__lead', text: isNew ? 'A new best on this device.' : `Best on this device: ${best}.` }),
        el('p', { class: 'gm__fine' }, 'All three are from the 29-30 November Renderello run. The tell is almost always at an edge: a straight cut where a shape should have continued, or a shadow that was never drawn.'),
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
