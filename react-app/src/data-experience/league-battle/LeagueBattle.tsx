import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Action, SelectControl, SelectOption, Toggle, ToggleGroup } from '../../components/ui';
import { avatarColor } from '../../../../src/app/utils/avatar-color';
import { rate } from '../statistics';
import { useReducedMotion, useSeasonFilter } from '../hooks';
import type { ExperienceData } from '../types';
import {
  battleArchive,
  battleRows,
  competitionRow,
  filterBattle,
  type PickFilter,
  type Competition,
  type BattleFact,
} from './statistics';
import './league-battle.scss';

const heat = (accuracy: number | null): CSSProperties => {
  if (accuracy === null)
    return { background: 'var(--layer-neutral)', color: 'var(--surface-fg-muted)' };
  const bucket = Math.min(5, Math.floor(accuracy / 20)),
    mix = [5, 18, 32, 48, 75, 100][bucket];
  return {
    background: `color-mix(in srgb, var(--primary) ${mix}%, var(--surface-base))`,
    color: bucket >= 4 ? '#fff' : 'var(--surface-fg)',
  };
};
function date(value: string | null) {
  return value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short' }).format(new Date(value))
    : null;
}

export function LeagueBattle({ data }: { data: ExperienceData }) {
  const archive = useMemo(() => battleArchive(data), [data]);
  const seasons = data.seasons
    .filter((s) => archive.eligibleSeasons.includes(s.id))
    .sort((a, b) => a.startYear - b.startYear || a.id - b.id);
  const [season, setSeason] = useSeasonFilter(seasons);
  const [kind, setKind] = useState<PickFilter>('all'),
    [competition, setCompetition] = useState<Competition | null>(null),
    [playerId, setPlayerId] = useState<number | null>(null);
  const ids = useMemo(() => data.players.map((p) => p.id), [data.players]);
  const facts = useMemo(() => filterBattle(archive.facts, season, kind), [archive, season, kind]);
  const rows = useMemo(() => battleRows(facts, ids), [facts, ids]);
  const allRows = useMemo(() => battleRows(archive.facts, ids), [archive, ids]);
  const duel = useMemo(
    () => (competition ? competitionRow(facts, ids, competition) : null),
    [facts, ids, competition],
  );
  const reduced = useReducedMotion(),
    history = useRef<HTMLElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    matrix = useRef<HTMLDivElement>(null),
    returnTo = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setReady(true));
    });
    if (competition) title.current?.focus({ preventScroll: true });
    else if (returnTo.current) {
      const button = [
        ...(matrix.current?.querySelectorAll<HTMLButtonElement>('[data-competition]') ?? []),
      ].find((el) => el.dataset.competition === returnTo.current);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      returnTo.current = null;
    }
    return () => cancelAnimationFrame(raf);
  }, [competition?.key]);
  useEffect(() => {
    if (playerId !== null && history.current) {
      const rect = history.current.getBoundingClientRect();
      if (rect.bottom > innerHeight || rect.top < 60)
        history.current.scrollIntoView({
          behavior: reduced ? 'instant' : 'smooth',
          block: 'start',
        });
    }
  }, [playerId, competition?.key]);
  const matches =
    competition && playerId !== null
      ? facts
          .filter((f) => f.competition.key === competition.key && f.playerId === playerId)
          .sort(
            (a, b) =>
              (data.seasons.find((s) => s.id === a.seasonId)?.startYear ?? 0) -
                (data.seasons.find((s) => s.id === b.seasonId)?.startYear ?? 0) ||
              a.round - b.round ||
              a.event - b.event,
          )
      : [];
  const person = (id: number) => data.players.find((p) => p.id === id)?.name ?? '–';
  const open = (c: Competition) => {
    setCompetition(c);
    setPlayerId(null);
    setReady(reduced);
  };
  const ordered = duel
    ? [...duel.cells].sort((a, b) =>
        a.accuracy === null
          ? b.accuracy === null
            ? ids.indexOf(a.playerId) - ids.indexOf(b.playerId)
            : 1
          : b.accuracy === null
            ? -1
            : b.correct * a.count - a.correct * b.count ||
              ids.indexOf(a.playerId) - ids.indexOf(b.playerId),
      )
    : [];
  return (
    <section
      id="ligakampen"
      className="league-battle experience-chapter theme-stryktipset-light"
      aria-labelledby="league-battle-title"
    >
      <header className="battle-heading">
        <div>
          <span className="battle-eyebrow">Tävlingar</span>
          <h1 id="league-battle-title" tabIndex={-1}>
            Ligakampen
          </h1>
        </div>
        <span>
          {facts.length} avgjorda matchtips · {rows.length} tävlingar
        </span>
      </header>
      <div className="battle-filters">
        <label>
          Säsong
          <SelectControl
            aria-label="Säsong för Ligakampen"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
          >
            <SelectOption value="all">Alla tillgängliga säsonger</SelectOption>
            {seasons.map((s) => (
              <SelectOption key={s.id} value={s.id}>
                {s.name}
              </SelectOption>
            ))}
          </SelectControl>
        </label>
        <ToggleGroup
          aria-label="Tipstyp för Ligakampen"
          value={kind}
          onChange={(v) => setKind(v as PickFilter)}
        >
          <Toggle value="all">Alla</Toggle>
          <Toggle value="singles">Spikar</Toggle>
          <Toggle value="halves">Halvor</Toggle>
        </ToggleGroup>
      </div>
      {data.matchError ? (
        <p role="status" className="battle-empty">
          Ligakampen kunde inte laddas. Matcharkivet är inte tillgängligt.
        </p>
      ) : !archive.facts.length ? (
        <div className="battle-empty">
          <h3>Inget matchunderlag för Ligakampen</h3>
          <p>Endast stängda kuponger med giltiga ägda tips och verifierade sluttecken ingår.</p>
        </div>
      ) : competition && duel ? (
        <>
          <div className="battle-duel-heading">
            <Action
              variant="quiet"
              onClick={() => {
                returnTo.current = competition.key;
                setCompetition(null);
                setPlayerId(null);
              }}
            >
              ← Tävlingar
            </Action>
            <label>
              Tävling
              <SelectControl
                aria-label="Välj tävling i Ligaduellen"
                value={competition.key}
                onChange={(e) => {
                  const c = allRows.find((r) => r.competition.key === e.target.value)?.competition;
                  if (c) open(c);
                }}
              >
                {allRows.map((r) => (
                  <SelectOption key={r.competition.key} value={r.competition.key}>
                    {r.competition.name}
                    {r.competition.country && r.competition.country !== 'GB'
                      ? ` · ${r.competition.country}`
                      : ''}
                  </SelectOption>
                ))}
              </SelectControl>
            </label>
          </div>
          <h3 className="battle-duel-title" ref={title} tabIndex={-1}>
            {competition.name}
            <span>
              {competition.kind}
              {competition.country && competition.country !== 'GB'
                ? ` · ${competition.country}`
                : ''}
            </span>
          </h3>
          <div className="battle-axis" aria-hidden="true">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
          <div
            className="battle-duel"
            role="list"
            aria-label="Ligaduellen"
            style={{ height: ids.length * 100 }}
          >
            {ordered.map((c, index) => (
              <div
                className="battle-runner"
                key={c.playerId}
                role="listitem"
                style={
                  {
                    transform: `translateY(${index * 100}px)`,
                    '--player-color': avatarColor(person(c.playerId)),
                  } as CSSProperties
                }
              >
                <button
                  type="button"
                  className="battle-runner-button"
                  aria-label={`Visa matcher för ${person(c.playerId)} i ${competition.name}`}
                  aria-pressed={playerId === c.playerId}
                  onClick={() => setPlayerId(c.playerId)}
                >
                  <span className="battle-runner-name">
                    <strong>{person(c.playerId)}</strong>
                    {duel.leaders.includes(c.playerId) ? (
                      <small>{duel.leaders.length > 1 ? 'Delat högst' : 'Högst'} · minst 10</small>
                    ) : (
                      <small>{c.count < 10 ? 'Färre än 10 tips' : 'Visa matcher'}</small>
                    )}
                  </span>
                  <span className="battle-runner-values">
                    <strong>
                      <AnimatedRate value={c.accuracy} reduced={reduced} />
                    </strong>
                    <span>
                      {c.correct}/{c.count} rätt
                    </span>
                  </span>
                  <span className="battle-runner-track">
                    <i style={{ width: `${ready || reduced ? (c.accuracy ?? 0) : 0}%` }} />
                  </span>
                </button>
              </div>
            ))}
          </div>
          <p className="battle-note">
            Högst-markeringen jämför bara spelare med minst tio avgjorda tips. Lika träffsäkerhet
            delas.
          </p>
          {playerId !== null && (
            <section
              ref={history}
              className="battle-history"
              aria-labelledby="battle-history-title"
            >
              <header>
                <div>
                  <h3 id="battle-history-title">{person(playerId)} · Matcher</h3>
                  <span>
                    {matches.filter((f) => f.correct).length}/{matches.length} rätt ·{' '}
                    {rate(
                      matches.length
                        ? (matches.filter((f) => f.correct).length / matches.length) * 100
                        : null,
                    )}
                  </span>
                </div>
                <label>
                  Spelare
                  <SelectControl
                    aria-label="Spelare i Ligakampens matchhistorik"
                    value={playerId}
                    onChange={(e) => setPlayerId(Number(e.target.value))}
                  >
                    {data.players.map((p) => (
                      <SelectOption key={p.id} value={p.id}>
                        {p.name}
                      </SelectOption>
                    ))}
                  </SelectControl>
                </label>
              </header>
              {matches.length ? (
                <ol>
                  {matches.map((f) => (
                    <MatchRow
                      key={`${f.draw}:${f.event}`}
                      fact={f}
                      season={data.seasons.find((s) => s.id === f.seasonId)?.name}
                    />
                  ))}
                </ol>
              ) : (
                <p className="battle-empty">Inga matcher i urvalet.</p>
              )}
            </section>
          )}
        </>
      ) : rows.length ? (
        <>
          <div className="battle-scale">
            <span>Träffsäkerhet</span>
            <i aria-hidden="true" />
            <span>0–100%</span>
          </div>
          <div className="battle-matrix" ref={matrix}>
            <table>
              <caption className="sr-only">
                Träffsäkerhet per tävling och spelare. Varje cell visar rätt och avgjorda tips.
              </caption>
              <colgroup>
                <col className="battle-competition-column" />
                {ids.map((id) => (
                  <col key={id} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Tävling</th>
                  {data.players.map((p) => (
                    <th
                      key={p.id}
                      scope="col"
                      style={{ '--player-color': avatarColor(p.name) } as CSSProperties}
                    >
                      <span>{p.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.competition.key}
                    style={{ '--battle-row': Math.min(index, 8) } as CSSProperties}
                  >
                    <th scope="row">
                      <button
                        type="button"
                        className="battle-competition-button"
                        data-competition={row.competition.key}
                        title={row.competition.name}
                        aria-label={`Öppna Ligaduellen för ${row.competition.name}`}
                        onClick={() => open(row.competition)}
                      >
                        <strong>{row.competition.name}</strong>
                        <small>
                          {row.competition.kind}
                          {row.competition.country && row.competition.country !== 'GB'
                            ? ` · ${row.competition.country}`
                            : ''}
                        </small>
                      </button>
                    </th>
                    {row.cells.map((c) => (
                      <td key={c.playerId}>
                        <button
                          type="button"
                          className="battle-cell"
                          style={heat(c.accuracy)}
                          aria-label={`${row.competition.name}, ${person(c.playerId)}: ${rate(c.accuracy)}, ${c.correct} rätt av ${c.count} tips${c.count < 10 ? ', färre än tio' : ''}`}
                          onClick={() => open(row.competition)}
                        >
                          <strong>{rate(c.accuracy, 0)}</strong>
                          <span>
                            {c.correct}/{c.count}
                          </span>
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="battle-note">
            Rätt / avgjorda tips. Markeringar i Ligaduellen kräver minst tio matcher per spelare.
          </p>
        </>
      ) : (
        <p className="battle-empty">Inga matcher för de valda filtren.</p>
      )}
      <details className="battle-coverage">
        <summary>Datatäckning</summary>
        <p>
          {archive.facts.length} verifierade matchtips med tävling. {archive.missingCompetition}{' '}
          tips utan tävling är exkluderade. {archive.invalid} matchposter saknar giltigt underlag.{' '}
          {archive.duplicates} dubbletter är samordnade; {archive.ambiguous} tvetydiga poster är
          exkluderade.
        </p>
        <p>
          {archive.missingId} ingående tips saknar lagrat tävlings-ID och grupperas med lagrat namn
          och land. Äldre resultat utan matchdata ingår inte. Rättningen använder aktuellt
          sluttecken, även efter adminrättning.
        </p>
      </details>
    </section>
  );
}
function AnimatedRate({ value, reduced }: { value: number | null; reduced: boolean }) {
  const [shown, setShown] = useState(value === null ? 0 : reduced ? value : 0);
  const current = useRef(shown);
  useEffect(() => {
    if (reduced || value === null) return;
    const from = current.current,
      start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 420);
      current.current = from + (value - from) * (1 - (1 - t) ** 3);
      setShown(current.current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);
  return (
    <>
      <span aria-hidden="true">{rate(value === null || reduced ? value : shown)}</span>
      <span className="sr-only">{rate(value)}</span>
    </>
  );
}
function MatchRow({ fact: f, season }: { fact: BattleFact; season: string | undefined }) {
  return (
    <li className="battle-match">
      <div className="battle-match-meta">
        <span>
          {season ?? `Säsong ${f.seasonId}`} · omgång {f.round} · match {f.event}
        </span>
        {date(f.kickoff) && <time dateTime={f.kickoff!}>{date(f.kickoff)}</time>}
      </div>
      <div className="battle-match-teams">
        <strong>
          {f.home || 'Lagnamn saknas'} – {f.away || 'Lagnamn saknas'}
        </strong>
        <span className="battle-match-result">{f.correct ? 'Rätt' : 'Fel'}</span>
      </div>
      <div className="battle-match-pick">
        <span>
          Tips <strong>{f.pick}</strong>
        </span>
        <span>
          Slut <strong>{f.outcome}</strong>
        </span>
        <span>{f.pick.length === 1 ? 'Spik' : 'Halva'}</span>
        {f.manual && <span>Adminrättat</span>}
      </div>
    </li>
  );
}
