export class FootballError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
export class FootballProvider {
  constructor({
    key,
    store,
    fetcher = fetch,
    clock = Date.now,
    delay = (ms) => new Promise((r) => setTimeout(r, ms)),
    ttl = 21600,
  }) {
    Object.assign(this, { key, store, fetcher, clock, delay, ttl });
    this.stale = false;
    this.fetchedAt = null;
  }
  async get(path, params = {}, ttl = this.ttl) {
    if (!this.key) throw new FootballError('missing_provider');
    const query = new URLSearchParams(
      Object.entries(params)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, String(v)]),
    );
    const cacheKey = path + (query.size ? '?' + query : '');
    let fallback = null;
    for (let i = 0; i < 8; i++) {
      const claim = await this.store.claim(cacheKey);
      if (claim.cached) {
        this.fetchedAt = claim.cached.at;
        if (claim.cached.error) throw new FootballError(claim.cached.error);
        return claim.cached.data;
      }
      fallback = claim.stale ?? fallback;
      if (claim.state === 'wait') {
        if (claim.waitMs > 8000) return this.fallback(fallback, 'rate_limited');
        await this.delay(Math.max(100, claim.waitMs));
        continue;
      }
      if (claim.state !== 'fetch') return this.fallback(fallback, 'unavailable');
      console.info(
        JSON.stringify({
          source: 'football-data.org',
          event: 'api_request',
          callsToday: claim.callsToday ?? null,
        }),
      );
      try {
        let response;
        try {
          response = await this.fetcher('https://api.football-data.org/v4/' + cacheKey, {
            headers: { 'X-Auth-Token': this.key },
            signal: AbortSignal.timeout(15000),
          });
        } catch {
          throw new FootballError('network_error');
        }
        const remaining = response.headers.get('x-requests-available-minute');
        console.info(
          JSON.stringify({
            source: 'football-data.org',
            event: 'api_quota',
            remainingMinute: remaining === null ? null : Number(remaining),
          }),
        );
        await this.store.observe(remaining);
        if (response.status === 429) {
          const retry =
            Number(response.headers.get('retry-after')) ||
            Number(response.headers.get('x-requestcounter-reset')) ||
            60;
          await this.store.block(Math.max(60, retry) * 1000);
          throw new FootballError('rate_limited');
        }
        if (response.status === 401) throw new FootballError('invalid_key');
        if (response.status === 403) throw new FootballError('not_covered');
        if (!response.ok) throw new FootballError('unavailable');
        let data;
        try {
          data = await response.json();
        } catch {
          throw new FootballError('unavailable');
        }
        if (data.errorCode) throw new FootballError('unavailable');
        const result = { at: new Date(this.clock()).toISOString(), data };
        await this.store.put(cacheKey, result, ttl, claim.token);
        this.fetchedAt = result.at;
        if (remaining === '0') await this.store.block(60000);
        return data;
      } catch (error) {
        const code = error instanceof FootballError ? error.code : 'unavailable';
        if (['not_covered', 'invalid_key'].includes(code))
          await this.store.put(
            cacheKey,
            { error: code, at: new Date(this.clock()).toISOString() },
            code === 'invalid_key' ? 60 : 3600,
            claim.token,
          );
        else await this.store.release(cacheKey, claim.token);
        return this.fallback(fallback, code);
      }
    }
    return this.fallback(fallback, 'rate_limited');
  }
  fallback(cached, code) {
    if (cached?.data) {
      this.stale = true;
      this.fetchedAt = cached.at;
      return cached.data;
    }
    throw new FootballError(code);
  }
}
