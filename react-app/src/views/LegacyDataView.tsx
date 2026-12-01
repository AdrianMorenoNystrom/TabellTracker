import { CardContent } from '@svenskaspel/ui/react/card';
import { Card } from '@svenskaspel/ui/react/card';
import { Fragment } from 'react';
import { pipe, Spinner } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { PlayerStatsModel } from '../models/PlayerStatsModel';
import { TotalScoreView } from './TotalScoreView';

export function LegacyDataView() {
  const s = useServices();
  const c = useModel(() => new PlayerStatsModel(s.api));
  return (
    <div className="view-DataView">
      {c.loading ? (
        <>
          <div className="loading-wrapper">
            <Spinner className="mat-spinner"></Spinner>
          </div>
        </>
      ) : (
        <></>
      )}
      {!c.loading ? (
        <>
          <div>
            <TotalScoreView></TotalScoreView>
            {c.lastFourPicker ? (
              <>
                <Card hasPadding={false} className="mat-card data-card">
                  <header className="mat-card-header">
                    <h2 className="mat-card-title">{'Senaste 4-läggaren'}</h2>
                    <p className="mat-card-subtitle">
                      {[
                        ' Omgång ',
                        c.lastFourPicker.roundNumber,
                        ' • Vecka ',
                        c.lastFourPicker.week,
                        ' ',
                      ].join('')}
                    </p>
                  </header>
                  <CardContent className="mat-card-content">
                    <p>
                      <strong>{['', c.lastFourPicker.playerName, ''].join('')}</strong>
                      {' la 4 matcher och fick '}
                      <strong>
                        {['', c.lastFourPicker.score, '/', c.lastFourPicker.matchesPicked, ''].join(
                          '',
                        )}
                      </strong>
                      {' rätt. '}
                    </p>
                    <p>
                      {' Omgångens totalsumma: '}
                      <strong>{['', c.lastFourPicker.totalScore, ''].join('')}</strong>
                      {' rätt. '}
                    </p>
                  </CardContent>
                </Card>
              </>
            ) : (
              <></>
            )}
            {!c.lastFourPicker ? (
              <>
                <Card hasPadding={false} className="mat-card data-card">
                  <header className="mat-card-header">
                    <h2 className="mat-card-title">{'Senaste 4-läggaren'}</h2>
                  </header>
                  <CardContent className="mat-card-content">
                    <p>{'Ingen runda med 4 matcher registrerad ännu.'}</p>
                  </CardContent>
                </Card>
              </>
            ) : (
              <></>
            )}
            {(c.playerStats ?? []).map((s, index) => (
              <Fragment key={index}>
                <Card hasPadding={false} className="mat-card data-card player-card">
                  <header className="mat-card-header">
                    <h2 className="mat-card-title">{['', s.player.name, ''].join('')}</h2>
                    <p className="mat-card-subtitle">
                      {[
                        ' Totalt: ',
                        s.player.score,
                        ' rätt på ',
                        s.player.total_matches,
                        ' matcher ',
                      ].join('')}
                    </p>
                  </header>
                  <CardContent className="mat-card-content">
                    {s.isFormKing || s.isFullPotKing ? (
                      <>
                        <div className="badges">
                          {s.isFormKing ? (
                            <>
                              <span className="badge">{'🔥 Formstarkast'}</span>
                            </>
                          ) : (
                            <></>
                          )}
                          {s.isFullPotKing ? (
                            <>
                              <span className="badge">{'⭐ Flest fullpott'}</span>
                            </>
                          ) : (
                            <></>
                          )}
                        </div>
                      </>
                    ) : (
                      <></>
                    )}
                    <div className="stats-grid">
                      <div className="stat">
                        <div className="label">{'Snitt / omgång'}</div>
                        <div className="value">
                          {[' ', pipe('number', s.player.avg_score_per_round, '1.1-2'), ' '].join(
                            '',
                          )}
                        </div>
                      </div>
                      <div className="stat">
                        <div className="label">{'Senaste 5 omg'}</div>
                        <div className="value">
                          {[' ', pipe('number', s.last5Avg, '1.1-2'), ' '].join('')}
                        </div>
                      </div>
                      <div className="stat">
                        <div className="label">{'Full pott'}</div>
                        <div className="value">{[' ', s.fullPotsTotal, ' st '].join('')}</div>
                        <div className="sub">
                          {[' (', s.fullPots3, '×3/3 & ', s.fullPots4, '×4/4) '].join('')}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Fragment>
            ))}
          </div>
        </>
      ) : (
        <></>
      )}
    </div>
  );
}
