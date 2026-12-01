import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, rmdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { handleAnalysis } from '../../supabase/functions/_shared/football/handler.mjs';

export function serverEnv(root, name) {
  if (process.env[name]) return process.env[name];
  for (const file of ['supabase/functions/.env', '.env', '.env.local']) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const line = readFileSync(path, 'utf8').match(
      new RegExp('^\\s*(?:export\\s+)?' + name + '\\s*=\\s*(.*?)\\s*$', 'm'),
    );
    if (line) return line[1].replace(/^(['"])(.*)\1$/, '$2');
  }
}
export function fileStore(directory, { clock = Date.now } = {}) {
  mkdirSync(directory, { recursive: true });
  const file = resolve(directory, 'cache.json'),
    lock = resolve(directory, 'cache.lock');
  async function change(operation) {
    const started = Date.now();
    for (;;) {
      try {
        mkdirSync(lock);
        break;
      } catch (e) {
        if (e.code !== 'EEXIST' || Date.now() - started > 5000)
          throw new Error('cache_unavailable');
        await new Promise((r) => setTimeout(r, 25));
      }
    }
    try {
      const state = existsSync(file)
        ? JSON.parse(readFileSync(file, 'utf8'))
        : { entries: {}, nextAt: 0, blockedUntil: 0, inflightUntil: 0, day: '', calls: 0 };
      const value = operation(state);
      writeFileSync(file + '.tmp', JSON.stringify(state));
      renameSync(file + '.tmp', file);
      return value;
    } finally {
      rmdirSync(lock);
    }
  }
  return {
    read: (key) =>
      change((s) => (s.entries[key]?.expires > clock() ? s.entries[key].payload : null)),
    remember: (key, payload, ttl) =>
      change((s) => {
        s.entries[key] = { payload, expires: clock() + ttl * 1000 };
      }),
    seed: (key, payload, ttl) =>
      change((s) => {
        if (!s.entries[key] || Date.parse(s.entries[key].payload?.at) < Date.parse(payload.at))
          s.entries[key] = { payload, expires: Date.parse(payload.at) + ttl * 1000 };
      }),
    claim: (key) =>
      change((s) => {
        const now = clock(),
          c = s.entries[key] ?? {};
        if (c.expires > now && c.payload) return { cached: c.payload };
        const stale = Date.parse(c.payload?.at) > now - 7 * 86400000 ? c.payload : null;
        const wait = Math.max(s.nextAt, s.blockedUntil, s.inflightUntil, c.leasedUntil ?? 0) - now;
        if (wait > 0)
          return {
            state: 'wait',
            waitMs: s.inflightUntil > now && s.blockedUntil <= now ? Math.min(wait, 500) : wait,
            stale,
          };
        const day = new Date(now).toISOString().slice(0, 10);
        s.calls = s.day === day ? s.calls + 1 : 1;
        s.day = day;
        s.nextAt = now + 7000;
        s.inflightUntil = now + 20000;
        s.inflightToken = randomUUID();
        s.entries[key] = { ...c, token: s.inflightToken, leasedUntil: s.inflightUntil };
        return { state: 'fetch', token: s.inflightToken, stale, callsToday: s.calls };
      }),
    put: (key, payload, ttl, token) =>
      change((s) => {
        const c = s.entries[key];
        if (c?.token === token)
          s.entries[key] = {
            payload,
            expires: clock() + Math.max(30, Math.min(ttl, 2592000)) * 1000,
          };
        if (s.inflightToken === token) {
          s.inflightUntil = 0;
          s.inflightToken = null;
        }
      }),
    release: (key, token) =>
      change((s) => {
        const c = s.entries[key];
        if (c?.token === token) {
          c.leasedUntil = 0;
          c.token = null;
        }
        if (s.inflightToken === token) {
          s.inflightUntil = 0;
          s.inflightToken = null;
        }
      }),
    block: (ms) =>
      change((s) => {
        s.blockedUntil = Math.max(s.blockedUntil, clock() + ms);
      }),
    observe: (remaining) =>
      change((s) => {
        s.remainingMinute = remaining === null ? null : Number(remaining);
      }),
  };
}
export function footballDevelopmentServer({ url, anonKey }) {
  return {
    name: 'football-analysis-server',
    apply: 'serve',
    configureServer(server) {
      url = server.config.env.VITE_SUPABASE_URL || url;
      anonKey = server.config.env.VITE_SUPABASE_ANON_KEY || anonKey;
      const root = resolve(server.config.root, '..');
      const store = fileStore(resolve(root, 'react-app/test-results/football-server-cache'));
      server.middlewares.use('/api/match-analysis', async (req, res) => {
        try {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 1000) {
              res.statusCode = 413;
              res.end();
              return;
            }
            chunks.push(chunk);
          }
          const request = new Request('http://localhost/api/match-analysis', {
            method: req.method,
            headers: req.headers,
            body: ['GET', 'HEAD'].includes(req.method)
              ? undefined
              : Buffer.concat(chunks).toString('utf8'),
          });
          const response = await handleAnalysis(request, {
            createClient,
            url,
            anonKey,
            key: serverEnv(root, 'FOOTBALL_DATA_API_KEY'),
            store,
            ttl: Math.max(
              60,
              Math.min(Number(serverEnv(root, 'FOOTBALL_CACHE_TTL_SECONDS')) || 21600, 86400),
            ),
          });
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(await response.text());
        } catch {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ state: 'unavailable', source: 'football-data.org' }));
        }
      });
    },
  };
}
