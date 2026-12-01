import { Fragment, useLayoutEffect, type CSSProperties } from 'react';
import { Action, asDOMEvent, bindRef, type StoryProps } from '../components/ui';
import { IconButton } from '@svenskaspel/ui/react/button';
import Close from '@svenskaspel/ui/react/icons/Close';
import { useServices } from '../core/context';
import { useModel } from '../core/hooks';
import { RecapStoryModel } from '../models/RecapStoryModel';

export function StoryView(props: StoryProps) {
  const s = useServices();
  const c = useModel(() => new RecapStoryModel(props.recap, props.onDismiss));
  useLayoutEffect(() => {
    c.recap = props.recap;
    c.saving = props.saving;
    c.error = props.error;
  }, [c, props.recap, props.saving, props.error]);
  return (
    <div className="view-StoryView">
      <dialog
        tabIndex={-1}
        aria-labelledby="recap-title"
        aria-modal="true"
        aria-busy={c.saving}
        onCancel={(reactEvent) => {
          const $event = asDOMEvent(reactEvent);
          c.cancel($event);
          c.changed?.();
        }}
        onKeyDown={(reactEvent) => {
          const $event = asDOMEvent(reactEvent);
          c.key($event);
          c.changed?.();
        }}
        ref={(element) => bindRef(c, 'dialog', element)}
      >
        <div className="story">
          <header>
            <div>
              <span className="brand">{'STRYKTIPSTABELLEN'}</span>
              <strong>{['Omgång ', c.recap.round.roundNumber, ''].join('')}</strong>
            </div>
            <span aria-live="polite" aria-atomic="true" className="counter">
              {['', c.slide + 1, '/', c.slides.length, ''].join('')}
              <span className="sr-only">{[' · ', c.slides[c.slide], ''].join('')}</span>
            </span>
            <IconButton
              type="button"
              label="Stäng recap"
              size="md"
              variant="secondary"
              disabled={c.saving}
              onClick={() => {
                c.close();
                c.changed?.();
              }}
              className="close min-h-11 min-w-11"
            >
              <Close />
            </IconButton>
          </header>
          <main
            onTouchStart={(reactEvent) => {
              const $event = asDOMEvent(reactEvent);
              c.touchStart($event);
              c.changed?.();
            }}
            onTouchEnd={(reactEvent) => {
              const $event = asDOMEvent(reactEvent);
              c.touchEnd($event);
              c.changed?.();
            }}
            onTouchCancel={() => {
              c.touchCancel();
              c.changed?.();
            }}
            ref={(element) => bindRef(c, 'content', element)}
          >
            {c.slide === 0 ? (
              <>
                <section className="slide result">
                  <p className="eyebrow">{'Omgången'}</p>
                  <h1 id="recap-title">
                    {['Omgång ', c.recap.round.roundNumber, ' är avgjord'].join('')}
                  </h1>
                  <div className="hero">
                    <strong>{['', c.recap.round.totalScore, ''].join('')}</strong>
                    <span>{'/ 13 rätt'}</span>
                  </div>
                  <div className="winner">
                    <p>
                      {[
                        '',
                        c.recap.winners.length > 1 ? 'Delad omgångsvinst' : 'Omgångsvinnare',
                        '',
                      ].join('')}
                    </p>
                    <h2>{['', c.recap.winners.join(' & '), ''].join('')}</h2>
                  </div>
                  <ul className="results">
                    {c.recap.players.map((player, $index, items) => {
                      const $first = $index === 0;
                      const $last = $index === items.length - 1;
                      const $even = $index % 2 === 0;
                      const $odd = $index % 2 !== 0;
                      const $count = items.length;
                      return (
                        <Fragment key={player.id}>
                          <li style={{ '--player-color': c.color(player.name) } as CSSProperties}>
                            <span className="name">{['', player.name, ''].join('')}</span>
                            {player.score === player.matchesPicked ? (
                              <>
                                <span className="full">{'Full pott'}</span>
                              </>
                            ) : null}
                            <strong>
                              {['', player.score, '/', player.matchesPicked, ''].join('')}
                            </strong>
                          </li>
                        </Fragment>
                      );
                    })}
                  </ul>
                  {c.recap.highlight ? (
                    <>
                      <p className="highlight">{['', c.recap.highlight, ''].join('')}</p>
                    </>
                  ) : null}
                </section>
              </>
            ) : c.slide === 1 ? (
              <>
                <section className="slide table-slide">
                  <p className="eyebrow">{'Tabellförändringen'}</p>
                  <h1 id="recap-title">{['', c.recap.tableHeadline, ''].join('')}</h1>
                  <p className="subtitle">
                    {['Tabellen efter omgång ', c.recap.round.roundNumber, ''].join('')}
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{'Plats'}</th>
                        <th scope="col">{'Spelare'}</th>
                        <th scope="col">{'Rätt'}</th>
                        <th scope="col">
                          <span className="sr-only">{'Förändring'}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.recap.standings.map((player, $index, items) => {
                        const $first = $index === 0;
                        const $last = $index === items.length - 1;
                        const $even = $index % 2 === 0;
                        const $odd = $index % 2 !== 0;
                        const $count = items.length;
                        return (
                          <Fragment key={player.name}>
                            <tr style={{ '--player-color': c.color(player.name) } as CSSProperties}>
                              <td className="place">{['', player.placement, ''].join('')}</td>
                              <th scope="row">{['', player.name, ''].join('')}</th>
                              <td className="score">{['', player.score, ''].join('')}</td>
                              <td
                                aria-label={c.movementLabel(player.change)}
                                className={[
                                  'movement',
                                  player.change !== null && player.change > 0 ? 'up' : '',
                                ]
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                {['', c.movement(player.change), ''].join('')}
                              </td>
                            </tr>
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              </>
            ) : c.slide === 2 ? (
              <>
                <section className="slide season">
                  <p className="eyebrow">{'Säsongen i siffror'}</p>
                  <h1 id="recap-title">
                    {[
                      '',
                      c.recap.count,
                      ' ',
                      c.recap.count === 1 ? 'omgång spelad' : 'omgångar spelade',
                      '',
                    ].join('')}
                  </h1>
                  <p className="subtitle">
                    {[
                      '',
                      c.recap.round.seasonName,
                      ' · efter omgång ',
                      c.recap.round.roundNumber,
                      '',
                    ].join('')}
                  </p>
                  <div className="metrics">
                    <article className="average">
                      <h2>{'Lagets snitt'}</h2>
                      <strong>
                        {['', c.number(c.recap.average), ' '].join('')}
                        <small>{'/ 13'}</small>
                      </strong>
                      {c.recap.averageChange !== null ? (
                        <>
                          <p>
                            {[
                              '',
                              c.recap.averageChange > 0.049
                                ? '↑'
                                : c.recap.averageChange < -0.049
                                  ? '↓'
                                  : '—',
                              ' ',
                              c.number(
                                c.recap.averageChange < 0
                                  ? -c.recap.averageChange
                                  : c.recap.averageChange,
                              ),
                              ' sedan förra omgången',
                            ].join('')}
                          </p>
                        </>
                      ) : null}
                    </article>
                    <article>
                      <h2>{'Bäst träffsäkerhet'}</h2>
                      <strong>
                        {['', c.number(c.recap.accuracy.value), ' '].join('')}
                        <small>{'%'}</small>
                      </strong>
                      <p>{['', c.recap.accuracy.names.join(' & '), ''].join('')}</p>
                    </article>
                    <article>
                      <h2>{'Flest omgångsvinster'}</h2>
                      <strong>{['', c.recap.wins.value, ''].join('')}</strong>
                      <p>{['', c.recap.wins.names.join(' & '), ''].join('')}</p>
                    </article>
                    <article>
                      <h2>{'Bäst form'}</h2>
                      <strong>
                        {['', c.number(c.recap.form.value), ' '].join('')}
                        <small>{'%'}</small>
                      </strong>
                      <p>{['', c.recap.form.names.join(' & '), ''].join('')}</p>
                      <span className="caption">
                        {[
                          '',
                          c.recap.count === 1
                            ? 'Senaste omgången'
                            : 'Senaste ' + (c.recap.count < 5 ? c.recap.count : 5)! + ' omgångarna',
                          '',
                        ].join('')}
                      </span>
                    </article>
                  </div>
                </section>
              </>
            ) : null}
          </main>
          <footer>
            {c.error ? (
              <>
                <p role="alert" className="error">
                  {['', c.error, ''].join('')}
                </p>
              </>
            ) : null}
            <div aria-hidden="true" className="progress">
              {c.slides.map((label, $index, items) => {
                const $first = $index === 0;
                const $last = $index === items.length - 1;
                const $even = $index % 2 === 0;
                const $odd = $index % 2 !== 0;
                const $count = items.length;
                const i = $index;
                return (
                  <Fragment key={label}>
                    <span
                      className={[i === c.slide ? 'current' : ''].filter(Boolean).join(' ')}
                    ></span>
                  </Fragment>
                );
              })}
            </div>
            <nav aria-label="Recapnavigation">
              <Action
                type="button"
                disabled={c.slide === 0 || c.saving}
                onClick={() => {
                  c.previous();
                  c.changed?.();
                }}
                className="previous"
              >
                {'← Föregående'}
              </Action>
              <Action
                variant="primary"
                type="button"
                disabled={c.saving}
                onClick={() => {
                  c.slide < c.slides.length - 1 ? c.next() : c.close();
                  c.changed?.();
                }}
                className="primary"
              >
                {[
                  '',
                  c.saving ? 'Sparar…' : c.slide < c.slides.length - 1 ? 'Nästa →' : 'Stäng',
                  '',
                ].join('')}
              </Action>
            </nav>
          </footer>
        </div>
      </dialog>
    </div>
  );
}
