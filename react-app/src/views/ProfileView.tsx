import { Fragment } from 'react';
import type { Player } from '../../../src/app/interfaces/player';
import { Action, classes, pipe, Spinner } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { PlayerProfileModel } from '../models/PlayerProfileModel';

import { ChartView } from '../components/Chart';
export function ProfileView({ data, close }: { data?: unknown; close?: () => void } = {}) {
  const s = useServices();
  const c = useModel(() => new PlayerProfileModel(data as { player: Player }, s.api));
  return (
    <div className="view-ProfileView">
      <div className="dialog-heading">
        <div>
          <p className="eyebrow">{'Spelarprofil'}</p>
          <h2>{['', c.data.player.name, ''].join('')}</h2>
          {c.currentSeasonName ? (
            <>
              <p className="season-name">{['Säsong ', c.currentSeasonName, ''].join('')}</p>
            </>
          ) : (
            <></>
          )}
        </div>
      </div>
      <div className="dialog-content profile-content">
        {c.loading ? (
          <>
            <div className="loading-state">
              <Spinner diameter="42" className="mat-progress-spinner"></Spinner>
              <span>{'Hämtar spelarstatistik…'}</span>
            </div>
          </>
        ) : (
          <></>
        )}
        {c.loadError ? (
          <>
            <div className="error-state">{' Spelarstatistiken kunde inte hämtas just nu. '}</div>
          </>
        ) : (
          <></>
        )}
        {!c.loading && !c.loadError ? (
          <>
            <section className="stat-grid">
              <article className="stat-card accent-card">
                <span className="stat-label">{['Säsong ', c.currentSeasonName, ''].join('')}</span>
                <strong>{['', c.currentScore, '/', c.currentPossible, ' rätt'].join('')}</strong>
                <small>{['', c.entries.length, ' spelade omgångar'].join('')}</small>
              </article>
              <article className="stat-card">
                <span className="stat-label">{'Träffprocent'}</span>
                <strong>{['', pipe('number', c.currentAccuracy, '1.0-1'), '%'].join('')}</strong>
                <small>
                  {['', pipe('number', c.currentAverage, '1.1-2'), ' rätt per omgång'].join('')}
                </small>
              </article>
              <article className="stat-card">
                <span className="stat-label">{'Form · senaste 5'}</span>
                <strong>{['', pipe('number', c.recentFormAccuracy, '1.0-1'), '%'].join('')}</strong>
                <small>{'Baserat på faktiskt antal val'}</small>
              </article>
              <article className="stat-card">
                <span className="stat-label">
                  {['Mot ', c.previousSeasonName || 'förra säsongen', ''].join('')}
                </span>
                <strong
                  className={[
                    'difference',
                    classes(c.differenceClass(c.comparison?.seasonDifference)),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {c.comparison?.seasonDifference != null ? (
                    <>
                      {[
                        ' ',
                        c.comparison!.seasonDifference! > 0 ? '+' : '',
                        '',
                        pipe('number', c.comparison!.seasonDifference, '1.0-1'),
                        '% ',
                      ].join('')}
                    </>
                  ) : (
                    <>{'Ny'}</>
                  )}
                </strong>
                {c.comparison?.previousPossible ? (
                  <>
                    <small>
                      {[
                        ' ',
                        c.comparison!.previousScore,
                        '/',
                        c.comparison!.previousPossible,
                        ' vid samma läge ',
                      ].join('')}
                    </small>
                  </>
                ) : (
                  <></>
                )}
              </article>
            </section>
            {c.placement ? (
              <>
                <section className="placement-panel">
                  <div className="section-heading">
                    <h3>{'Placering och omgångssegrar'}</h3>
                  </div>
                  <div className="placement-grid">
                    <div className="placement-item accent-placement">
                      <span className="stat-label">{'Nuvarande'}</span>
                      <strong>{['#', c.placement.currentPlacement, ''].join('')}</strong>
                      <small
                        className={[
                          c.placement.placementChange! > 0 ? 'climbing' : '',
                          c.placement.placementChange! < 0 ? 'falling' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {c.placement.placementChange != null ? (
                          <>
                            {[
                              ' ',
                              c.placement.placementChange > 0
                                ? '↑ ' + c.placement.placementChange
                                : c.placement.placementChange < 0
                                  ? '↓ ' + (-c.placement.placementChange)!
                                  : 'Oförändrad',
                              ' ',
                            ].join('')}
                          </>
                        ) : (
                          <>{'Första placeringen'}</>
                        )}
                      </small>
                    </div>
                    <div className="placement-item">
                      <span className="stat-label">{'Förra omgången'}</span>
                      <strong>
                        {[
                          '',
                          c.placement.previousPlacement == null
                            ? '–'
                            : '#' + c.placement.previousPlacement,
                          '',
                        ].join('')}
                      </strong>
                      <small>{'Placering före senaste resultatet'}</small>
                    </div>
                    <div className="placement-item">
                      <span className="stat-label">{'Bästa placering'}</span>
                      <strong>{['#', c.placement.bestPlacement, ''].join('')}</strong>
                      <small>{['Under ', c.currentSeasonName, ''].join('')}</small>
                    </div>
                    <div className="placement-item winner-item">
                      <span className="stat-label">{'Omgångssegrar'}</span>
                      <strong>{['', c.roundWins.total, ''].join('')}</strong>
                      <small>
                        {['', c.roundWins.solo, ' egna · ', c.roundWins.shared, ' delade'].join('')}
                      </small>
                    </div>
                  </div>
                </section>
              </>
            ) : (
              <></>
            )}
            {c.entries.length ? (
              <>
                <section className="section-block">
                  <div className="section-heading chart-heading">
                    <h3>{['Utveckling ', c.currentSeasonName, ''].join('')}</h3>
                    <span>
                      {['Säsongssnitt: ', pipe('number', c.currentAverage, '1.1-2'), ' rätt'].join(
                        '',
                      )}
                    </span>
                  </div>
                  <p className="chart-explanation">
                    {' Gröna staplar ligger på eller över spelarens säsongssnitt. '}
                  </p>
                  <div className="score-chart-container">
                    <ChartView type={'bar'} data={c.scoreChartData} options={c.scoreChartOptions} />
                  </div>
                </section>
              </>
            ) : (
              <></>
            )}
            <section className="record-grid">
              <div className="record-item">
                <span className="stat-label">{'Totalt alla säsonger'}</span>
                <strong>{['', c.allTimeScore, '/', c.allTimePossible, ' rätt'].join('')}</strong>
                <small>{['', c.seasonSummaries.length, ' säsonger med resultat'].join('')}</small>
              </div>
            </section>
            {c.seasonSummaries.length ? (
              <>
                <section className="section-block">
                  <div className="section-heading">
                    <h3>{'Säsongshistorik'}</h3>
                  </div>
                  <div className="season-list">
                    {(c.seasonSummaries ?? []).map((season, index) => (
                      <Fragment key={index}>
                        <div
                          className={['season-row', season.isCurrent ? 'current-season' : '']
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <div>
                            <strong>{['', season.name, ''].join('')}</strong>
                            <small>{['', season.rounds, ' omgångar'].join('')}</small>
                          </div>
                          <span>{['', season.score, '/', season.possible, ''].join('')}</span>
                          <strong>
                            {['', pipe('number', season.accuracy, '1.0-1'), '%'].join('')}
                          </strong>
                        </div>
                      </Fragment>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <></>
            )}
            {c.entries.length ? (
              <>
                <section className="section-block">
                  <div className="section-heading">
                    <h3>{['Omgångar ', c.currentSeasonName, ''].join('')}</h3>
                  </div>
                  <div className="history-table-scroll">
                    <table className={'history-table mat-elevation-z1 mat-table'}>
                      <thead>
                        <tr>
                          <th>{'Omgång'}</th>
                          <th>{'Vecka'}</th>
                          <th>{'Resultat'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(c.entries ?? []).map((row, index) => (
                          <tr key={index}>
                            {(() => {
                              const entry = row;
                              return (
                                <>
                                  <td>{['', entry.roundNumber, ''].join('')}</td>
                                </>
                              );
                            })()}
                            {(() => {
                              const entry = row;
                              return (
                                <>
                                  <td>{['', entry.week, ''].join('')}</td>
                                </>
                              );
                            })()}
                            {(() => {
                              const entry = row;
                              return (
                                <>
                                  <td>
                                    <strong>
                                      {['', entry.score, '/', entry.matchesPicked, ''].join('')}
                                    </strong>
                                    {entry.score === entry.matchesPicked ? (
                                      <>
                                        <span>{' ✓'}</span>
                                      </>
                                    ) : (
                                      <></>
                                    )}
                                  </td>
                                </>
                              );
                            })()}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            ) : (
              <></>
            )}
            {!c.entries.length ? (
              <>
                <p className="empty-state">
                  {' Det finns ännu inga resultat för spelaren den här säsongen. '}
                </p>
              </>
            ) : (
              <></>
            )}
          </>
        ) : (
          <></>
        )}
      </div>
      <div className="dialog-actions">
        <Action onClick={() => close?.()}>{'Stäng'}</Action>
      </div>
    </div>
  );
}
