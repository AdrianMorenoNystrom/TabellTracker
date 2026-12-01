import type { SupabaseClient } from '@supabase/supabase-js';
import type { Season } from '../../../src/app/interfaces/season';
import { ROUND_SELECT, mapRound, type RawRound } from '../services/round-query';
import type { ArchiveDraw, ArchiveEvent, ExperienceData, Person } from './types';

export const ARCHIVE_SELECT = `draw_number,season_id,round_number,round_id,status,reg_close_time,
  live_events(event_number,match_id,home_team,away_team,league,country,kickoff,player_id,cancelled,
    live_picks(pick,match_id,revision,updated_at),live_results(outcome,match_id,updated_at,manual))`;
const one = <T>(value: T | T[] | null): T | null =>
  Array.isArray(value) ? (value[0] ?? null) : value;

// Every page has a stable unique order. A full page always probes the next page.
export async function readPages<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: unknown; error: unknown; count?: number | null }>,
  size = 200,
): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ;) {
    const result = await page(offset, offset + size - 1);
    if (result.error) throw result.error;
    if (!Array.isArray(result.data)) throw new Error('Statistiksvaret har ett oväntat format.');
    rows.push(...(result.data as T[]));
    offset += result.data.length;
    if (
      result.data.length === 0 ||
      (result.count != null ? offset >= result.count : result.data.length < size)
    )
      return rows;
  }
}
export async function loadExperience(
  client: SupabaseClient,
  signal: AbortSignal,
): Promise<ExperienceData> {
  const [players, seasons, rawRounds, archive] = await Promise.all([
    readPages<Person>((a, b) =>
      client
        .from('players')
        .select('id,name', { count: 'exact' })
        .order('id')
        .range(a, b)
        .abortSignal(signal),
    ),
    readPages<{
      id: number;
      name: string;
      start_year: number;
      end_year: number;
      is_current: boolean;
    }>((a, b) =>
      client
        .from('seasons')
        .select('id,name,start_year,end_year,is_current', { count: 'exact' })
        .order('id')
        .range(a, b)
        .abortSignal(signal),
    ),
    readPages<RawRound>((a, b) =>
      client
        .from('rounds')
        .select(ROUND_SELECT, { count: 'exact' })
        .order('id')
        .range(a, b)
        .abortSignal(signal),
    ),
    // Archive access failure must not hide the older result history.
    readPages<Record<string, unknown>>((a, b) =>
      client
        .from('live_draws')
        .select(ARCHIVE_SELECT, { count: 'exact' })
        .order('draw_number')
        .range(a, b)
        .abortSignal(signal),
    )
      .then((rows) => ({ rows, error: null as string | null }))
      .catch((error: Error) => ({
        rows: [],
        error: error.message || 'Matcharkivet kunde inte läsas.',
      })),
  ]);
  const draws = archive.rows.map((raw) => ({
    ...raw,
    events: ((raw.live_events ?? []) as Record<string, unknown>[]).map((e) => ({
      ...e,
      pick: one(e.live_picks),
      result: one(e.live_results),
    })) as unknown as ArchiveEvent[],
  })) as unknown as ArchiveDraw[];
  return {
    players,
    seasons: seasons.map((s) => ({
      id: s.id,
      name: s.name,
      startYear: s.start_year,
      endYear: s.end_year,
      isCurrent: s.is_current,
    })) as Season[],
    rounds: rawRounds.map(mapRound),
    // Explicit synthetic fixture identities, never guessed from club/league names.
    draws: draws.filter((d) => !d.events.some((e) => e.match_id?.startsWith('dev-test-'))),
    matchError: archive.error,
  };
}
