import { useEffect, useRef, useState } from 'react';
import { Action, SelectControl, SelectOption } from '../components/ui';
import { useCompact, useScrollFrames } from './hooks';
import { rate } from './statistics';
import type { Person, SeasonHistory } from './types';
import { avatarColor } from '../../../src/app/utils/avatar-color';

export function History({ histories, players }: { histories: SeasonHistory[]; players: Person[] }) {
  const [seasonId, setSeasonId] = useState(
    () => histories.find((h) => h.season.isCurrent)?.season.id ?? histories.at(-1)?.season.id,
  );
  const history = histories.find((h) => h.season.id === seasonId) ?? histories.at(-1);
  const compact = useCompact();
  const [index, setIndex] = useState(compact ? (history?.frames.length ?? 1) - 1 : 0),
    [follow, setFollow] = useState(!compact);
  useEffect(() => {
    if (compact) setFollow(false);
  }, [compact]);
  const pitch = compact ? 72 : 94;
  const root = useRef<HTMLElement>(null);
  useScrollFrames(root, history?.frames.length ?? 0, follow, setIndex);
  if (!history)
    return (
      <section id="historik" className="experience-chapter experience-empty">
        <h2>Historik</h2>
        <p>Inga registrerade spelarresultat.</p>
      </section>
    );
  const current = Math.min(index, history.frames.length - 1),
    frame = history.frames[current];
  const name = (id: number) => players.find((p) => p.id === id)?.name ?? '–';
  function choose(i: number) {
    setIndex(Math.max(0, Math.min(history!.frames.length - 1, i)));
    setFollow(false);
  }
  const leaders = frame.leaders.map(name).join(' / ');
  return (
    <section
      id="historik"
      ref={root}
      className="history-scroll theme-stryktipset-vibrant"
      aria-labelledby="history-title"
    >
      <div className="history-stage experience-chapter">
        <header className="chapter-heading">
          <span className="chapter-number">02</span>
          <h2 id="history-title">Historik</h2>
          <label className="season-control">
            Säsong
            <SelectControl
              aria-label="Säsong för historiken"
              value={history.season.id}
              onChange={(e) => {
                setSeasonId(Number(e.target.value));
                setIndex(0);
                setFollow(false);
              }}
            >
              {histories.map((h) => (
                <SelectOption key={h.season.id} value={h.season.id}>
                  {h.season.name}
                </SelectOption>
              ))}
            </SelectControl>
          </label>
        </header>
        <div className="race-title">
          <div>
            <span className="eyebrow-label">Registrerad tabell</span>
            <output aria-live="polite" className="race-round">
              {frame.roundNumber == null ? (
                'Före start'
              ) : (
                <>
                  Omgång <strong>{frame.roundNumber}</strong>
                </>
              )}
            </output>
          </div>
          <span className="race-context">Flest rätt · färre matcher vid lika</span>
        </div>
        <div
          className="race"
          role="list"
          data-round-id={frame.roundId ?? 'start'}
          aria-label={`Tabell ${history.season.name}, ${frame.roundNumber == null ? 'före start' : 'omgång ' + frame.roundNumber}`}
          style={{ height: Math.max(3, history.playerIds.length) * pitch }}
        >
          <div className="race-grid" aria-hidden="true">
            <span>0</span>
            <span>{Math.ceil(history.maxScore / 2)}</span>
            <span>{history.maxScore} rätt</span>
          </div>
          {frame.entries.map((entry, order) => (
            <div
              role="listitem"
              data-player-id={entry.playerId}
              key={entry.playerId}
              className="race-player"
              style={
                {
                  transform: `translateY(${order * pitch}px)`,
                  '--player-color': avatarColor(name(entry.playerId)),
                } as React.CSSProperties
              }
            >
              <div className="race-row-label">
                <span className="race-placement">
                  {entry.placement == null ? '–' : '#' + entry.placement}
                </span>
                <strong>{name(entry.playerId)}</strong>
                <span className="race-score">
                  {entry.score == null ? '–' : entry.score}
                  <small> rätt</small>
                </span>
              </div>
              <div className="race-track">
                <span style={{ width: `${((entry.score ?? 0) / history.maxScore) * 100}%` }} />
              </div>
              <span className="race-denominator">
                {entry.matches
                  ? `${entry.matches} matcher · ${rate(entry.accuracy)}`
                  : current === 0
                    ? 'Före första registrerade omgången'
                    : 'Ingen registrerad rad'}
              </span>
            </div>
          ))}
        </div>
        <div className="lead-event" aria-live="polite">
          {current > 0 && frame.leadChanged ? (
            <>
              <span className="event-mark" /> {leaders} ·{' '}
              {current === 1 ? 'i registrerad ledning' : 'ledarskifte'}
            </>
          ) : current > 0 ? (
            <>{leaders} · i registrerad ledning</>
          ) : (
            <span>Rätt och tippade matcher ackumuleras per omgång.</span>
          )}
        </div>
        <div className="history-controls">
          <Action
            size="sm"
            disabled={current === 0}
            onClick={() => choose(current - 1)}
            aria-label="Föregående historikomgång"
          >
            ←
          </Action>
          <label>
            Omgång
            <SelectControl
              aria-label="Välj historikomgång"
              value={frame.roundId ?? 'start'}
              onChange={(e) =>
                choose(
                  e.target.value === 'start'
                    ? 0
                    : history.frames.findIndex((f) => f.roundId === Number(e.target.value)),
                )
              }
            >
              <SelectOption value="start">Före start</SelectOption>
              {history.rounds.map((r) => (
                <SelectOption key={r.id} value={r.id}>
                  Omgång {r.roundNumber} · vecka {r.week}
                </SelectOption>
              ))}
            </SelectControl>
          </label>
          <Action
            size="sm"
            disabled={current === history.frames.length - 1}
            onClick={() => choose(current + 1)}
            aria-label="Nästa historikomgång"
          >
            →
          </Action>
          <Action
            size="sm"
            variant={follow ? 'secondary' : 'outline'}
            aria-pressed={follow}
            onClick={() => setFollow((v) => !v)}
          >
            Följ scroll
          </Action>
        </div>
        <p className="chapter-note">
          Träffsäkerhet = rätt / tippade matcher. Saknade spelarresultat fylls inte i.
        </p>
      </div>
    </section>
  );
}
