import { lazy, Suspense, useState } from 'react';
import { Spinner } from '../components/ui';
import { number, type prepareHistory } from './statistics';
import { useCount, useReducedMotion } from './hooks';

const LegacyDataView = lazy(() =>
  import('../views/LegacyDataView').then((m) => ({ default: m.LegacyDataView })),
);
type Prepared = ReturnType<typeof prepareHistory>;

function DetailsContent({ prepared }: { prepared: Prepared }) {
  const { overview, histories } = prepared;
  const reduced = useReducedMotion();
  const totals = [overview.rounds, overview.seasons, overview.matchTips, overview.teamCorrect];
  const counts = useCount(totals, reduced);
  return (
    <>
      <p className="chapter-note">
        {histories[0]?.season.name ?? 'Ingen registrerad historik'}
        {histories.length > 1 ? ` – ${histories.at(-1)!.season.name}` : ''} · alla registrerade
        säsonger
      </p>
      <div className="hero-metrics">
        {[
          'Registrerade omgångar',
          'Säsonger',
          'Dokumenterade matchtips',
          'Lagets registrerade rätt',
        ].map((label, i) => (
          <div key={label} className="hero-metric">
            <strong aria-hidden="true">{number(counts[i] ?? totals[i])}</strong>
            <span className="sr-only">{number(totals[i])}</span>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="hero-supplement">
        <span>{overview.teamFullPots} registrerade 13-rättare</span>
        <span>{number(overview.recordedCorrect)} rätt i spelarhistoriken</span>
      </div>
      {(overview.partial > 0 ||
        overview.mismatched > 0 ||
        overview.omittedPlayers > 0 ||
        overview.excludedRounds > 0) && (
        <details className="coverage-details">
          <summary>Historikens täckning</summary>
          <p>
            {overview.partial} av {overview.rounds} omgångar har färre eller fler än 13
            dokumenterade matchtips. {overview.mismatched} lagrade lagsummor skiljer sig från summan
            av spelarnas registrerade resultat.
          </p>
          <p>
            Lagsummor hämtas från omgångarna; matchtips och spelarstatistik från dokumenterade
            spelarrader. Saknade resultat antas inte vara noll.{' '}
            {overview.omittedPlayers > 0
              ? `${overview.omittedPlayers} ogiltiga spelarrader utelämnas.`
              : ''}{' '}
            {overview.excludedRounds > 0
              ? `${overview.excludedRounds} pågående eller ogiltiga omgångar utelämnas.`
              : ''}
          </p>
        </details>
      )}
      <Suspense fallback={<Spinner />}>
        <LegacyDataView />
      </Suspense>
    </>
  );
}
export function LeagueDetails({ prepared }: { prepared: Prepared }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details
      className="league-details theme-stryktipset-light"
      open={expanded}
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary>Ligan i siffror</summary>
      {expanded && <DetailsContent prepared={prepared} />}
    </details>
  );
}
