import type { LiveDraw, LiveEvent, LivePick } from '../../../src/app/interfaces/live';
import type { Round } from '../../../src/app/interfaces/round';
const players = ['Ompen', 'Sillen', 'Adrian', 'Danne'].map((name, i) => ({ id: i + 1, name }));
export const round: Round = {
  id: 27,
  roundNumber: 27,
  week: 39,
  seasonId: 1,
  seasonName: 'Testsäsong',
  totalScore: 9,
  players: players.map((p, i) => ({
    ...p,
    score: [4, 2, 2, 1][i],
    matchesPicked: i === 0 ? 4 : 3,
    total_matches: i === 0 ? 4 : 3,
    avg_score_per_round: 0,
  })),
};

export class PreviewLive {
  private changed = () => {};
  private hasNext = false;
  private nextPicks = new Map<number, LivePick>();
  private readonly stamp = new Date().toISOString();
  private readonly old: LiveDraw = {
    draw_number: 900027,
    round_number: 27,
    four_player_id: 1,
    status: 'settled',
    round_id: 27,
    reg_open_time: null,
    reg_close_time: new Date(Date.now() - 86400000).toISOString(),
    retrieved_at: this.stamp,
    next_fetch_at: this.stamp,
    last_error: null,
  };
  private readonly next: LiveDraw = {
    ...this.old,
    draw_number: 900028,
    round_number: 28,
    four_player_id: 2,
    status: 'open',
    round_id: null,
    reg_close_time: new Date(Date.now() + 2 * 86400000).toISOString(),
    next_fetch_at: new Date(Date.now() + 3600000).toISOString(),
  };
  async draws() {
    return structuredClone(this.hasNext ? [this.next, this.old] : [this.old]);
  }
  async load(draw: number) {
    const isOld = draw === this.old.draw_number;
    const teams = [
      'Arsenal|Chelsea',
      'Liverpool|Everton',
      'Leeds|Burnley',
      'Fulham|Brentford',
      'Newcastle|Sunderland',
      'Brighton|Bournemouth',
      'Tottenham|West Ham',
      'Aston Villa|Nottingham',
      'Derby|Watford',
      'Norwich|Coventry',
      'Blackburn|Bristol City',
      'Southampton|Swansea',
      'Middlesbrough|Millwall',
    ];
    const signs = ['1X', '12', '1', '1', '1X', '12', '1', '1X', '12', '1', '1X', '12', '1'];
    const outcomes = ['1', '1', '1', '1', '1', '1', '2', '1', '1', '2', '1', 'X', '2'];
    const events: LiveEvent[] = teams.map((teams, i) => ({
      event_number: i + 1,
      match_id: `${draw}-${i + 1}`,
      home_team: teams.split('|')[0],
      away_team: teams.split('|')[1],
      player_id: isOld
        ? i < 4
          ? 1
          : i < 7
            ? 2
            : i < 10
              ? 3
              : 4
        : (this.nextPicks.get(i + 1)?.player_id ?? null),
      kickoff: (isOld ? this.old : this.next).reg_close_time,
      league: 'England',
      cancelled: false,
      odds: [1.8, 3.5, 4.2],
      crowd: [0.55, 0.25, 0.2],
      odds_retrieved_at: this.stamp,
      crowd_retrieved_at: this.stamp,
    }));
    return {
      events,
      players,
      picks: isOld
        ? events.map((e, i) => ({
            event_number: e.event_number,
            match_id: e.match_id,
            player_id: e.player_id!,
            pick: signs[i],
            revision: 1,
          }))
        : Array.from(this.nextPicks.values()),
      results: isOld
        ? events.map((e, i) => ({
            event_number: e.event_number,
            match_id: e.match_id,
            outcome: outcomes[i],
            home_score: null,
            away_score: null,
          }))
        : [],
    };
  }
  subscribe(change: () => void, status: (value: string) => void) {
    this.changed = change;
    status('SUBSCRIBED');
    return () => {
      this.changed = () => {};
    };
  }
  async sync() {
    this.changed();
    return 'Testdata uppdaterad';
  }
  async save(_draw: number, event: LiveEvent, pick: string, revision: number, player: number) {
    const result = {
      event_number: event.event_number,
      match_id: event.match_id,
      pick,
      revision: revision + 1,
      player_id: pick ? player : null,
    };
    this.nextPicks.set(event.event_number, result);
    return result;
  }
  publishNext() {
    this.hasNext = true;
    this.changed();
  }
  reset() {
    this.hasNext = false;
    this.nextPicks.clear();
  }
}
