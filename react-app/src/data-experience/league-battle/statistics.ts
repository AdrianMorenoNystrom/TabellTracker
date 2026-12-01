import { matchFacts, percent } from '../statistics';
import type { ArchiveDraw, ArchiveEvent, ExperienceData, MatchFact } from '../types';
export type PickFilter = 'all' | 'singles' | 'halves';
export interface Competition {
  key: string;
  name: string;
  country: string;
  kind: 'Liga' | 'Cup' | 'Tävling';
  identifiedBy: 'id' | 'name';
}
export interface BattleFact extends MatchFact {
  competition: Competition;
  kickoff: string | null;
  manual: boolean;
}
const clean = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ');
export function competitionOf(event: ArchiveEvent): Competition | null {
  let name = clean(event.league ?? '');
  if (/^(?:unknown(?: competition| league)?|okänd(?: tävling| liga)?|n\/a|null|-)$/i.test(name))
    name = '';
  let country = clean(event.country ?? '').toUpperCase();
  if (['EN', 'ENG', 'ENGLAND', 'GBR'].includes(country)) country = 'GB';
  if (/^england\s*[·:]\s*/i.test(name)) {
    if (country && country !== 'GB') return null;
    country = 'GB';
    name = name.replace(/^england\s*[·:]\s*/i, '');
  }
  const aliases: Record<string, string> = {
    'english premier league': 'Premier League',
    'premier league': 'Premier League',
    'the championship': 'Championship',
    championship: 'Championship',
    'league 1': 'League One',
    'league one': 'League One',
    'league 2': 'League Two',
    'league two': 'League Two',
    'the fa cup': 'FA Cup',
    'fa cup': 'FA Cup',
  };
  if (/^english premier league$/i.test(name)) country = country || 'GB';
  name = aliases[name.toLowerCase()] ?? name;
  const id = event.competition_id;
  const hasId =
    (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) ||
    (typeof id === 'string' && id.trim().length > 0);
  if (!name && !hasId) return null;
  const kind = /\bcup\b|champions league|europa league|conference league/i.test(name)
    ? 'Cup'
    : /premier league|championship|league one|league two|bundesliga|la liga|serie a|ligue 1|eredivisie/i.test(
          name,
        )
      ? 'Liga'
      : 'Tävling';
  return {
    key: hasId ? `id:${id}` : `name:${country || '?'}:${name.toLocaleLowerCase('sv-SE')}`,
    name: name || `Tävling ${id}`,
    country,
    kind,
    identifiedBy: hasId ? 'id' : 'name',
  };
}
const stamp = (s: string | undefined) =>
  Number.isFinite(Date.parse(s ?? '')) ? Date.parse(s!) : 0;
const pickSignature = (e: ArchiveEvent) =>
  JSON.stringify([
    e.match_id,
    e.player_id,
    e.pick?.pick,
    e.pick?.match_id,
    e.cancelled,
    e.league,
    e.country,
    e.kickoff,
    e.competition_id,
  ]);
const resultSignature = (e: ArchiveEvent) =>
  JSON.stringify([e.result?.match_id, e.result?.outcome, e.result?.manual ?? false]);
function latest(events: ArchiveEvent[]): ArchiveEvent | null {
  const order = (a: ArchiveEvent, b: ArchiveEvent) =>
    (b.pick?.revision ?? 0) - (a.pick?.revision ?? 0) ||
    stamp(b.pick?.updated_at) - stamp(a.pick?.updated_at);
  const ordered = [...events].sort(order),
    first = ordered[0];
  if (events.some((e) => e.match_id !== first.match_id)) return null;
  if (ordered.some((e) => order(first, e) === 0 && pickSignature(e) !== pickSignature(first)))
    return null;
  // Pick revision and official result correction are independent clocks.
  const results = [...events]
    .filter((e) => e.result)
    .sort((a, b) => stamp(b.result?.updated_at) - stamp(a.result?.updated_at));
  const result = results[0];
  if (
    result &&
    results.some(
      (e) =>
        stamp(e.result?.updated_at) === stamp(result.result?.updated_at) &&
        resultSignature(e) !== resultSignature(result),
    )
  )
    return null;
  return { ...first, result: result?.result ?? null };
}
export function battleArchive(data: ExperienceData, now = Date.now()) {
  const groups = new Map<number, ArchiveDraw[]>();
  for (const d of data.draws) {
    const list = groups.get(d.draw_number) ?? [];
    list.push(d);
    groups.set(d.draw_number, list);
  }
  const draws: ArchiveDraw[] = [];
  let duplicates = 0,
    ambiguous = 0;
  for (const rows of groups.values()) {
    const first = rows[0];
    if (
      rows.some(
        (d) =>
          d.season_id !== first.season_id ||
          d.round_number !== first.round_number ||
          d.status !== first.status,
      )
    ) {
      ambiguous += rows.reduce((s, d) => s + d.events.length, 0);
      continue;
    }
    const slots = new Map<number, ArchiveEvent[]>();
    for (const e of rows.flatMap((d) => d.events)) {
      const list = slots.get(e.event_number) ?? [];
      list.push(e);
      slots.set(e.event_number, list);
    }
    const events: ArchiveEvent[] = [];
    for (const list of slots.values()) {
      duplicates += list.length - 1;
      const e = latest(list);
      if (e) events.push(e);
      else ambiguous++;
    }
    const matches = new Map<string, ArchiveEvent[]>();
    for (const e of events) {
      const key = `${e.match_id}:${e.player_id}`;
      const list = matches.get(key) ?? [];
      list.push(e);
      matches.set(key, list);
    }
    const unique: ArchiveEvent[] = [];
    for (const list of matches.values()) {
      duplicates += list.length - 1;
      const e = latest(list);
      if (e) unique.push(e);
      else ambiguous++;
    }
    draws.push({ ...first, events: unique });
  }
  const archive = matchFacts({ ...data, draws }, { includeClosedResults: true, now });
  const source = new Map(
    draws.flatMap((d) => d.events.map((e) => [`${d.draw_number}:${e.event_number}`, e] as const)),
  );
  let missingCompetition = 0,
    missingId = 0,
    future = 0;
  const facts: BattleFact[] = [];
  for (const f of archive.facts) {
    const e = source.get(`${f.draw}:${f.event}`)!;
    if (Number.isFinite(Date.parse(e.kickoff ?? '')) && Date.parse(e.kickoff!) > now) {
      future++;
      continue;
    }
    const competition = competitionOf(e);
    if (!competition) {
      missingCompetition++;
      continue;
    }
    if (competition.identifiedBy === 'name') missingId++;
    facts.push({ ...f, competition, kickoff: e.kickoff, manual: e.result?.manual === true });
  }
  return {
    facts,
    duplicates,
    ambiguous,
    missingCompetition,
    missingId,
    invalid: archive.missing + future,
    eligibleSeasons: [...new Set(facts.map((f) => f.seasonId))],
  };
}
export function filterBattle(facts: BattleFact[], season: string, kind: PickFilter) {
  return facts.filter(
    (f) =>
      (season === 'all' || f.seasonId === Number(season)) &&
      (kind === 'all' || f.pick.length === (kind === 'singles' ? 1 : 2)),
  );
}
export function battleRows(facts: BattleFact[], playerIds: number[]) {
  const competitions = new Map<string, Competition>();
  for (const f of facts) competitions.set(f.competition.key, f.competition);
  return [...competitions.values()]
    .map((competition) => competitionRow(facts, playerIds, competition))
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.competition.name.localeCompare(b.competition.name, 'sv') ||
        a.competition.key.localeCompare(b.competition.key),
    );
}
export function competitionRow(facts: BattleFact[], playerIds: number[], competition: Competition) {
  const matches = facts.filter((f) => f.competition.key === competition.key);
  const cells = playerIds.map((playerId) => {
    const list = matches.filter((f) => f.playerId === playerId),
      correct = list.filter((f) => f.correct).length;
    return {
      playerId,
      correct,
      count: list.length,
      accuracy: percent(correct, list.length),
      qualified: list.length >= 10,
    };
  });
  const qualified = cells.filter((c) => c.qualified);
  const best = qualified.reduce<(typeof cells)[number] | null>(
    (a, b) => (!a || b.correct * a.count > a.correct * b.count ? b : a),
    null,
  );
  const leaders = best
    ? qualified
        .filter((c) => c.correct * best.count === best.correct * c.count)
        .map((c) => c.playerId)
    : [];
  return { competition, total: matches.length, cells, leaders };
}
