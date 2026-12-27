/* chronophoto.js — five real photographs, one year slider, 1000 points a photo.
   The daily five come from a seed built out of the local date, so every visitor
   on the same day sees the same photographs in the same order. Free play
   reshuffles. The whole set is public-domain or CC0 and the manifest carries the
   source page and the date for each one. */
import { el, clear, num, todayKey, hashString, rng, shuffle } from '../shell.js';

const DATA = '/src/js/arcade/data/chronophoto.json';
const MIN = 1830;
const MAX = 2010;
const ROUNDS = 5;

/* 1000 within a year, then straight down to nothing at fifty years out. */
export function scoreFor(guess, actual) {
  const diff = Math.abs(guess - actual);
  if (diff <= 1) return 1000;
  return Math.max(0, Math.round(1000 * (1 - (diff - 1) / 49)));
}

export async function mount(root, api) {
  const res = await fetch(DATA);
  if (!res.ok) throw new Error('no photo manifest');
  const manifest = await res.json();
  const photos = manifest.photos || [];
  if (photos.length < ROUNDS) throw new Error('not enough photographs');

  const day = todayKey();
  const dailySet = () => shuffle(photos, rng(hashString('chrono:' + day))).slice(0, ROUNDS);

  let set = dailySet();
  let daily = true;
  let index = 0;
  let total = 0;
  let guess = 1900;
  let locked = false;
  const results = [];

  root.append(el('div', { class: 'gm gm--chrono' }));
  const game = root.firstChild;

  function header() {
    return el('div', { class: 'gm__bar' }, [
      el('span', { class: 'mono', text: daily ? 'TODAY’S FIVE · ' + day : 'FREE PLAY' }),
      el('span', { class: 'mono', id: 'ch-progress', text: `PHOTO ${index + 1} / ${ROUNDS}` }),
      el('span', { class: 'mono', id: 'ch-score', text: `SCORE ${num(total)}` }),
    ]);
  }

  function render() {
    clear(game);
    const photo = set[index];

    game.append(header());

    if (index >= ROUNDS) {
      game.append(finish());
      return;
    }

    const img = el('img', {
      class: 'ch__photo',
      src: photo.file,
      width: photo.width,
      height: photo.height,
      alt: 'A photograph with the year removed. Guess when it was taken.',
      decoding: 'async',
    });

    const frame = el('figure', { class: 'ch__frame' }, [
      img,
      el('figcaption', { class: 'mono ch__cap', text: 'SOURCE AND DATE ARE SHOWN AFTER YOU GUESS' }),
    ]);

    const yearOut = el('output', { class: 'ch__year', for: 'ch-year', text: String(guess) });
    const lock = el('button', { class: 'btn btn--solid', type: 'button', text: 'Lock in ' + guess });
    const syncLock = () => {
      lock.textContent = 'Lock in ' + guess;
    };
    const slider = el('input', {
      class: 'ch__slider',
      id: 'ch-year',
      type: 'range',
      min: MIN,
      max: MAX,
      step: 1,
      value: guess,
      'aria-label': 'The year the photograph was taken',
    });
    slider.addEventListener('input', () => {
      guess = Number(slider.value);
      yearOut.textContent = String(guess);
      yearOut.classList.remove('is-touched');
      syncLock();
    });

    const nudge = (step) => () => {
      guess = Math.min(MAX, Math.max(MIN, guess + step));
      slider.value = String(guess);
      yearOut.textContent = String(guess);
      yearOut.classList.add('is-touched');
      syncLock();
    };

    lock.addEventListener('click', () => {
      if (locked) return;
      locked = true;
      submit(photo, guess);
    });

    const guessBox = el('div', { class: 'ch__guess' }, [
      el('div', { class: 'ch__readout' }, [
        el('span', { class: 'mono', text: 'YOUR YEAR' }),
        yearOut,
      ]),
      el('div', { class: 'ch__nudge' }, [
        el('button', { class: 'ch__step', type: 'button', 'aria-label': 'Ten years earlier', text: '−10', onclick: nudge(-10) }),
        el('button', { class: 'ch__step', type: 'button', 'aria-label': 'One year earlier', text: '−1', onclick: nudge(-1) }),
        el('button', { class: 'ch__step', type: 'button', 'aria-label': 'One year later', text: '+1', onclick: nudge(1) }),
        el('button', { class: 'ch__step', type: 'button', 'aria-label': 'Ten years later', text: '+10', onclick: nudge(10) }),
      ]),
      slider,
    ]);

    const actions = el('div', { class: 'gm__actions' }, [lock]);

    game.append(frame, guessBox, actions);
    slider.focus({ preventScroll: true });
  }

  function submit(photo, said) {
    const points = scoreFor(said, photo.year);
    total += points;
    results.push({ photo, said, points });
    api.announce(`Photographed in ${photo.yearLabel}. You said ${said}. ${points} points.`);
    showReveal(photo, said, points);
  }

  function showReveal(photo, said, points) {
    const diff = Math.abs(said - photo.year);
    const word = diff === 0 ? 'exactly' : diff === 1 ? 'one year out' : `${diff} years out`;
    const next = el('button', {
      class: 'btn btn--solid',
      type: 'button',
      text: index + 1 >= ROUNDS ? 'See the total' : 'Next photograph',
    });
    next.addEventListener('click', () => {
      index += 1;
      locked = false;
      render();
    });

    const panel = el('div', { class: 'ch__reveal', role: 'group', 'aria-label': 'The answer' }, [
      el('p', { class: 'mono', text: 'TAKEN IN ' + photo.yearLabel.toUpperCase() }),
      el('p', { class: 'ch__verdict' }, [
        el('b', { text: String(photo.year) }),
        ' · ',
        photo.caption + ', ' + photo.place,
      ]),
      el('p', { class: 'ch__diff' }, [
        `You said ${said} — ${word}. `,
        el('b', { text: '+' + points + ' pts' }),
      ]),
      el('p', { class: 'ch__credit mono' }, [
        photo.credit + ' · ' + photo.license + ' · ',
        el('a', { href: photo.source, target: '_blank', rel: 'noopener noreferrer', text: 'Wikimedia Commons' }),
      ]),
      el('div', { class: 'gm__actions' }, [next]),
    ]);

    const actions = game.querySelector('.gm__actions');
    if (actions) actions.replaceWith(panel);
    const slider = game.querySelector('.ch__guess');
    if (slider) slider.classList.add('is-locked');
    const controls = game.querySelectorAll('.ch__guess input, .ch__guess button');
    controls.forEach((c) => {
      c.disabled = true;
    });
    next.focus({ preventScroll: true });
  }

  function finish() {
    const best = api.best();
    const { isNew } = api.saveBest(total);
    const box = el('div', { class: 'gm__end' });
    box.append(
      el('p', { class: 'mono', text: 'FIVE PHOTOGRAPHS · ' + (daily ? 'TODAY’S SET' : 'FREE PLAY') }),
      el('p', { class: 'gm__big', text: num(total) + ' / ' + num(ROUNDS * 1000) }),
      el('p', { class: 'gm__lead', text: isNew ? 'A new best for this device.' : `Best on this device: ${num(best)}.` })
    );
    const list = el('ol', { class: 'ch__list' });
    results.forEach((r) => {
      list.append(
        el('li', {}, [
          el('span', { class: 'mono', text: r.photo.yearLabel }),
          el('span', { text: r.photo.caption }),
          el('b', { class: 'mono', text: '+' + r.points }),
        ])
      );
    });
    box.append(list);

    const again = el('button', { class: 'btn btn--solid', type: 'button', text: 'Play again' });
    again.addEventListener('click', () => {
      set = daily ? dailySet() : shuffle(photos, rng(Date.now() >>> 0)).slice(0, ROUNDS);
      index = 0;
      total = 0;
      results.length = 0;
      guess = 1900;
      locked = false;
      render();
    });
    const free = el('button', { class: 'btn', type: 'button', text: daily ? 'Free play: five at random' : 'Back to today’s five' });
    free.addEventListener('click', () => {
      daily = !daily;
      set = daily ? dailySet() : shuffle(photos, rng((Date.now() ^ 0x9e3779b9) >>> 0)).slice(0, ROUNDS);
      index = 0;
      total = 0;
      results.length = 0;
      guess = 1900;
      locked = false;
      render();
    });
    box.append(el('div', { class: 'gm__actions' }, [again, free]));
    api.announce(`Total ${total} out of ${ROUNDS * 1000}.`);
    return box;
  }

  render();
  return () => {
    clear(root);
  };
}
