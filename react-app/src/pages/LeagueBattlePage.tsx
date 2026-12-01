import { useEffect, useRef } from 'react';
import { Action, Spinner } from '../components/ui';
import { useServices } from '../core/context';
import { useExperience } from '../data-experience/hooks';
import { LeagueBattle } from '../data-experience/league-battle/LeagueBattle';
import '../data-experience/experience.scss';
import './LeagueBattlePage.scss';

export function LeagueBattlePage() {
  const { client } = useServices();
  const { data, error, loading, retry } = useExperience(client);
  const root = useRef<HTMLElement>(null);
  const loaded = data !== null;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  useEffect(() => {
    if (loaded)
      root.current?.querySelector<HTMLHeadingElement>('h1')?.focus({ preventScroll: true });
  }, [loaded]);
  return (
    <main ref={root} className="data-experience league-battle-page" aria-busy={loading}>
      {error && (
        <div role="alert" className="experience-load-error">
          <p>Ligakampen kunde inte uppdateras.</p>
          <Action onClick={retry}>Försök igen</Action>
        </div>
      )}
      {!data && (
        <div className="experience-loading theme-stryktipset-light">
          <h1>Ligakampen</h1>
          {loading && (
            <>
              <Spinner />
              <span>Läser registrerade resultat…</span>
            </>
          )}
        </div>
      )}
      {data && <LeagueBattle data={data} />}
    </main>
  );
}
