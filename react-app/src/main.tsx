import './styles.scss';
import './theme.css';
import { inject } from '@vercel/analytics';
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { createSupabaseClient, projectConfig } from './services/supabase.client';
if (import.meta.env.PROD)
  inject({
    beforeSend: (event) => (new URL(event.url).pathname.startsWith('/join') ? null : event),
  });
const DnaPreview = import.meta.env.DEV
  ? lazy(() => import('./pages/DnaPreview').then((module) => ({ default: module.DnaPreview })))
  : null;
const root = createRoot(document.getElementById('root')!);
if (DnaPreview && window.location.pathname === '/dev/tipp-dna') {
  root.render(
    <Suspense>
      <DnaPreview />
    </Suspense>,
  );
} else {
  const client = createSupabaseClient(
    projectConfig(
      import.meta.env.PROD,
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
    ),
  );
  root.render(
    <BrowserRouter>
      <App client={client} />
    </BrowserRouter>,
  );
}
