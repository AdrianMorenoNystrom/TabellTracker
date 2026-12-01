import type { LiveEvent } from '../../../src/app/interfaces/live';
export const SIGNS = ['1', 'X', '2'] as const;
export function decimal(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\s*\d+(?:[.,]\d+)?\s*$/.test(value)) return null;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
export function normalizedOdds(values: unknown): number[] | null {
  if (!Array.isArray(values) || values.length !== 3) return null;
  const odds = values.map(decimal);
  if (odds.some((n) => n === null || n <= 1 || n > 10000)) return null;
  const raw = odds.map((n) => 1 / n!),
    sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((n) => n / sum);
}
export function market(event: LiveEvent, now = Date.now()) {
  const at = Date.parse(event.odds_retrieved_at ?? ''),
    kickoff = Date.parse(event.kickoff ?? '');
  const issue = !Number.isFinite(at)
    ? 'missing_time'
    : at > now + 5 * 60000
      ? 'future_time'
      : Number.isFinite(kickoff) && at >= kickoff
        ? 'after_kickoff'
        : null;
  const probabilities = issue ? null : normalizedOdds(event.odds);
  const crowd =
    Array.isArray(event.crowd) &&
    event.crowd.length === 3 &&
    event.crowd.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) &&
    Math.abs(event.crowd.reduce((a, b) => a + b, 0) - 1) < 0.02
      ? event.crowd
      : null;
  return {
    probabilities,
    crowd,
    issue,
    at: Number.isFinite(at) ? at : null,
    stale: Number.isFinite(at) && now - at > 6 * 3600000,
    differences: probabilities && crowd ? probabilities.map((p, i) => (p - crowd[i]) * 100) : null,
  };
}
