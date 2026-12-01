export interface FootballMatch {
  id: number;
  utcDate: string;
  status: string;
  competition: { id: number; code: string; name: string; type: string };
  homeTeam: { id: number; name: string; shortName?: string };
  awayTeam: { id: number; name: string; shortName?: string };
  score: {
    duration?: string;
    fullTime: { home: number | null; away: number | null };
    regularTime?: { home: number | null; away: number | null };
  };
}
export interface MatchIdentity {
  match_id: string;
  home_team: string;
  away_team: string;
  kickoff: string | null;
  league: string | null;
}
export function validMatch(m: FootballMatch | null | undefined): m is FootballMatch {
  return (
    !!m &&
    Number.isSafeInteger(m.id) &&
    m.id > 0 &&
    typeof m.utcDate === 'string' &&
    Number.isFinite(Date.parse(m.utcDate)) &&
    typeof m.status === 'string' &&
    Number.isSafeInteger(m.competition?.id) &&
    Number.isSafeInteger(m.homeTeam?.id) &&
    Number.isSafeInteger(m.awayTeam?.id) &&
    typeof m.homeTeam?.name === 'string' &&
    typeof m.awayTeam?.name === 'string'
  );
}
export const COMPETITIONS: Record<string, string> = {
  'premier league': 'PL',
  championship: 'ELC',
  'champions league': 'CL',
  'uefa champions league': 'CL',
  'la liga': 'PD',
  'primera division': 'PD',
  bundesliga: 'BL1',
  'serie a': 'SA',
  'ligue 1': 'FL1',
  eredivisie: 'DED',
  'primeira liga': 'PPL',
};
const aliases: Record<string, string> = {
  'manchester united': 'man united',
  'manchester u': 'man united',
  'manchester city': 'man city',
  'wolverhampton wanderers': 'wolves',
  wolverhampton: 'wolves',
  tottenham: 'tottenham hotspur',
  nottingham: 'nottingham forest',
  'brighton hove albion': 'brighton',
  'brighton hove': 'brighton',
  'west bromwich albion': 'west brom',
  'west bromwich': 'west brom',
  'queens park rangers': 'qpr',
  'sheffield w': 'sheffield wednesday',
  'sheffield utd': 'sheffield united',
  'leeds united': 'leeds',
  'ipswich town': 'ipswich',
  'hull city': 'hull',
  'stoke city': 'stoke',
  'birmingham city': 'birmingham',
  'norwich city': 'norwich',
  'coventry city': 'coventry',
  'cardiff city': 'cardiff',
  'swansea city': 'swansea',
  'leicester city': 'leicester',
  'newcastle united': 'newcastle',
  'blackburn rovers': 'blackburn',
  'preston north end': 'preston',
  'preston ne': 'preston',
  'oxford united': 'oxford',
  'peterborough united': 'peterborough',
  'luton town': 'luton',
  'derby county': 'derby',
};
export function teamName(value: string) {
  const name = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(fc|afc)\b/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return name === 'lincoln city' ? 'lincoln' : (aliases[name] ?? name);
}
export function identifyMatch(
  event: MatchIdentity,
  matches: FootballMatch[],
  competitionId: number,
) {
  const at = Date.parse(event.kickoff ?? '');
  if (!Number.isFinite(at)) return { state: 'missing_kickoff' as const };
  const names = (team: FootballMatch['homeTeam'], value: string) =>
    [team.name, team.shortName].some((n) => n && teamName(n) === teamName(value));
  const same = matches.filter(
    (m) =>
      m.competition?.id === competitionId &&
      Number.isSafeInteger(m.id) &&
      m.id > 0 &&
      Number.isSafeInteger(m.homeTeam?.id) &&
      Number.isSafeInteger(m.awayTeam?.id) &&
      m.homeTeam.id !== m.awayTeam.id &&
      names(m.homeTeam, event.home_team) &&
      names(m.awayTeam, event.away_team) &&
      !['POSTPONED', 'CANCELLED', 'SUSPENDED'].includes(m.status),
  );
  const candidates = same.filter((m) => Math.abs(Date.parse(m.utcDate) - at) <= 15 * 60000);
  return candidates.length === 1
    ? { state: 'matched' as const, match: candidates[0] }
    : {
        state:
          candidates.length > 1
            ? ('ambiguous' as const)
            : same.some((m) => m.utcDate.slice(0, 10) === new Date(at).toISOString().slice(0, 10))
              ? ('kickoff_mismatch' as const)
              : ('unmatched' as const),
      };
}
export function scoreOf(m: FootballMatch) {
  const score =
    m.score?.duration && m.score.duration !== 'REGULAR' ? m.score.regularTime : m.score?.fullTime;
  return score &&
    Number.isInteger(score.home) &&
    Number.isInteger(score.away) &&
    score.home! >= 0 &&
    score.away! >= 0
    ? { home: score.home!, away: score.away! }
    : null;
}
export function completedBefore(m: FootballMatch, cutoff: number) {
  return (
    m.status === 'FINISHED' && Date.parse(m.utcDate) + 4 * 3600000 < cutoff && scoreOf(m) !== null
  );
}
export interface Game {
  id: number;
  date: string;
  opponent: string;
  venue: 'home' | 'away';
  scored: number;
  conceded: number;
  result: 'W' | 'D' | 'L';
  competition: string;
}
export interface Totals {
  count: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}
export interface TeamAnalysis {
  teamId: number;
  totals: Totals;
  split: Totals;
  recent: Game[];
  recentVenue: Game[];
  schedule: {
    previous: Game | null;
    next: { date: string; opponent: string } | null;
    played7: number;
    played14: number;
    competitions: string[];
  };
}
export function teamSummary(
  matches: FootballMatch[],
  teamId: number,
  cutoff: number,
  venue: 'home' | 'away',
): TeamAnalysis {
  const relevant = matches.filter((m) => [m.homeTeam.id, m.awayTeam.id].includes(teamId));
  const games: Game[] = relevant
    .filter((m) => completedBefore(m, cutoff))
    .sort((a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate))
    .map((m) => {
      const home = m.homeTeam.id === teamId,
        score = scoreOf(m)!,
        scored = home ? score.home : score.away,
        conceded = home ? score.away : score.home;
      return {
        id: m.id,
        date: m.utcDate,
        opponent: home ? m.awayTeam.name : m.homeTeam.name,
        venue: home ? 'home' : 'away',
        scored,
        conceded,
        result: scored > conceded ? 'W' : scored < conceded ? 'L' : 'D',
        competition: m.competition.name,
      };
    });
  const split = games.filter((g) => g.venue === venue);
  const total = (list: Game[]): Totals => ({
    count: list.length,
    wins: list.filter((g) => g.result === 'W').length,
    draws: list.filter((g) => g.result === 'D').length,
    losses: list.filter((g) => g.result === 'L').length,
    goalsFor: list.reduce((s, g) => s + g.scored, 0),
    goalsAgainst: list.reduce((s, g) => s + g.conceded, 0),
  });
  const next = relevant
    .filter((m) => Date.parse(m.utcDate) > cutoff && ['SCHEDULED', 'TIMED'].includes(m.status))
    .sort((a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate))[0];
  return {
    teamId,
    totals: total(games),
    split: total(split),
    recent: games.slice(-5),
    recentVenue: split.slice(-5),
    schedule: {
      previous: games.at(-1) ?? null,
      next: next
        ? {
            date: next.utcDate,
            opponent: next.homeTeam.id === teamId ? next.awayTeam.name : next.homeTeam.name,
          }
        : null,
      played7: games.filter((g) => cutoff - Date.parse(g.date) <= 7 * 86400000).length,
      played14: games.filter((g) => cutoff - Date.parse(g.date) <= 14 * 86400000).length,
      competitions: [...new Set(relevant.map((m) => m.competition.name))],
    },
  };
}
export interface Standing {
  teamId: number;
  rank: number;
  points: number;
  played: number;
  goalDifference: number;
}
export interface FootballAnalysis {
  state: string;
  source: 'football-data.org';
  fetchedAt: string | null;
  stale: boolean;
  matchId?: number;
  homeId?: number;
  awayId?: number;
  league?: string;
  season?: number;
  kickoff?: string;
  home?: TeamAnalysis;
  away?: TeamAnalysis;
  standings?: Standing[] | null;
  detailState?: string | null;
}
