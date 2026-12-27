/* wiki.js — two articles, links only, fewest clicks.
   The article graph is bundled with the page (210 short stubs written for this
   game), so there is no network call at runtime and no live API to depend on. */
import { el, clear, shuffle, num } from '../shell.js';

const DATA = '/src/js/arcade/data/wiki.json';

function indexOf(articles) {
  const byId = new Map();
  articles.forEach((a) => byId.set(a.id, a));
  return byId;
}

function distances(from, byId) {
  const dist = new Map([[from, 0]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head];
    const article = byId.get(id);
    if (!article) continue;
    for (const next of article.links) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(id) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

function shortestPath(from, to, byId) {
  const prev = new Map([[from, null]]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head];
    if (id === to) break;
    for (const next of byId.get(id).links) {
      if (!prev.has(next)) {
        prev.set(next, id);
        queue.push(next);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path = [];
  let node = to;
  while (node !== null) {
    path.unshift(node);
    node = prev.get(node);
  }
  return path;
}

function pickPair(articles, byId) {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const start = articles[Math.floor(Math.random() * articles.length)].id;
    const dist = distances(start, byId);
    const candidates = [...dist.entries()].filter(([, d]) => d >= 3 && d <= 5);
    if (candidates.length < 20) continue;
    const [target] = candidates[Math.floor(Math.random() * candidates.length)];
    return { start, target, optimal: dist.get(target) };
  }
  return { start: articles[0].id, target: articles[articles.length - 1].id, optimal: 0 };
}

export async function mount(root, api) {
  const res = await fetch(DATA);
  if (!res.ok) throw new Error('no article graph');
  const data = await res.json();
  const articles = data.articles || [];
  const byId = indexOf(articles);

  root.append(el('div', { class: 'gm gm--wiki' }));
  const game = root.firstChild;

  let race = pickPair(articles, byId);
  let current = race.start;
  let clicks = 0;
  let trail = [race.start];
  let hintUsed = false;
  let won = false;

  function start() {
    race = pickPair(articles, byId);
    current = race.start;
    clicks = 0;
    trail = [race.start];
    hintUsed = false;
    won = false;
    render();
  }

  function render() {
    clear(game);
    const article = byId.get(current);
    const target = byId.get(race.target);
    const startArticle = byId.get(race.start);

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `FROM ${startArticle.title.toUpperCase()}` }),
        el('span', { class: 'mono', text: `TO ${target.title.toUpperCase()}` }),
        el('span', { class: 'mono', text: `${clicks} ${clicks === 1 ? 'CLICK' : 'CLICKS'}` }),
      ])
    );

    game.append(
      el('div', { class: 'wk__target' }, [
        el('span', { class: 'mono', text: 'FIND' }),
        el('p', { class: 'wk__targetname', text: target.title }),
        el('p', { class: 'wk__targetsum', text: target.summary }),
      ])
    );

    if (won) {
      const best = api.best();
      const { isNew } = api.saveBest(clicks, undefined, { lower: true });
      game.append(
        el('div', { class: 'gm__end' }, [
          el('p', { class: 'mono', text: 'ARRIVED' }),
          el('p', { class: 'gm__big', text: `${clicks} ${clicks === 1 ? 'click' : 'clicks'}` }),
          el('p', { class: 'gm__lead', text: `The shortest route between these two was ${race.optimal}. ${isNew ? 'That is a new best on this device.' : `Fewest on this device: ${best}.`}` }),
          el('p', { class: 'gm__fine mono', text: trail.map((id) => byId.get(id).title).join(' → ') }),
          el('div', { class: 'gm__actions' }, [
            el('button', { class: 'btn btn--solid', type: 'button', text: 'Another pair', onclick: start }),
            el('button', {
              class: 'btn',
              type: 'button',
              text: 'Show the shortest route',
              onclick: () => {
                const path = shortestPath(race.start, race.target, byId);
                game.append(
                  el('p', { class: 'wk__hint mono', text: 'SHORTEST: ' + path.map((id) => byId.get(id).title).join(' → ') })
                );
              },
            }),
          ]),
        ])
      );
      api.announce(`You reached ${target.title} in ${clicks} clicks. The shortest route is ${race.optimal}.`);
      return;
    }

    const links = el('ul', { class: 'wk__links' });
    article.links.forEach((id) => {
      const next = byId.get(id);
      if (!next) return;
      links.append(
        el('li', {}, [
          el('button', {
            class: 'wk__link',
            type: 'button',
            onclick: () => go(id),
          }, [
            el('span', { class: 'wk__linktitle', text: next.title }),
            el('span', { class: 'wk__linksum', text: next.summary }),
          ]),
        ])
      );
    });

    game.append(
      el('article', { class: 'wk__article' }, [
        el('p', { class: 'mono wk__crumb', text: article.group.toUpperCase() }),
        el('h4', { class: 'wk__title', text: article.title }),
        el('p', { class: 'wk__summary', text: article.summary }),
      ]),
      el('p', { class: 'gm__note mono', text: 'LINKS ON THIS PAGE' }),
      links,
      el('div', { class: 'gm__actions' }, [
        el('button', { class: 'btn', type: 'button', text: 'New pair', onclick: start }),
        clicks >= 8 && !hintUsed
          ? el('button', {
              class: 'btn',
              type: 'button',
              text: 'Show a shorter route',
              onclick: () => {
                hintUsed = true;
                const path = shortestPath(current, race.target, byId);
                const box = el('p', { class: 'wk__hint mono', text: 'FROM HERE: ' + path.map((id) => byId.get(id).title).join(' → ') });
                game.append(box);
                box.setAttribute('tabindex', '-1');
                box.focus({ preventScroll: true });
              },
            })
          : null,
      ]),
      el('ol', { class: 'wk__trail', 'aria-label': 'Where you have been' }, trail.map((id, i) =>
        el('li', { class: 'mono', text: (i === 0 ? '' : '→ ') + byId.get(id).title })
      ))
    );
    game.querySelector('.wk__title').setAttribute('tabindex', '-1');
    game.querySelector('.wk__title').focus({ preventScroll: true });
  }

  function go(id) {
    if (won) return;
    clicks += 1;
    current = id;
    trail.push(id);
    const next = byId.get(id);
    api.announce(`${next.title}. ${clicks} clicks.`);
    if (id === race.target) {
      won = true;
    }
    render();
  }

  render();
  return () => clear(root);
}
