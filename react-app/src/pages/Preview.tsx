import { useState } from 'react';
import { Action } from '../components/ui';
import { of } from 'rxjs';
import { buildRoundRecap, type RoundRecap } from '../../../src/app/utils/round-recap';
import { ServicesContext, useServices, type Services } from '../core/context';
import { useStore } from '../core/hooks';
import { Model } from '../core/model';
import { CouponView } from '../views/CouponView';
import { StoryView } from '../views/StoryView';
import { PreviewLive, round } from './preview-data';
class PreviewRecap extends Model {
  active: RoundRecap | null = null;
  async reopen() {
    this.active = buildRoundRecap([round], 27);
    this.changed();
  }
  dismiss() {
    this.active = null;
    this.changed();
  }
}
export function Preview() {
  const services = useServices();
  const [live] = useState(() => new PreviewLive()),
    [recap] = useState(() => new PreviewRecap()),
    [version, setVersion] = useState(0);
  useStore(recap);
  const [preview] = useState(
    () =>
      ({
        ...services,
        live,
        recap,
        auth: {
          identity: { player_id: 3, name: 'Adrian', is_admin: false },
          isLoggedIn$: () => of(true),
          isLoggedInSnapshot: () => true,
          isUserAdminSnapshot: () => false,
          refresh: async () => {},
        },
      }) as unknown as Services,
  );
  return (
    <ServicesContext.Provider value={preview}>
      <aside className="preview-tools" aria-label="Utvecklingsverktyg">
        <strong>Förhandsvisning · lokal testdata</strong>
        <p>Inga tips, resultat eller kvittenser sparas i Supabase.</p>
        <Action
          type="button"
          onClick={() => {
            recap.dismiss();
            live.reset();
            setVersion(version + 1);
          }}
        >
          Visa rättad kupong
        </Action>
        <Action type="button" onClick={() => live.publishNext()}>
          Simulera nästa kupong
        </Action>
      </aside>
      <CouponView key={version} />
      {recap.active && (
        <StoryView recap={recap.active} saving={false} error="" onDismiss={() => recap.dismiss()} />
      )}
    </ServicesContext.Provider>
  );
}
