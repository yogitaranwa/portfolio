#!/usr/bin/env node
/**
 * Print the CV sheet to a PDF.
 *
 *   node tools/cv-pdf.mjs
 *
 * The sheet's markup lives once, in src/layout/cv.html: it is what R opens over
 * the scene. A page layout is a different job from a sheet on paper, so this tool
 * wraps that same markup in a small print-only stylesheet of its own rather than
 * borrowing the site's cascade, serves the repository, prints with a local Chrome
 * over the DevTools protocol, and writes assets/cv/Yogita-Kumari-CV.pdf. That PDF
 * is what the recruiter-mode button downloads. Chrome is the only requirement and
 * it is not needed to deploy: the PDF is committed.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets/cv/Yogita-Kumari-CV.pdf');

const CSS = `
@font-face{font-family:'Space Grotesk';src:url('/assets/fonts/SpaceGrotesk-300_700-normal.woff2') format('woff2');font-weight:300 700}
@font-face{font-family:'JetBrains Mono';src:url('/assets/fonts/JetBrainsMono-300_700-normal.woff2') format('woff2');font-weight:300 700}
@font-face{font-family:'Instrument Serif';src:url('/assets/fonts/InstrumentSerif-400-normal.woff2') format('woff2');font-weight:400}
@page{size:A4;margin:13mm 13mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:#111}
body{font:7.6pt/1.3 'Space Grotesk',system-ui,Helvetica,sans-serif;-webkit-print-color-adjust:exact}
.cv{display:block;max-width:none}
.cv__head{display:flex;justify-content:space-between;align-items:flex-start;gap:10mm;border-bottom:.6pt solid #bbb;padding-bottom:2.5mm}
.cv__name{font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:19pt;line-height:1;margin:0 0 1.5mm;letter-spacing:-.01em}
.cv__role{margin:0;font-size:8.4pt;color:#333}
.cv__contact{list-style:none;margin:0;padding:0;text-align:right;font-size:7.2pt;line-height:1.45;color:#222}
.cv__contact a{color:#111;text-decoration:none}
.cv__summary{margin:2.5mm 0 0;font-size:7.6pt;line-height:1.35;max-width:none}
.cv__sec{margin-top:3mm}
.cv__sec h2{font-family:'JetBrains Mono',monospace;font-size:6.2pt;letter-spacing:.18em;text-transform:uppercase;
  font-weight:500;color:#666;margin:0 0 1.4mm;padding-bottom:.8mm;border-bottom:.5pt solid #ddd}
.cv__list{list-style:none;margin:0;padding:0}
.cv__list li{margin:0 0 1.5mm;font-size:7.5pt;line-height:1.3;break-inside:avoid}
.cv__list--tight li{margin-bottom:1mm;font-size:7.3pt}
.cv__list b{font-weight:600}
.cv__when{font-family:'JetBrains Mono',monospace;font-size:6.2pt;letter-spacing:.04em;text-transform:uppercase;
  color:#666;margin-right:1.6mm;white-space:nowrap}
.cv__note{display:block;color:#2c3136;font-size:7.2pt;line-height:1.3;margin-top:.3mm}
.cv__sec--split{display:flex;gap:8mm}
.cv__sec--split>div{flex:1 1 0}
.cv__skills{margin:0;font-size:7.2pt;line-height:1.45;color:#23282c}
.cv__skills b{font-weight:600;color:#111}
.cv__foot{display:flex;justify-content:space-between;gap:6mm;margin-top:3mm;padding-top:1.6mm;
  border-top:.6pt solid #bbb;font-size:6.8pt;color:#444}
.cv__foot a{color:#111}
.cv__actions,.cv__dl,.cv__print,.cv__close{display:none}
a{color:#111;text-decoration:none}
`;

const TYPES = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.avif': 'image/avif',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon',
};

const article = readFileSync(join(ROOT, 'src/layout/cv.html'), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\shidden\b/, '');

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>Yogita Kumari — CV</title><style>${CSS}</style></head><body>${article}</body></html>`;

const server = createServer((req, res) => {
  if (req.url === '/__cv') { res.setHeader('content-type', 'text/html'); return res.end(page); }
  const path = decodeURIComponent(req.url.split('?')[0]);
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file)) { res.statusCode = 404; return res.end('no'); }
  res.setHeader('content-type', TYPES[extname(file)] || 'application/octet-stream');
  res.end(readFileSync(file));
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function print(port) {
  const dir = mkdtempSync('/tmp/cvpdf-');
  const chrome = spawn('google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run',
    '--remote-debugging-port=9444', `--user-data-dir=${dir}`, 'about:blank',
  ], { stdio: 'ignore', detached: true });

  let wsUrl = null;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    await sleep(150);
    try {
      const list = await (await fetch('http://127.0.0.1:9444/json/list')).json();
      const p = list.find((t) => t.type === 'page');
      if (p) wsUrl = p.webSocketDebuggerUrl;
    } catch {}
  }
  if (!wsUrl) throw new Error('chrome did not start');

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mid = ++id;
    pending.set(mid, { res, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
    setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error('timeout ' + method)); } }, 45000);
  });

  try {
    await send('Page.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/__cv` });
    await sleep(1800);
    const { data } = await send('Page.printToPDF', {
      printBackground: true, preferCSSPageSize: true,
      marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0,
    });
    mkdirSync(dirname(OUT), { recursive: true });
    writeFileSync(OUT, Buffer.from(data, 'base64'));
    return readFileSync(OUT);
  } finally {
    try { ws.close(); } catch {}
    try { process.kill(-chrome.pid, 'SIGKILL'); } catch {}
    try { chrome.kill('SIGKILL'); } catch {}
  }
}

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  try {
    const bytes = await print(port);
    const pages = (bytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    console.log(`wrote ${OUT} (${(bytes.length / 1024).toFixed(0)} KB, ${pages} page${pages === 1 ? '' : 's'})`);
  } catch (err) {
    console.error('could not print the CV:', err.message);
    process.exitCode = 1;
  } finally {
    server.close();
    setTimeout(() => process.exit(process.exitCode || 0), 200);
  }
});
