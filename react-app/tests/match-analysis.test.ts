import { describe, it, expect } from 'vitest';
import { normalizedOdds, market } from '../src/match-analysis/math';
import {
  identifyMatch,
  teamSummary,
  scoreOf,
  type FootballMatch,
} from '../../supabase/functions/_shared/football/domain';
import type { LiveEvent } from '../../src/app/interfaces/live';
const now = Date.parse('2026-12-01T12:00:00Z');
const event = (number = 1): LiveEvent => ({
  event_number: number,
  match_id: `ss-${number}`,
  home_team: 'Man United',
  away_team: 'Wolverhampton',
  kickoff: '2026-12-05T15:00:00Z',
  league: 'Premier League',
  player_id: 1,
  cancelled: false,
  odds: [2, 4, 4],
  crowd: [0.6, 0.2, 0.2],
  odds_retrieved_at: '2026-12-01T10:00:00Z',
  crowd_retrieved_at: '2026-12-01T10:00:00Z',
});
function fixture(id = 1, date = '2026-12-05T15:00:00Z'): FootballMatch {
  return {
    id,
    utcDate: date,
    status: 'TIMED',
    competition: { id: 2021, code: 'PL', name: 'Premier League', type: 'LEAGUE' },
    homeTeam: { id: 66, name: 'Manchester United FC' },
    awayTeam: { id: 76, name: 'Wolverhampton Wanderers FC' },
    score: { duration: 'REGULAR', fullTime: { home: null, away: null } },
  };
}
describe('market analysis', () => {
  it('normalizes comma decimals before rounding and computes percentage-point differences', () => {
    const p = normalizedOdds(['2,00', '4.0', '4'])!;
    expect(p).toEqual([0.5, 0.25, 0.25]);
    expect(p.reduce((a, b) => a + b, 0)).toBe(1);
    expect(market(event(), now).differences![0]).toBeCloseTo(-10);
  });
  it.each([
    [1, 2, 3],
    [0, 2, 3],
    ['bad', 2, 3],
    [null, 2, 3],
    [2, 3],
    [-1, 2, 3],
    [Infinity, 2, 3],
  ])('rejects invalid odds %j', (...odds) => expect(normalizedOdds(odds)).toBeNull());
  it('retains crowd without odds and validates timing', () => {
    const e = event();
    e.odds = null;
    expect(market(e, now)).toMatchObject({ probabilities: null, crowd: [0.6, 0.2, 0.2] });
    e.odds = [2, 4, 4];
    e.odds_retrieved_at = null;
    expect(market(e, now).probabilities).toBeNull();
    e.odds_retrieved_at = '2026-12-06T12:00:00Z';
    expect(market(e, now + 10 * 86400000).issue).toBe('after_kickoff');
  });
});
describe('external identity and historical statistics', () => {
  it('matches verified aliases, competition and equivalent timezone instants', () => {
    const e = event();
    e.kickoff = '2026-12-05T16:00:00+01:00';
    expect(identifyMatch(e, [fixture()], 2021).state).toBe('matched');
  });
  it('rejects wrong competition, similar clubs, swapped teams, unknown kickoff and moved kickoff', () => {
    const f = fixture();
    f.homeTeam.name = 'Manchester City FC';
    expect(identifyMatch(event(), [f], 2021).state).toBe('unmatched');
    expect(identifyMatch(event(), [fixture()], 2016).state).toBe('unmatched');
    const swapped = fixture();
    [swapped.homeTeam, swapped.awayTeam] = [swapped.awayTeam, swapped.homeTeam];
    expect(identifyMatch(event(), [swapped], 2021).state).toBe('unmatched');
    expect(identifyMatch({ ...event(), kickoff: null }, [fixture()], 2021).state).toBe(
      'missing_kickoff',
    );
    expect(identifyMatch(event(), [fixture(1, '2026-12-05T17:00:00Z')], 2021).state).toBe(
      'kickoff_mismatch',
    );
    expect(identifyMatch(event(), [fixture(1), fixture(2)], 2021).state).toBe('ambiguous');
  });
  it('uses only completed previous results, actual samples, split venues and separate schedules', () => {
    const games = Array.from({ length: 7 }, (_, i) => ({
      ...fixture(i + 1, `2026-11-${String(i + 10).padStart(2, '0')}T15:00:00Z`),
      status: 'FINISHED',
      score: { duration: 'REGULAR', fullTime: { home: 2, away: 1 } },
    }));
    const future = {
      ...fixture(88, '2026-12-06T15:00:00Z'),
      status: 'FINISHED',
      score: { duration: 'REGULAR', fullTime: { home: 99, away: 0 } },
    };
    const data = teamSummary(
      [...games, future, fixture(99, '2026-12-08T15:00:00Z')],
      66,
      Date.parse(event().kickoff!),
      'home',
    );
    expect(data.recent.map((g) => g.id)).toEqual([3, 4, 5, 6, 7]);
    expect(data.totals).toMatchObject({ count: 7, wins: 7, goalsFor: 14, goalsAgainst: 7 });
    expect(data.split.count).toBe(7);
    expect(data.schedule.next?.date).toBe('2026-12-08T15:00:00Z');
    expect(teamSummary(games, 76, Date.parse(event().kickoff!), 'home').split.count).toBe(0);
  });
  it('omits untrustworthy scores and overtime totals without regular-time scores', () => {
    const f = fixture();
    f.score.fullTime = { home: 3, away: 2 };
    f.score.duration = 'EXTRA_TIME';
    expect(scoreOf(f)).toBeNull();
    f.score.regularTime = { home: 1, away: 1 };
    expect(scoreOf(f)).toEqual({ home: 1, away: 1 });
  });
});
