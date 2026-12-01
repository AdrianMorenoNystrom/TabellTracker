import { useMemo } from 'react';
import { Button } from '@svenskaspel/ui/react/button';
import { Action, Spinner } from '../components/ui';
import { useServices } from '../core/context';
import { History } from './History';
import { DNA } from './DNA';
import { Rivals } from './Rivals';
import { Board } from './Board';
import { prepareHistory } from './statistics';
import { useChapterNavigation, useExperience } from './hooks';
import './experience.scss';

function LoadedExperience({
  data,
}: {
  data: NonNullable<ReturnType<typeof useExperience>['data']>;
}) {
  const prepared = useMemo(() => prepareHistory(data), [data]);
  const active = useChapterNavigation();
  return (
    <>
      <nav
        className="experience-navigation theme-stryktipset-vibrant"
        aria-label="Statistikkapitel"
      >
        {[
          ['ligan', '01', 'Statistik'],
          ['historik', '02', 'Historik'],
          ['tipp-dna', '03', 'Tipp-DNA'],
          ['rivaliteter', '04', 'Rivaliteter'],
        ].map(([id, index, label]) => (
          <Button
            key={id}
            render={<a href={'#' + id} />}
            size="sm"
            variant={active === id ? 'secondary' : 'ghost'}
            className="min-h-11 min-w-0 no-underline"
            aria-current={active === id ? 'location' : undefined}
          >
            <span aria-hidden="true">{index}</span>
            {label}
          </Button>
        ))}
      </nav>
      <Board data={data} prepared={prepared} />
      <History histories={prepared.histories} players={data.players} />
      <DNA data={data} />
      <Rivals data={data} histories={prepared.histories} />
    </>
  );
}
export function Experience() {
  const { client } = useServices();
  const { data, error, loading, retry } = useExperience(client);
  return (
    <main className="data-experience" aria-busy={loading}>
      {error && (
        <div role="alert" className="experience-load-error">
          <p>Statistiken kunde inte uppdateras.</p>
          <Action onClick={retry}>Försök igen</Action>
        </div>
      )}
      {!data && loading && (
        <div className="experience-loading theme-stryktipset-vibrant">
          <h1>Statistik</h1>
          <Spinner />
          <span>Läser registrerade resultat…</span>
        </div>
      )}
      {data && <LoadedExperience data={data} />}
    </main>
  );
}
