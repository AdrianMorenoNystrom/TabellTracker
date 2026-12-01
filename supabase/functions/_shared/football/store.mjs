export function databaseStore(client) {
  const rpc = async (name, args) => {
    const r = await client.rpc(name, args);
    if (r.error) throw new Error('cache_unavailable');
    return r.data;
  };
  return {
    read: async (key) => {
      const r = await client
        .from('football_analysis_cache')
        .select('payload,expires_at')
        .eq('cache_key', key)
        .maybeSingle();
      if (r.error) throw new Error('cache_unavailable');
      return r.data && Date.parse(r.data.expires_at) > Date.now() ? r.data.payload : null;
    },
    remember: async (key, payload, ttl) => {
      const r = await client
        .from('football_analysis_cache')
        .upsert({
          cache_key: key,
          payload,
          expires_at: new Date(Date.now() + ttl * 1000).toISOString(),
        });
      if (r.error) throw new Error('cache_unavailable');
    },
    claim: (key) => rpc('football_cache_claim', { p_key: key }),
    put: (key, payload, ttl, token) =>
      rpc('football_cache_finish', { p_key: key, p_token: token, p_payload: payload, p_ttl: ttl }),
    release: (key, token) =>
      rpc('football_cache_finish', { p_key: key, p_token: token, p_payload: null, p_ttl: 30 }),
    block: (ms) =>
      rpc('football_api_observe', { p_remaining: null, p_retry_seconds: Math.ceil(ms / 1000) }),
    observe: (remaining) =>
      rpc('football_api_observe', {
        p_remaining: remaining === null ? null : Number(remaining),
        p_retry_seconds: 0,
      }),
  };
}
