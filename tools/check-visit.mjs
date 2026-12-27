#!/usr/bin/env node
/**
 * Exercise api/visit.js with no network and no Upstash account: a fake Redis REST
 * endpoint sits behind global fetch, records every command, and the handler is called
 * twice from the same IP.
 *
 *   node tools/check-visit.mjs
 *
 * Expected: the first call issues SET NX, counts, and answers 200 with the total. The
 * second call inside the same 30 s window stops at SET NX, answers 204 with no body,
 * and never reaches SADD, INCR or GET.
 */

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

process.env.KV_REST_API_URL = 'https://fake-redis.local';
process.env.KV_REST_API_TOKEN = 'test-token';
process.env.VISIT_SALT = 'test-salt';

const store = new Map();
const log = [];

globalThis.fetch = async (url, init) => {
  if (init?.headers?.Authorization !== 'Bearer test-token') throw new Error('bad auth');
  const parts = String(url).replace('https://fake-redis.local/', '').split('/').map(decodeURIComponent);
  const [cmd, ...args] = parts;
  log.push([cmd.toUpperCase(), ...args].join(' '));
  const upper = cmd.toUpperCase();
  let result = null;
  if (upper === 'SET') {
    const [key, value, nx, ex, ttl] = args;
    const exists = store.has(key);
    if (nx === 'NX' && exists) result = null;
    else {
      store.set(key, { value, ttl: ex === 'EX' ? Number(ttl) : null });
      result = 'OK';
    }
  } else if (upper === 'SADD') {
    const [key, member] = args;
    const set = store.get(key)?.value instanceof Set ? store.get(key).value : new Set();
    const before = set.size;
    set.add(member);
    store.set(key, { value: set, ttl: null });
    result = set.size > before ? 1 : 0;
  } else if (upper === 'EXPIRE') {
    result = 1;
  } else if (upper === 'INCR') {
    const [key] = args;
    const next = Number(store.get(key)?.value || 0) + 1;
    store.set(key, { value: String(next), ttl: null });
    result = next;
  } else if (upper === 'GET') {
    const [key] = args;
    result = store.get(key)?.value ?? null;
  } else {
    throw new Error('unexpected command ' + cmd);
  }
  return { ok: true, json: async () => ({ result }) };
};

const handler = require('../api/visit.js');

function call() {
  const res = {
    headers: {},
    code: null,
    body: null,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(c) {
      this.code = c;
      return {
        end: () => {},
        json: (b) => {
          this.body = b;
        },
      };
    },
  };
  return handler(
    {
      method: 'GET',
      headers: { 'sec-fetch-site': 'same-origin', 'x-forwarded-for': '203.0.113.7' },
      socket: {},
    },
    res,
  ).then(() => res);
}

const first = await call();
const firstLog = log.splice(0);
const second = await call();
const secondLog = log.splice(0);

const show = (label, res, cmds) => {
  console.log(`${label}`);
  console.log(`  status ${res.code}${res.body ? ' ' + JSON.stringify(res.body) : ' (no body)'}`);
  console.log(`  redis: ${cmds.join('  |  ')}`);
};

show('call 1, no throttle key yet', first, firstLog);
show('call 2, 20 s later, same IP', second, secondLog);

const problems = [];
if (first.code !== 200 || first.body?.total !== 1) problems.push('first call did not count');
if (!firstLog.some((c) => c.startsWith('INCR'))) problems.push('first call did not INCR');
if (second.code !== 204 || second.body !== null) problems.push('second call was not a bare 204');
if (secondLog.length !== 1 || !secondLog[0].startsWith('SET visits:throttle:')) {
  problems.push('second call reached the counter');
}
if (store.get('visits:total')?.value !== '1') problems.push('counter moved on the throttled call');

if (problems.length) {
  console.error('\nFAILED: ' + problems.join('; '));
  process.exit(1);
}
console.log('\nok: one count, one throttle hit, counter still at 1');
