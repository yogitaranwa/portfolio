/* realrender.js — Real or Rendered: her pipeline's photographs against its output.
   The truth comes from the data file, not from a guess: every still carries
   kind 'photograph' (the product photograph the pipeline was given) or 'render'
   (what Renderello produced). The reveal shows the pair and names the tell. */
import { el, clear, shuffle, rng } from '../shell.js';

const DATA = '/src/js/arcade/data/work.json';
const ROUNDS = 6;

const TELLS = {
  'skincare-source': 'A photograph. The bottle stands in a soft light with a real shadow falling to its left, and the label is straight because a camera recorded it.',
  'watch-source': 'A photograph. The sweep behind the watch is faintly uneven and the watch casts its own soft shadow.',
  'stuffedtoy-source': 'A photograph. The fur has depth of field, the scarf goes soft at the edge of the frame, and the toy fills the picture.',
  'skincare-raw': 'A render. The bottle was cut out and pasted, so its base meets the table in a straight line and it casts no shadow.',
  'skincare-harm': 'A render. The colour now matches the scene, but the base still has no contact shadow and the bottle is small for the table.',
  'skincare-shadow': 'A render. The shadow step repainted the parasols and the tables along with it.',
  'watch-composite': 'A render. A cutout on white, with both strap tips clipped square and no shadow underneath.',
  'watch-ring': 'A render. Pasted into a generated scene, with a bright rim along the case and nothing holding it to the table.',
  'stuffedtoy-raw': 'A render. The cutout ends in a flat line under the toy, and the toy is far too large for the table it sits at.',
  'stuffedtoy-harm': 'A render. The light on the toy matches now, but the flat base and the missing shadow are still there.',
  'cosmetics-raw': 'A render. The product is pasted at a scale that does not match the people around it.',
  'cosmetics-harm': 'A render. The colour matches; the scale and the missing contact shadow do not.',
};

export async function mount(root, api) {
  const res = await fetch(DATA);
  if (!res.ok) throw new Error('no work manifest');
  const manifest = await res.json();
  const assets = (manifest.assets || []).filter((a) => TELLS[a.id]);
  const sources = assets.filter((a) => a.kind === 'photograph');
  const renders = assets.filter((a) => a.kind === 'render');

  root.append(el('div', { class: 'gm gm--realrender' }));
  const game = root.firstChild;

  let deck = [];
  let index = 0;
  let correct = 0;
  let answered = false;

  function deal() {
    const pick = shuffle(renders, rng((Date.now() ^ 0x2545f491) >>> 0)).slice(0, ROUNDS - sources.length);
    deck = shuffle(sources.concat(pick), rng((Date.now() ^ 0x9e3779b9) >>> 0));
    index = 0;
    correct = 0;
    render();
  }

  function render() {
    clear(game);
    if (index >= deck.length) return finish();
    answered = false;
    const asset = deck[index];
    const truth = asset.kind === 'photograph' ? 'photograph' : 'render';

    const img = el('img', { class: 'rr__img', src: asset.file, alt: 'One image from the Renderello run. Is it a photograph or a rendered output?', decoding: 'async' });
    const panel = el('div', { class: 'rr__panel' });
    const judge = el('div', { class: 'gm__actions' }, [
      el('button', { class: 'btn', type: 'button', text: 'A photograph', onclick: () => answer('photograph') }),
      el('button', { class: 'btn', type: 'button', text: 'A render', onclick: () => answer('render') }),
    ]);

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `IMAGE ${index + 1} / ${deck.length}` }),
        el('span', { class: 'mono', text: `CORRECT ${correct}` }),
      ]),
      el('p', { class: 'gm__note' }, 'Both kinds are from the same 29-30 November run: the photographs the pipeline was given, and the frames it produced. Call each one.'),
      el('figure', { class: 'rr__frame' }, [img]),
      judge,
      panel
    );

    function answer(said) {
      if (answered) return;
      answered = true;
      const right = said === truth;
      if (right) correct += 1;
      api.announce(`${right ? 'Correct. ' : 'Not quite. '}${TELLS[asset.id]}`);

      const partner = asset.kind === 'render'
        ? sources.find((s) => s.product === asset.product)
        : renders.find((r) => r.product === asset.product && r.id !== asset.id);

      panel.append(
        el('div', { class: 'rr__reveal ' + (right ? 'is-right' : 'is-wrong') }, [
          el('p', { class: 'mono', text: right ? 'CORRECT' : 'MISSED' }),
          el('p', { class: 'rr__verdict', text: truth === 'photograph' ? 'A photograph' : 'A rendered output' }),
          el('p', { class: 'gm__lead', text: TELLS[asset.id] }),
          partner
            ? el('div', { class: 'rr__pair' }, [
                el('figure', {}, [
                  el('img', { src: asset.kind === 'render' ? partner.file : asset.file, alt: 'The photograph', decoding: 'async' }),
                  el('figcaption', { class: 'mono', text: 'PHOTOGRAPH · ' + (asset.kind === 'render' ? partner.product : asset.product).toUpperCase() }),
                ]),
                el('figure', {}, [
                  el('img', { src: asset.kind === 'render' ? asset.file : partner.file, alt: 'The rendered output', decoding: 'async' }),
                  el('figcaption', { class: 'mono', text: 'RENDER · ' + (asset.kind === 'render' ? asset.id.replace(/-/g, ' ') : partner.id.replace(/-/g, ' ')).toUpperCase() }),
                ]),
              ])
            : null,
          el('p', { class: 'gm__fine mono', text: `SOURCE: ${asset.drive.name}` }),
          el('div', { class: 'gm__actions' }, [
            el('button', {
              class: 'btn btn--solid',
              type: 'button',
              text: index + 1 >= deck.length ? 'See the score' : 'Next image',
              onclick: () => {
                index += 1;
                render();
              },
            }),
          ]),
        ])
      );
      judge.remove();
      panel.querySelector('button').focus({ preventScroll: true });
    }
  }

  function finish() {
    const best = api.best();
    const { isNew } = api.saveBest(correct);
    game.append(
      el('div', { class: 'gm__end' }, [
        el('p', { class: 'mono', text: `${deck.length} IMAGES` }),
        el('p', { class: 'gm__big', text: `${correct} / ${deck.length}` }),
        el('p', { class: 'gm__lead', text: isNew ? 'A new best on this device.' : `Best on this device: ${best} / ${deck.length}.` }),
        el('p', { class: 'gm__fine' }, 'The tells are consistent: a photograph has a shadow that belongs to its object and an edge that continues out of frame. A render has a base that stops, a rim where the cutout ended, and a light that was matched after the fact.'),
        el('div', { class: 'gm__actions' }, [
          el('button', { class: 'btn btn--solid', type: 'button', text: 'Deal again', onclick: deal }),
        ]),
      ])
    );
    api.announce(`You called ${correct} of ${deck.length} correctly.`);
  }

  deal();
  return () => clear(root);
}
