import { Modal } from '../components/Dialogs';
import { Action } from '../components/ui';
import { BetPrediction } from '@svenskaspel/ui/react/bet-prediction';
import type { LiveEvent } from '../../../src/app/interfaces/live';
import { market, decimal, SIGNS } from './math';
import './analysis.scss';
const pct = (n: number | null) =>
  n === null
    ? '–'
    : n > 0 && n < 0.00001
      ? '<0,001%'
      : (n * 100).toLocaleString('sv-SE', { maximumFractionDigits: n > 0 && n < 0.001 ? 3 : 1 }) +
        '%';
const value = (n: number | null) =>
  n === null ? '–' : n.toLocaleString('sv-SE', { maximumFractionDigits: 2 });
const time = (s: string | null | undefined) =>
  s && Number.isFinite(Date.parse(s))
    ? new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short' }).format(
        new Date(s),
      )
    : 'Tid saknas';
export function MatchAnalysis({ event, onClose }: { event: LiveEvent; onClose: () => void }) {
  const odds = market(event);
  return (
    <Modal
      label={`Matchanalys: ${event.home_team} – ${event.away_team}`}
      onClose={onClose}
      className="match-analysis-dialog"
    >
      <header className="analysis-header">
        <div>
          <span className="analysis-label">Matchanalys · {event.event_number}</span>
          <h2>
            {event.home_team}
            <span>– {event.away_team}</span>
          </h2>
          <p>
            {event.league ?? 'Tävling saknas'} · {time(event.kickoff)}
          </p>
        </div>
        <Action variant="quiet" onClick={onClose} aria-label="Stäng matchanalys">
          Stäng
        </Action>
      </header>
      <section className="analysis-body" aria-label="Odds och streck">
        <div className="analysis-legend">
          <span>
            <i />
            Marknad
          </span>
          <span>
            <i />
            Svenska folket
          </span>
        </div>
        {SIGNS.map((sign, i) => (
          <div className="analysis-market-row" key={sign}>
            <BetPrediction size="md" value={sign} state="selected" />
            <div className="analysis-market-bars">
              <div>
                <span>Marknad</span>
                <strong>{pct(odds.probabilities?.[i] ?? null)}</strong>
                <i style={{ width: `${(odds.probabilities?.[i] ?? 0) * 100}%` }} />
              </div>
              <div>
                <span>Svenska folket</span>
                <strong>{pct(odds.crowd?.[i] ?? null)}</strong>
                <i style={{ width: `${(odds.crowd?.[i] ?? 0) * 100}%` }} />
              </div>
            </div>
            <div className="analysis-market-numbers">
              <span>
                Odds <strong>{value(decimal(event.odds?.[i]))}</strong>
              </span>
              <span>
                Streckskillnad{' '}
                <strong>
                  {odds.differences
                    ? `${odds.differences[i] > 0 ? '+' : ''}${value(odds.differences[i])} pp`
                    : '–'}
                </strong>
              </span>
            </div>
          </div>
        ))}
        <details className="analysis-disclosure">
          <summary>Så räknas strecken</summary>
          <p>
            Marknaden normaliseras från 1/odds. Streckskillnad är skillnaden mot folkets andel i
            procentenheter.
          </p>
        </details>
        {!odds.probabilities && (
          <p role="status" className="analysis-status">
            {odds.issue === 'after_kickoff'
              ? 'Oddsen hämtades efter avspark. Ingen förhandsmodell visas.'
              : odds.issue === 'missing_time'
                ? 'Oddsens uppdateringstid saknas.'
                : 'Giltiga odds saknas.'}
          </p>
        )}
        {odds.stale && <p className="analysis-note">Oddsen är äldre än sex timmar.</p>}
        <footer className="analysis-source">
          Svenska Spel · odds {time(event.odds_retrieved_at)} · streck{' '}
          {time(event.crowd_retrieved_at)}
        </footer>
      </section>
    </Modal>
  );
}
