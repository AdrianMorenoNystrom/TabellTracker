import { FootballProvider } from './provider.mjs';
import { analyseMatch } from './analysis.mjs';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'private, no-store',
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
export async function handleAnalysis(
  request,
  { createClient, url, anonKey, key, store, ttl = 21600 },
) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'Använd POST' }, 405);
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Aktivt medlemskap krävs' }, 401);
  if (!url || !anonKey) return json({ state: 'unavailable', source: 'football-data.org' }, 503);
  try {
    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const user = await client.auth.getUser(token);
    if (user.error || !user.data?.user) return json({ error: 'Inloggningen har gått ut' }, 401);
    const member = await client.rpc('live_identity');
    if (member.error || !member.data) return json({ error: 'Aktivt medlemskap krävs' }, 403);
    const text = await request.text();
    if (text.length > 1000) return json({ error: 'Ogiltig match' }, 400);
    let input;
    try {
      input = JSON.parse(text);
    } catch {
      return json({ error: 'Ogiltig match' }, 400);
    }
    if (
      !Number.isSafeInteger(input.draw) ||
      input.draw <= 0 ||
      !Number.isInteger(input.event) ||
      input.event < 1 ||
      input.event > 13 ||
      typeof input.detail !== 'boolean'
    )
      return json({ error: 'Ogiltig match' }, 400);
    const event = await client
      .from('live_events')
      .select('match_id,home_team,away_team,kickoff,league')
      .eq('draw_number', input.draw)
      .eq('event_number', input.event)
      .maybeSingle();
    if (event.error || !event.data)
      return json({ state: 'unmatched', source: 'football-data.org' }, 404);
    if (event.data.match_id.startsWith('dev-test-'))
      return json({ state: 'unmatched', source: 'football-data.org' });
    if (!key)
      return json({
        state: 'missing_provider',
        source: 'football-data.org',
        fetchedAt: null,
        stale: false,
      });
    const identity = JSON.stringify([
      input.draw,
      input.event,
      event.data,
      !!input.detail,
      Date.parse(event.data.kickoff) < Date.now(),
    ]);
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity))),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
    const resultKey = `analysis-v1:${hash}`;
    const saved = store.read ? await store.read(resultKey) : null;
    if (saved) return json(saved);
    const result = await analyseMatch(event.data, new FootballProvider({ key, store, ttl }), {
      detail: input.detail,
    });
    const response = { ...result, sourceMatchId: event.data.match_id };
    if (
      store.remember &&
      ['matched', 'unmatched', 'ambiguous', 'not_covered', 'kickoff_mismatch'].includes(
        result.state,
      )
    )
      await store.remember(resultKey, response, Math.min(600, ttl));
    return json(response);
  } catch {
    return json({
      state: 'unavailable',
      source: 'football-data.org',
      fetchedAt: null,
      stale: false,
    });
  }
}
