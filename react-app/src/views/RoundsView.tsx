import { CardContent } from '@svenskaspel/ui/react/card';
import { IconButton } from '@svenskaspel/ui/react/button';
import { Card } from '@svenskaspel/ui/react/card';
import { SelectControl, SelectOption } from '../components/ui';
import { Fragment, type CSSProperties } from 'react';
import { Action, asDOMEvent, classes, Icon, inputValue, parseStyle } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { RoundsModel } from '../models/RoundsModel';

export function RoundsView() {
  const s = useServices();
  const c = useModel(() => new RoundsModel(s.api, s.auth, s.dialog));
  return (
    <div className="view-RoundsView">
      <Card hasPadding={false} className="header">
        <div className="title-group">
          <h2 className="meta">
            {[' Omgångar ', c.currentSeasonName, ': ', c.rounds.length, ' '].join('')}
          </h2>
        </div>
        <div className="controls">
          <label className="mat-form-field sort-field">
            <span className="mat-label">{'Sortera'}</span>
            <SelectControl
              onChange={(reactEvent) => {
                const $event = { value: String(inputValue(reactEvent)) };
                c.onSortChange($event.value);
                c.changed?.();
              }}
              className="mat-select"
            >
              <SelectOption value="recent" className="mat-option">
                {'Senaste först'}
              </SelectOption>
              <SelectOption value="oldest" className="mat-option">
                {'Äldst först'}
              </SelectOption>
              <SelectOption value="score_desc" className="mat-option">
                {'Högst först'}
              </SelectOption>
              <SelectOption value="score_asc" className="mat-option">
                {'Lägst först'}
              </SelectOption>
            </SelectControl>
          </label>
        </div>
      </Card>
      {c.rounds.length === 0 ? (
        <>
          <p className="empty">{'Inga omgångar än.'}</p>
        </>
      ) : (
        <>
          <div className="rounds">
            {c.visibleRounds.map((r, $index, items) => {
              const $first = $index === 0;
              const $last = $index === items.length - 1;
              const $even = $index % 2 === 0;
              const $odd = $index % 2 !== 0;
              const $count = items.length;
              return (
                <Fragment key={r.id}>
                  <Card hasPadding={false} className="mat-card round-card">
                    <header className="mat-card-header">
                      <h2 className="mat-card-title">{['Omgång ', r.roundNumber, ''].join('')}</h2>
                      <p className="mat-card-subtitle">{['Vecka ', r.week, ''].join('')}</p>
                    </header>
                    <CardContent className="mat-card-content">
                      <div
                        className={[
                          'total',
                          classes({
                            low: r.totalScore >= 0 && r.totalScore <= 8,
                            medium: r.totalScore >= 9 && r.totalScore <= 10,
                            high: r.totalScore >= 11 && r.totalScore <= 13,
                          }),
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        <strong>{['', r.totalScore, ''].join('')}</strong>
                      </div>
                      {(() => {
                        const winners = c.winnerNames(r);
                        return winners ? (
                          <>
                            <div className="round-winner">
                              {winners.length ? (
                                <>
                                  <Icon aria-hidden="true" className="mat-icon">
                                    {'emoji_events'}
                                  </Icon>
                                  <div>
                                    <span>
                                      {[
                                        '',
                                        winners.length === 1
                                          ? 'Omgångsvinnare'
                                          : 'Delad omgångsseger',
                                        '',
                                      ].join('')}
                                    </span>
                                    <strong>{['', winners.join(', '), ''].join('')}</strong>
                                  </div>
                                </>
                              ) : (
                                <></>
                              )}
                            </div>
                          </>
                        ) : (
                          <></>
                        );
                      })()}
                    </CardContent>
                    <footer className="mat-card-actions">
                      <Action
                        onClick={() => {
                          c.openDetails(r);
                          c.changed?.();
                        }}
                      >
                        {'Detaljer'}
                      </Action>
                      <Action
                        type="button"
                        onClick={() => {
                          c.openRoundRecap(r);
                          c.changed?.();
                        }}
                      >
                        <Icon className="mat-icon">{'image'}</Icon>
                        {' Omgångsbild '}
                      </Action>
                      {c.auth.isUserAdminSnapshot() ? (
                        <>
                          <IconButton
                            label="Ta bort omgång"
                            variant="ghost"
                            size="md"
                            className="min-h-11 min-w-11"
                            type="button"
                            onClick={() => {
                              c.deleteRound(r.id);
                              c.changed?.();
                            }}
                          >
                            <Icon className="mat-icon">{'delete'}</Icon>
                          </IconButton>
                        </>
                      ) : (
                        <></>
                      )}
                    </footer>
                  </Card>
                </Fragment>
              );
            })}
            {c.rounds.length > 5 ? (
              <>
                <div
                  style={{ ...parseStyle('text-align:center; margin-top:1rem') } as CSSProperties}
                >
                  <Action
                    onClick={() => {
                      c.toggleShowAll();
                      c.changed?.();
                    }}
                  >
                    {[' ', c.showAll ? 'Visa senaste 3' : 'Visa alla omgångar', ' '].join('')}
                  </Action>
                </div>
              </>
            ) : (
              <></>
            )}
          </div>
        </>
      )}
    </div>
  );
}
