import { useMemo } from 'react';
import { Card, CardContent } from '@svenskaspel/ui/react/card';
import { SelectControl, SelectOption } from '../components/ui';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import { boardStats, rate, type prepareHistory } from './statistics';
import type { ExperienceData } from './types';
import { LeagueDetails } from './LeagueDetails';
import { useSeasonFilter } from './hooks';

export function Board({
  data,
  prepared,
}: {
  data: ExperienceData;
  prepared: ReturnType<typeof prepareHistory>;
}) {
  const [season, setSeason] = useSeasonFilter(prepared.histories.map((h) => h.season));
  const histories = useMemo(
    () => prepared.histories.filter((h) => season === 'all' || h.season.id === Number(season)),
    [prepared, season],
  );
  const stats = useMemo(
    () =>
      boardStats(
        histories,
        data.players.map((p) => p.id),
      ),
    [histories, data.players],
  );
  const roundLabel = (r: (typeof stats.bestTeamRounds)[number]) =>
    `${data.seasons.find((s) => s.id === r.seasonId)?.name ?? r.seasonName ?? '–'} · omgång ${r.roundNumber}`;
  return (
    <section
      id="ligan"
      className="experience-board experience-chapter theme-stryktipset-vibrant"
      aria-labelledby="experience-title"
    >
      <header className="chapter-heading">
        <span className="chapter-number">01</span>
        <h1 id="experience-title">Statistik</h1>
        <label className="board-period">
          Period
          <SelectControl
            aria-label="Period för statistikboarden"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
          >
            <SelectOption value="all">Alla säsonger</SelectOption>
            {prepared.histories.map((h) => (
              <SelectOption key={h.season.id} value={h.season.id}>
                {h.season.name}
              </SelectOption>
            ))}
          </SelectControl>
        </label>
      </header>
      <div className="board-headline">
        <div className="board-best">
          <h2>Bästa lagomgång</h2>
          <div className="board-score">
            <strong>{stats.bestTeamScore ?? '–'}</strong>
            <span>/13 rätt</span>
          </div>
          {stats.bestTeamRounds.length > 0 ? (
            <div className="board-best-rounds">
              <span>{roundLabel(stats.bestTeamRounds[0])}</span>
              {stats.bestTeamRounds.length > 1 && (
                <details>
                  <summary>
                    Ytterligare {stats.bestTeamRounds.length - 1} med samma resultat
                  </summary>
                  {stats.bestTeamRounds.slice(1).map((r) => (
                    <p key={r.id}>{roundLabel(r)}</p>
                  ))}
                </details>
              )}
            </div>
          ) : (
            <p className="chapter-note">Inga registrerade lagresultat.</p>
          )}
          <p className="board-average">
            {stats.teamAverage == null
              ? '–'
              : stats.teamAverage.toLocaleString('sv-SE', { maximumFractionDigits: 1 })}{' '}
            rätt i snitt <span>· {stats.teamSample} registrerade omgångar</span>
          </p>
        </div>
        <div className="board-recent">
          <h2>Senaste omgångarna</h2>
          <ol>
            {stats.recentTeamRounds.map((r) => (
              <li key={r.id}>
                <span>{roundLabel(r)}</span>
                <strong>
                  {r.totalScore}
                  <small>/13</small>
                </strong>
                <span className="board-result-track" aria-hidden="true">
                  <i style={{ width: `${(r.totalScore / 13) * 100}%` }} />
                </span>
              </li>
            ))}
          </ol>
          {!stats.recentTeamRounds.length && (
            <p className="chapter-note">Inga registrerade lagresultat.</p>
          )}
        </div>
      </div>
      <div className="board-player-heading">
        <h2>Spelarna</h2>
        <span>{stats.rounds} registrerade omgångar i urvalet</span>
      </div>
      <div className="board-players">
        {stats.players.map((p) => {
          const name = data.players.find((person) => person.id === p.playerId)?.name ?? '–';
          return (
            <Card
              key={p.playerId}
              hasPadding={false}
              className="board-player theme-stryktipset-light"
              style={{ '--player-color': avatarColor(name) } as React.CSSProperties}
            >
              <CardContent>
                <h3>{name}</h3>
                <span className="board-stat-label">Träffsäkerhet</span>
                <strong className="board-player-rate">{rate(p.accuracy)}</strong>
                <span className="board-stat-label">
                  {p.score}/{p.matches} rätt · {p.rounds} omgångar
                </span>
                <dl>
                  <div>
                    <dt>Fullpotter</dt>
                    <dd>{p.fullPots}</dd>
                  </div>
                  <div>
                    <dt>Omgångsvinster</dt>
                    <dd>{p.roundWins}</dd>
                  </div>
                </dl>
                <div className="board-player-form">
                  <span>
                    {p.recentRounds
                      ? `Senaste ${p.recentRounds} registrerade`
                      : 'Inget formunderlag'}
                  </span>
                  <strong>{rate(p.recentAccuracy)}</strong>
                  <small>
                    {p.recentScore}/{p.recentMatches} rätt
                  </small>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="chapter-note">
        Fullpott = 3/3 eller 4/4. Omgångsvinster följer flest rätt och kan vara delade. Saknade
        spelarresultat fylls inte i.
      </p>
      <LeagueDetails prepared={prepared} />
    </section>
  );
}
