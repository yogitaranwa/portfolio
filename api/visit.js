// Unique visitors by IP, counted once per day per IP and at most once per 30 s.
// The raw address is never stored: only SHA-256(ip + salt), and the salt lives in the
// environment. Fails closed and silently: any error returns 204 with no body, and the
// page shows nothing rather than a zero or an error.

const crypto = require('node:crypto');

// Vercel's Upstash integration injects KV_REST_API_*; a manual Upstash setup injects
// UPSTASH_REDIS_REST_*. Accept either, KV first, so the counter works on both routes.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
// never hash an IP with an empty salt: derive one from the token if VISIT_SALT is unset
const SALT = process.env.VISIT_SALT || (TOKEN ? 'salt:' + TOKEN.slice(0, 16) : '');

async function redis(command) {
  const r = await fetch(`${URL_}/${command.map(encodeURIComponent).join('/')}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const j = await r.json();
  return j.result;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // Count only real page loads from the site itself: no cross-site calls, no writes.
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.status(405).end(); return; }
  const site = String(req.headers['sec-fetch-site'] || '');
  if (site && site !== 'same-origin' && site !== 'none') { res.status(204).end(); return; }
  if (!URL_ || !TOKEN) { res.status(204).end(); return; }
  try {
    const fwd = req.headers['x-forwarded-for'] || '';
    const ip = String(fwd).split(',')[0].trim() || req.socket?.remoteAddress || '';
    if (!ip) { res.status(204).end(); return; }
    const day = new Date().toISOString().slice(0, 10);
    const hash = crypto.createHash('sha256').update(ip + SALT).digest('hex').slice(0, 32);

    // Throttle: SET NX only succeeds when no key is live for this hash, so the first
    // call in a 30 s window goes on to count and any repeat gets a bare 204 without
    // reading or writing the counter.
    const gate = await redis(['SET', `visits:throttle:${hash}`, '1', 'NX', 'EX', '30']);
    if (gate !== 'OK') { res.status(204).end(); return; }

    // SADD returns 1 the first time this IP is seen today, 0 afterwards
    const first = await redis(['SADD', `visits:day:${day}`, hash]);
    await redis(['EXPIRE', `visits:day:${day}`, '2592000']); // 30 days
    if (first === 1) await redis(['INCR', 'visits:total']);

    const total = await redis(['GET', 'visits:total']);
    res.setHeader('Content-Type', 'application/json');
    res.status(200).json({ total: Number(total || 0) });
  } catch {
    res.status(204).end();
  }
};
