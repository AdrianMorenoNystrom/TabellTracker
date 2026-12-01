import { useMemo, useState } from 'react';
import { BetPrediction } from '@svenskaspel/ui/react/bet-prediction';
import { Button } from '@svenskaspel/ui/react/button';
import { Action, SelectControl, SelectOption, Toggle, ToggleGroup } from '../components/ui';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import {
  clubStats,
  leagueStats,
  matchFacts,
  number,
  percent,
  pickProfile,
  rate,
} from './statistics';
import type { ExperienceData } from './types';

export function DNA({ data }: { data: ExperienceData }) {
  const archive = useMemo(() => matchFacts(data), [data]);
  const [selection, setSelection] = useState('team'),
    [tab, setTab] = useState('leagues'),
    [metric, setMetric] = useState('count'),
    [clubs, setClubs] = useState<'owned' | 'win-included'>('owned'),
    [all, setAll] = useState(false);
  const playerId = selection === 'team' ? null : Number(selection);
  const player = data.players.find((p) => p.id === playerId);
  const color = playerId === null ? 'var(--primary)' : avatarColor(player?.name ?? '');
  const sample = archive.facts.filter((f) => playerId === null || f.playerId === playerId);
  const groups = useMemo(
    () =>
      tab === 'clubs'
        ? clubStats(archive.facts, playerId, clubs)
        : leagueStats(archive.facts, playerId),
    [archive, playerId, tab, clubs],
  );
  const ranked = [...groups].sort((a, b) =>
    metric === 'accuracy' && tab === 'leagues'
      ? b.accuracy - a.accuracy || b.count - a.count
      : b.count - a.count,
  );
  const visible = all ? ranked : ranked.slice(0, 8);
  const measure = (g: (typeof groups)[number]) =>
    metric === 'share'
      ? g.share
      : metric === 'accuracy' && tab === 'leagues'
        ? g.accuracy
        : g.count;
  const max = Math.max(1, ...groups.map(measure));
  const profile = pickProfile(archive.facts, playerId);
  const firstSeason = data.seasons.find((s) => s.id === archive.first?.seasonId)?.name;
  const empty = !archive.facts.length;
  return (
    <section id="tipp-dna" className="experience-chapter dna-chapter" aria-labelledby="dna-title">
      <header className="chapter-heading">
        <span className="chapter-number">03</span>
        <h2 id="dna-title">Tipp-DNA</h2>
        <span className="chapter-meta">
          {archive.facts.length} rättade matchtips · {archive.draws}{' '}
          {archive.draws === 1 ? 'kupong' : 'kuponger'}
        </span>
      </header>
      <p className="coverage-line">
        {archive.first
          ? `Matchdata från ${firstSeason ?? 'säsong ' + archive.first.seasonId} · omgång ${archive.first.round}.`
          : 'Endast slutligt rättade matchkuponger.'}
        {archive.missing > 0
          ? ` ${archive.missing} ${archive.missing === 1 ? 'matchpost' : 'matchposter'} saknar komplett underlag.`
          : ''}
      </p>
      {data.matchError ? (
        <div role="status" className="experience-empty">
          <h3>Matcharkivet kunde inte läsas</h3>
          <p>Resultathistoriken visas separat.</p>
        </div>
      ) : empty ? (
        <div className="dna-empty">
          <span className="empty-figure" aria-hidden="true">
            –
          </span>
          <div>
            <h3>Inga slutligt rättade matchkuponger</h3>
            <p>
              {archive.pendingDraws > 0
                ? `${archive.pendingDraws} registrerade kuponger är ännu inte slutligt rättade.`
                : 'Äldre resultat saknar lagrade matcher och tecken.'}
            </p>
            <p>Äldre omgångar ingår i historik, rivaliteter och rekord.</p>
            {import.meta.env.DEV && (
              <Button render={<a href="/dev/tipp-dna" />} variant="outline" size="sm">
                Visa mock av Tipp-DNA
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="dna-controls">
            <label>
              Urval
              <SelectControl
                aria-label="Urval för Tipp-DNA"
                value={selection}
                onChange={(e) => {
                  setSelection(e.target.value);
                  setAll(false);
                }}
              >
                <SelectOption value="team">Laget</SelectOption>
                {data.players.map((p) => (
                  <SelectOption key={p.id} value={p.id}>
                    {p.name}
                  </SelectOption>
                ))}
              </SelectControl>
            </label>
            <ToggleGroup
              aria-label="Tipp-DNA analys"
              value={tab}
              onChange={(v) => {
                setTab(String(v));
                setAll(false);
                if (v === 'clubs' && metric === 'accuracy') setMetric('count');
              }}
            >
              <Toggle value="leagues">Ligor</Toggle>
              <Toggle value="clubs">Klubbar</Toggle>
              <Toggle value="singles">Spikar</Toggle>
            </ToggleGroup>
          </div>
          <div className="dna-player" style={{ '--player-color': color } as React.CSSProperties}>
            <span className="player-line" />
            <h3>{playerId === null ? 'Laget' : player?.name}</h3>
            <span>{number(sample.length)} rättade matcher</span>
          </div>
          {tab !== 'singles' ? (
            <>
              <div className="dna-options">
                {tab === 'clubs' && (
                  <ToggleGroup
                    aria-label="Klubbdefinition"
                    value={clubs}
                    onChange={(v) => setClubs(v as typeof clubs)}
                  >
                    <Toggle value="owned">Matchansvar</Toggle>
                    <Toggle value="win-included">Seger ingår</Toggle>
                  </ToggleGroup>
                )}
                <ToggleGroup
                  aria-label="Mått för Tipp-DNA"
                  value={metric}
                  onChange={(v) => setMetric(String(v))}
                >
                  <Toggle value="count">Antal</Toggle>
                  <Toggle value="share">Andel</Toggle>
                  {tab === 'leagues' && <Toggle value="accuracy">Träffsäkerhet</Toggle>}
                </ToggleGroup>
              </div>
              <div
                className="distribution"
                role="list"
                aria-label={tab === 'clubs' ? 'Klubbfördelning' : 'Ligafördelning'}
                style={{ '--player-color': color } as React.CSSProperties}
              >
                {visible.map((g, i) => (
                  <div role="listitem" key={g.key} className="distribution-row">
                    <span className="distribution-rank">{i + 1}</span>
                    <div className="distribution-name">
                      <strong>{g.key}</strong>
                      <span>
                        {metric === 'accuracy' && tab === 'leagues'
                          ? `${g.correct}/${g.count} rättade matcher`
                          : `${g.count} av ${sample.length} matcher`}
                      </span>
                    </div>
                    <strong className="distribution-value">
                      {metric === 'count' ? number(g.count) : rate(measure(g))}
                    </strong>
                    <div className="distribution-track">
                      <span style={{ width: `${(measure(g) / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
                {!groups.length && <p>Inga registrerade matcher i urvalet.</p>}
              </div>
              {ranked.length > 8 && (
                <Action variant="quiet" onClick={() => setAll((v) => !v)}>
                  {all ? 'Visa färre' : 'Visa alla'}
                </Action>
              )}
              <p className="chapter-note">
                {tab === 'clubs'
                  ? clubs === 'owned'
                    ? 'Matchansvar räknar båda klubbarnas deltagande. Andel av urvalets matcher; summan kan överstiga 100%.'
                    : 'Seger ingår räknar 1 för hemmalaget och 2 för bortalaget, även i halvgarderingar. Det är inte ett entydigt segertips.'
                  : 'Träffsäkerhet räknar rätt tecken bland rättade matcher. Saknad tävlingsinformation visas som Okänd tävling.'}
              </p>
            </>
          ) : (
            <div className="pick-profile">
              <div className="single-signs">
                {profile.signs.map((s) => (
                  <div key={s.sign}>
                    <BetPrediction size="md" value={s.sign as '1' | 'X' | '2'} state="selected" />
                    <strong>{s.count}</strong>
                    <span>
                      {rate(s.share)} av {profile.singles} spikar
                    </span>
                    <small>
                      {s.correct}/{s.count} rätt · {rate(percent(s.correct, s.count))}
                    </small>
                  </div>
                ))}
              </div>
              <div className="halves-profile">
                <h4>Halvgarderingar</h4>
                <strong>{profile.halves.count}</strong>
                <span>
                  {profile.halves.correct}/{profile.halves.count} rätt ·{' '}
                  {rate(percent(profile.halves.correct, profile.halves.count))}
                </span>
              </div>
              <p className="chapter-note">
                Spikar omfattar ett utfall, halvgarderingar två. Träffsäkerheten redovisas separat.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
