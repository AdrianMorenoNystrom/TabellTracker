import { Fragment, type CSSProperties } from 'react';
import { Action, attributeValue, Prediction, useOverview } from '../components/ui';
import { useServices } from '../core/context';

export function OverviewView({ data, close }: { data?: unknown; close?: () => void } = {}) {
  const s = useServices();
  const c = useOverview(data);
  return (
    <div className="view-OverviewView">
      <section className="overview">
        <header>
          <div>
            <h2 id="coupon-overview-title">{'Översikt'}</h2>
            <p>{['Omgång ', c.data.round, ' · ', c.picked, '/13 matcher tippade'].join('')}</p>
          </div>
          <Action variant="outline" onClick={() => close?.()}>
            {'Stäng'}
          </Action>
        </header>
        <div className="metadata">
          <span>{['Spelstopp ', c.data.closesAt, ''].join('')}</span>
          <span>{['Stillbild ', c.data.capturedAt, ''].join('')}</span>
        </div>
        <div className="players">
          {c.data.players.map((player, $index, items) => {
            const $first = $index === 0;
            const $last = $index === items.length - 1;
            const $even = $index % 2 === 0;
            const $odd = $index % 2 !== 0;
            const $count = items.length;
            return (
              <Fragment key={player.name}>
                <span style={{ borderLeftColor: player.color } as CSSProperties}>
                  {['', player.name, ''].join('')}
                </span>
              </Fragment>
            );
          })}
        </div>
        <div tabIndex={0} aria-label="Lagets sparade system" className="system">
          <table aria-label="Alla 13 matcher och valda tecken">
            <colgroup>
              <col />
              <col className="sign-column" />
              <col className="sign-column" />
              <col className="sign-column" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">{'Match'}</th>
                {c.signs.map((sign, $index, items) => {
                  const $first = $index === 0;
                  const $last = $index === items.length - 1;
                  const $even = $index % 2 === 0;
                  const $odd = $index % 2 !== 0;
                  const $count = items.length;
                  return (
                    <Fragment key={sign}>
                      <th scope="col">{['', sign, ''].join('')}</th>
                    </Fragment>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {c.data.rows.map((row, $index, items) => {
                const $first = $index === 0;
                const $last = $index === items.length - 1;
                const $even = $index % 2 === 0;
                const $odd = $index % 2 !== 0;
                const $count = items.length;
                return (
                  <Fragment key={row.number}>
                    <tr
                      className={[!row.pick ? 'missing' : ''].filter(Boolean).join(' ')}
                      style={{ '--player-color': row.color } as CSSProperties}
                    >
                      <th
                        scope="row"
                        title={attributeValue(row.home + ' – ' + row.away + ' · ' + row.owner)}
                      >
                        <div className="match-name">
                          <span className="number">{['', row.number, ''].join('')}</span>
                          <span className="teams">
                            <span>{['', row.home, ''].join('')}</span>
                            <span>{['', row.away, ''].join('')}</span>
                          </span>
                        </div>
                      </th>
                      {c.signs.map((sign, $index, items) => {
                        const $first = $index === 0;
                        const $last = $index === items.length - 1;
                        const $even = $index % 2 === 0;
                        const $odd = $index % 2 !== 0;
                        const $count = items.length;
                        return (
                          <Fragment key={sign}>
                            <td
                              aria-label={
                                'Match ' +
                                row.number +
                                ', ' +
                                sign +
                                (row.pick.includes(sign) ? ' vald' : ' ej vald')!
                              }
                            >
                              <Prediction
                                sign={sign}
                                selected={
                                  (row.pick.includes(sign) ? 'selected' : 'unselected') ===
                                  'selected'
                                }
                                aria-label={'Match ' + row.number + ', ' + sign}
                                className={['sign', row.pick.includes(sign) ? 'selected' : '']
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                {['', row.pick.includes(sign) ? sign : '–', ''].join('')}
                              </Prediction>
                            </td>
                          </Fragment>
                        );
                      })}
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {c.picked < 13 ? (
          <>
            <p className="incomplete">
              {[
                '',
                13 - c.picked,
                ' ',
                13 - c.picked === 1 ? 'match saknar' : 'matcher saknar',
                ' tips.',
              ].join('')}
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}
