import { COMPETITIONS, identifyMatch, teamSummary, validMatch } from './domain.ts';
export async function analyseMatch(event, provider, { detail = false, now = Date.now() } = {}) {
  const base = { source: 'football-data.org', state: 'unmatched', fetchedAt: null, stale: false };
  const cutoff = Date.parse(event.kickoff ?? '');
  if (!Number.isFinite(cutoff)) return { ...base, state: 'missing_kickoff' };
  const code = COMPETITIONS[String(event.league).trim().toLowerCase()];
  if (!code) return { ...base, state: 'not_covered' };
  try {
    const competitions = await provider.get('competitions', {}, 604800);
    if (!Array.isArray(competitions?.competitions)) return { ...base, state: 'unavailable' };
    const competition = competitions.competitions?.find(
      (c) => c.code === code && c.plan === 'TIER_ONE',
    );
    if (!competition) return { ...base, state: 'not_covered' };
    const season = new Date(cutoff).getUTCFullYear() - (new Date(cutoff).getUTCMonth() < 6 ? 1 : 0);
    const archive = await provider.get(`competitions/${code}/matches`, { season });
    if (!Array.isArray(archive.matches)) return { ...base, state: 'unavailable' };
    const matches = archive.matches.filter(
      (m) => validMatch(m) && m.competition.id === competition.id,
    );
    const identified = identifyMatch(event, matches, competition.id);
    if (identified.state !== 'matched') return { ...base, state: identified.state };
    const match = identified.match;
    const home = teamSummary(matches, match.homeTeam.id, cutoff, 'home'),
      away = teamSummary(matches, match.awayTeam.id, cutoff, 'away');
    const result = {
      ...base,
      state: 'matched',
      fetchedAt: provider.fetchedAt,
      stale: provider.stale,
      matchId: match.id,
      homeId: home.teamId,
      awayId: away.teamId,
      league: competition.name,
      season,
      kickoff: match.utcDate,
      home,
      away,
      standings: null,
      detailState: null,
    };
    if (now < cutoff && competition.type === 'LEAGUE')
      try {
        const table = await provider.get(`competitions/${code}/standings`, { season });
        if (
          Date.parse(provider.fetchedAt) <= cutoff &&
          Number(table.season?.startDate?.slice(0, 4)) === season
        )
          result.standings =
            table.standings
              ?.find((t) => t.type === 'TOTAL')
              ?.table?.filter((r) => [home.teamId, away.teamId].includes(r.team?.id))
              .map((r) => ({
                teamId: r.team.id,
                rank: r.position,
                points: r.points,
                played: r.playedGames,
                goalDifference: r.goalDifference,
              })) ?? null;
      } catch (error) {
        result.detailState = error.code;
      }
    if (detail)
      for (const team of [home, away])
        try {
          const dateFrom = new Date(cutoff - 30 * 86400000).toISOString().slice(0, 10),
            dateTo = new Date(cutoff + 15 * 86400000).toISOString().slice(0, 10);
          const schedule = await provider.get(`teams/${team.teamId}/matches`, {
            dateFrom,
            dateTo,
            limit: 100,
          });
          if (Array.isArray(schedule.matches))
            team.schedule = teamSummary(
              schedule.matches.filter(validMatch),
              team.teamId,
              cutoff,
              team === home ? 'home' : 'away',
            ).schedule;
        } catch (error) {
          result.detailState = error.code;
        }
    result.stale = provider.stale;
    return result;
  } catch (error) {
    return { ...base, state: error.code ?? 'unavailable' };
  }
}
