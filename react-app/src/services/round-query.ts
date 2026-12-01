import type { Round } from '../../../src/app/interfaces/round';

export const ROUND_SELECT = `id, roundnumber, week, totalscore, season_id,
  season:seasons!inner(id,name,is_current),
  round_players(score,matches_picked,player:players(id,name))`;

export interface RawRound {
  id: number;
  roundnumber: number;
  week: number;
  totalscore: number;
  season_id: number;
  season: { name: string } | { name: string }[] | null;
  round_players: {
    score: number;
    matches_picked: number;
    player: { id: number; name: string } | null;
  }[];
}
export function mapRound(r: RawRound): Round {
  const season = Array.isArray(r.season) ? r.season[0] : r.season;
  return {
    id: r.id,
    roundNumber: r.roundnumber,
    week: r.week,
    totalScore: r.totalscore,
    seasonId: Number(r.season_id),
    seasonName: season?.name,
    players: (r.round_players || []).map((rp) => ({
      id: rp.player?.id,
      name: rp.player?.name,
      score: rp.score,
      matchesPicked: rp.matches_picked,
    })) as Round['players'],
  };
}
