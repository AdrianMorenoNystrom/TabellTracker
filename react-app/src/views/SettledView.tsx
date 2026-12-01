import { Action, asDOMEvent, type SettledProps } from '../components/ui';
import { useServices } from '../core/context';

export function SettledView(props: SettledProps) {
  const s = useServices();
  const c = { ...props, changed: () => {}, openRecap: { emit: props.onOpenRecap } };
  return (
    <div className="view-SettledView">
      <section aria-labelledby="settled-title" className="settled-panel">
        <div aria-hidden="true" className="settled-icon">
          {'✓'}
        </div>
        <div aria-live="polite" className="settled-copy">
          <p className="eyebrow">{['Omgång ', c.draw!.round_number, ' är rättad'].join('')}</p>
          <h2 id="settled-title">
            {[
              '',
              c.next?.status === 'open' ? 'Omgången är färdig' : 'Väntar på nya rader',
              '',
            ].join('')}
          </h2>
          <p>
            {[
              '',
              c.next?.status === 'open'
                ? 'Du visar en tidigare omgång.'
                : 'Nästa kupong visas automatiskt när den är spelbar.',
              '',
            ].join('')}
          </p>
        </div>
        <div className="settled-actions">
          <Action
            type="button"
            variant={c.next ? 'outline' : 'primary'}
            disabled={!c.draw!.round_id}
            aria-disabled={c.loading || !c.draw!.round_id}
            aria-busy={c.loading}
            onClick={() => {
              !c.loading && c.openRecap.emit();
              c.changed?.();
            }}
            className={[!!c.next ? 'secondary' : ''].filter(Boolean).join(' ')}
          >
            {['', c.loading ? 'Hämtar recap…' : 'Visa recap', ''].join('')}
          </Action>
        </div>
      </section>
    </div>
  );
}
