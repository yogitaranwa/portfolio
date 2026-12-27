/* troll.js — eight profiles, real or fake, with the tells marked on the reveal.
   Every profile is invented for this game. No real person, account or post is
   used, and the reveal says so. */
import { el, clear, shuffle } from '../shell.js';

const PROFILES = [
  {
    id: 'meera',
    name: 'Meera Iyer',
    handle: 'meera.builds',
    joined: 'March 2019',
    followers: '1,240',
    following: '612',
    posts: '3,180',
    bio: 'Product designer in Bengaluru. Design systems, small type, long walks. Opinions are mine and mostly about kerning.',
    photo: { hue: 28, hair: 'long', glasses: true },
    feed: [
      { when: '2h', text: 'Spent the morning on a spacing audit and found eleven different gaps doing the same job. The grid was fine. We were not.' },
      { when: '1d', text: 'Ran a critique with the interns today. Best question of the hour: “who is this screen for when it goes wrong?”' },
      { when: '3d', text: 'Talk slides are done. 42 of them, and only two have a stock photo of people pointing at a whiteboard.' },
    ],
    troll: false,
    tells: [
      { where: 'bio', text: 'A bio with a job, a city and a hobby, written in a normal voice.' },
      { where: 'posts', text: 'Posts are specific and small: a spacing audit, a critique, slides. No links, nothing selling.' },
      { where: 'numbers', text: 'Followers and following are in the same range, and the account is years old.' },
    ],
  },
  {
    id: 'truthwire',
    name: 'TRUTHWIRE DAILY',
    handle: 'truthwire_daily_2026',
    joined: '12 days ago',
    followers: '61',
    following: '4,812',
    posts: '2,904',
    bio: 'EXPOSING WHAT THEY HIDE. 100% REAL NEWS. Follow before they delete this account. Backup: @truthwire_daily_2',
    photo: { hue: 210, hair: 'short', glasses: false, mask: true },
    feed: [
      { when: '14m', text: 'BREAKING: they are deleting this. Screenshot it NOW before it is gone.' },
      { when: '1h', text: 'Nobody in the media will say this out loud. Watch the whole thing. Link in bio.' },
      { when: '2h', text: 'RT if you are awake. The silence tells you everything.' },
    ],
    troll: true,
    tells: [
      { where: 'handle', text: 'A cause in the handle, plus a year or digits to get around the name already being taken.' },
      { where: 'bio', text: 'All caps, a conspiracy in the first line, and a “backup account” for when this one is removed.' },
      { where: 'numbers', text: 'Following 4,812 and 61 followers, and 2,904 posts in twelve days: a broadcasting account, not a person.' },
      { where: 'posts', text: 'Every post is urgency and a demand to share. Nothing is ever sourced, and nothing is ever about the poster’s own life.' },
    ],
  },
  {
    id: 'arjun',
    name: 'Arjun K. Varma',
    handle: 'arjun.k.varma',
    joined: 'August 2017',
    followers: '384',
    following: '402',
    posts: '912',
    bio: 'Backend engineer, Pune. Go and too much coffee. Half marathons when the knees agree.',
    photo: { hue: 96, hair: 'short', glasses: true },
    feed: [
      { when: '5h', text: 'Chased a bug for six hours. It was a timezone. It is always a timezone.' },
      { when: '2d', text: '21k done in 2:04. Slower than last year and I will take it.' },
      { when: '5d', text: 'New laptop, same 14 browser tabs I refuse to close. Some things are load bearing.' },
    ],
    troll: false,
    tells: [
      { where: 'posts', text: 'A work problem, a race time, a laptop. Small, dated, unglamorous.' },
      { where: 'numbers', text: 'A modest, slightly lopsided follower count and an account old enough to have a history.' },
      { where: 'bio', text: 'A job and two habits, no slogans.' },
    ],
  },
  {
    id: 'bharat',
    name: 'Bharat Rising 🇮🇳',
    handle: 'bharat_rising_2047',
    joined: 'Joined last month',
    followers: '12.4k',
    following: '3',
    posts: '18,204',
    bio: 'PROUD INDIAN. Anti-anti-national. I speak for the silent majority. DM for collab.',
    photo: { hue: 12, hair: 'none', glasses: false, mask: true },
    feed: [
      { when: '9m', text: 'This one photo proves everything. Share before the algorithm hides it.' },
      { when: '1h', text: 'Anyone who questions this is not on our side. Simple.' },
      { when: '3h', text: 'They are laughing at us. Wake up.' },
    ],
    troll: true,
    tells: [
      { where: 'numbers', text: '12.4k followers but follows 3 people, with 18,204 posts: the shape of a broadcast account, not a person.' },
      { where: 'bio', text: 'Speaks for a whole nation in the bio, and asks for DMs in the same breath.' },
      { where: 'posts', text: 'No sources, no specifics, and every post sorts the world into us and them.' },
      { where: 'photo', text: 'No face: a flag, a logo or an empty avatar where a person would be.' },
    ],
  },
  {
    id: 'nisha',
    name: 'Nisha Menon',
    handle: 'nisha.reads',
    joined: 'June 2015',
    followers: '860',
    following: '1,102',
    posts: '5,441',
    bio: 'School librarian in Kochi. I put the right book in the wrong hands on purpose.',
    photo: { hue: 320, hair: 'long', glasses: true },
    feed: [
      { when: '4h', text: 'Returned a book today with a pressed frangipani inside. I am not going to ask.' },
      { when: '2d', text: 'Reading hour went twenty minutes over because nobody wanted to stop. That is the job.' },
      { when: '6d', text: 'Reorganised the picture books by feeling instead of author. The children found everything faster.' },
    ],
    troll: false,
    tells: [
      { where: 'bio', text: 'One job, one place, one line of humour that could only belong to that person.' },
      { where: 'posts', text: 'Library anecdotes with no product, no link and no enemy.' },
      { where: 'numbers', text: 'Follows more than they are followed by, as most people who are not selling anything do.' },
    ],
  },
  {
    id: 'drraj',
    name: 'Dr. Raj Wellness ✅',
    handle: 'dr_raj_official_health',
    joined: 'Joined 6 weeks ago',
    followers: '48.9k',
    following: '1,900',
    posts: '1,120',
    bio: 'Certified wellness expert. Doctors will not tell you this. My protocol reversed it in 21 days. Link below 👇',
    photo: { hue: 168, hair: 'short', glasses: true, mask: false },
    feed: [
      { when: '22m', text: 'The one food your doctor is PAID to keep you away from. Full protocol in my course.' },
      { when: '4h', text: 'Six thousand people have done the reset. Comment “ME” and I will send the link.' },
      { when: '1d', text: 'Hospitals hate this because it works. Save this post before it disappears.' },
    ],
    troll: true,
    tells: [
      { where: 'handle', text: 'A title plus “official” plus a topic: authority stacked up in the handle itself.' },
      { where: 'bio', text: '“Certified” with no body behind it, a claim that doctors hide things, and a link to buy.' },
      { where: 'posts', text: 'Every post ends in a purchase, a comment-to-get-link or a demand to save it. Nothing is checkable.' },
      { where: 'numbers', text: '48.9k followers on a six-week-old account with a product: the following was bought or borrowed.' },
    ],
  },
  {
    id: 'sam',
    name: 'Sameer Qureshi',
    handle: 'sam_ok_photos',
    joined: 'November 2018',
    followers: '2,310',
    following: '890',
    posts: '1,604',
    bio: 'Photographs of Delhi at 6am. Fujifilm, 35mm, no filters. Prints on request.',
    photo: { hue: 240, hair: 'short', glasses: false },
    feed: [
      { when: '7h', text: 'Fog over the Yamuna at 6:04, 1/250, f/4, ISO 400. Three frames, this was the second.' },
      { when: '1d', text: 'Someone asked why I never shoot the obvious monument. Because everyone else does, at noon.' },
      { when: '4d', text: 'Print run came back. Slightly warmer than the screen, which is the correct amount of wrong.' },
    ],
    troll: false,
    tells: [
      { where: 'posts', text: 'Camera settings, a time of day, a small opinion about craft. A working photographer’s log.' },
      { where: 'bio', text: 'A place, a time, a format and a policy. Nothing it is trying to sell you in the bio line.' },
      { where: 'numbers', text: 'A few thousand followers and an account that has been posting for years.' },
    ],
  },
  {
    id: 'quiet',
    name: 'quiet observer',
    handle: 'quiet_observer_881',
    joined: 'Joined 3 weeks ago',
    followers: '8',
    following: '2,014',
    posts: '0',
    bio: '',
    photo: { hue: 0, hair: 'none', glasses: false, mask: true, blank: true },
    feed: [
      { when: '30m', text: 'Replying to a school’s post: “everyone in that photo should be ashamed, ask their parents.”' },
      { when: '2h', text: 'Replying to a journalist: “we know where you live.”' },
      { when: '5h', text: 'Replying to a local shop: “close down already.”' },
    ],
    troll: true,
    tells: [
      { where: 'numbers', text: 'No posts of its own, 2,014 accounts followed and 8 followers: an account built to reply, not to be read.' },
      { where: 'photo', text: 'The default avatar, and an empty bio. Nothing that could be traced back to a person.' },
      { where: 'handle', text: 'A mood plus digits: a name generated to be thrown away.' },
      { where: 'posts', text: 'Every entry is a reply aimed at one person, and every one is a threat or a pile-on.' },
    ],
  },
];

function portrait(p) {
  const { hue, hair, glasses, mask, blank } = p.photo;
  const bg = `hsl(${hue} 26% 22%)`;
  const skin = `hsl(${hue} 18% 62%)`;
  const shade = `hsl(${hue} 20% 46%)`;
  const parts = [];
  parts.push(el('div', { class: 'tw__pbg', style: { background: bg } }));
  if (blank) {
    parts.push(el('span', { class: 'tw__pblank', text: '?' }));
  } else {
    parts.push(el('div', { class: 'tw__pshoulders', style: { background: shade } }));
    parts.push(el('div', { class: 'tw__phead', style: { background: skin } }));
    if (hair === 'long') parts.push(el('div', { class: 'tw__phair tw__phair--long', style: { background: `hsl(${hue} 30% 16%)` } }));
    if (hair === 'short') parts.push(el('div', { class: 'tw__phair tw__phair--short', style: { background: `hsl(${hue} 30% 16%)` } }));
    if (glasses) parts.push(el('div', { class: 'tw__pglasses' }, [el('i'), el('i')]));
  }
  if (mask) parts.push(el('span', { class: 'tw__pmask mono', text: 'NO PHOTO' }));
  return el('div', { class: 'tw__portrait', 'aria-hidden': 'true' }, parts);
}

export async function mount(root, api) {
  let deck = shuffle(PROFILES);
  let index = 0;
  let correct = 0;
  let answered = false;

  root.append(el('div', { class: 'gm gm--troll' }));
  const game = root.firstChild;

  function render() {
    clear(game);
    if (index >= deck.length) return finish();
    answered = false;
    const p = deck[index];

    const card = el('article', { class: 'tw__card', 'aria-label': 'Profile ' + (index + 1) + ' of ' + deck.length }, [
      portrait(p),
      el('div', { class: 'tw__id' }, [
        el('h4', { class: 'tw__name', text: p.name }),
        el('p', { class: 'tw__handle mono', text: '@' + p.handle }),
        el('p', { class: 'tw__stats mono', text: `${p.posts} posts · ${p.followers} followers · ${p.following} following · ${p.joined}` }),
      ]),
      el('p', { class: 'tw__bio', text: p.bio || '(no bio)' }),
    ]);

    const feed = el('ul', { class: 'tw__feed' });
    p.feed.forEach((f) => {
      feed.append(
        el('li', {}, [
          el('span', { class: 'tw__when mono', text: f.when }),
          el('p', { text: f.text }),
        ])
      );
    });

    const verdict = el('div', { class: 'tw__verdict' });
    const judge = el('div', { class: 'gm__actions' }, [
      el('button', { class: 'btn', type: 'button', text: 'Real person', onclick: () => answer(false) }),
      el('button', { class: 'btn', type: 'button', text: 'Troll account', onclick: () => answer(true) }),
    ]);

    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: `PROFILE ${index + 1} / ${deck.length}` }),
        el('span', { class: 'mono', text: `CORRECT ${correct}` }),
      ]),
      el('p', { class: 'gm__note' }, 'Read the profile the way you would in a feed. Then judge it.'),
      card,
      feed,
      judge,
      verdict
    );
    card.setAttribute('tabindex', '-1');
    card.focus({ preventScroll: true });
  }

  function answer(saidTroll) {
    if (answered) return;
    answered = true;
    const p = deck[index];
    const right = saidTroll === p.troll;
    if (right) correct += 1;
    api.announce(
      (right ? 'Correct. ' : 'Not quite. ') +
        (p.troll ? 'This one is a troll account. ' : 'This one is an ordinary person. ') +
        p.tells.map((t) => t.where + ': ' + t.text).join(' ')
    );

    const panel = el('div', { class: 'tw__reveal ' + (right ? 'is-right' : 'is-wrong') }, [
      el('p', { class: 'mono', text: right ? 'CORRECT' : 'MISSED' }),
      el('p', { class: 'tw__verdictline' }, [
        el('b', { text: p.troll ? 'Troll account' : 'An ordinary person' }),
        ' — ' + p.name + ', @' + p.handle,
      ]),
      el('p', { class: 'tw__tellsnote mono', text: 'THE TELLS' }),
      el('ul', { class: 'tw__tells' }, p.tells.map((t) =>
        el('li', {}, [el('span', { class: 'tw__where mono', text: t.where.toUpperCase() }), el('span', { text: t.text })])
      )),
      el('p', { class: 'gm__fine' }, 'Every profile in this game is written for it. None of them is a real person, account or post.'),
      el('div', { class: 'gm__actions' }, [
        el('button', {
          class: 'btn btn--solid',
          type: 'button',
          text: index + 1 >= deck.length ? 'See the score' : 'Next profile',
          onclick: () => {
            index += 1;
            render();
          },
        }),
      ]),
    ]);
    const host = game.querySelector('.tw__verdict');
    host.append(panel);
    const judge = game.querySelector('.gm__actions');
    if (judge) judge.remove();
    panel.querySelector('button').focus({ preventScroll: true });
  }

  function finish() {
    const { isNew } = api.saveBest(correct);
    const box = el('div', { class: 'gm__end' }, [
      el('p', { class: 'mono', text: 'EIGHT PROFILES' }),
      el('p', { class: 'gm__big', text: `${correct} / ${deck.length}` }),
      el('p', { class: 'gm__lead', text: isNew ? 'A new best on this device.' : `Best on this device: ${api.best()} / ${deck.length}.` }),
      el('p', { class: 'gm__fine' }, 'The useful test is not whether you can spot the loud ones. It is whether you can spot the quiet ones: a new account with no posts of its own, replying to strangers all day.'),
      el('div', { class: 'gm__actions' }, [
        el('button', {
          class: 'btn btn--solid',
          type: 'button',
          text: 'Deal eight more',
          onclick: () => {
            deck = shuffle(PROFILES);
            index = 0;
            correct = 0;
            render();
          },
        }),
      ]),
    ]);
    api.announce(`You judged ${correct} of ${deck.length} correctly.`);
    game.append(box);
  }

  render();
  return () => clear(root);
}
