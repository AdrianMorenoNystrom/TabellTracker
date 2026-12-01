import { Fragment, type CSSProperties } from 'react';
import { Action, asDOMEvent, useColors } from '../components/ui';
import { useServices } from '../core/context';

export function ColorsView({ data, close }: { data?: unknown; close?: () => void } = {}) {
  const s = useServices();
  const c = useColors(data);
  return (
    <div className="view-ColorsView">
      <section>
        <header>
          <h2 id="player-colors-title">{'Spelarfärger'}</h2>
          <Action variant="outline" onClick={() => close?.()}>
            {'Stäng'}
          </Action>
        </header>
        <p>{'Sparas i den här webbläsaren.'}</p>
        {c.players.map((player, $index, items) => {
          const $first = $index === 0;
          const $last = $index === items.length - 1;
          const $even = $index % 2 === 0;
          const $odd = $index % 2 !== 0;
          const $count = items.length;
          return (
            <Fragment key={player.id}>
              <label style={{ borderLeftColor: c.color(player.name) } as CSSProperties}>
                <strong>{['', player.name, ''].join('')}</strong>
                <input
                  type="color"
                  value={c.color(player.name)}
                  aria-label={'Färg för ' + player.name}
                  onChange={(reactEvent) => {
                    const $event = asDOMEvent(reactEvent);
                    c.choose(player.name, $event);
                    c.changed?.();
                  }}
                />
              </label>
            </Fragment>
          );
        })}
        {c.error ? (
          <>
            <p role="alert" className="error">
              {['', c.error, ''].join('')}
            </p>
          </>
        ) : null}
        <Action
          variant="outline"
          onClick={() => {
            c.reset();
            c.changed?.();
          }}
          className="reset"
        >
          {'Återställ standardfärger'}
        </Action>
      </section>
    </div>
  );
}
