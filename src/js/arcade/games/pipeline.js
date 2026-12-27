/* pipeline.js — The Pipeline: the stages of her own Renderello run, shuffled.
   The order and the names are the ones in her 29-30 November run, as recorded in
   the file names of that folder (Source, SDXL input, BiRefNet cutout, PCTNet
   harmonisation, ShadowGenerationModel, SDXL ring blend, composite). Put them
   back in the order that actually ran; a wrong order names the failure it causes. */
import { el, clear, shuffle, rng } from '../shell.js';

const STAGES = [
  { id: 'source', name: 'Source', line: 'The product photograph, exactly as it arrived.' },
  { id: 'upscale', name: 'SDXL input upscale', line: 'The photograph is upscaled to the working size.' },
  { id: 'cutout', name: 'BiRefNet cutout', line: 'The product is separated from its background and pasted raw.' },
  { id: 'harm', name: 'PCTNet harmonisation', line: 'The product’s colour and light are matched to the scene.' },
  { id: 'shadow', name: 'ShadowGenerationModel', line: 'A shadow is generated under the product.' },
  { id: 'ring', name: 'SDXL ring blend', line: 'The pasted edge is blended into the scene by inpainting a ring around it.' },
  { id: 'composite', name: 'Composite', line: 'The finished frame.' },
];

/* What goes wrong if a stage runs before the one it needs. */
const TOO_EARLY = {
  upscale: 'There is nothing to upscale: the source has not been read yet.',
  cutout: 'Cutting the small source first throws away the fine edge. The later upscale then invents a new one, and the product quietly changes shape.',
  harm: 'There is no isolated product to match: the model retints the whole frame, and the scene goes with it.',
  shadow: 'The shadow is generated for a product that is not in the scene yet, so it lands on nothing.',
  ring: 'The blend paints over a shadow that has not been drawn, and the product floats again.',
  composite: 'Compositing before the blend leaves the pasted edge hard, which is the failure the whole run was trying to fix.',
};

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--pipeline' }));
  const game = root.firstChild;

  let order = shuffle(STAGES, rng((Date.now() ^ 0x6c078965) >>> 0));
  let checked = false;
  let placed = 0;

  function render() {
    clear(game);
    const list = el('ol', { class: 'pl__list', 'aria-label': 'Pipeline stages, in your order' });

    order.forEach((stage, i) => {
      const right = checked && STAGES[i].id === stage.id;
      const item = el('li', {
        class: 'pl__stage' + (checked ? (right ? ' is-right' : ' is-wrong') : ''),
        dataset: { id: stage.id },
      }, [
        el('span', { class: 'pl__num mono', text: String(i + 1).padStart(2, '0') }),
        el('div', { class: 'pl__body' }, [
          el('p', { class: 'pl__name', text: stage.name }),
          el('p', { class: 'pl__line', text: stage.line }),
        ]),
        el('div', { class: 'pl__move' }, [
          el('button', {
            class: 'pl__btn',
            type: 'button',
            'aria-label': `Move ${stage.name} earlier`,
            text: '↑',
            disabled: i === 0 || checked,
            onclick: () => move(i, -1),
          }),
          el('button', {
            class: 'pl__btn',
            type: 'button',
            'aria-label': `Move ${stage.name} later`,
            text: '↓',
            disabled: i === order.length - 1 || checked,
            onclick: () => move(i, 1),
          }),
        ]),
      ]);
      list.append(item);
    });

    const result = el('div', { class: 'pl__result' });
    if (checked) {
      const firstWrong = order.findIndex((s, i) => s.id !== STAGES[i].id);
      placed = order.filter((s, i) => s.id === STAGES[i].id).length;
      if (firstWrong === -1) {
        result.append(
          el('div', { class: 'pl__ok' }, [
            el('p', { class: 'mono', text: 'IN ORDER' }),
            el('p', { class: 'gm__big', text: `${placed} / ${STAGES.length}` }),
            el('p', { class: 'gm__lead', text: 'That is the order the 29-30 November run actually used. The pipeline is a chain of assumptions: each stage is allowed to rely on the one before it having happened.' }),
            el('p', { class: 'gm__fine' }, 'Stages and their order are taken from the file names of the run folder, which record the step each output came from.'),
            el('div', { class: 'gm__actions' }, [
              el('button', { class: 'btn btn--solid', type: 'button', text: 'Shuffle and try again', onclick: reset }),
            ]),
          ])
        );
      } else {
        const stage = order[firstWrong];
        result.append(
          el('div', { class: 'pl__bad' }, [
            el('p', { class: 'mono', text: `${placed} OF ${STAGES.length} IN PLACE` }),
            el('p', { class: 'pl__failname', text: `${stage.name} cannot run at ${firstWrong + 1}` }),
            el('p', { class: 'gm__lead', text: TOO_EARLY[stage.id] || 'That stage needs the one before it to have happened first.' }),
            el('p', { class: 'gm__note' }, 'Everything else may well be in the right place. One step out of order is enough to change the output.'),
            el('div', { class: 'gm__actions' }, [
              el('button', { class: 'btn btn--solid', type: 'button', text: 'Fix the order', onclick: () => { checked = false; render(); } }),
              el('button', { class: 'btn', type: 'button', text: 'Show the real order', onclick: showTruth }),
            ]),
          ])
        );
      }
    }

    const actions = checked
      ? null
      : el('div', { class: 'gm__actions' }, [
          el('button', { class: 'btn btn--solid', type: 'button', text: 'Run the pipeline', onclick: () => { checked = true; render(); } }),
        ]);

    const parts = [
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'SEVEN STAGES' }),
        el('span', { class: 'mono', text: checked ? `${placed} IN PLACE` : 'NOT RUN' }),
      ]),
      el('p', { class: 'gm__note' }, 'These are the stages of her Renderello run, shuffled. Move them into the order that actually ran, then run it.'),
      list,
    ];
    if (actions) parts.push(actions);
    parts.push(result);
    game.append(...parts);
    if (!checked) list.querySelector('button:not([disabled])').focus({ preventScroll: true });
  }

  function move(i, delta) {
    const next = i + delta;
    if (next < 0 || next >= order.length) return;
    const copy = order.slice();
    [copy[i], copy[next]] = [copy[next], copy[i]];
    order = copy;
    render();
    const buttons = game.querySelectorAll('.pl__stage');
    const node = buttons[Math.min(next, buttons.length - 1)];
    if (node) {
      const b = node.querySelector('button:not([disabled])') || node.querySelector('button');
      if (b) b.focus({ preventScroll: true });
    }
    api.announce(`${order[Math.min(next, order.length - 1)].name} moved.`);
  }

  function showTruth() {
    order = STAGES.slice();
    checked = true;
    render();
    api.announce('The order that ran: ' + STAGES.map((s) => s.name).join(', then ') + '.');
  }

  function reset() {
    order = shuffle(STAGES, rng((Date.now() ^ 0x85ebca6b) >>> 0));
    checked = false;
    render();
  }

  render();
  return () => clear(root);
}
