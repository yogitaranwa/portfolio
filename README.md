<div align="center">
  <h1>Yogita Kumari</h1>
  <p><strong>My portfolio, built as one climb from base camp to the summit.</strong></p>
  <p><a href="https://yogitakumari.vercel.app"><strong>Live Website</strong></a></p>
</div>

## What this is

The home page is a single climb. You start at 0 m and end at 7,000 m, through five
terrain bands, with camps at 0, 1,400, 2,900, 4,700, 6,100 and 7,000 m. Each camp
holds one part of the work: the introduction at base camp, then roles, then projects,
then the arcade at the rest day, then the design boards, and the summit where the
contact links sit.

The other four pages are the same place rather than a different document: the stage
behind them is the same mountain, at the band that page belongs to, and it is carried
across the navigation by a view transition. There is no framework, no bundler and
nothing to install: plain HTML, CSS and JavaScript, served as static files.

```
home          the climb, the arcade, the flag at Camp V
/work         every project, newest first
/experience   roles, education, awards, the kit
/showcase     design boards, LinkedIn and Instagram cards, the sketchbook
/arcade       fifteen cabinets: nine rebuilt from the originals, five on my own work, one shot of twelve passes
/contact      how to get in touch
/cv           the CV on its own page (noindex; the PDF is printed from it)
404.html      served automatically for anything else
```

---

## Getting it running

There is no package.json and there are no dependencies. Node 18 or newer is used only
by the scripts in `tools/`, which run here and not on the host.

```bash
node tools/build.mjs          # write pages/*.html, 404.html and the two stylesheets
node tools/build.mjs --check  # write nothing; exit 1 if the committed output is stale
node tools/check-visit.mjs    # exercise the visitor counter against a fake Redis
node tools/cv-pdf.mjs         # print assets/cv/Yogita-Kumari-CV.pdf (needs Chrome)
python3 tools/images.py       # rebuild the responsive image derivatives (needs Pillow)
```

Vercel never runs any of these: the generated files are committed, so the host serves
the repository as it stands. `--check` is the guard that keeps that true; run it before
every commit.

To look at it locally with the real URLs, serve the folder the way the host does
(`vercel.json` rewrites `/` onto `pages/index.html` and so on). A plain file server only
answers at `/pages/*.html`:

```bash
python3 -m http.server 8000    # then open http://localhost:8000/pages/index.html
```

---

## The source layout

Everything a person edits lives in `src/`. Everything at the root is either
configuration, an asset, or generated output.

```text
portfolio/
├── vercel.json               # rewrites, clean URLs, security headers (the platform reads it here)
├── README.md                 # the only loose file at the root, with 404.html
├── 404.html                  # built; the platform serves a root 404.html, so it stays here
├── meta/                     # robots.txt, sitemap.xml, llms.txt, CREDITS.md, served at the root by rewrite
├── pages/                    # built: index, projects, experience, showcase, contact, cv
├── api/visit.js              # visitor counter: one count per IP per day, 30 s throttle
├── tools/
│   ├── build.mjs             # layout + pages + styles
│   ├── check-visit.mjs       # the counter, against a fake Redis
│   ├── cv-pdf.mjs            # prints the CV sheet to assets/cv/Yogita-Kumari-CV.pdf
│   └── images.py             # rebuilds every responsive image derivative
├── icons/                    # one icon per page: home, work, experience, showcase, contact
├── assets/
│   ├── img/                  # terrain plates: AVIF ladders + WebP fallbacks, plates.json
│   ├── cut/                  # silhouette layers: cut-out WebP and drawn SVG
│   ├── video/                # three clips at 1440p and 720p, plus WebP posters
│   ├── gallery/  social/  og/  marks/  fonts/
│   └── cv/                   # Yogita-Kumari-CV.pdf, the file recruiter mode downloads
└── src/
    ├── layout/               # base, head, nav, footer, cv
    ├── pages/                # one body plus a <!--meta {json} --> header per page
    ├── css/                  # the parts that assemble into styles.css and pages.css
    └── js/                   # plain scripts, no modules, loaded in the order each page lists
```

### What is generated, and therefore never edited by hand

| generated | from |
|---|---|
| `pages/*.html`, `404.html` | `src/layout/*.html` + `src/pages/*.html` |
| `src/css/styles.css` | the fourteen shared parts in `src/css/` |
| `src/css/pages.css` | the five inner-page parts in `src/css/pages/` |

Editing a generated file works until the next build, which overwrites it. Change the
source.

### The layout

`src/layout/base.html` is the only complete document. It pulls in the head, the nav, the
footer and (when the page asks for it) the CV sheet, drops the page body in the middle,
and appends that page's scripts.

```text
base.html     doctype, html, head, body, and the {{> partial}} slots
head.html     charset, title, description, canonical, preloads, icons, OG, Twitter, JSON-LD
nav.html      the skip link and the four-link nav, aria-current set from the page slug
footer.html   the visit counter, the mark and the clock
cv.html       the CV sheet, one source for the overlay and for pages/cv.html
```

The template language is forty lines of `String.replace` inside `tools/build.mjs`:
`{{value}}`, `{{> partial}}` and `{{#if key}}…{{/if}}`. A page body may use a partial
too, which is how `pages/cv.html` is built from the same sheet that R opens.

Each file in `src/pages/` is a page body plus a `<!--meta {json} -->` header carrying the
title, description, canonical, icon set, body class, whether it has a nav and a footer,
the OG and Twitter copy, the structured-data shape, the preloads and the script list.

### The styles

Two files are assembled in a fixed order, because the order is the cascade: the palette
pass and the readability pass are meant to override what came before them. Add a part at
the end unless it is a new foundation.

```text
src/css/styles.css   tokens, base, layout, home, responsive, chrome, arcade, motion,
                     inner, senses, toys, ui, scene, cv
src/css/pages.css    pages/shell, pages/cards, pages/carousel, pages/phone-nav,
                     pages/layout-fixes
```

The site loads two stylesheets, not nineteen. `scene.css` holds the pointer trail and the
inner-page stage with its view-transition rules; `cv.css` holds recruiter mode and the
print sheet.

### The scripts

| file | job |
|---|---|
| `dev.js` | decides whether the local-only switches are on |
| `app.js` | scroll engine, parallax, altimeter, camp transitions, band announcements |
| `plates.js` | loads a plate's images only when you are about to climb into its band |
| `pointer.js` | the trail: dust, rings and boot prints, by altitude, mouse and finger |
| `motion.js` | cursor, click, scroll, settle, tilt and magnet layers |
| `living.js` | the dawn wash, the floating nav and the ribbon of plates |
| `films.js` | picks 720p or 1440p before requesting, and plays the clips |
| `pond.js` | the pool you can drag through, and a button for keyboard users |
| `easel.js` | the sketch pad |
| `scores.js` | the best, kept in `localStorage` |
| `senses.js` | the sound, film, camera and mic dock |
| `weather.js` | the snow field |
| `terrain.js` | stage lean and pointer parallax |
| `carousel.js` | the LinkedIn and Instagram rails |
| `pages.js` | reveal on scroll and the clock on the inner pages |
| `recruiter.js` | R, the idle trigger, and the CV sheet |
| `counter.js` | the visit counter line |
| `arcade/higher-home.js` | mounts Higher on the home page and keeps the best on the device |
| `arcade/games/higher.js` | Higher: two numbers, one tap, a streak that ends on the first miss |
| `arcade/games/twelve.js` | Twelve Words: one canvas shot, twelve passes, one pick a round |
| `arcade/data/higher-facts.json` | every number Higher can show, with its source URL and the date read |

---

## The arcade, and Higher

Fifteen cabinets. One of them, **Higher**, is playable in place on the home page at the
4,700 m rest day: two numbers on screen, one tap for whichever is bigger, and a streak that
ends on the first miss. It runs as long as you keep getting them right, and the rounds get
harder as the streak grows.

Every number it puts on screen is real and checkable. Two lists feed it: package downloads
read from `https://api.npmjs.org/downloads/point/last-week/<package>`, and repository size
in KB read from `https://api.github.com/repos/<owner>/<repo>` (mine) plus stars from the
same endpoint. A round always pairs two entries from the same list, so the comparison is
between like and like. Every reveal prints the value of both cards and links the source it
was read from, and `src/js/arcade/data/higher-facts.json` records the date every number was
read (`asOf`) beside each one. A comparison that could not be verified is not in the file.

| input | action |
|---|---|
| `←` `→` | pick the left card or the right card |
| `Tab`, then `Enter` or `Space` | the two cards are buttons; focus one and press it |
| tap / click | the same as the two cards |
| `↑` `↓` on the page | ordinary scrolling; the cabinet only takes the arrows while it is in focus |

The result is announced in a live region and the best streak is kept on the device under
`arcade.higher.best`. Nothing is fetched at runtime: the facts are a local JSON file, so the
game works offline and sends nothing anywhere.

## The arcade page

`/arcade` is a cabinet hall on the ledge at 4,700 m. Fifteen cabinets, each opening
one game in a dialog. A game's module is imported
only when its cabinet is opened, so the page itself carries no game code and the
rest of the site is untouched.

```text
src/pages/arcade.html            the hall, the fifteen cabinets, the dialog
src/js/arcade/loader.js          opens a cabinet, imports its module, closes it again
src/js/arcade/shell.js           the helpers every cabinet shares (no network)
src/js/arcade/games/*.js         one module per game
src/js/arcade/data/*.json        photo manifest, percentile tables, article graph
assets/arcade/chrono/*.webp      the fifteen photographs, public domain or CC0
assets/arcade/work/*.webp        my Renderello sources and outputs, 29-30 November 2026
```

| cabinet | what it is | score kept on the device |
|---|---|---|
| Chronophoto | five dated photographs, a year slider, 1000 points a photo | best total |
| Human Benchmark | five reaction rounds, then sequence memory | best average ms, best pattern |
| Spot the Troll | eight invented profiles, real or fake, with the tells marked | best out of eight |
| Parable of the Polygons | a board of two shapes, a tolerance slider, a segregation figure | none, it is a demonstration |
| The Evolution of Trust | cooperate or cheat, then noise, then a tournament | none |
| The Wiki Game | two articles, links only, fewest clicks | fewest clicks |
| Factory Balls | paint, mask and belt, where order is the puzzle | fewest moves on the last design |
| Dark Patterns Detective | five tricks in one invented checkout | best out of five |
| Route 80 | my design boards, placed on the right stretch of my route | best out of ten |
| Spot the Artifact | real Renderello output, find where the paste broke | best out of 300 |
| Real or Rendered | my pipeline's photographs against its outputs | best out of six |
| The Pipeline | my seven Renderello stages, put back in the order that ran | best out of seven |
| Higher | two numbers, one tap for the bigger, streak ends on the first miss | best streak |
| Continuity Hunt | two frames of one render, find the change that should not be there | best out of 200 |
| Twelve Words | one shot of a car on a snow road, twelve render passes, pick the pass that comes next | best passes in a row |

`python3 tools/chrono-fetch.py` rebuilds the photograph set from Wikimedia Commons
and rewrites its manifest; `python3 tools/wiki-graph.py` rebuilds the article graph;
`python3 tools/work-fetch.py` re-derives the Renderello stills and their provenance
from the Drive folder named in `src/js/arcade/data/work.json`.
Neither runs during a build and neither is used at runtime.

## Recruiter mode

Press `R` anywhere (not while typing in a field), or sit still on `/work` or `/experience`
for eight seconds, or press the `CV` pill in the bottom corner. The scene flattens into a
one-page CV: a real semantic document, readable start to finish by a screen reader,
printable, and downloadable.

| | |
|---|---|
| open | `R`, the `CV` pill, or eight idle seconds on a work page |
| close | `Esc`, `R` again, the close button, or a click on the paper's edge |
| PDF | the **Download PDF** button, which is `assets/cv/Yogita-Kumari-CV.pdf` |
| print | the sheet prints alone, one A4 page, whether or not it was open |

The PDF is committed. `node tools/cv-pdf.mjs` regenerates it from the same markup the
overlay uses, wrapped in a print stylesheet of its own so a page layout never has to be
the same job as a sheet on paper.

---

## URL parameters

`?at`, `?sec`, `?off`, `?still` and `?hover` are public and always on: they are how a page
is positioned and held for a screenshot.

| parameter | effect |
|---|---|
| `?at=4700` | put the climb at that altitude in metres |
| `?sec=arcade` | scroll to the element with that id, then apply `?off` |
| `?off=120` | offset the resulting position by that many pixels |
| `?still=1` | render the settled state: every reveal finished, motion stopped |
| `?hover=2` | apply the hover style to the third `.plink` on the page |

Nothing else is read from the URL. The development switches (`?debug=1`, which exposes
inspection handles on `window`, and `?demo=1`) only evaluate when the page is served from
`localhost`, `127.0.0.1` or `::1`, so on the deployed site there is no URL that reaches
them.

---

## Images, video and weight

Every plate ships as a ladder, and the markup names the ladder rather than a file:

```text
/assets/img/hero-wide-800.avif     800 px    AVIF, what a phone at 2x actually picks
/assets/img/hero-wide-1280.avif   1280 px
/assets/img/hero-wide-3200.avif   3200 px   the widest AVIF, and the new master
/assets/img/hero-wide-800.webp     800 px    the fallback for a browser without AVIF
/assets/img/hero-wide-1280.webp   1280 px
```

`srcset` and `sizes` choose between them, so a phone never downloads the desktop file. The
widest AVIF is smaller than the WebP it replaced, which is why the master is an AVIF now
and WebP stops at 1280 px. `assets/img/responsive.json` records every variant with its
pixel size and bytes, and `python3 tools/images.py` rebuilds the set.

Plates below the fold are not fetched at all: `plates.js` promotes a band's images when the
climb is about to reach it, and a hard load or a deep link promotes everything, because
those need the whole scene.

The three clips ship at 2560x1440 and at 1280x720. `films.js` picks before any byte is
requested: a phone, a screen under 900 px, Save-Data, a 2G/3G connection or a device
reporting 2 GB or less gets 720p, and `prefers-reduced-motion` or Save-Data gets the poster
and no video at all.

## The tab icons

One icon per page, all on the same 32 px grid and the same palette: the fairy with the
sunflower on home, a pickaxe on Work, a flag on Experience, the girl beside the sunflower
on Showcase, the sunflower face on Contact. Each is declared at 32 px with the 48 as the
doubled size, plus the svg, the ico and the apple touch icon.

The two drawn marks in `assets/marks/` are in-page marks and are never tab icons: the
sunflower face sits in the footer, and the girl beside the sunflower is held for the
contact page sign-off.

## Accessibility

What is in place: one `h1` per page with a sane heading order, landmarks, a skip link past
the scene to the content, a visible focus ring on everything focusable, no keyboard trap,
a polite live region that announces the terrain band and the altitude, a live region for
the game's result and slips, decorative canvas and video hidden from the reader, and a
keyboard door onto the pond (a **Send a ripple** button) so no interaction is drag-only.
Recruiter mode is the answer for a screen reader user who wants the facts without the
scene: it is a plain semantic document, reachable by keyboard and readable start to finish.

What is not claimed: WCAG conformance. Automated checks (axe-core 4.10.2 over every page
and state) report no violations, which is a floor, not a certificate. Text over photography
is the known soft spot: the scrims are tuned by eye and measured per pair, and some mono
labels sit on moving video where a strict contrast measurement is not meaningful.

## Cross-engine notes

Chromium and Firefox are exercised by the test harness on every page and state. WebKit
needs system libraries this build machine does not have, so the WebKit pass is unverified
here and should be run on a Mac or an iPhone before it is called done. Everything the site
does has a floor under it: no view transition means an ordinary page load that still lands
on the right section, no AVIF means WebP, no canvas means readable content with a working
altimeter, no animation means the page as it stands.

---

## The visitor counter

`api/visit.js` counts unique visitors once per IP per day and never stores an address: only
`SHA-256(ip + salt)`, with the salt in the environment. It fails closed: any error, a
missing Redis configuration, a non-GET request, a cross-site `sec-fetch-site` or an empty
address returns `204` with no body, and the page shows nothing rather than a zero.

```text
SET visits:throttle:<hash> 1 NX EX 30   ->  "OK" the first time, nil inside the window
SADD visits:day:<yyyy-mm-dd> <hash>     ->  1 the first time that IP is seen today
EXPIRE visits:day:<yyyy-mm-dd> 2592000
INCR visits:total
GET visits:total
```

`node tools/check-visit.mjs` runs both call paths against a fake Redis and prints the
commands each one issues.

## SEO and security files

| file | what it does |
|---|---|
| `vercel.json` | clean URLs, the rewrites that map `/` and the four slugs onto `pages/`, and the security headers: CSP, HSTS with preload, nosniff, frame deny, referrer policy, permissions policy, cross-origin opener policy |
| `meta/robots.txt` | allows everything except `/api/`, and points at the sitemap. Served at `/robots.txt` by a rewrite |
| `meta/sitemap.xml` | the six public pages, with their canonicals. Served at `/sitemap.xml` by a rewrite |
| `meta/llms.txt` | a short plain-language index of the site for language models. Served at `/llms.txt` by a rewrite |
| `meta/CREDITS.md` | the image credits. Served at `/CREDITS.md` by a rewrite |
| `404.html` | the not-found page, built like any other, `noindex`, local assets only. It stays at the root because Vercel serves a root `404.html` for unmatched paths; a rewrite cannot carry a 404 status |

The CSP is strict: `script-src 'self'`, no inline scripts, no third-party anything. Every
script and font is served from this origin, and `style-src` allows `'unsafe-inline'` only
for the two inline style attributes the pages carry.

---

## Design direction

- **Palette.** Ink ground `#06090b`, snow text `#f7f2ee`, ember `#e9a15a` for links and
  labels, ice `#9dc3d8` for the italic display words.
- **Type.** Instrument Serif for display with the second word in italic, Space Grotesk for
  body, JetBrains Mono for labels at 0.76rem with 0.18em tracking in uppercase.
- **Geometry.** Hairline borders, square corners with a 14px radius on figures, 100px on
  pills. Gutter `clamp(20px, 5vw, 84px)`, content capped at 1280px.
- **Motion.** One easing curve, `cubic-bezier(.22,.61,.36,1)`, and nothing that moves
  without a reason. Everything transform and opacity, everything off under
  `prefers-reduced-motion`.
