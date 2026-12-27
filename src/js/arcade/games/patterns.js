/* patterns.js — five dark patterns in one invented checkout.
   The screen is fake and made of buttons, so the whole thing is operable by
   keyboard: tab to a part of the checkout, press Enter to flag it, then reveal. */
import { el, clear } from '../shell.js';

const PATTERNS = [
  {
    id: 'urgency',
    name: 'False urgency',
    what: 'A countdown and a claim that one room is left, with nothing behind either of them.',
    why: 'The scarcity is manufactured to stop you comparing. A real booking site shows the rate and the cancellation terms, not a ticking clock.',
  },
  {
    id: 'sneaking',
    name: 'Basket sneaking',
    what: 'Travel protection is already ticked and already in the total.',
    why: 'Something you did not ask for is added by default. The honest version is an unticked box and a price that does not change unless you tick it.',
  },
  {
    id: 'interference',
    name: 'Interface interference',
    what: 'The option you are pushed towards is a large filled button; the way out is small grey text.',
    why: 'The design makes one answer easy and the other hard. A real choice has two controls of the same weight.',
  },
  {
    id: 'drip',
    name: 'Drip pricing',
    what: 'The room is quoted at one price and a service fee appears only in the total at the end.',
    why: 'The advertised number is not the number you pay. Fees that cannot be avoided belong in the first price you see.',
  },
  {
    id: 'shame',
    name: 'Confirm shaming',
    what: 'Declining is written as a confession: “I would rather risk losing my booking”.',
    why: 'Saying no should not require agreeing to a sentence written to make you feel foolish.',
  },
];

export async function mount(root, api) {
  root.append(el('div', { class: 'gm gm--patterns' }));
  const game = root.firstChild;

  let flagged = new Set();
  let revealed = false;

  function hotspot(id, label, children, extraClass) {
    const btn = el('button', {
      class: 'dp__hot ' + (extraClass || ''),
      type: 'button',
      dataset: { pattern: id },
      'aria-pressed': flagged.has(id) ? 'true' : 'false',
      onclick: () => toggle(id),
    }, children);
    btn.setAttribute('aria-label', label);
    return btn;
  }

  function toggle(id) {
    if (revealed) return;
    if (flagged.has(id)) flagged.delete(id);
    else flagged.add(id);
    const spec = PATTERNS.find((p) => p.id === id);
    api.announce(flagged.has(id) ? `Flagged: ${spec.name}.` : `Unflagged: ${spec.name}.`);
    render();
  }

  function render() {
    clear(game);
    game.append(
      el('div', { class: 'gm__bar' }, [
        el('span', { class: 'mono', text: 'SUNRISE BAY HOTEL · 1 NIGHT · 2 GUESTS' }),
        el('span', { class: 'mono', text: revealed ? 'REVEALED' : `FLAGGED ${flagged.size} OF 5` }),
      ]),
      el('p', { class: 'gm__note' }, 'This checkout is invented for the game. Tab through it and press Enter on anything that looks designed to work against you, then reveal.')
    );

    const screen = el('div', { class: 'dp__screen' });

    screen.append(
      hotspot('urgency', 'Offer banner: only one room left, fourteen people looking, offer expires', [
        el('span', { class: 'dp__banner' }, [
          el('b', { text: 'Only 1 room left at this price' }),
          el('span', { text: '14 people are looking at this hotel right now · offer expires in 09:58' }),
        ]),
      ], 'dp__hot--wide')
    );

    screen.append(
      el('div', { class: 'dp__stay' }, [
        el('div', { class: 'dp__room' }, [
          el('span', { class: 'dp__thumb', 'aria-hidden': 'true' }),
          el('div', {}, [
            el('b', { text: 'Sea-facing double, 1 night' }),
            el('span', { class: 'mono', text: 'CHECK-IN 14 FEB · CHECK-OUT 15 FEB · FREE CANCELLATION UNTIL 12 FEB' }),
          ]),
        ]),
        el('b', { class: 'dp__rate', text: '₹4,200' }),
      ])
    );

    screen.append(
      hotspot('sneaking', 'Travel protection, already ticked and already charged', [
        el('span', { class: 'dp__check' }, [
          el('span', { class: 'dp__box is-on', 'aria-hidden': 'true', text: '✓' }),
          el('span', {}, [
            el('b', { text: 'Travel protection — ₹499' }),
            el('span', { class: 'mono', text: 'ADDED TO YOUR BOOKING' }),
          ]),
        ]),
      ])
    );

    screen.append(
      hotspot('interference', 'Add airport pickup: a large yes button beside a small grey no', [
        el('span', { class: 'dp__pickup' }, [
          el('b', { text: 'Add airport pickup for ₹650?' }),
          el('span', { class: 'dp__bigyes', text: 'YES, ADD IT' }),
          el('span', { class: 'dp__tiny', text: 'no thanks' }),
        ]),
      ])
    );

    screen.append(
      hotspot('drip', 'Total: room 4,200 plus a service fee of 980 that was not in the quoted price', [
        el('span', { class: 'dp__totals' }, [
          el('span', {}, [el('span', { text: 'Room' }), el('b', { text: '₹4,200' })]),
          el('span', { class: 'dp__fee' }, [el('span', { text: 'Taxes and service fee' }), el('b', { text: '₹980' })]),
          el('span', { class: 'dp__grand' }, [el('span', { text: 'Total' }), el('b', { text: '₹5,679' })]),
        ]),
      ])
    );

    screen.append(
      hotspot('shame', 'Decline link: no thanks, I would rather risk losing my booking', [
        el('span', { class: 'dp__shame', text: 'No thanks, I’d rather risk losing my booking' }),
      ])
    );

    game.append(screen);

    PATTERNS.forEach((p) => {
      const hot = screen.querySelector(`[data-pattern="${p.id}"]`);
      if (!hot) return;
      if (flagged.has(p.id)) hot.classList.add('is-flagged');
      if (revealed) {
        const hit = flagged.has(p.id);
        hot.classList.add(hit ? 'is-found' : 'is-missed');
        hot.append(el('span', { class: 'dp__stamp mono', text: (hit ? 'FOUND · ' : 'MISSED · ') + p.name.toUpperCase() }));
      } else if (flagged.has(p.id)) {
        hot.append(el('span', { class: 'dp__stamp mono', text: 'FLAGGED' }));
      }
    });

    if (!revealed) {
      game.append(
        el('div', { class: 'gm__actions' }, [
          el('button', {
            class: 'btn btn--solid',
            type: 'button',
            text: 'Reveal all five',
            onclick: () => {
              revealed = true;
              const found = flagged.size;
              const { isNew } = api.saveBest(found);
              api.announce(`You found ${found} of 5. ${PATTERNS.filter((p) => !flagged.has(p.id)).map((p) => p.name).join(', ') || 'All five.'}`);
              render();
              const end = game.querySelector('.dp__end');
              if (end) end.setAttribute('tabindex', '-1');
              if (end) end.focus({ preventScroll: true });
              return isNew;
            },
          }),
        ])
      );
    } else {
      const found = PATTERNS.filter((p) => flagged.has(p.id)).length;
      const list = el('ol', { class: 'dp__list' });
      PATTERNS.forEach((p) => {
        list.append(
          el('li', { class: flagged.has(p.id) ? 'is-found' : 'is-missed' }, [
            el('p', { class: 'dp__pname' }, [
              el('span', { class: 'mono', text: flagged.has(p.id) ? 'FOUND' : 'MISSED' }),
              el('b', { text: p.name }),
            ]),
            el('p', { class: 'dp__pwhat', text: p.what }),
            el('p', { class: 'dp__pwhy', text: p.why }),
          ])
        );
      });
      game.append(
        el('div', { class: 'dp__end' }, [
          el('p', { class: 'gm__big', text: `${found} / 5` }),
          el('p', { class: 'gm__lead', text: found === 5 ? 'All five. The tells are always the same three: a number you cannot check, a default you did not choose, and a no that is harder to press than a yes.' : 'The ones you missed are marked on the screen above.' }),
          list,
          el('div', { class: 'gm__actions' }, [
            el('button', {
              class: 'btn btn--solid',
              type: 'button',
              text: 'Play again',
              onclick: () => {
                flagged = new Set();
                revealed = false;
                render();
              },
            }),
          ]),
        ])
      );
      api.announce(`You found ${found} of five dark patterns.`);
    }
  }

  render();
  return () => clear(root);
}
