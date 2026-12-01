import { describe, it, expect, vi } from 'vitest';
import {
  prepareHistory,
  matchFacts,
  leagueStats,
  clubStats,
  pickProfile,
  compareRivals,
  records,
  percent,
  boardStats,
} from '../src/data-experience/statistics';
import { readPages } from '../src/data-experience/repository';
import type { ExperienceData, ArchiveDraw, ArchiveEvent } from '../src/data-experience/types';
import type { Round } from '../../src/app/interfaces/round';
const players = [
  { id: 1, name: 'Ompen' },
  { id: 2, name: 'Sillen' },
  { id: 3, name: 'Adrian' },
  { id: 4, name: 'Danne' },
];
const seasons = [
  { id: 7, name: '2025/26', startYear: 2025, endYear: 2026, isCurrent: false },
  { id: 2, name: '2026/27', startYear: 2026, endYear: 2027, isCurrent: true },
];
function round(id: number, n: number, scores = [3, 2, 1, 0], seasonId = 2): Round {
  return {
    id,
    roundNumber: n,
    week: 30 + n,
    seasonId,
    totalScore: scores.reduce((a, b) => a + b, 0),
    players: players.map((p, i) => ({
      ...p,
      score: scores[i],
      matchesPicked: i === 0 ? 4 : 3,
      total_matches: 0,
      avg_score_per_round: 0,
    })),
  };
}
const data = (rounds: Round[] = [], draws: ArchiveDraw[] = []): ExperienceData => ({
  players: structuredClone(players),
  seasons: structuredClone(seasons),
  rounds,
  draws,
  matchError: null,
});
function event(
  n: number,
  pick = '1',
  outcome = '1',
  extra: Partial<ArchiveEvent> = {},
): ArchiveEvent {
  return {
    event_number: n,
    match_id: `m${n}`,
    home_team: 'Arsenal',
    away_team: 'Chelsea',
    league: 'Premier League',
    kickoff: null,
    player_id: 1,
    cancelled: false,
    pick: { pick, match_id: `m${n}` },
    result: { outcome, match_id: `m${n}` },
    ...extra,
  };
}
const draw = (events: ArchiveEvent[], extra: Partial<ArchiveDraw> = {}): ArchiveDraw => ({
  draw_number: 100,
  season_id: 2,
  round_number: 5,
  round_id: null,
  status: 'settled',
  reg_close_time: '2026-09-01T12:00:00Z',
  events,
  ...extra,
});

describe('Historical statistics use the existing standings rules and stable IDs', () => {
  it('builds cumulative snapshots, preserves shared ranks and distinguishes 3/4 matches', () => {
    const r = round(1, 1, [3, 3, 3, 2]);
    const result = prepareHistory(data([r])).histories[0].frames[1];
    expect(result.entries.map((e) => [e.playerId, e.placement, e.matches])).toEqual([
      [3, 1, 3],
      [2, 1, 3],
      [1, 3, 4],
      [4, 4, 3],
    ]);
    expect(result.entries.find((e) => e.playerId === 1)?.accuracy).toBe(75);
    expect(result.entries.find((e) => e.playerId === 2)?.accuracy).toBe(100);
  });
  it('does not project the final table backwards', () => {
    const h = prepareHistory(data([round(1, 1, [0, 3, 0, 0]), round(2, 2, [4, 0, 0, 0])]))
      .histories[0];
    expect(h.frames[1].leaders).toEqual([2]);
    expect(h.frames[2].leaders).toEqual([1]);
    expect(h.frames[2].leadChanged).toBe(true);
  });
  it('resets each season and orders seasons by their actual years, not IDs', () => {
    const h = prepareHistory(
      data([round(1, 1, [4, 0, 0, 0], 7), round(2, 1, [0, 3, 0, 0], 2)]),
    ).histories;
    expect(h.map((h) => h.season.id)).toEqual([7, 2]);
    expect(h[1].frames[1].entries.find((e) => e.playerId === 1)?.score).toBe(0);
  });
  it('retains older partial player coverage and stored team totals separately', () => {
    const r = round(1, 1, [3, 2, 1, 0]);
    r.players = r.players.slice(0, 3);
    r.totalScore = 10;
    const result = prepareHistory(data([r]));
    expect(result.overview).toMatchObject({
      rounds: 1,
      recordedCorrect: 6,
      teamCorrect: 10,
      matchTips: 10,
      partial: 1,
      mismatched: 1,
    });
  });
  it('does not fill an absent earlier player with a zero result', () => {
    const a = round(1, 1);
    a.players = a.players.filter((p) => p.id !== 2);
    const h = prepareHistory(data([a, round(2, 2)])).histories[0];
    expect(h.frames[1].entries.find((e) => e.playerId === 2)).toMatchObject({
      score: null,
      matches: 0,
      placement: null,
    });
  });
  it('preserves separate IDs even when display names coincide or change', () => {
    const d = data([round(1, 1)]);
    d.players[1].name = d.players[0].name;
    d.rounds[0].players[1].name = 'Changed display name';
    expect(prepareHistory(d).histories[0].frames[1].entries).toHaveLength(4);
  });
  it('keeps real zero results but drops invalid or unidentified rows', () => {
    const r = round(1, 1, [0, 0, 0, 0]);
    r.players[0].matchesPicked = 0;
    r.players[1].id = 0;
    const result = prepareHistory(data([r]));
    expect(result.overview.omittedPlayers).toBe(2);
    expect(result.overview.recordedCorrect).toBe(0);
    expect(result.overview.rounds).toBe(1);
  });
  it('excludes a linked live round that has not settled', () => {
    const d = data([round(1, 1)], [draw([], { status: 'locked', round_id: 1 })]);
    expect(prepareHistory(d).rounds).toHaveLength(0);
  });
  it('does not mutate the source results', () => {
    const d = data([round(2, 2), round(1, 1)]);
    const before = JSON.stringify(d);
    prepareHistory(d);
    expect(JSON.stringify(d)).toBe(before);
  });
});
describe('Match facts and Tipp-DNA', () => {
  it('aggregates the team once per match and weights accuracy by actual sample size', () => {
    const facts = matchFacts(
      data(
        [],
        [draw([event(1), event(2), event(3, '1X', 'X'), event(4, '2', '1', { player_id: 2 })])],
      ),
    ).facts;
    expect(leagueStats(facts, null)).toEqual([
      { key: 'Premier League', count: 4, correct: 3, share: 100, accuracy: 75 },
    ]);
    expect(leagueStats(facts, 1)[0].accuracy).toBe(100);
    expect(leagueStats(facts, 2)[0].accuracy).toBe(0);
    expect(clubStats(facts, null, 'owned').map((g) => g.count)).toEqual([4, 4]);
    expect(clubStats(facts, null, 'win-included').map((g) => [g.key, g.count])).toEqual([
      ['Arsenal', 3],
      ['Chelsea', 1],
    ]);
    expect(pickProfile(facts, null)).toMatchObject({
      total: 4,
      singles: 3,
      halves: { count: 1, correct: 1 },
    });
    expect(pickProfile(facts, null).signs.map((s) => [s.count, s.correct])).toEqual([
      [2, 2],
      [0, 0],
      [1, 0],
    ]);
    expect(leagueStats([], null)).toEqual([]);
    expect(pickProfile([], null).signs.every((s) => s.share === null)).toBe(true);
  });
  it('omits old history without match data and all unfinished or explicit test coupons', () => {
    expect(matchFacts(data([round(1, 1)])).facts).toHaveLength(0);
    const d = data(
      [],
      [
        draw([event(1)], { status: 'locked' }),
        draw([event(2)], { status: 'open' }),
        draw([event(3, '1', '1', { match_id: 'dev-test-3' })]),
      ],
    );
    expect(matchFacts(d).facts).toHaveLength(0);
  });
  it('uses matching event identities and excludes cancelled, missing and stale results', () => {
    const d = data(
      [],
      [
        draw([
          event(1),
          event(2, '1X', 'X'),
          event(3, '1', '1', { result: { match_id: 'old', outcome: '1' } }),
          event(4, '1', '1', { result: null }),
          event(5, '1', '1', { cancelled: true }),
        ]),
      ],
    );
    const { facts, missing } = matchFacts(d);
    expect(facts).toHaveLength(2);
    expect(missing).toBe(3);
    expect(facts.every((f) => f.correct)).toBe(true);
  });
  it('does not infer leagues from clubs and retains the actual sample size', () => {
    const facts = matchFacts(
      data([], [draw([event(1, '1', '2', { league: null }), event(2)])]),
    ).facts;
    expect(leagueStats(facts, 1).find((g) => g.key === 'Okänd tävling')).toMatchObject({
      count: 1,
      accuracy: 0,
      share: 50,
    });
    expect(leagueStats(facts, 2)).toEqual([]);
  });
  it('distinguishes club participation from win-included picks from the home perspective', () => {
    const facts = matchFacts(
      data(
        [],
        [draw([event(1, '1X', 'X'), event(2, 'X2', '2'), event(3, 'X', 'X'), event(4, '12', '1')])],
      ),
    ).facts;
    expect(clubStats(facts, 1, 'owned').map((g) => g.count)).toEqual([4, 4]);
    expect(clubStats(facts, 1, 'win-included').map((g) => [g.key, g.count])).toEqual([
      ['Arsenal', 2],
      ['Chelsea', 2],
    ]);
  });
  it('keeps singles and halves separate and uses all available outcomes for correctness', () => {
    const facts = matchFacts(
      data(
        [],
        [
          draw([
            event(1, '1', '1'),
            event(2, 'X', '1'),
            event(3, '2', '2'),
            event(4, '1X', 'X'),
            event(5, 'X2', '1'),
          ]),
        ],
      ),
    ).facts;
    const profile = pickProfile(facts, 1);
    expect(profile.singles).toBe(3);
    expect(profile.halves).toEqual({ count: 2, correct: 1 });
    expect(profile.signs.map((s) => s.correct)).toEqual([1, 0, 1]);
  });
  it('keeps long stored club labels intact without fabricating missing club names', () => {
    const name = 'Ett mycket långt officiellt klubbnamn med flera ord';
    const facts = matchFacts(
      data([], [draw([event(1, '1', '1', { home_team: name, away_team: '' })])]),
    ).facts;
    expect(clubStats(facts, 1, 'owned').map((g) => g.key)).toEqual([name]);
  });
});
describe('Rivalries and records', () => {
  it('builds the board chronologically with weighted player form, shared wins and stored team totals', () => {
    const old = round(20, 1, [4, 3, 0, 0], 7);
    const newer = Array.from({ length: 6 }, (_, i) => round(i + 1, i + 1, [3, 3, 0, 0]));
    newer[5].totalScore = 12;
    newer[5].players = newer[5].players.filter((p) => p.id !== 2);
    const histories = prepareHistory(data([old, ...newer])).histories;
    const stats = boardStats([...histories].reverse(), [1, 2, 4, 99]);
    expect(stats.bestTeamScore).toBe(12);
    expect(stats.bestTeamRounds.map((r) => r.id)).toEqual([6]);
    expect(stats.teamSample).toBe(7);
    expect(stats.recentTeamRounds.map((r) => r.id)).toEqual([2, 3, 4, 5, 6]);
    expect(stats.players[0]).toMatchObject({
      score: 22,
      matches: 28,
      rounds: 7,
      fullPots: 1,
      roundWins: 7,
      recentScore: 15,
      recentMatches: 20,
      recentAccuracy: 75,
    });
    expect(stats.players[1]).toMatchObject({
      score: 18,
      matches: 18,
      rounds: 6,
      fullPots: 6,
      roundWins: 5,
      recentScore: 15,
      recentMatches: 15,
    });
    expect(stats.players[3]).toMatchObject({ rounds: 0, accuracy: null, recentAccuracy: null });
    const selected = boardStats(
      histories.filter((h) => h.season.id === 7),
      [1],
    );
    expect(selected.players[0]).toMatchObject({
      score: 4,
      matches: 4,
      fullPots: 1,
      recentRounds: 1,
    });
    expect(boardStats([], [1])).toMatchObject({
      bestTeamScore: null,
      teamAverage: null,
      recentTeamRounds: [],
    });
  });
  it('keeps all equally best board rounds, ignores invalid team scores and retains recorded zero', () => {
    const rs = [round(1, 1), round(2, 2), round(3, 3)];
    rs[2].totalScore = 14;
    const h = prepareHistory(data(rs)).histories;
    expect(boardStats(h, []).bestTeamRounds.map((r) => r.id)).toEqual([1, 2]);
    expect(boardStats(h, []).teamSample).toBe(2);
    rs[0].totalScore = 0;
    expect(boardStats(prepareHistory(data([rs[0]])).histories, []).bestTeamScore).toBe(0);
  });
  it('compares per-round fractions, not raw scores, and treats equal accuracy as a draw', () => {
    const a = round(1, 1, [3, 2, 0, 0]),
      b = round(2, 2, [4, 3, 0, 0]);
    const result = compareRivals([a, b], 1, 2);
    expect(result).toMatchObject({
      aWins: 1,
      bWins: 0,
      ties: 1,
      aScore: 7,
      aPossible: 8,
      bScore: 5,
      bPossible: 6,
    });
    expect(result.aAccuracy).toBe(87.5);
  });
  it('only includes common rounds and breaks streaks at ties, gaps, missing players and season boundaries', () => {
    const rs = [
      round(1, 1),
      round(2, 2),
      round(3, 4),
      round(4, 5, [4, 3, 0, 0]),
      round(5, 6),
      round(6, 1, [3, 2, 1, 0], 7),
    ];
    const result = compareRivals(rs, 1, 2, [7, 2]);
    expect(result.aLongest).toBe(2);
    expect(result.points[0].seasonId).toBe(7);
    rs[0].players = rs[0].players.filter((p) => p.id !== 2);
    expect(compareRivals(rs, 1, 2).points).toHaveLength(5);
  });
  it('does not invent a best-five record with fewer than five consecutive rounds', () => {
    const h = prepareHistory(
      data([round(1, 1), round(2, 2), round(3, 4), round(4, 5), round(5, 6)]),
    ).histories;
    expect(records(h, [1, 2, 3, 4]).windows).toHaveLength(0);
  });
  it('computes a five-round window from weighted match counts and preserves shared records', () => {
    const rs = Array.from({ length: 5 }, (_, i) => round(i + 1, i + 1, [4, 3, 0, 0]));
    const h = prepareHistory(data(rs)).histories;
    const result = records(h, [1, 2, 3, 4]);
    expect(result.windows.map((r) => r.playerIds[0]).sort()).toEqual([1, 2]);
    expect(result.windows.every((r) => r.value === 100)).toBe(true);
    expect(result.fullpots.map((r) => r.value)).toEqual([5, 5]);
    expect(result.streaks.map((r) => r.value)).toEqual([5]);
  });
  it('does not mix zero denominators into percentages', () => {
    expect(percent(0, 0)).toBeNull();
    expect(percent(0, 3)).toBe(0);
  });
});
describe('Paginated read-only data access', () => {
  it('probes past a full page and propagates errors', async () => {
    const fn = vi
      .fn()
      .mockResolvedValueOnce({ data: [1, 2], error: null })
      .mockResolvedValueOnce({ data: [3], error: null });
    expect(await readPages(fn, 2)).toEqual([1, 2, 3]);
    expect(fn.mock.calls).toEqual([
      [0, 1],
      [2, 3],
    ]);
    await expect(
      readPages(() => Promise.resolve({ data: null, error: new Error('RLS') })),
    ).rejects.toThrow('RLS');
  });
  it('handles a server row cap smaller than the requested page with exact count', async () => {
    const values = [1, 2, 3, 4, 5];
    const fn = vi.fn(async (from: number) => ({
      data: values.slice(from, from + 2),
      count: 5,
      error: null,
    }));
    expect(await readPages(fn, 200)).toEqual(values);
    expect(fn.mock.calls.map((c) => c[0])).toEqual([0, 2, 4]);
  });
});
