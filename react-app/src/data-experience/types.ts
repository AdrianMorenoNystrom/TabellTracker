import type { Round } from '../../../src/app/interfaces/round';
import type { Season } from '../../../src/app/interfaces/season';

export interface Person {
  id: number;
  name: string;
}
export interface ArchiveDraw {
  draw_number: number;
  season_id: number;
  round_number: number;
  round_id: number | null;
  status: string;
  reg_close_time: string;
  events: ArchiveEvent[];
}
export interface ArchiveEvent {
  event_number: number;
  match_id: string;
  home_team: string;
  away_team: string;
  league: string | null;
  country?: string | null;
  competition_id?: string | number | null;
  kickoff: string | null;
  player_id: number | null;
  cancelled: boolean;
  pick: { pick: string; match_id: string; revision?: number; updated_at?: string } | null;
  result: { outcome: string; match_id: string; updated_at?: string; manual?: boolean } | null;
}
export interface ExperienceData {
  players: Person[];
  seasons: Season[];
  rounds: Round[];
  draws: ArchiveDraw[];
  matchError: string | null;
}
export interface Entry {
  playerId: number;
  score: number | null;
  matches: number;
  placement: number | null;
  accuracy: number | null;
}
export interface Frame {
  roundId: number | null;
  roundNumber: number | null;
  week: number | null;
  entries: Entry[];
  leaders: number[];
  leadChanged: boolean;
}
export interface SeasonHistory {
  season: Season;
  rounds: Round[];
  frames: Frame[];
  playerIds: number[];
  maxScore: number;
}
export interface MatchFact {
  draw: number;
  seasonId: number;
  round: number;
  event: number;
  matchId: string;
  playerId: number;
  home: string;
  away: string;
  league: string | null;
  pick: string;
  outcome: string;
  correct: boolean;
}
export interface GroupStat {
  key: string;
  count: number;
  correct: number;
  share: number;
  accuracy: number;
}
export interface MetricRecord {
  playerIds: number[];
  value: number;
  numerator: number;
  denominator: number;
  seasonId: number | null;
  from: number | null;
  to: number | null;
}
export interface RivalPoint {
  roundId: number;
  seasonId: number;
  roundNumber: number;
  winner: 'a' | 'b' | 'tie';
  aScore: number;
  aPossible: number;
  bScore: number;
  bPossible: number;
}
