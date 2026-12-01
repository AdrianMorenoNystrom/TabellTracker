import { useMemo, useState } from 'react';
import { Slider } from '@svenskaspel/ui/react/slider';
import { SelectControl, SelectOption } from '../components/ui';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import { compareRivals, percent, rate, records } from './statistics';
import type { ExperienceData, MetricRecord, SeasonHistory } from './types';
import { useSeasonFilter } from './hooks';

export function Rivals({ data, histories }: { data: ExperienceData; histories: SeasonHistory[] }) {
  const [a, setA] = useState(data.players[0]?.id),
    [b, setB] = useState(data.players[1]?.id),
    [point, setPoint] = useState<number | null>(null);
  const [season, setSeason] = useSeasonFilter(histories.map((h) => h.season));
  const rounds = useMemo(
    () =>
      histories
        .flatMap((h) => h.rounds)
        .filter((r) => season === 'all' || r.seasonId === Number(season)),
    [histories, season],
  );
  const comparison = useMemo(
    () =>
      compareRivals(
        rounds,
        a ?? 0,
        b ?? 0,
        histories.map((h) => h.season.id),
      ),
    [rounds, a, b, histories],
  );
  const achievements = useMemo(
    () =>
      records(
        histories,
        data.players.map((p) => p.id),
      ),
    [histories, data.players],
  );
  const name = (id: number) => data.players.find((p) => p.id === id)?.name ?? '–';
  const chosen =
    comparison.points[
      Math.min(point ?? comparison.points.length - 1, comparison.points.length - 1)
    ];
  const count = comparison.points.length;
  const path = (who: 'a' | 'b') =>
    comparison.points
      .map(
        (p, i) =>
          `${i ? 'L' : 'M'}${48 + (count === 1 ? 280 : (i / (count - 1)) * 560)},${154 - (percent(who === 'a' ? p.aScore : p.bScore, who === 'a' ? p.aPossible : p.bPossible) ?? 0) * 1.3}`,
      )
      .join(' ');
  const details = (r: MetricRecord, kind: string) => (
    <>
      <strong>{r.playerIds.map(name).join(' / ')}</strong>
      <span>
        {r.seasonId
          ? data.seasons.find((s) => s.id === r.seasonId)?.name
          : 'Alla registrerade säsonger'}
        {r.from != null && kind === 'windows' ? ` · omgång ${r.from}–${r.to}` : ''}
        {kind === 'windows' ? ` · ${r.numerator}/${r.denominator} rätt` : ''}
      </span>
    </>
  );
  const recordItems = [
    { key: 'windows', label: 'Bästa femomgångsperiod', values: achievements.windows },
    { key: 'fullpots', label: 'Flest individuella fullpotter', values: achievements.fullpots },
    { key: 'streaks', label: 'Flest raka omgångsvinster', values: achievements.streaks },
  ];
  return (
    <section
      id="rivaliteter"
      className="experience-chapter rivals-chapter theme-stryktipset-vibrant"
      aria-labelledby="rivals-title"
    >
      <header className="chapter-heading">
        <span className="chapter-number">04</span>
        <h2 id="rivals-title">Rivaliteter och rekord</h2>
      </header>
      <div className="rival-controls">
        <label>
          Spelare 1
          <SelectControl
            aria-label="Rival spelare 1"
            value={a}
            onChange={(e) => {
              setA(Number(e.target.value));
              setPoint(null);
            }}
          >
            {data.players.map((p) => (
              <SelectOption key={p.id} value={p.id} disabled={p.id === b}>
                {p.name}
              </SelectOption>
            ))}
          </SelectControl>
        </label>
        <span className="versus" aria-hidden="true">
          /
        </span>
        <label>
          Spelare 2
          <SelectControl
            aria-label="Rival spelare 2"
            value={b}
            onChange={(e) => {
              setB(Number(e.target.value));
              setPoint(null);
            }}
          >
            {data.players.map((p) => (
              <SelectOption key={p.id} value={p.id} disabled={p.id === a}>
                {p.name}
              </SelectOption>
            ))}
          </SelectControl>
        </label>
        <label>
          Period
          <SelectControl
            aria-label="Period för rivaliteter"
            value={season}
            onChange={(e) => {
              setSeason(e.target.value);
              setPoint(null);
            }}
          >
            <SelectOption value="all">Alla säsonger</SelectOption>
            {histories.map((h) => (
              <SelectOption key={h.season.id} value={h.season.id}>
                {h.season.name}
              </SelectOption>
            ))}
          </SelectControl>
        </label>
      </div>
      <div
        className="rival-scoreboard"
        style={
          {
            '--a-color': avatarColor(name(a ?? 0)),
            '--b-color': avatarColor(name(b ?? 0)),
          } as React.CSSProperties
        }
      >
        <div className="rival-person rival-a">
          <h3>{name(a ?? 0)}</h3>
          <strong>{comparison.aWins}</strong>
          <span>bättre omgångar</span>
          <p>
            {rate(comparison.aAccuracy)}
            <small>
              {comparison.aScore}/{comparison.aPossible} rätt
            </small>
          </p>
        </div>
        <div className="rival-ties">
          <strong>{comparison.ties}</strong>
          <span>lika</span>
          <p>
            {count} gemensamma
            <br />
            omgångar
          </p>
        </div>
        <div className="rival-person rival-b">
          <h3>{name(b ?? 0)}</h3>
          <strong>{comparison.bWins}</strong>
          <span>bättre omgångar</span>
          <p>
            {rate(comparison.bAccuracy)}
            <small>
              {comparison.bScore}/{comparison.bPossible} rätt
            </small>
          </p>
        </div>
        {count > 0 && (
          <div
            className="rival-outcomes"
            role="img"
            aria-label={`${name(a ?? 0)} ${comparison.aWins}, lika ${comparison.ties}, ${name(b ?? 0)} ${comparison.bWins}`}
          >
            <span style={{ width: `${(comparison.aWins / count) * 100}%` }} />
            <span style={{ width: `${(comparison.ties / count) * 100}%` }} />
            <span style={{ width: `${(comparison.bWins / count) * 100}%` }} />
          </div>
        )}
      </div>
      <p className="chapter-note">
        Bättre omgång = högre rätt / tippade matcher i samma omgång. Totalsiffrorna avser endast
        gemensamma omgångar.
      </p>
      {chosen && (
        <div className="rival-development">
          <div className="rival-chart-title">
            <h3>Träffsäkerhet över gemensamma omgångar</h3>
            <output aria-live="polite">
              {data.seasons.find((s) => s.id === chosen.seasonId)?.name} · omgång{' '}
              {chosen.roundNumber}
            </output>
          </div>
          <svg
            viewBox="0 0 640 180"
            role="img"
            aria-label={`Ackumulerad träffsäkerhet: ${name(a ?? 0)} ${rate(percent(chosen.aScore, chosen.aPossible))}, ${name(b ?? 0)} ${rate(percent(chosen.bScore, chosen.bPossible))}`}
          >
            {[0, 50, 100].map((y) => (
              <g key={y}>
                <line x1="48" x2="608" y1={154 - y * 1.3} y2={154 - y * 1.3} />
                <text x="0" y={158 - y * 1.3}>
                  {y}%
                </text>
              </g>
            ))}
            <path d={path('a')} style={{ stroke: avatarColor(name(a ?? 0)) }} />
            <path d={path('b')} style={{ stroke: avatarColor(name(b ?? 0)) }} />
            <line
              className="rival-cursor"
              x1={
                48 + (count === 1 ? 280 : (comparison.points.indexOf(chosen) / (count - 1)) * 560)
              }
              x2={
                48 + (count === 1 ? 280 : (comparison.points.indexOf(chosen) / (count - 1)) * 560)
              }
              y1="24"
              y2="154"
            />
          </svg>
          <Slider
            min={0}
            max={Math.max(1, count - 1)}
            step={1}
            value={comparison.points.indexOf(chosen)}
            disabled={count < 2}
            onValueChange={(v) => setPoint(Number(v))}
            aria-label="Utforska rivalernas omgångar"
            aria-valuetext={`Omgång ${chosen.roundNumber}`}
          />
          <div className="rival-selected">
            <span>
              {name(a ?? 0)} {rate(percent(chosen.aScore, chosen.aPossible))} · {chosen.aScore}/
              {chosen.aPossible}
            </span>
            <span>
              {name(b ?? 0)} {rate(percent(chosen.bScore, chosen.bPossible))} · {chosen.bScore}/
              {chosen.bPossible}
            </span>
          </div>
          <p className="chapter-note">
            Längsta följd av bättre omgångar: {name(a ?? 0)} {comparison.aLongest} · {name(b ?? 0)}{' '}
            {comparison.bLongest}. Lika, saknade omgångar och säsongsbyte bryter följden.
          </p>
        </div>
      )}
      {!count && (
        <p className="experience-empty">Inga gemensamma registrerade omgångar i perioden.</p>
      )}
      <section className="records" aria-labelledby="records-title">
        <h3 id="records-title">Rekord</h3>
        {achievements.leaders.length > 0 && (
          <div className="featured-record">
            <span className="record-number">{achievements.leaders[0].value}</span>
            <div>
              <h4>Flest omgångar i registrerad ledning</h4>
              {achievements.leaders.map((r, i) => (
                <div key={i} className="record-owner">
                  {details(r, 'leaders')}
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="record-list">
          {recordItems.map((item) => (
            <div key={item.key} className="record-line">
              <h4>{item.label}</h4>
              {item.values.length ? (
                <>
                  <strong className="record-value">
                    {item.key === 'windows' ? rate(item.values[0].value) : item.values[0].value}
                  </strong>
                  <div>
                    {item.values.length === 1 ? (
                      <div className="record-owner">{details(item.values[0], item.key)}</div>
                    ) : (
                      <details>
                        <summary>{item.values.length} delade rekord</summary>
                        {item.values.map((r, i) => (
                          <div className="record-owner" key={i}>
                            {details(r, item.key)}
                          </div>
                        ))}
                      </details>
                    )}
                  </div>
                </>
              ) : (
                <span>Underlag saknas</span>
              )}
            </div>
          ))}
        </div>
        <p className="chapter-note">
          Fullpott = 3/3 eller 4/4. Femomgångsperioder kräver fem registrerade omgångar i
          nummerföljd inom samma säsong. Omgångsvinster följer appens regel om flest rätt och kan
          vara delade. Alla rekord gäller dokumenterade spelarresultat.
        </p>
      </section>
    </section>
  );
}
