import { CardContent } from '@svenskaspel/ui/react/card';
import { Card } from '@svenskaspel/ui/react/card';
import { Fragment } from 'react';
import { Action, asDOMEvent, classes, pipe, Toggle, ToggleGroup } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { SeasonComparisonModel } from '../models/SeasonComparisonModel';

import { ChartView } from '../components/Chart';
export function TotalScoreView() {
  const s = useServices();
  const c = useModel(() => new SeasonComparisonModel(s.api));
  return (
    <div className="view-TotalScoreView">
      <Card hasPadding={false} className="mat-card data-card">
        <header className="mat-card-header">
          <h2 className="mat-card-title">{'Jämför säsonger'}</h2>
          {c.previousSeasonName ? (
            <>
              <p className="mat-card-subtitle">
                {[' ', c.currentSeasonName, ' jämfört med ', c.previousSeasonName, ' '].join('')}
              </p>
            </>
          ) : (
            <></>
          )}
        </header>
        <CardContent className="mat-card-content">
          <div className="view-toggle">
            <ToggleGroup
              aria-label="Välj datavy"
              value={c.viewMode}
              onChange={(value) => {
                const $event = { value: value as never };
                c.setViewMode($event.value);
                c.changed?.();
              }}
              className="mat-button-toggle-group"
            >
              <Toggle value="total" className="mat-button-toggle">
                <span className="toggle-label-desktop">{'Totalt per omgång'}</span>
                <span className="toggle-label-mobile">{'Omgångar'}</span>
              </Toggle>
              <Toggle value="players" className="mat-button-toggle">
                <span className="toggle-label-desktop">{'Spelare och form'}</span>
                <span className="toggle-label-mobile">{'Spelare'}</span>
              </Toggle>
              <Toggle value="placements" className="mat-button-toggle">
                {'Placeringar'}
              </Toggle>
            </ToggleGroup>
          </div>
          {!c.loading && !c.error ? (
            <>
              {c.viewMode === 'total' ? (
                <>
                  {(() => {
                    const comparison = c.latestComparison;
                    return comparison ? (
                      <>
                        <div className="comparison">
                          <strong className="comparison-heading">
                            {['Omgång ', comparison.roundNumber, ''].join('')}
                          </strong>
                          <div className="season-results">
                            <div className="season-result current-result">
                              <span aria-hidden="true" className="season-marker"></span>
                              <span className="season-label">
                                {['', c.currentSeasonName, ''].join('')}
                              </span>
                              <strong>{['', comparison.currentScore, ' rätt'].join('')}</strong>
                            </div>
                            {comparison.previousScore !== null ? (
                              <>
                                <div
                                  className={['season-result previous-result']
                                    .filter(Boolean)
                                    .join(' ')}
                                >
                                  <span aria-hidden="true" className="season-marker"></span>
                                  <span className="season-label">
                                    {['', c.previousSeasonName, ''].join('')}
                                  </span>
                                  <strong>
                                    {['', comparison.previousScore, ' rätt'].join('')}
                                  </strong>
                                </div>
                                <div className="comparison-difference">
                                  <span>{'Skillnad'}</span>
                                  <strong
                                    className={[
                                      'difference',
                                      comparison.difference! > 0 ? 'positive' : '',
                                      comparison.difference! < 0 ? 'negative' : '',
                                    ]
                                      .filter(Boolean)
                                      .join(' ')}
                                  >
                                    {[
                                      ' ',
                                      comparison.difference! > 0 ? '+' : '',
                                      '',
                                      comparison.difference,
                                      ' ',
                                    ].join('')}
                                  </strong>
                                </div>
                              </>
                            ) : (
                              <>
                                <p className="missing-round">
                                  {' Motsvarande omgång saknas för föregående säsong. '}
                                </p>
                              </>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <></>
                    );
                  })()}
                  {!c.latestComparison ? (
                    <>
                      <p className="empty">
                        {[
                          ' Jämförelsen visas när den första omgången för ',
                          c.currentSeasonName,
                          ' har spelats. ',
                        ].join('')}
                      </p>
                    </>
                  ) : (
                    <></>
                  )}
                  {c.latestComparison ? (
                    <>
                      <div className="chart-container">
                        <ChartView type={'line'} data={c.chartData} options={c.chartOptions} />
                      </div>
                    </>
                  ) : (
                    <></>
                  )}
                </>
              ) : (
                <></>
              )}
              {c.viewMode === 'players' ? (
                <>
                  <div className="form-definition">
                    <strong>{'Form'}</strong>
                    {[
                      ' är träffprocenten under spelarens senaste ',
                      c.formWindowSize,
                      ' spelade omgångar. Den jämförs med samma tidpunkt ',
                      c.previousSeasonName,
                      '. En skillnad på minst ',
                      c.formThresholdPoints,
                      '% räknas som över- eller underprestation. ',
                    ].join('')}
                  </div>
                  {c.playerPerformance.length ? (
                    <>
                      <div className="player-picker">
                        <div className="picker-actions">
                          <span>{'Jämför spelare'}</span>
                          <Action
                            type="button"
                            onClick={() => {
                              c.selectAllPlayers();
                              c.changed?.();
                            }}
                          >
                            {'Alla'}
                          </Action>
                          <Action
                            type="button"
                            onClick={() => {
                              c.clearPlayerSelection();
                              c.changed?.();
                            }}
                          >
                            {'Ingen'}
                          </Action>
                        </div>
                        <ToggleGroup
                          multiple={true}
                          aria-label="Välj spelare att jämföra"
                          value={c.selectedPlayerNames}
                          onChange={(value) => {
                            const $event = { value: value as never };
                            c.setSelectedPlayers($event.value);
                            c.changed?.();
                          }}
                          className="mat-button-toggle-group"
                        >
                          {(c.playerPerformance ?? []).map((player, index) => (
                            <Fragment key={index}>
                              <Toggle value={player.name} className="mat-button-toggle">
                                {[' ', player.name, ' '].join('')}
                              </Toggle>
                            </Fragment>
                          ))}
                        </ToggleGroup>
                      </div>
                    </>
                  ) : (
                    <></>
                  )}
                  {!c.selectedPlayerNames.length ? (
                    <>
                      <p className="empty">{' Välj minst en spelare för att visa jämförelsen. '}</p>
                    </>
                  ) : (
                    <></>
                  )}
                  {c.selectedPlayerNames.length && !c.latestComparison ? (
                    <>
                      <p className="empty">
                        {[
                          ' Spelarformen visas när den första omgången för ',
                          c.currentSeasonName,
                          ' har spelats. ',
                        ].join('')}
                      </p>
                    </>
                  ) : (
                    <></>
                  )}
                  {c.selectedPlayerNames.length && c.latestComparison ? (
                    <>
                      <div className="chart-container player-chart">
                        <ChartView
                          type={'bar'}
                          data={c.playerChartData}
                          options={c.playerChartOptions}
                        />
                      </div>
                    </>
                  ) : (
                    <></>
                  )}
                  {c.selectedPlayerPerformance.length ? (
                    <>
                      <div className="performance-grid">
                        {(c.selectedPlayerPerformance ?? []).map((performance, index) => (
                          <Fragment key={index}>
                            <article
                              className={['performance-card', classes(performance.status)]
                                .filter(Boolean)
                                .join(' ')}
                            >
                              <div className="performance-header">
                                <h3>{['', performance.name, ''].join('')}</h3>
                                <span className="status">
                                  {['', c.statusLabel(performance.status), ''].join('')}
                                </span>
                              </div>
                              <div className="metric-grid">
                                <div className="metric">
                                  <span className="label">
                                    {['Säsong ', c.currentSeasonName, ''].join('')}
                                  </span>
                                  <strong>
                                    {[
                                      ' ',
                                      performance.currentSeasonAccuracy == null
                                        ? '–'
                                        : pipe(
                                            'number',
                                            performance.currentSeasonAccuracy,
                                            '1.0-1',
                                          )! + '%',
                                      ' ',
                                    ].join('')}
                                  </strong>
                                  <small>
                                    {[
                                      ' ',
                                      performance.currentScore,
                                      '/',
                                      performance.currentPossible,
                                      ' rätt · ',
                                      performance.currentRounds,
                                      ' omgångar ',
                                    ].join('')}
                                  </small>
                                </div>
                                <div className="metric">
                                  <span className="label">
                                    {['Samma läge ', c.previousSeasonName, ''].join('')}
                                  </span>
                                  <strong>
                                    {[
                                      ' ',
                                      performance.previousSeasonAccuracy == null
                                        ? '–'
                                        : pipe(
                                            'number',
                                            performance.previousSeasonAccuracy,
                                            '1.0-1',
                                          )! + '%',
                                      ' ',
                                    ].join('')}
                                  </strong>
                                  <small>
                                    {[
                                      ' ',
                                      performance.previousScore,
                                      '/',
                                      performance.previousPossible,
                                      ' rätt · ',
                                      performance.previousRounds,
                                      ' omgångar ',
                                    ].join('')}
                                  </small>
                                </div>
                                <div className="metric">
                                  <span className="label">
                                    {['Form senaste ', c.formWindowSize, ''].join('')}
                                  </span>
                                  <strong>
                                    {[
                                      ' ',
                                      performance.currentFormAccuracy == null
                                        ? '–'
                                        : pipe(
                                            'number',
                                            performance.currentFormAccuracy,
                                            '1.0-1',
                                          )! + '%',
                                      ' ',
                                    ].join('')}
                                  </strong>
                                </div>
                                <div className="metric delta-metric">
                                  <span className="label">{'Form mot förra säsongen'}</span>
                                  <strong>
                                    {performance.formDifference !== null ? (
                                      <>
                                        {[
                                          ' ',
                                          performance.formDifference > 0 ? '+' : '',
                                          '',
                                          pipe('number', performance.formDifference, '1.0-1'),
                                          '% ',
                                        ].join('')}
                                      </>
                                    ) : (
                                      <>{'–'}</>
                                    )}
                                  </strong>
                                </div>
                              </div>
                            </article>
                          </Fragment>
                        ))}
                      </div>
                    </>
                  ) : (
                    <></>
                  )}
                </>
              ) : (
                <></>
              )}
              {c.viewMode === 'placements' ? (
                <>
                  <div className="form-definition">
                    {
                      ' Alla spelare börjar tillsammans vid Start. Därefter följer varje linje spelarens placering efter varje omgång under vald säsong. Plats 1 ligger högst. '
                    }
                  </div>
                  {c.previousSeasonName ? (
                    <>
                      <div className="placement-season-toggle">
                        <ToggleGroup
                          aria-label="Välj säsong för placeringsgrafen"
                          value={c.placementSeasonView}
                          onChange={(value) => {
                            const $event = { value: value as never };
                            c.setPlacementSeasonView($event.value);
                            c.changed?.();
                          }}
                          className="mat-button-toggle-group"
                        >
                          <Toggle value="current" className="mat-button-toggle">
                            {['', c.currentSeasonName, ''].join('')}
                          </Toggle>
                          <Toggle value="previous" className="mat-button-toggle">
                            {['', c.previousSeasonName, ''].join('')}
                          </Toggle>
                        </ToggleGroup>
                      </div>
                    </>
                  ) : (
                    <></>
                  )}
                  <section className="placement-chart-card">
                    <h3>
                      {[
                        ' Placering över tid · ',
                        c.placementSeasonView === 'current'
                          ? c.currentSeasonName
                          : c.previousSeasonName,
                        ' ',
                      ].join('')}
                    </h3>
                    {c.placementSeasonView === 'current' && c.placementChartData.labels?.length ? (
                      <>
                        <div className="placement-chart-container">
                          <ChartView
                            type={'line'}
                            data={c.placementChartData}
                            options={c.placementChartOptions}
                          />
                        </div>
                      </>
                    ) : (
                      <></>
                    )}
                    {c.placementSeasonView === 'previous' &&
                    c.previousPlacementChartData.labels?.length ? (
                      <>
                        <div className="placement-chart-container">
                          <ChartView
                            type={'line'}
                            data={c.previousPlacementChartData}
                            options={c.previousPlacementChartOptions}
                          />
                        </div>
                      </>
                    ) : (
                      <></>
                    )}
                    {(
                      c.placementSeasonView === 'current'
                        ? !c.placementChartData.labels?.length
                        : !c.previousPlacementChartData.labels?.length
                    ) ? (
                      <>
                        <p className="empty">{'Inga placeringar finns ännu.'}</p>
                      </>
                    ) : (
                      <></>
                    )}
                  </section>
                </>
              ) : (
                <></>
              )}
            </>
          ) : (
            <>
              {c.loading ? (
                <>
                  <p>{'Laddar…'}</p>
                </>
              ) : (
                <></>
              )}
              {c.error ? (
                <>
                  <p className="error">{['', c.error, ''].join('')}</p>
                </>
              ) : (
                <></>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
