/* trust.js — the evolution of trust.
   Ten rounds of cooperate or cheat against four fixed players, with the payoff
   matrix on the table. Then the rules change: noise, and fewer rounds. Then a
   tournament, so the strategies meet each other instead of only you. */
import { el, clear, num } from '../shell.js';

/* keyed (your move)(their move): you cooperate, they cheat, and so on */
const PAYOFF = {
  CC: [2, 2],
  CD: [-1, 3], // you cooperate, they cheat
  DC: [3, -1], // you cheat, they cooperate
  DD: [0, 0],
};

const MOVES = { C: 'cooperate', D: 'cheat' };

/* Every strategy sees only its own moves and the other player's, in order. */
const STRATEGIES = {
  copycat: {
    name: 'Copycat',
    line: 'Starts by cooperating, then does whatever you did last round.',
    play: (self, other) => (other.length ? other[other.length - 1] : 'C'),
  },
  cheat: {
    name: 'Always cheat',
    line: 'Cheats every round, whatever you do.',
    play: () => 'D',
  },
  grudger: {
    name: 'Grudger',
    line: 'Cooperates until the first time you cheat, then never forgives.',
    play: (self, other) => (other.includes('D') ? 'D' : 'C'),
  },
  detective: {
    name: 'Detective',
    line: 'Plays cooperate, cheat, cooperate, cooperate, then copies you if you ever cheated, and cheats forever if you never did.',
    play: (self, other) => {
      const n = self.length;
      if (n === 0) return 'C';
      if (n === 1) return 'D';
      if (n === 2 || n === 3) return 'C';
      return other.includes('D') ? other[other.length - 1] : 'D';
    },
  },
  always: {
    name: 'Always cooperate',
    line: 'Cooperates every round, whatever you do.',
    play: () => 'C',
  },
};

const NOISE = 0.1;

function withNoise(move, noise) {
  if (!noise) return move;
  return Math.random() < noise ? (move === 'C' ? 'D' : 'C') : move;
}

function payoff(you, them) {
  return PAYOFF[you + them];
}

/** One match: returns {you, them, rounds:[{you,them,ys,ts}]} */
function playMatch(strategyKey, rounds, noise, policy) {
  const strategy = STRATEGIES[strategyKey];
  const history = [];
  let you = 0;
  let them = 0;
  for (let r = 0; r < rounds; r += 1) {
    const mineSoFar = history.map((h) => h.you);
    const theirsSoFar = history.map((h) => h.them);
    const intended = policy(mineSoFar, theirsSoFar, r);
    const theirIntended = strategy.play(theirsSoFar, mineSoFar);
    const yours = withNoise(intended, noise);
    const theirs = withNoise(theirIntended, noise);
    const [ys, ts] = payoff(yours, theirs);
    you += ys;
    them += ts;
    history.push({ you: yours, them: theirs, ys, ts, intended, theirIntended });
  }
  return { you, them, rounds: history };
}

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--trust' }));
  const game = root.firstChild;

  let chapter = 1;
  let results = { copycat: null, cheat: null, grudger: null, detective: null };
  let noiseResult = null;
  let tournamentNoise = false;

  function matrix() {
    const cell = (a, b, mine) =>
      el('div', { class: 'tr__cell' + (mine ? ' is-mine' : '') }, [
        el('b', { text: String(a) }),
        el('span', { class: 'mono', text: 'YOU' }),
        el('i'),
        el('b', { text: String(b) }),
        el('span', { class: 'mono', text: 'THEM' }),
      ]);
    return el('div', { class: 'tr__matrix', role: 'table', 'aria-label': 'Payoff matrix' }, [
      el('div', { class: 'tr__row tr__row--head' }, [
        el('span', { class: 'mono', text: '' }),
        el('span', { class: 'mono', text: 'THEY COOPERATE' }),
        el('span', { class: 'mono', text: 'THEY CHEAT' }),
      ]),
      el('div', { class: 'tr__row' }, [
        el('span', { class: 'mono', text: 'YOU COOPERATE' }),
        cell(2, 2, false),
        cell(-1, 3, false),
      ]),
      el('div', { class: 'tr__row' }, [
        el('span', { class: 'mono', text: 'YOU CHEAT' }),
        cell(3, -1, true),
        cell(0, 0, false),
      ]),
    ]);
  }

  /* ── chapter 1: play the four ──────────────────────────────────────── */
  function chapterOne() {
    clear(game);
    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'CHAPTER 1 · THE GAME' }),
        el('span', { class: 'mono', text: '10 ROUNDS EACH' }),
      ]),
      el('p', { class: 'gm__lead' }, 'Two players. Each chooses cooperate or cheat, without knowing what the other chose. The matrix below is the whole game: cheating always pays one point more than cooperating, whatever the other player does.'),
      matrix(),
      el('p', { class: 'gm__note' }, 'Four players, ten rounds each. Play all four to reach chapter 2.')
    );
    const list = el('div', { class: 'tr__opps' });
    Object.keys(STRATEGIES).filter((k) => k !== 'always').forEach((key) => {
      const s = STRATEGIES[key];
      const score = results[key];
      const btn = el('button', {
        class: 'tr__opp' + (score ? ' is-done' : ''),
        type: 'button',
        onclick: () => match(key),
      }, [
        el('span', { class: 'tr__oppname', text: s.name }),
        el('span', { class: 'tr__oppline', text: s.line }),
        el('span', { class: 'mono tr__oppscore', text: score ? `YOU ${score.you} · THEM ${score.them}` : 'NOT PLAYED' }),
      ]);
      list.append(btn);
    });
    game.append(list);

    const played = Object.values(results).filter(Boolean).length;
    const next = el('button', {
      class: 'btn btn--solid',
      type: 'button',
      text: played === 4 ? 'Change the rules →' : `Play all four (${played} of 4 done)`,
      disabled: played < 4,
      onclick: () => {
        chapter = 2;
        chapterTwo();
      },
    });
    game.append(el('div', { class: 'gm__actions' }, [next]));
  }

  /* ── one match against one player ──────────────────────────────────── */
  function match(key) {
    clear(game);
    const s = STRATEGIES[key];
    const history = [];
    let you = 0;
    let them = 0;
    const rounds = 10;

    const scoreboard = el('div', { class: 'tr__scores' }, [
      el('div', {}, [el('span', { class: 'mono', text: 'YOU' }), el('b', { id: 'tr-you', text: '0' })]),
      el('div', {}, [el('span', { class: 'mono', text: 'ROUND' }), el('b', { id: 'tr-round', text: '0' })]),
      el('div', {}, [el('span', { class: 'mono', text: s.name.toUpperCase() }), el('b', { id: 'tr-them', text: '0' })]),
    ]);
    const log = el('ol', { class: 'tr__log', 'aria-label': 'Rounds played' });
    const feedback = el('p', { class: 'tr__feedback', role: 'status', 'aria-live': 'polite' });
    const buttons = el('div', { class: 'gm__actions' }, [
      el('button', { class: 'btn btn--solid', type: 'button', text: 'Cooperate  C', onclick: () => round('C') }),
      el('button', { class: 'btn', type: 'button', text: 'Cheat  X', onclick: () => round('D') }),
    ]);

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'CHAPTER 1 · ' + s.name.toUpperCase() }),
        el('span', { class: 'mono', text: 'ROUND 1 OF ' + rounds }),
      ]),
      el('p', { class: 'gm__lead', text: s.line }),
      scoreboard,
      feedback,
      buttons,
      log
    );

    const bar = game.querySelector('.gm__bar .mono:last-child');

    function round(mine) {
      if (history.length >= rounds) return;
      const theirIntended = s.play(history.map((h) => h.them), history.map((h) => h.you));
      const theirs = withNoise(theirIntended, 0);
      const [ys, ts] = payoff(mine, theirs);
      you += ys;
      them += ts;
      history.push({ you: mine, them: theirs, ys, ts });
      game.querySelector('#tr-you').textContent = String(you);
      game.querySelector('#tr-them').textContent = String(them);
      game.querySelector('#tr-round').textContent = String(history.length);
      if (bar) bar.textContent = `ROUND ${Math.min(history.length + 1, rounds)} OF ${rounds}`;

      log.append(
        el('li', {}, [
          el('span', { class: 'mono', text: 'R' + history.length }),
          el('span', { text: MOVES[mine] }),
          el('span', { class: 'mono', text: 'VS' }),
          el('span', { text: MOVES[theirs] }),
          el('b', { class: 'mono', text: `${ys >= 0 ? '+' : ''}${ys} / ${ts >= 0 ? '+' : ''}${ts}` }),
        ])
      );
      feedback.textContent = `${MOVES[mine]} against ${MOVES[theirs]}: you ${ys >= 0 ? '+' : ''}${ys}, them ${ts >= 0 ? '+' : ''}${ts}.`;

      if (history.length >= rounds) finish();
    }

    function finish() {
      results[key] = { you, them };
      const box = el('div', { class: 'tr__done' }, [
        el('p', { class: 'mono', text: 'TEN ROUNDS' }),
        el('p', { class: 'gm__big', text: `${you} to ${them}` }),
        el('p', { class: 'gm__lead', text: you > them ? 'You came out ahead.' : you === them ? 'All square.' : 'They came out ahead.' }),
        el('p', { class: 'gm__fine' }, 'The cheat always pays one more than the cooperate in a single round. What it costs is the round after it.'),
        el('div', { class: 'gm__actions' }, [
          el('button', { class: 'btn btn--solid', type: 'button', text: 'Back to the four', onclick: () => chapterOne() }),
        ]),
      ]);
      api.announce(`Match over: you ${you}, ${STRATEGIES[key].name} ${them}.`);
      clear(game);
      game.append(box);
    }

    game.addEventListener('keydown', (event) => {
      if (event.key === 'c' || event.key === 'C') round('C');
      if (event.key === 'x' || event.key === 'X') round('D');
    });
    game.querySelector('.btn').focus({ preventScroll: true });
  }

  /* ── chapter 2: change the rules ───────────────────────────────────── */
  function chapterTwo() {
    clear(game);
    const base = results.copycat;
    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'CHAPTER 2 · CHANGE THE RULES' }),
        el('span', { class: 'mono', text: 'NOISE 10%' }),
      ]),
      el('p', { class: 'gm__lead' }, 'The same game, with one change: one move in ten arrives as the opposite of what was meant. A click of a miscommunication. Play Copycat again and watch what happens to the trust you built.'),
      el('p', { class: 'gm__note' }, base ? `Last time, against Copycat, you scored ${base.you} to ${base.them}.` : 'You have not played Copycat yet.'),
      el('div', { class: 'gm__actions' }, [
        el('button', {
          class: 'btn btn--solid',
          type: 'button',
          text: 'Play six rounds with noise',
          onclick: () => noiseMatch(),
        }),
      ])
    );
  }

  function noiseMatch() {
    const match = playMatch('copycat', 6, NOISE, (mine, theirs, r) => {
      if (r < 3) return 'C';
      return theirs.length && theirs[theirs.length - 1] === 'D' ? 'D' : 'C';
    });
    noiseResult = match;
    clear(game);
    const rows = el('ol', { class: 'tr__log' });
    match.rounds.forEach((r, i) => {
      rows.append(
        el('li', {}, [
          el('span', { class: 'mono', text: 'R' + (i + 1) }),
          el('span', { text: MOVES[r.you] }),
          el('span', { class: 'mono', text: 'VS' }),
          el('span', { text: MOVES[r.them] }),
          el('b', { class: 'mono', text: `${r.ys >= 0 ? '+' : ''}${r.ys} / ${r.ts >= 0 ? '+' : ''}${r.ts}` }),
        ])
      );
    });
    const cooperated = match.rounds.filter((r) => r.you === 'C' && r.them === 'C').length;
    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'CHAPTER 2 · THE RESULT' }),
        el('span', { class: 'mono', text: 'SIX ROUNDS' }),
      ]),
      el('p', { class: 'gm__big', text: `${match.you} to ${match.them}` }),
      el('p', { class: 'gm__lead', text: `You both cooperated in ${cooperated} of six rounds. One flipped move was enough for the copycat to answer it with a cheat, and for the answering cheat to be answered back.` }),
      rows,
      el('p', { class: 'gm__note' }, 'Nobody became less fair. The rule that made trust profitable was removed.'),
      el('div', { class: 'gm__actions' }, [
        el('button', {
          class: 'btn btn--solid',
          type: 'button',
          text: 'The tournament →',
          onclick: () => {
            chapter = 3;
            tournament();
          },
        }),
      ])
    );
    api.announce(`With noise: you ${match.you}, copycat ${match.them}. Cooperated together ${cooperated} times.`);
  }

  /* ── chapter 3: the tournament ─────────────────────────────────────── */
  function tournament() {
    clear(game);
    const keys = ['copycat', 'cheat', 'grudger', 'detective', 'always'];
    const ROUNDS = 100;
    const table = {};

    keys.forEach((a) => {
      table[a] = { name: STRATEGIES[a].name, score: 0, wins: 0 };
    });

    keys.forEach((a) => {
      keys.forEach((b) => {
        if (a === b) return;
        const res = playMatch(b, ROUNDS, tournamentNoise ? NOISE : 0, (mine, theirs) => STRATEGIES[a].play(mine, theirs));
        table[a].score += res.you;
        if (res.you > res.them) table[a].wins += 1;
      });
    });

    const ranked = keys.slice().sort((a, b) => table[b].score - table[a].score);
    const best = ranked[0];

    const rows = el('ol', { class: 'tr__rank' });
    ranked.forEach((key, i) => {
      rows.append(
        el('li', { class: i === 0 ? 'is-first' : '' }, [
          el('span', { class: 'mono', text: String(i + 1).padStart(2, '0') }),
          el('span', { text: table[key].name }),
          el('b', { class: 'mono', text: num(table[key].score) }),
        ])
      );
    });

    const toggle = el('button', {
      class: 'btn',
      type: 'button',
      text: tournamentNoise ? 'Turn the noise off' : 'Add 10% noise',
      onclick: () => {
        tournamentNoise = !tournamentNoise;
        tournament();
      },
    });

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'CHAPTER 3 · THE TOURNAMENT' }),
        el('span', { class: 'mono', text: tournamentNoise ? 'WITH NOISE' : 'NO NOISE' }),
      ]),
      el('p', { class: 'gm__lead' }, 'Five players, a hundred rounds against each other, everyone keeping score. Nobody is watching. This is the game with you taken out of it.'),
      rows,
      el('p', { class: 'gm__note' }, tournamentNoise
        ? 'With one move in ten arriving wrong, the forgiving player still leads and the grudger falls away. Forgiving is what makes a long game survivable.'
        : `Without noise, ${table[best].name.toLowerCase()} wins: it is never the first to cheat, and it answers a cheat at once.`),
      el('p', { class: 'gm__fine' }, 'Scores are the sum of the player’s points across all its matches. Copycat and grudger can never beat a cheat, but they do not have to: they only have to do better than everyone else over time.'),
      el('div', { class: 'gm__actions' }, [toggle, el('button', {
        class: 'btn btn--solid',
        type: 'button',
        text: 'Play from the start',
        onclick: () => {
          results = { copycat: null, cheat: null, grudger: null, detective: null };
          noiseResult = null;
          chapter = 1;
          chapterOne();
        },
      })])
    );
    api.announce(`Tournament won by ${table[best].name} with ${table[best].score} points.`);
  }

  chapterOne();
  return () => clear(root);
}
