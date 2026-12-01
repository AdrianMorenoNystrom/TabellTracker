import type { Round } from '../../../src/app/interfaces/round';
import { calculatePlacementHistory, getRoundWinners } from '../../../src/app/utils/standings';
import type {
  ExperienceData,
  Entry,
  Frame,
  GroupStat,
  MatchFact,
  MetricRecord,
  RivalPoint,
  SeasonHistory,
} from './types';

export const percent = (correct: number, total: number): number | null =>
  total > 0 ? (correct / total) * 100 : null;
export const rate = (value: number | null, digits = 1) =>
  value == null
    ? '–'
    : new Intl.NumberFormat('sv-SE', { maximumFractionDigits: digits }).format(value) + '%';
export const number = (value: number) => new Intl.NumberFormat('sv-SE').format(value);
const validId = (n: unknown): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
const validResult = (p: Round['players'][number]) =>
  validId(p.id) &&
  Number.isInteger(p.score) &&
  Number.isInteger(p.matchesPicked) &&
  (p.matchesPicked === 3 || p.matchesPicked === 4) &&
  p.score >= 0 &&
  p.score <= p.matchesPicked;
const sorted = (rounds: Round[]) =>
  [...rounds].sort((a, b) => a.roundNumber - b.roundNumber || a.week - b.week || a.id - b.id);
const alias = (round: Round): Round => ({
  ...round,
  players: round.players.map((p) => ({ ...p, name: String(p.id) })),
});

export function prepareHistory(data: ExperienceData) {
  const known = new Set(data.players.map((p) => p.id));
  const pending = new Set(
    data.draws.filter((d) => d.status !== 'settled' && d.round_id != null).map((d) => d.round_id),
  );
  let omittedPlayers = 0;
  const rounds = data.rounds
    .filter((r) => validId(r.id) && validId(r.seasonId) && !pending.has(r.id))
    .map((r) => {
      const seen = new Set<number>();
      const players = r.players.filter((p) => {
        const keep = validResult(p) && known.has(p.id) && !seen.has(p.id);
        if (keep) seen.add(p.id);
        else omittedPlayers++;
        return keep;
      });
      return { ...r, players };
    });
  const histories: SeasonHistory[] = data.seasons
    .map((season) => {
      const rs = sorted(rounds.filter((r) => r.seasonId === season.id));
      const ids = [...new Set(rs.flatMap((r) => r.players.map((p) => p.id)))];
      const history = calculatePlacementHistory(rs.map(alias));
      const baseline: Frame = {
        roundId: null,
        roundNumber: null,
        week: null,
        leaders: [],
        leadChanged: false,
        entries: ids.map((playerId) => ({
          playerId,
          score: 0,
          matches: 0,
          placement: null,
          accuracy: null,
        })),
      };
      const frames: Frame[] = [baseline];
      history.forEach((snapshot, i) => {
        const entries: Entry[] = snapshot.standings.map((e) => ({
          playerId: Number(e.name),
          score: e.score,
          matches: e.matchesPicked,
          placement: e.placement,
          accuracy: percent(e.score, e.matchesPicked),
        }));
        entries.sort(
          (a, b) =>
            (a.placement ?? 99) - (b.placement ?? 99) ||
            (data.players.find((p) => p.id === a.playerId)?.name ?? '').localeCompare(
              data.players.find((p) => p.id === b.playerId)?.name ?? '',
              'sv',
            ),
        );
        for (const playerId of ids)
          if (!entries.some((e) => e.playerId === playerId))
            entries.push({ playerId, score: null, matches: 0, placement: null, accuracy: null });
        const leaders = entries
          .filter((e) => e.placement === 1)
          .map((e) => e.playerId)
          .sort((a, b) => a - b);
        const previous = frames.at(-1)!.leaders;
        frames.push({
          roundId: rs[i].id,
          roundNumber: rs[i].roundNumber,
          week: rs[i].week,
          entries,
          leaders,
          leadChanged: rs[i].players.length > 0 && leaders.join(',') !== previous.join(','),
        });
      });
      return {
        season,
        rounds: rs,
        frames,
        playerIds: ids,
        maxScore: Math.max(1, ...frames.at(-1)!.entries.map((e) => e.score ?? 0)),
      };
    })
    .filter((h) => h.rounds.length > 0)
    .sort((a, b) => a.season.startYear - b.season.startYear || a.season.id - b.season.id);
  const rows = rounds.flatMap((r) => r.players);
  return {
    rounds,
    histories,
    overview: {
      rounds: rounds.length,
      seasons: histories.length,
      matchTips: rows.reduce((s, p) => s + p.matchesPicked!, 0),
      recordedCorrect: rows.reduce((s, p) => s + p.score, 0),
      teamCorrect: rounds.reduce(
        (s, r) => s + (Number.isInteger(r.totalScore) && r.totalScore >= 0 ? r.totalScore : 0),
        0,
      ),
      teamFullPots: rounds.filter((r) => r.totalScore === 13).length,
      partial: rounds.filter((r) => r.players.reduce((s, p) => s + p.matchesPicked!, 0) !== 13)
        .length,
      mismatched: rounds.filter((r) => r.players.reduce((s, p) => s + p.score, 0) !== r.totalScore)
        .length,
      omittedPlayers,
      excludedRounds: data.rounds.length - rounds.length,
    },
  };
}

export function matchFacts(
  data: ExperienceData,
  { includeClosedResults = false, now = Date.now() } = {},
) {
  const players = new Set(data.players.map((p) => p.id));
  const facts: MatchFact[] = [];
  let missing = 0;
  const completeDraws = new Set<number>();
  const realDraws = data.draws.filter(
    (d) => !d.events.some((e) => e.match_id?.startsWith('dev-test-')),
  );
  for (const d of realDraws) {
    if (
      d.status !== 'settled' &&
      !(includeClosedResults && d.status === 'locked' && Date.parse(d.reg_close_time) <= now)
    )
      continue;
    const seen = new Set<number>();
    for (const e of d.events) {
      if (seen.has(e.event_number)) {
        missing++;
        continue;
      }
      seen.add(e.event_number);
      const pick = e.pick?.pick,
        outcome = e.result?.outcome;
      if (
        e.cancelled ||
        !e.player_id ||
        !players.has(e.player_id) ||
        !pick ||
        !['1', 'X', '2', '1X', '12', 'X2'].includes(pick) ||
        !outcome ||
        !['1', 'X', '2'].includes(outcome) ||
        e.pick?.match_id !== e.match_id ||
        e.result?.match_id !== e.match_id
      ) {
        missing++;
        continue;
      }
      facts.push({
        draw: d.draw_number,
        seasonId: d.season_id,
        round: d.round_number,
        event: e.event_number,
        matchId: e.match_id,
        playerId: e.player_id,
        home: e.home_team?.trim() ?? '',
        away: e.away_team?.trim() ?? '',
        league: e.league?.trim() || null,
        pick,
        outcome,
        correct: pick.includes(outcome),
      });
      completeDraws.add(d.draw_number);
    }
  }
  return {
    facts,
    missing,
    draws: completeDraws.size,
    settledDraws: realDraws.filter((d) => d.status === 'settled').length,
    pendingDraws: realDraws.filter((d) => d.status !== 'settled').length,
    first:
      [...facts].sort(
        (a, b) =>
          (data.seasons.find((s) => s.id === a.seasonId)?.startYear ?? 0) -
            (data.seasons.find((s) => s.id === b.seasonId)?.startYear ?? 0) || a.round - b.round,
      )[0] ?? null,
  };
}
// null selects the team: each match contributes once, with its own denominator.
const dnaSample = (facts: MatchFact[], playerId: number | null) =>
  playerId === null ? facts : facts.filter((f) => f.playerId === playerId);
export function leagueStats(facts: MatchFact[], playerId: number | null): GroupStat[] {
  const sample = dnaSample(facts, playerId),
    groups = new Map<string, { count: number; correct: number }>();
  for (const f of sample) {
    const key = f.league ?? 'Okänd tävling',
      v = groups.get(key) ?? { count: 0, correct: 0 };
    v.count++;
    v.correct += Number(f.correct);
    groups.set(key, v);
  }
  return [...groups]
    .map(([key, v]) => ({
      key,
      ...v,
      share: percent(v.count, sample.length)!,
      accuracy: percent(v.correct, v.count)!,
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key, 'sv'));
}
export function clubStats(
  facts: MatchFact[],
  playerId: number | null,
  mode: 'owned' | 'win-included',
): GroupStat[] {
  const sample = dnaSample(facts, playerId),
    groups = new Map<string, { count: number; correct: number }>();
  for (const f of sample) {
    const clubs = new Set<string>();
    if (f.home && (mode === 'owned' || f.pick.includes('1'))) clubs.add(f.home);
    if (f.away && (mode === 'owned' || f.pick.includes('2'))) clubs.add(f.away);
    for (const key of clubs) {
      const v = groups.get(key) ?? { count: 0, correct: 0 };
      v.count++;
      v.correct += Number(f.correct);
      groups.set(key, v);
    }
  }
  return [...groups]
    .map(([key, v]) => ({
      key,
      ...v,
      share: percent(v.count, sample.length)!,
      accuracy: percent(v.correct, v.count)!,
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key, 'sv'));
}
export function pickProfile(facts: MatchFact[], playerId: number | null) {
  const sample = dnaSample(facts, playerId),
    singles = sample.filter((f) => f.pick.length === 1),
    halves = sample.filter((f) => f.pick.length === 2);
  return {
    total: sample.length,
    singles: singles.length,
    signs: ['1', 'X', '2'].map((sign) => {
      const rows = singles.filter((f) => f.pick === sign);
      return {
        sign,
        count: rows.length,
        correct: rows.filter((f) => f.correct).length,
        share: percent(rows.length, singles.length),
      };
    }),
    halves: { count: halves.length, correct: halves.filter((f) => f.correct).length },
  };
}

export function compareRivals(rounds: Round[], a: number, b: number, seasonIds: number[] = []) {
  const seasonOrder = new Map<number, number>(seasonIds.map((id, i) => [id, i]));
  for (const r of rounds)
    if (!seasonOrder.has(r.seasonId!)) seasonOrder.set(r.seasonId!, seasonOrder.size);
  const ordered = [...rounds].sort(
    (x, y) =>
      (seasonOrder.get(x.seasonId!) ?? 0) - (seasonOrder.get(y.seasonId!) ?? 0) ||
      x.roundNumber - y.roundNumber ||
      x.week - y.week ||
      x.id - y.id,
  );
  const points: RivalPoint[] = [];
  let aScore = 0,
    bScore = 0,
    aPossible = 0,
    bPossible = 0,
    aWins = 0,
    bWins = 0,
    ties = 0,
    aRun = 0,
    bRun = 0,
    aLongest = 0,
    bLongest = 0;
  let previous: Round | null = null;
  for (const r of ordered) {
    const pa = r.players.find((p) => p.id === a),
      pb = r.players.find((p) => p.id === b);
    if (!pa || !pb || !validResult(pa) || !validResult(pb) || a === b) {
      previous = null;
      aRun = bRun = 0;
      continue;
    }
    const difference = pa.score * pb.matchesPicked! - pb.score * pa.matchesPicked!;
    const winner = difference > 0 ? 'a' : difference < 0 ? 'b' : 'tie';
    if (!previous || r.seasonId !== previous.seasonId || r.roundNumber !== previous.roundNumber + 1)
      aRun = bRun = 0;
    if (winner === 'a') {
      aWins++;
      aRun++;
      bRun = 0;
    } else if (winner === 'b') {
      bWins++;
      bRun++;
      aRun = 0;
    } else {
      ties++;
      aRun = bRun = 0;
    }
    aLongest = Math.max(aLongest, aRun);
    bLongest = Math.max(bLongest, bRun);
    aScore += pa.score;
    bScore += pb.score;
    aPossible += pa.matchesPicked!;
    bPossible += pb.matchesPicked!;
    points.push({
      roundId: r.id,
      seasonId: r.seasonId!,
      roundNumber: r.roundNumber,
      winner,
      aScore,
      aPossible,
      bScore,
      bPossible,
    });
    previous = r;
  }
  return {
    points,
    aWins,
    bWins,
    ties,
    aLongest,
    bLongest,
    aScore,
    aPossible,
    bScore,
    bPossible,
    aAccuracy: percent(aScore, aPossible),
    bAccuracy: percent(bScore, bPossible),
  };
}

function bestRecord(candidates: MetricRecord[]): MetricRecord[] {
  if (!candidates.length) return [];
  const max = candidates.reduce((a, b) =>
    a.numerator * b.denominator >= b.numerator * a.denominator ? a : b,
  );
  return candidates.filter((c) => c.numerator * max.denominator === max.numerator * c.denominator);
}

export function boardStats(histories: SeasonHistory[], playerIds: number[]) {
  const rounds = [...histories]
    .sort((a, b) => a.season.startYear - b.season.startYear || a.season.id - b.season.id)
    .flatMap((h) => sorted(h.rounds));
  const teamRounds = rounds.filter(
    (r) => Number.isInteger(r.totalScore) && r.totalScore >= 0 && r.totalScore <= 13,
  );
  const best = teamRounds.length ? Math.max(...teamRounds.map((r) => r.totalScore)) : null;
  return {
    rounds: rounds.length,
    bestTeamScore: best,
    bestTeamRounds: teamRounds.filter((r) => r.totalScore === best),
    recentTeamRounds: teamRounds.slice(-5),
    teamAverage: teamRounds.length
      ? teamRounds.reduce((sum, r) => sum + r.totalScore, 0) / teamRounds.length
      : null,
    teamSample: teamRounds.length,
    players: playerIds.map((playerId) => {
      const entries = rounds.flatMap((r) =>
        r.players.filter((p) => p.id === playerId && validResult(p)),
      );
      const recent = entries.slice(-5);
      const score = entries.reduce((sum, p) => sum + p.score, 0);
      const matches = entries.reduce((sum, p) => sum + p.matchesPicked!, 0);
      const recentScore = recent.reduce((sum, p) => sum + p.score, 0);
      const recentMatches = recent.reduce((sum, p) => sum + p.matchesPicked!, 0);
      return {
        playerId,
        score,
        matches,
        rounds: entries.length,
        accuracy: percent(score, matches),
        fullPots: entries.filter((p) => p.score === p.matchesPicked).length,
        roundWins: rounds.filter((r) => getRoundWinners(alias(r)).includes(String(playerId)))
          .length,
        recentScore,
        recentMatches,
        recentRounds: recent.length,
        recentAccuracy: percent(recentScore, recentMatches),
      };
    }),
  };
}
export function records(histories: SeasonHistory[], playerIds: number[]) {
  const fullpots: MetricRecord[] = [],
    windows: MetricRecord[] = [],
    streaks: MetricRecord[] = [],
    leaders: MetricRecord[] = [];
  for (const playerId of playerIds) {
    let full = 0;
    for (const h of histories) {
      let run = 0,
        best = 0,
        lead = 0;
      let prior: number | null = null;
      for (let i = 0; i < h.rounds.length; i++) {
        const r = h.rounds[i],
          p = r.players.find((p) => p.id === playerId);
        if (p?.score === p?.matchesPicked && p) full++;
        const winners = getRoundWinners(alias(r));
        if (prior == null || r.roundNumber !== prior + 1) run = 0;
        run = winners.includes(String(playerId)) ? run + 1 : 0;
        best = Math.max(best, run);
        prior = r.roundNumber;
        if (r.players.length > 0 && h.frames[i + 1].leaders.includes(playerId)) lead++;
        const slice = h.rounds.slice(i, i + 5);
        if (
          slice.length === 5 &&
          slice.every(
            (x, j) =>
              x.roundNumber === r.roundNumber + j && x.players.some((p) => p.id === playerId),
          )
        ) {
          const ps = slice.map((x) => x.players.find((p) => p.id === playerId)!);
          const correct = ps.reduce((s, p) => s + p.score, 0),
            possible = ps.reduce((s, p) => s + p.matchesPicked!, 0);
          windows.push({
            playerIds: [playerId],
            value: percent(correct, possible)!,
            numerator: correct,
            denominator: possible,
            seasonId: h.season.id,
            from: r.roundNumber,
            to: slice[4].roundNumber,
          });
        }
      }
      if (lead)
        leaders.push({
          playerIds: [playerId],
          value: lead,
          numerator: lead,
          denominator: 1,
          seasonId: h.season.id,
          from: h.rounds[0].roundNumber,
          to: h.rounds.at(-1)!.roundNumber,
        });
      if (best)
        streaks.push({
          playerIds: [playerId],
          value: best,
          numerator: best,
          denominator: 1,
          seasonId: h.season.id,
          from: null,
          to: null,
        });
    }
    if (full)
      fullpots.push({
        playerIds: [playerId],
        value: full,
        numerator: full,
        denominator: 1,
        seasonId: null,
        from: null,
        to: null,
      });
  }
  return {
    fullpots: bestRecord(fullpots),
    windows: bestRecord(windows),
    streaks: bestRecord(streaks),
    leaders: bestRecord(leaders),
  };
}
