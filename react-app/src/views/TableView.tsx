import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from '@svenskaspel/ui/react/table';
import { Badge } from '@svenskaspel/ui/react/badge';
import { Action } from '../components/ui';
import { Card } from '@svenskaspel/ui/react/card';
import type { CSSProperties } from 'react';
import type { Player } from '../../../src/app/interfaces/player';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import { pipe, sortTable } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { StandingsModel } from '../models/StandingsModel';

function SeasonComparison({ player: p, model: c }: { player: Player; model: StandingsModel }) {
  if (p.seasonCurrentAccuracy == null) return <>–</>;
  return (
    <span className="season-summary">
      <span className="accuracy-comparison">
        <strong>{pipe('number', p.seasonCurrentAccuracy, '1.0-1')}%</strong>{' '}
        {p.seasonPreviousAccuracy != null && (
          <span>mot {pipe('number', p.seasonPreviousAccuracy, '1.0-1')}%</span>
        )}
      </span>{' '}
      <small className="raw-score">
        {p.seasonCurrentScore}/{p.seasonCurrentPossible}
        {p.seasonPreviousAccuracy != null && (
          <>
            {' '}
            · {p.seasonPreviousScore}/{p.seasonPreviousPossible} förra
          </>
        )}
      </small>{' '}
      <Badge
        variant={
          p.seasonFormDifference == null
            ? 'neutral'
            : p.seasonFormDifference >= 5
              ? 'success'
              : p.seasonFormDifference <= -5
                ? 'important'
                : 'attention'
        }
        emphasis="low"
        className="season-form"
      >
        {p.seasonFormDifference == null ? (
          'Ny'
        ) : (
          <>
            {p.seasonFormDifference > 0 ? '+' : ''}
            {pipe('number', p.seasonFormDifference, '1.0-1')}%
          </>
        )}
      </Badge>
    </span>
  );
}
function Placement({ player: p }: { player: Player }) {
  return (
    <>
      <strong>{p.currentPlacement == null ? '–' : `#${p.currentPlacement}`}</strong>{' '}
      <span
        className={`placement-change ${(p.placementChange ?? 0) > 0 ? 'climbing' : (p.placementChange ?? 0) < 0 ? 'falling' : ''}`}
      >
        {p.placementChange == null
          ? 'Ny'
          : p.placementChange > 0
            ? `↑ ${p.placementChange}`
            : p.placementChange < 0
              ? `↓ ${-p.placementChange}`
              : '–'}
      </span>
    </>
  );
}
export function TableView() {
  const s = useServices();
  const c = useModel(() => new StandingsModel(s.api, s.dialog, s.auth));
  const columns = [
    ['name', 'Namn'],
    ['score', 'Totalt rätt'],
    ['placement', 'Placering'],
    ['seasonForm', `Säsong mot ${c.previousSeasonName}`],
  ];
  const leader = (p: Player) => p.score === c.topScore && p.total_matches === c.topMatches;
  const color = (p: Player) => ({ '--player-color': avatarColor(p.name) }) as CSSProperties;
  return (
    <div className="view-TableView">
      <Card
        hasPadding={false}
        className="standings-card mat-card"
        aria-labelledby="standings-title"
      >
        <header className="standings-heading">
          <h2 id="standings-title">
            Stryktipstabellen <span>{c.currentSeasonName}</span>
          </h2>
        </header>
        <div className="desktop-table-scroll">
          <Table size="sm" className="player-table">
            <TableHeader>
              <TableRow>
                {columns.map(([key, title]) => (
                  <TableHead
                    key={key}
                    scope="col"
                    aria-sort={
                      c.players.orderBy === key
                        ? c.players.sortDescending
                          ? 'descending'
                          : 'ascending'
                        : 'none'
                    }
                    onClick={() => sortTable(c, key)}
                    title={
                      key === 'seasonForm'
                        ? `Alla omgångar jämfört med samma tidpunkt ${c.previousSeasonName}`
                        : undefined
                    }
                  >
                    <Action
                      variant="quiet"
                      size="sm"
                      className="table-sort min-w-0 whitespace-normal px-0"
                    >
                      {title}
                      <span aria-hidden="true" className="sort-indicator" />
                    </Action>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {c.players.visible().map((p) => (
                <TableRow
                  key={p.id ?? p.name}
                  className={leader(p) ? 'leader-row' : ''}
                  onClick={() => c.openHistory(p)}
                  style={color(p)}
                >
                  <TableCell className="name-cell">
                    <Action
                      variant="quiet"
                      size="sm"
                      className="player-profile-link min-w-0 px-0"
                      aria-label={`${p.name}, visa profil`}
                    >
                      <span>{p.name}</span>
                    </Action>
                  </TableCell>
                  <TableCell className="score-cell">
                    <strong>{p.score}</strong>
                  </TableCell>
                  <TableCell className="placement-cell">
                    <Placement player={p} />
                  </TableCell>
                  <TableCell className="season-comparison-cell">
                    <SeasonComparison player={p} model={c} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="mobile-player-list">
          {c.players.visible().map((p) => (
            <Card
              render={<button type="button" />}
              hasPadding={true}
              variant="outline"
              key={p.id ?? p.name}
              style={color(p)}
              className={`mobile-player-card ${leader(p) ? 'leader-card' : ''}`}
              aria-label={`${p.name}, visa profil`}
              onClick={() => c.openHistory(p)}
            >
              <span className="mobile-rank placement-cell">
                <Placement player={p} />
              </span>
              <span className="mobile-player-name">
                <strong>{p.name}</strong>
              </span>
              <span className="mobile-score">
                <strong>{p.score}</strong>
                <span>Totalt rätt</span>
              </span>
              <span className="mobile-comparison">
                <span className="comparison-label">Säsong mot {c.previousSeasonName}</span>
                <SeasonComparison player={p} model={c} />
              </span>
            </Card>
          ))}
        </div>
      </Card>
    </div>
  );
}
