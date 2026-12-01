import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import type { Round } from '../../../src/app/interfaces/round';
import { useServices } from '../core/context';
import { useStore } from '../core/hooks';
import type { DialogEntry } from '../core/model';
import { ColorsView } from '../views/ColorsView';
import { OverviewView } from '../views/OverviewView';
import { AddArticle, AddPlayer, AddRound } from './Forms';
import { Action, Spinner } from './ui';
const ProfileView = lazy(() =>
  import('../views/ProfileView').then((module) => ({ default: module.ProfileView })),
);
const ImagesView = lazy(() =>
  import('../views/ImagesView').then((module) => ({ default: module.ImagesView })),
);
export function Modal({
  children,
  onClose,
  label,
  className = '',
}: {
  children: ReactNode;
  onClose: () => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!,
      focus = document.activeElement as HTMLElement,
      previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    element.querySelector<HTMLElement>('button,input,select,[tabindex="0"]')?.focus();
    return () => {
      element.close();
      document.body.style.overflow = previous;
      if (focus?.isConnected) focus.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`app-dialog ${className}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}
function Content({ entry }: { entry: DialogEntry }) {
  const close = () => entry.ref.close();
  switch (entry.kind) {
    case 'overview':
      return <OverviewView data={entry.data} close={close} />;
    case 'colors':
      return <ColorsView data={entry.data} close={close} />;
    case 'profile':
      return <ProfileView data={entry.data} close={close} />;
    case 'round-images':
      return <ImagesView data={entry.data} close={close} />;
    case 'add-round':
      return <AddRound ref={entry.ref} />;
    case 'add-player':
      return <AddPlayer ref={entry.ref} />;
    case 'add-article':
      return <AddArticle ref={entry.ref} />;
    case 'round-details': {
      const round = entry.data as Round;
      return (
        <>
          <h2>
            Omgång {round.roundNumber} • Vecka {round.week}
          </h2>
          <p>
            Antal rätt totalt: <strong>{round.totalScore}</strong>
          </p>
          <hr />
          <h3>Spelare</h3>
          <ul className="round-detail-players">
            {round.players.map((p, i) => (
              <li key={i}>
                <span>{p.name}</span>
                <strong>
                  {p.score}/{p.matchesPicked ?? 3} {p.score === (p.matchesPicked ?? 3) && '✅'}
                </strong>
              </li>
            ))}
          </ul>
          <footer className="dialog-actions">
            <Action onClick={close}>Stäng</Action>
          </footer>
        </>
      );
    }
  }
}
const labels = {
  overview: 'Översikt',
  colors: 'Spelarfärger',
  profile: 'Spelarprofil',
  'round-images': 'Omgångsbild',
  'round-details': 'Omgång',
  'add-round': 'Lägg till omgång',
  'add-player': 'Players',
  'add-article': 'Ny krönika',
};
export function Dialogs() {
  const { dialog } = useServices();
  useStore(dialog);
  return (
    <>
      {dialog.entries.map((entry) => (
        <Modal
          key={entry.key}
          className={`dialog-${entry.kind}`}
          label={labels[entry.kind]}
          onClose={() => entry.ref.close()}
        >
          <Suspense fallback={<Spinner />}>
            <Content entry={entry} />
          </Suspense>
        </Modal>
      ))}
    </>
  );
}
