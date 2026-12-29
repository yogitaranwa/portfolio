#!/usr/bin/env node
/**
 * Build the static site.
 *
 *   node tools/build.mjs           write pages/*.html, 404.html and the two CSS bundles
 *   node tools/build.mjs --check   write nothing; exit 1 if the committed output is stale
 *
 * Plain Node, no dependencies, no framework. The output is ordinary static files, so
 * Vercel serves the repository as-is and there is no build step on the host.
 *
 * Layout:   src/layout/base.html plus the head, nav and footer partials.
 * Pages:    src/pages/*.html. Each file starts with a <!--meta {json} --> header and
 *           then holds only that page's body, with no head, nav or footer of its own.
 * Styles:   src/css/*.css (shared) and src/css/pages/*.css (inner pages) are concatenated
 *           in the order listed in CSS below into the two files the pages link.
 */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://yogitakumari.vercel.app';
const CHECK = process.argv.includes('--check');

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/* ── styles ──────────────────────────────────────────────────────────────
   Order is cascade order: a later part is allowed to override an earlier one,
   which is how the palette pass and the readability pass work. Add a part at
   the end unless it is a new foundation. */
const CSS = [
  ['src/css/styles.css', [
    'tokens.css', 'base.css', 'layout.css', 'home.css', 'responsive.css',
    'chrome.css', 'arcade.css', 'arcade-games.css', 'motion.css', 'inner.css', 'senses.css',
    'toys.css', 'ui.css', 'scene.css', 'cinema.css', 'book.css', 'cv.css', 'theme-light.css',
  ]],
  ['src/css/pages.css', [
    'pages/shell.css', 'pages/cards.css', 'pages/carousel.css',
    'pages/phone-nav.css', 'pages/layout-fixes.css', 'theme-light.css',
  ]],
];

/* ── structured data ───────────────────────────────────────────────────── */
const PERSON = {
  '@type': 'Person',
  '@id': `${SITE}/#person`,
  name: 'Yogita Kumari',
  url: `${SITE}/`,
  image: `${SITE}/assets/img/portrait.webp`,
  jobTitle: 'Design Engineer',
  email: 'mailto:yogita2004ranwa@gmail.com',
  description: 'Design engineer working across machine learning, full-stack development and product design. B.Tech Computer Science, IIIT Senapati, Manipur.',
  alumniOf: {
    '@type': 'CollegeOrUniversity',
    name: 'Indian Institute of Information Technology Senapati, Manipur',
  },
  worksFor: [
    { '@type': 'Organization', name: 'Seagate Technology' },
    { '@type': 'Organization', name: 'MagicHour AI' },
  ],
  knowsAbout: [
    'Machine learning',
    'Computer vision',
    'Full-stack development',
    'Product design',
    'React',
    'Python',
    'PyTorch',
  ],
  sameAs: [
    'https://www.linkedin.com/in/yogita-kumari7',
    'https://github.com/yogitaranwa',
    'https://codeforces.com/profile/Yogitakumari',
    'https://www.figma.com/@yogitakumari',
    'https://www.instagram.com/my_graphites_grit',
    'https://unstop.com/u/yogitkum61631',
  ],
};

const websiteNode = () => ({
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  url: `${SITE}/`,
  name: 'Yogita Kumari',
  description: 'Portfolio of Yogita Kumari: projects, experience, design boards and fifteen arcade cabinets.',
  publisher: { '@id': `${SITE}/#person` },
  inLanguage: 'en',
});

const webPageNode = (page) => ({
  '@type': 'WebPage',
  '@id': `${page.canonical}#webpage`,
  url: page.canonical,
  name: `Yogita Kumari — ${page.crumb}`,
  isPartOf: { '@id': `${SITE}/#website` },
  about: { '@id': `${SITE}/#person` },
  inLanguage: 'en',
});

const breadcrumbNode = (page) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: page.crumb, item: page.canonical },
  ],
});

function structuredData(page) {
  const graph = { site: [PERSON, websiteNode()], page: [PERSON, webPageNode(page), breadcrumbNode(page)] }[page.schema];
  if (!graph) return '';
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2);
  return `<script type="application/ld+json">\n${json}\n</script>\n`;
}

/* ── head pieces the data decides ──────────────────────────────────────── */
const preloadTags = (list = []) =>
  !list.length
    ? ''
    : list
    .map((p) =>
      p.as === 'font'
        ? `<link rel="preload" href="${p.href}" as="font" type="${p.type}"${p.crossorigin ? ' crossorigin' : ''} />`
        : `<link rel="preload" href="${p.href}" as="${p.as}" />`,
    )
    .join('\n') + '\n';

/* One icon per page, all on the same 32 px grid. The 32 is what a tab actually
   asks for, the 48 is the doubled size, the svg covers everything above that,
   and the ico carries 16, 32 and 48 for the places that want a single file. */
const iconTags = (name) => [
  `  <link rel="icon" href="/icons/${name}.ico" sizes="16x16 32x32 48x48" />`,
  `  <link rel="icon" type="image/svg+xml" href="/icons/${name}.svg" />`,
  `  <link rel="icon" type="image/png" sizes="32x32" href="/icons/${name}-32.png" />`,
  `  <link rel="icon" type="image/png" sizes="48x48" href="/icons/${name}-48.png" />`,
  `  <link rel="apple-touch-icon" sizes="180x180" href="/icons/${name}-180.png" />`,
].join('\n');

/* dev.js is always first: it decides whether the local-only switches are on. */
const scriptTags = (list = []) =>
  ['dev', 'cursor-layer', ...list].map((s) => `<script src="/src/js/${s}.js"></script>`).join('\n');

/* ── template: {{value}}, {{> partial}}, {{#if key}}…{{/if}} ───────────── */
function render(template, values, partials, name) {
  const withPartials = template.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, p) => {
    if (!(p in partials)) throw new Error(`${name}: missing partial "${p}"`);
    return render(partials[p], values, partials, p);
  });
  const withBlocks = withPartials.replace(/\{\{#if\s+(\w+)\s*\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, key, body) =>
    values[key] ? body : '',
  );
  return withBlocks.replace(/\{\{([\w]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`${name}: no value for {{${key}}}`);
    return String(values[key]);
  });
}

function context(page, body) {
  const ctx = {
    title: page.title,
    description: page.description,
    canonical: page.canonical || '',
    bodyClass: page.bodyClass || 'page',
    ogTitle: page.ogTitle,
    ogDescription: page.ogDescription,
    ogImage: `${SITE}${page.ogImage}`,
    ogAlt: page.ogAlt,
    preloads: preloadTags(page.preloads),
    icons: iconTags(page.icon || 'main'),
    jsonld: structuredData(page),
    scripts: scriptTags(page.scripts),
    content: body,
    nav: page.nav === true,
    cv: page.cv === true,
    footer: page.footer === true,
    noindex: page.noindex === true,
    currentProjects: '',
    currentExperience: '',
    currentShowcase: '',
    currentContact: '',
    currentArcade: '',
  };
  const current = {
    projects: 'currentProjects',
    experience: 'currentExperience',
    showcase: 'currentShowcase',
    contact: 'currentContact',
    arcade: 'currentArcade',
  }[page.slug];
  if (current) ctx[current] = ' aria-current="page"';
  return ctx;
}

/* ── run ───────────────────────────────────────────────────────────────── */
const problems = [];

function emit(rel, content) {
  const target = join(ROOT, rel);
  if (CHECK) {
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (current !== content) problems.push(rel);
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

for (const [bundle, parts] of CSS) {
  const text = parts.map((p) => read(`src/css/${p}`)).join('\n');
  emit(bundle, text);
}

const partials = Object.fromEntries(
  ['base', 'head', 'nav', 'footer', 'cv'].map((p) => [p, read(`src/layout/${p}.html`)]),
);

const pageFiles = readdirSync(join(ROOT, 'src/pages')).filter((f) => f.endsWith('.html')).sort();
const built = [];
for (const file of pageFiles) {
  const source = read(`src/pages/${file}`);
  const header = source.match(/^<!--meta\n([\s\S]*?)\n-->\n/);
  if (!header) throw new Error(`src/pages/${file}: missing <!--meta {json} --> header`);
  const page = JSON.parse(header[1]);
  if (!page.output) throw new Error(`src/pages/${file}: no output path`);
  /* a page body may pull in a partial of its own (the CV sheet is one), so it is
     rendered once before it becomes {{content}} */
  const body = render(source.slice(header[0].length), {}, partials, file);
  const html = render(partials.base, context(page, body), partials, file);
  emit(page.output, html);
  built.push(`${page.output}  <- src/pages/${file}`);
}

if (CHECK) {
  if (problems.length) {
    console.error(`stale output (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`up to date: ${built.length} pages, ${CSS.length} stylesheets`);
} else {
  console.log(built.join('\n'));
  console.log(`${CSS.length} stylesheets rebuilt`);
}
