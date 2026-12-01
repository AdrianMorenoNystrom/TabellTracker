import { describe, it, expect } from 'vitest';
import {
  battleArchive,
  battleRows,
  competitionOf,
  filterBattle,
} from '../src/data-experience/league-battle/statistics';
import type { ArchiveEvent, ArchiveDraw, ExperienceData } from '../src/data-experience/types';
const now = Date.parse('2026-12-01T12:00:00Z');
const players = [
  { id: 22, name: 'Adrian' },
  { id: 23, name: 'Ompen' },
  { id: 24, name: 'Danne' },
  { id: 72, name: 'Sillen' },
];
function event(extra: Partial<ArchiveEvent> = {}): ArchiveEvent {
  return {
    event_number: 1,
    match_id: 'source-1',
    home_team: 'Home',
    away_team: 'Away',
    league: 'Championship',
    country: 'ENG',
    kickoff: '2026-09-10T12:00:00Z',
    player_id: 22,
    cancelled: false,
    pick: { pick: '1X', match_id: 'source-1', revision: 1 },
    result: { outcome: 'X', match_id: 'source-1', updated_at: '2026-09-10T17:00:00Z' },
    ...extra,
  };
}
function draw(events: ArchiveEvent[], extra: Partial<ArchiveDraw> = {}): ArchiveDraw {
  return {
    draw_number: 10,
    season_id: 2,
    round_number: 1,
    round_id: null,
    status: 'locked',
    reg_close_time: '2026-09-10T12:00:00Z',
    events,
    ...extra,
  };
}
const data = (draws: ArchiveDraw[]): ExperienceData => ({
  players,
  seasons: [
    { id: 1, name: '2025/26', startYear: 2025, endYear: 2026, isCurrent: false },
    { id: 2, name: '2026/27', startYear: 2026, endYear: 2027, isCurrent: true },
  ],
  rounds: [],
  draws,
  matchError: null,
});
describe('Ligakampen evidence and filters', () => {
  it('counts valid singles, halves, draws and wrong picks once using the current official outcome', () => {
    const e = event();
    const second = event({
      event_number: 2,
      match_id: 'source-2',
      player_id: 23,
      pick: { pick: '2', match_id: 'source-2' },
      result: { outcome: 'X', match_id: 'source-2' },
    });
    const archive = battleArchive(data([draw([e, second])]), now),
      rows = battleRows(
        archive.facts,
        players.map((p) => p.id),
      );
    expect(rows[0].cells.map((c) => [c.correct, c.count, c.accuracy])).toEqual([
      [1, 1, 100],
      [0, 1, 0],
      [0, 0, null],
      [0, 0, null],
    ]);
    expect(rows[0].leaders).toEqual([]);
  });
  it('does not count ongoing, synthetic, cancelled, missing, invalid or stale-identity tips', () => {
    const invalid = [
      event({ result: null }),
      event({ pick: { pick: '1X2', match_id: 'source-1' } }),
      event({ cancelled: true }),
      event({ result: { outcome: '1', match_id: 'old' } }),
      event({ player_id: null }),
      event({ kickoff: '2027-01-01T12:00:00Z' }),
    ];
    expect(
      battleArchive(data(invalid.map((e, i) => draw([e], { draw_number: i + 1 }))), now).facts,
    ).toHaveLength(0);
    expect(
      battleArchive(
        data([
          draw([event()], { status: 'open' }),
          draw([event({ match_id: 'dev-test-1' })], { draw_number: 11, status: 'settled' }),
        ]),
        now,
      ).facts,
    ).toHaveLength(0);
    expect(
      battleArchive(data([draw([event()], { reg_close_time: '2027-01-01T12:00:00Z' })]), now).facts,
    ).toHaveLength(0);
  });
  it('deduplicates repeated archive rows and takes the newest revision and result correction', () => {
    const old = event({
      pick: { pick: '1', match_id: 'source-1', revision: 1 },
      result: { outcome: '2', match_id: 'source-1', updated_at: '2026-09-10T17:00:00Z' },
    });
    const updated = event({
      pick: { pick: '1X', match_id: 'source-1', revision: 2 },
      result: {
        outcome: 'X',
        match_id: 'source-1',
        manual: true,
        updated_at: '2026-09-11T12:00:00Z',
      },
    });
    const d = data([draw([old]), draw([updated, updated])]);
    const before = JSON.stringify(d),
      a = battleArchive(d, now);
    expect(a.facts).toHaveLength(1);
    expect(a.facts[0]).toMatchObject({ pick: '1X', outcome: 'X', correct: true, manual: true });
    expect(a.duplicates).toBe(2);
    expect(JSON.stringify(d)).toBe(before);
  });
  it('excludes conflicting equal-revision snapshots rather than picking a winner', () => {
    const conflicting = event({ pick: { pick: '2', match_id: 'source-1', revision: 1 } });
    const a = battleArchive(data([draw([event(), conflicting])]), now);
    expect(a.facts).toHaveLength(0);
    expect(a.ambiguous).toBe(1);
  });
  it('resolves tip revisions and later administrative result corrections independently', () => {
    const newestTip = event({
      pick: { pick: '1X', match_id: 'source-1', revision: 3 },
      result: { outcome: '2', match_id: 'source-1', updated_at: '2026-09-10T17:00:00Z' },
    });
    const correction = event({
      pick: { pick: '1', match_id: 'source-1', revision: 1 },
      result: {
        outcome: 'X',
        match_id: 'source-1',
        manual: true,
        updated_at: '2026-09-11T17:00:00Z',
      },
    });
    const a = battleArchive(data([draw([newestTip, correction])]), now);
    expect(a.facts).toHaveLength(1);
    expect(a.facts[0]).toMatchObject({ pick: '1X', outcome: 'X', correct: true, manual: true });
  });
  it('counts a repeated match identity only once per owner within the same coupon', () => {
    const a = battleArchive(
      data([
        draw([event(), event({ event_number: 2 }), event({ event_number: 3, player_id: 23 })]),
      ]),
      now,
    );
    expect(a.facts.map((f) => f.playerId)).toEqual([22, 23]);
    expect(a.duplicates).toBe(1);
  });
  it('normalizes known aliases but separates countries, cups and verified IDs', () => {
    expect(competitionOf(event({ league: ' England · Championship ', country: null }))?.key).toBe(
      competitionOf(event())?.key,
    );
    expect(competitionOf(event({ league: ' premier  league ' }))?.name).toBe('Premier League');
    expect(competitionOf(event({ league: 'FA Cup' }))?.kind).toBe('Cup');
    expect(competitionOf(event({ country: 'RU' }))?.key).not.toBe(competitionOf(event())?.key);
    expect(competitionOf(event({ competition_id: 123 }))?.key).toBe('id:123');
    expect(competitionOf(event({ league: null }))).toBeNull();
    expect(competitionOf(event({ league: 'Okänd tävling' }))).toBeNull();
    expect(competitionOf(event({ league: 'England · Championship', country: 'RU' }))).toBeNull();
    const a = battleArchive(data([draw([event({ league: null })])]), now);
    expect(a.missingCompetition).toBe(1);
    expect(a.facts).toHaveLength(0);
  });
  it('requires ten tips for qualification and preserves exact shared results despite different denominators', () => {
    const draws = [];
    for (const [playerId, count, correct] of [
      [22, 10, 8],
      [23, 20, 16],
      [24, 3, 3],
      [72, 10, 7],
    ])
      for (let i = 0; i < count; i++)
        draws.push(
          draw(
            [
              event({
                player_id: playerId,
                pick: { pick: '1', match_id: 'source-1' },
                result: { outcome: i < correct ? '1' : '2', match_id: 'source-1' },
              }),
            ],
            { draw_number: 100 + draws.length },
          ),
        );
    const row = battleRows(
      battleArchive(data(draws), now).facts,
      players.map((p) => p.id),
    )[0];
    expect(row.leaders).toEqual([22, 23]);
    expect(row.cells[2]).toMatchObject({ accuracy: 100, qualified: false });
  });
  it('applies season and sign type to exactly the facts available in the history', () => {
    const a = battleArchive(
      data([
        draw([event()]),
        draw([event({ pick: { pick: '1', match_id: 'source-1' } })], {
          draw_number: 11,
          season_id: 1,
        }),
      ]),
      now,
    );
    expect(a.eligibleSeasons.sort()).toEqual([1, 2]);
    expect(filterBattle(a.facts, '1', 'singles')).toHaveLength(1);
    expect(filterBattle(a.facts, '2', 'singles')).toHaveLength(0);
    expect(filterBattle(a.facts, 'all', 'halves')).toHaveLength(1);
    const filtered = filterBattle(a.facts, 'all', 'all'),
      row = battleRows(filtered, [22])[0];
    expect(row.cells[0].count).toBe(
      filtered.filter((f) => f.playerId === 22 && f.competition.key === row.competition.key).length,
    );
  });
});
