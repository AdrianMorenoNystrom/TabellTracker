import { SelectControl, SelectOption } from '../components/ui';
import { Fragment, lazy, Suspense, useState, type CSSProperties } from 'react';
import { Checkbox } from '@svenskaspel/ui/react/checkbox';
import { Input } from '@svenskaspel/ui/react/input';
import { Action, asDOMEvent, attributeValue, inputValue, pipe, Sign } from '../components/ui';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { CouponModel } from '../models/CouponModel';
import { SettledView } from './SettledView';
import '../match-analysis/trigger.scss';
const MatchAnalysis = lazy(() =>
  import('../match-analysis/Panel').then((m) => ({ default: m.MatchAnalysis })),
);

export function CouponView() {
  const s = useServices();
  const c = useModel(() => new CouponModel(s.auth, s.live, s.recap, s.router, s.dialog));
  const draw = c.draw;
  const [analysis, setAnalysis] = useState<{ draw: number; event: number; matchId: string } | null>(
    null,
  );
  const analysed =
    analysis?.draw === draw?.draw_number
      ? c.events.find((e) => e.event_number === analysis?.event && e.match_id === analysis?.matchId)
      : undefined;
  return (
    <div className="view-CouponView">
      <main className="coupon">
        <header className="coupon-header">
          <div className="coupon-title-row">
            <h1>{'Stryktipset'}</h1>
            <Action
              variant="primary"
              disabled={c.loading || !draw || c.events.length !== 13 || c.saving}
              onClick={() => {
                c.openOverview();
                c.changed?.();
              }}
              className="overview-button"
            >
              {'Översikt'}
            </Action>
          </div>
          <p className="eyebrow">{['', c.connection, ''].join('')}</p>
          <div className="refresh-tools">
            {draw && c.events.length && !c.settled ? (
              <>
                <div aria-live="polite" className="fetch-status">
                  {c.marketUpdates.map((update, $index, items) => {
                    const $first = $index === 0;
                    const $last = $index === items.length - 1;
                    const $even = $index % 2 === 0;
                    const $odd = $index % 2 !== 0;
                    const $count = items.length;
                    return (
                      <Fragment key={update.label}>
                        <div>
                          {['', update.label, ''].join('')}
                          <br />
                          {update.at ? (
                            <>
                              <time dateTime={attributeValue(update.at)}>
                                {['Hämtat ', c.time(update.at), ''].join('')}
                              </time>
                            </>
                          ) : (
                            <>
                              <span>{'Inte hämtat'}</span>
                            </>
                          )}
                        </div>
                      </Fragment>
                    );
                  })}
                </div>
              </>
            ) : null}
            <Action
              variant="outline"
              disabled={c.refreshing || c.now < c.refreshAfter}
              onClick={() => {
                c.refresh();
                c.changed?.();
              }}
              className="secondary"
            >
              {[' ', c.refreshing ? 'Hämtar…' : 'Uppdatera', ' '].join('')}
            </Action>
          </div>
        </header>
        {c.error ? (
          <>
            <p role="alert" className="error">
              {['', c.error, ''].join('')}
            </p>
          </>
        ) : null}
        <p aria-live="polite" className="save-status">
          {['', c.saving ? 'Sparar…' : c.notice, ''].join('')}
        </p>
        {c.loading ? (
          <>
            <section aria-busy="true" aria-label="Laddar kupongen" className="matches loading">
              <p role="status">{'Laddar kupongen…'}</p>
              {[1, 2, 3, 4, 5].map((row, $index, items) => {
                const $first = $index === 0;
                const $last = $index === items.length - 1;
                const $even = $index % 2 === 0;
                const $odd = $index % 2 !== 0;
                const $count = items.length;
                return (
                  <Fragment key={row}>
                    <div aria-hidden="true" className="match">
                      <div className="match-title">
                        <span className="number">{['', row, ''].join('')}</span>
                        <div className="skeleton team-placeholder"></div>
                      </div>
                      <div className="tips">
                        {c.signs.map((sign, $index, items) => {
                          const $first = $index === 0;
                          const $last = $index === items.length - 1;
                          const $even = $index % 2 === 0;
                          const $odd = $index % 2 !== 0;
                          const $count = items.length;
                          return (
                            <Fragment key={sign}>
                              <span className="skeleton sign-placeholder"></span>
                            </Fragment>
                          );
                        })}
                      </div>
                      <div className="data-row">
                        <span>{'Svenska folket'}</span>
                        <span>{'–'}</span>
                        <span>{'–'}</span>
                        <span>{'–'}</span>
                      </div>
                      <div className="data-row">
                        <span>{'Odds'}</span>
                        <span>{'–'}</span>
                        <span>{'–'}</span>
                        <span>{'–'}</span>
                      </div>
                      <div className="match-footer"></div>
                    </div>
                  </Fragment>
                );
              })}
            </section>
          </>
        ) : draw ? (
          <>
            <div className="draw-meta">
              <label>
                {'Omgång '}
                <SelectControl
                  value={c.selected ?? ''}
                  disabled={c.saving}
                  onChange={(reactEvent) => {
                    const $event = inputValue(reactEvent);
                    c.selected = $event as typeof c.selected;
                    c.selected;
                    c.selectDraw();
                    c.changed?.();
                  }}
                >
                  {c.draws.map((d, $index, items) => {
                    const $first = $index === 0;
                    const $last = $index === items.length - 1;
                    const $even = $index % 2 === 0;
                    const $odd = $index % 2 !== 0;
                    const $count = items.length;
                    return (
                      <Fragment key={d.draw_number}>
                        <SelectOption value={JSON.stringify(d.draw_number)} data-json="true">
                          {['', d.round_number, ' · ', c.time(d.reg_close_time), ''].join('')}
                        </SelectOption>
                      </Fragment>
                    );
                  })}
                </SelectControl>
              </label>
              <span>{['Spelstopp ', c.time(draw.reg_close_time), ''].join('')}</span>
            </div>
            {c.settled ? (
              <>
                <SettledView
                  draw={draw}
                  next={c.nextDraw}
                  loading={c.recapLoading}
                  onOpenRecap={() => c.openRecap()}
                />
              </>
            ) : c.locked ? (
              <>
                <p className="banner">{'Spelstopp · inväntar rättning'}</p>
              </>
            ) : null}
            {draw.status === 'draft' && !c.locked ? (
              <>
                <p className="banner">{'Kupongen har inte öppnat ännu.'}</p>
              </>
            ) : null}
            {c.stale ? (
              <>
                <p className="banner">
                  {[
                    'Senast sparade uppgifter visas. Senaste hämtning: ',
                    c.time(draw.retrieved_at),
                    '.',
                  ].join('')}
                </p>
              </>
            ) : null}
            <section
              aria-labelledby="team-status-title"
              className={['team-status', c.settled && !c.adminMode ? 'finished' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <div className="team-heading">
                <h2 id="team-status-title">{'Lagets rader'}</h2>
                <Action
                  variant="quiet"
                  onClick={() => {
                    c.openColors();
                    c.changed?.();
                  }}
                  className="text-button"
                >
                  {'Färger'}
                </Action>
              </div>
              <div aria-live="polite" className="player-statuses">
                {c.players.map((player, $index, items) => {
                  const $first = $index === 0;
                  const $last = $index === items.length - 1;
                  const $even = $index % 2 === 0;
                  const $odd = $index % 2 !== 0;
                  const $count = items.length;
                  return (
                    <Fragment key={player.id}>
                      {(() => {
                        const state = c.settled ? 'Rättad' : c.rowState(player.id);
                        return (
                          <>
                            <div className="player-status">
                              <div className="player-heading">
                                <strong
                                  className="player-label"
                                  style={
                                    { '--player-color': c.playerColor(player.id) } as CSSProperties
                                  }
                                >
                                  {['', player.name, ''].join('')}
                                </strong>
                                {player.id === draw.four_player_id ? (
                                  <>
                                    <span className="four-badge">{'4 matcher'}</span>
                                  </>
                                ) : null}
                              </div>
                              <span
                                className={['row-state', state === 'Rad klar ✓' ? 'complete' : '']
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                {['', state, ''].join('')}
                              </span>
                              {c.adminMode && c.auth.isUserAdminSnapshot() && c.locked ? (
                                <>
                                  <Action
                                    variant="quiet"
                                    size="sm"
                                    onClick={() => {
                                      c.beginCorrection(player.id);
                                      c.changed?.();
                                    }}
                                    className="text-button min-w-0 max-w-full whitespace-normal px-0"
                                  >
                                    {'Korrigera tips'}
                                  </Action>
                                </>
                              ) : null}
                            </div>
                          </>
                        );
                      })()}
                    </Fragment>
                  );
                })}
              </div>
            </section>
            {c.auth.isUserAdminSnapshot() ? (
              <>
                <label className="admin-toggle">
                  <Checkbox
                    checked={c.adminMode ?? false}
                    onCheckedChange={(checked) => {
                      c.adminMode = checked;
                      c.changed?.();
                    }}
                  />
                  {' Administrera tips och resultat'}
                </label>
                {c.adminMode ? (
                  <>
                    <label>
                      {'Välj lediga matcher åt '}
                      <SelectControl
                        value={c.adminPlayer ?? ''}
                        disabled={c.saving}
                        onChange={(reactEvent) => {
                          const $event = inputValue(reactEvent);
                          c.adminPlayer = $event as typeof c.adminPlayer;
                          c.adminPlayer;
                          c.changed?.();
                        }}
                      >
                        <SelectOption value={JSON.stringify(null)} data-json="true">
                          {'Mig själv'}
                        </SelectOption>
                        {c.players.map((player, $index, items) => {
                          const $first = $index === 0;
                          const $last = $index === items.length - 1;
                          const $even = $index % 2 === 0;
                          const $odd = $index % 2 !== 0;
                          const $count = items.length;
                          return (
                            <Fragment key={player.id}>
                              <SelectOption value={JSON.stringify(player.id)} data-json="true">
                                {['', player.name, ''].join('')}
                              </SelectOption>
                            </Fragment>
                          );
                        })}
                      </SelectControl>
                    </label>
                  </>
                ) : null}
              </>
            ) : null}
            <div
              className={['matches', c.settled && !c.adminMode ? 'finished' : '']
                .filter(Boolean)
                .join(' ')}
            >
              {c.events.map((event, $index, items) => {
                const $first = $index === 0;
                const $last = $index === items.length - 1;
                const $even = $index % 2 === 0;
                const $odd = $index % 2 !== 0;
                const $count = items.length;
                return (
                  <Fragment key={event.event_number}>
                    <article
                      aria-labelledby={'match-' + event.event_number}
                      className={[
                        'match',
                        c.owner(event) === c.auth.identity?.player_id ? 'mine' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      style={
                        {
                          borderLeftColor:
                            c.owner(event) === null ? 'transparent' : c.playerColor(c.owner(event)),
                        } as CSSProperties
                      }
                    >
                      <div className="match-title">
                        <span className="number">{['', event.event_number, ''].join('')}</span>
                        <div className="match-info">
                          <h2 id={'match-' + event.event_number}>
                            <button
                              type="button"
                              className="match-analysis-trigger"
                              aria-label={`Analysera ${event.home_team} – ${event.away_team}`}
                              onClick={() =>
                                setAnalysis({
                                  draw: draw.draw_number,
                                  event: event.event_number,
                                  matchId: event.match_id,
                                })
                              }
                            >
                              {['', event.home_team, ' '].join('')}
                              <span>{'–'}</span>
                              {[' ', event.away_team, ''].join('')}
                            </button>
                          </h2>
                          <div
                            title={attributeValue(
                              c.owner(event) === null ? null : c.name(c.owner(event)),
                            )}
                            className="owner"
                            style={
                              { '--player-color': c.playerColor(c.owner(event)) } as CSSProperties
                            }
                          >
                            {c.owner(event) !== null ? (
                              <>
                                <strong>{['', c.name(c.owner(event)), ''].join('')}</strong>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      <span className="tips-label">{'Tecken'}</span>
                      <div className="tips">
                        {c.signs.map((sign, $index, items) => {
                          const $first = $index === 0;
                          const $last = $index === items.length - 1;
                          const $even = $index % 2 === 0;
                          const $odd = $index % 2 !== 0;
                          const $count = items.length;
                          return (
                            <Fragment key={sign}>
                              <Sign
                                sign={sign}
                                selected={c.pick(event).includes(sign)}
                                disabled={c.disabled(event, sign)}
                                aria-pressed={c.pick(event).includes(sign)}
                                aria-label={'Match ' + event.event_number + ', tecken ' + sign}
                                onClick={() => {
                                  c.toggle(event, sign);
                                  c.changed?.();
                                }}
                                className={[c.pick(event).includes(sign) ? 'chosen' : '']
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                {['', sign, ''].join('')}
                              </Sign>
                            </Fragment>
                          );
                        })}
                      </div>
                      <div className="data-row crowd">
                        <span>{'Svenska folket'}</span>
                        {c.signs.map((sign, $index, items) => {
                          const $first = $index === 0;
                          const $last = $index === items.length - 1;
                          const $even = $index % 2 === 0;
                          const $odd = $index % 2 !== 0;
                          const $count = items.length;
                          const i = $index;
                          return (
                            <Fragment key={sign}>
                              <span>
                                {[
                                  '',
                                  event.crowd!
                                    ? pipe('number', event.crowd![i] * 100, '1.0-0')! + '%'
                                    : '–',
                                  '',
                                ].join('')}
                              </span>
                            </Fragment>
                          );
                        })}
                      </div>
                      <div className="data-row odds">
                        <span>{'Odds'}</span>
                        {c.signs.map((sign, $index, items) => {
                          const $first = $index === 0;
                          const $last = $index === items.length - 1;
                          const $even = $index % 2 === 0;
                          const $odd = $index % 2 !== 0;
                          const $count = items.length;
                          const i = $index;
                          return (
                            <Fragment key={sign}>
                              <span>
                                {[
                                  '',
                                  event.odds! ? pipe('number', event.odds![i], '1.2-2')! : '–',
                                  '',
                                ].join('')}
                              </span>
                            </Fragment>
                          );
                        })}
                      </div>
                      <div className="match-footer">
                        <div className="match-feedback">
                          <div
                            title={attributeValue(
                              (event.league || '')! + ' · ' + c.time(event.kickoff),
                            )}
                            className={['result', c.correct(event) ? 'correct' : '']
                              .filter(Boolean)
                              .join(' ')}
                          >
                            {(() => {
                              const result = c.outcome(event);
                              return result ? (
                                <>
                                  {[' Resultat ', result.outcome, ' '].join('')}
                                  {result.home_score !== null && result.away_score !== null ? (
                                    <>
                                      {[' · ', result.home_score, '–', result.away_score, ' '].join(
                                        '',
                                      )}
                                    </>
                                  ) : null}
                                  {[
                                    ' · ',
                                    c.correct(event)
                                      ? 'Rätt ✓'
                                      : (c.pick(event) ? 'Fel' : 'Tips saknas')!,
                                    ' ',
                                  ].join('')}
                                </>
                              ) : (
                                <>
                                  <span className="match-meta">
                                    {[
                                      '',
                                      event.league,
                                      '',
                                      event.league && event.kickoff ? ' · ' : '',
                                      '',
                                      event.kickoff ? c.time(event.kickoff) : '',
                                      '',
                                      event.cancelled ? ' · Inställd' : '',
                                      '',
                                    ].join('')}
                                  </span>
                                </>
                              );
                            })()}
                          </div>
                          <div role="status" className="match-note">
                            {c.pending.has(event.event_number) ? (
                              <>{' Sparar… '}</>
                            ) : (event.odds! && event.odds_retrieved_at !== draw.retrieved_at)! ||
                              (event.crowd! && event.crowd_retrieved_at !== draw.retrieved_at)! ? (
                              <>
                                <span
                                  title={attributeValue(
                                    'Svenska folket: ' +
                                      c.time(event.crowd_retrieved_at) +
                                      ' · Odds: ' +
                                      c.time(event.odds_retrieved_at),
                                  )}
                                >
                                  {[
                                    'Senast giltiga uppgifter · odds ',
                                    c.time(event.odds_retrieved_at),
                                    ' · folket ',
                                    c.time(event.crowd_retrieved_at),
                                    '',
                                  ].join('')}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <Action
                          variant="quiet"
                          aria-label={'Rensa tips för match ' + event.event_number}
                          onClick={() => {
                            c.toggle(event, '');
                            c.changed?.();
                          }}
                          className="text-button clear"
                          style={
                            {
                              visibility: c.pick(event) && c.canEdit(event) ? 'visible' : 'hidden',
                            } as CSSProperties
                          }
                        >
                          {'Rensa'}
                        </Action>
                      </div>
                      {c.adminMode && c.auth.isUserAdminSnapshot() && c.locked ? (
                        <>
                          <Action
                            variant="quiet"
                            onClick={() => {
                              c.correctingResult = event.event_number;
                              c.changed?.();
                            }}
                            className="text-button result-edit"
                          >
                            {'Korrigera resultat'}
                          </Action>
                        </>
                      ) : null}
                    </article>
                  </Fragment>
                );
              })}
            </div>
            {c.correctingPlayer !== null ? (
              <>
                <section className="correction">
                  <h2>{['Korrigera ', c.name(c.correctingPlayer), 's tips'].join('')}</h2>
                  {c.events.map((event, $index, items) => {
                    const $first = $index === 0;
                    const $last = $index === items.length - 1;
                    const $even = $index % 2 === 0;
                    const $odd = $index % 2 !== 0;
                    const $count = items.length;
                    return (
                      <Fragment key={event.event_number}>
                        {c.owner(event) === c.correctingPlayer ? (
                          <>
                            <div className="data-row tips">
                              <span>{['Match ', event.event_number, ''].join('')}</span>
                              {c.signs.map((sign, $index, items) => {
                                const $first = $index === 0;
                                const $last = $index === items.length - 1;
                                const $even = $index % 2 === 0;
                                const $odd = $index % 2 !== 0;
                                const $count = items.length;
                                return (
                                  <Fragment key={sign}>
                                    <Sign
                                      sign={sign}
                                      selected={(c.correction[event.event_number] || '')!.includes(
                                        sign,
                                      )}
                                      aria-pressed={(c.correction[event.event_number] ||
                                        '')!.includes(sign)}
                                      aria-label={
                                        'Korrigera match ' + event.event_number + ', tecken ' + sign
                                      }
                                      disabled={
                                        !(c.correction[event.event_number] || '')!.includes(sign) &&
                                        (c.correction[event.event_number] || '')!.length >= 2
                                      }
                                      onClick={() => {
                                        c.toggleCorrection(event.event_number, sign);
                                        c.changed?.();
                                      }}
                                      className={[
                                        (c.correction[event.event_number] || '')!.includes(sign)
                                          ? 'chosen'
                                          : '',
                                      ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    >
                                      {['', sign, ''].join('')}
                                    </Sign>
                                  </Fragment>
                                );
                              })}
                            </div>
                          </>
                        ) : null}
                      </Fragment>
                    );
                  })}
                  <Action
                    variant="primary"
                    onClick={() => {
                      c.saveCorrection();
                      c.changed?.();
                    }}
                  >
                    {'Spara korrigeringen'}
                  </Action>
                  <Action
                    variant="outline"
                    onClick={() => {
                      c.correctingPlayer = null;
                      c.changed?.();
                    }}
                    className="secondary"
                  >
                    {'Avbryt'}
                  </Action>
                </section>
              </>
            ) : null}
            {c.correctingResult !== null ? (
              <>
                <section className="correction">
                  <h2>{['Korrigera resultat för match ', c.correctingResult, ''].join('')}</h2>
                  <label>
                    {'Officiellt tecken '}
                    <SelectControl
                      value={c.resultSign ?? ''}
                      onChange={(reactEvent) => {
                        const $event = inputValue(reactEvent);
                        c.resultSign = $event as typeof c.resultSign;
                        c.resultSign;
                        c.changed?.();
                      }}
                    >
                      {c.signs.map((sign, $index, items) => {
                        const $first = $index === 0;
                        const $last = $index === items.length - 1;
                        const $even = $index % 2 === 0;
                        const $odd = $index % 2 !== 0;
                        const $count = items.length;
                        return (
                          <Fragment key={sign}>
                            <SelectOption>{['', sign, ''].join('')}</SelectOption>
                          </Fragment>
                        );
                      })}
                    </SelectControl>
                  </label>
                  <label>
                    {'Orsak '}
                    <Input
                      placeholder="Ange källa och orsak till korrigeringen"
                      value={c.resultReason ?? ''}
                      onChange={(reactEvent) => {
                        const $event = inputValue(reactEvent);
                        c.resultReason = $event as typeof c.resultReason;
                        c.resultReason;
                        c.changed?.();
                      }}
                    />
                  </label>
                  <Action
                    variant="primary"
                    disabled={c.resultReason.trim().length < 5}
                    onClick={() => {
                      c.saveResult();
                      c.changed?.();
                    }}
                  >
                    {'Spara resultat'}
                  </Action>
                  <Action
                    variant="outline"
                    onClick={() => {
                      c.correctingResult = null;
                      c.changed?.();
                    }}
                    className="secondary"
                  >
                    {'Avbryt'}
                  </Action>
                </section>
              </>
            ) : null}
          </>
        ) : !c.loading ? (
          <>
            <p>{'Ingen kupong ännu.'}</p>
          </>
        ) : null}
      </main>
      {analysed && draw && (
        <Suspense>
          <MatchAnalysis
            key={JSON.stringify([
              draw.draw_number,
              analysed.match_id,
              analysed.kickoff,
              analysed.home_team,
              analysed.away_team,
              analysed.league,
            ])}
            event={analysed}
            onClose={() => setAnalysis(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
