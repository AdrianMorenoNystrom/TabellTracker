import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { IconButton } from '@svenskaspel/ui/react/button';
import { Avatar, AvatarFallback } from '@svenskaspel/ui/react/avatar';
import { combineLatest } from 'rxjs';
import { avatarLetter } from '../../src/app/utils/avatar';
import { Dialogs } from './components/Dialogs';
import { Action, Icon, Spinner } from './components/ui';
import { createServices, ServicesContext, useServices } from './core/context';
import { useStore } from './core/hooks';
import { AdminLogin, Join } from './pages/Access';
import type { createSupabaseClient } from './services/supabase.client';
import { CouponView } from './views/CouponView';
import { RoundsView } from './views/RoundsView';
import { StoryView } from './views/StoryView';
import { TableView } from './views/TableView';
const AuthContext = createContext({
  ready: false,
  member: false,
  admin: false,
  name: null as string | null,
});
const DataView = lazy(() =>
  import('./views/DataView').then((module) => ({ default: module.DataView })),
);
const LeagueBattlePage = lazy(() =>
  import('./pages/LeagueBattlePage').then((module) => ({ default: module.LeagueBattlePage })),
);
const Admin = lazy(() => import('./pages/Admin').then((module) => ({ default: module.Admin })));
const ArticleDetail = lazy(() =>
  import('./pages/Articles').then((module) => ({ default: module.ArticleDetail })),
);
const Preview = import.meta.env.DEV
  ? lazy(() => import('./pages/Preview').then((module) => ({ default: module.Preview })))
  : null;
function Protected({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const auth = useContext(AuthContext);
  if (!auth.ready) return <Spinner />;
  if (admin && !auth.admin) return <Navigate to="/admin/login" replace />;
  if (!auth.member) return <Navigate to="/join" replace />;
  return children;
}
function Header() {
  const auth = useContext(AuthContext),
    { auth: service } = useServices();
  const [menu, setMenu] = useState(false);
  const accountMenu = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!menu) return;
    accountMenu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenu(false);
        accountMenu.current?.querySelector<HTMLButtonElement>('.account')?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (!accountMenu.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', outside);
    };
  }, [menu]);
  return (
    <header className="navbar">
      <div className="toolbar-content">
        <h1
          className="brand"
          onClick={() => navigate('/')}
          onKeyDown={(event) => {
            if (event.key === 'Enter') navigate('/');
          }}
          role="link"
          tabIndex={0}
        >
          Stryktipstabellen
        </h1>
        <nav className="actions">
          {[
            ['/', 'Kupong'],
            ['/ligakampen', 'Ligakampen'],
            ['/data', 'Data'],
            ['/tabell', 'Tabell'],
            ...(auth.admin ? [['/admin', 'Admin']] : []),
          ].map(([to, label]) => (
            <NavLink
              end
              to={to}
              key={to}
              className={({ isActive }) => (isActive ? 'active-link' : '')}
            >
              {label}
            </NavLink>
          ))}
          {!auth.member ? (
            <IconButton
              type="button"
              variant="secondary"
              size="md"
              className="min-h-11 min-w-11"
              label="Logga in som admin"
              onClick={() => navigate('/admin/login')}
            >
              <Icon>login</Icon>
            </IconButton>
          ) : (
            <div className="account-menu theme-stryktipset-dark" ref={accountMenu}>
              <IconButton
                type="button"
                variant="ghost"
                size="md"
                className="min-h-11 min-w-11"
                aria-haspopup="menu"
                aria-expanded={menu}
                label={avatarLetter(auth.name)}
                onClick={() => setMenu(!menu)}
              >
                <Avatar size="md" emphasis="medium" aria-hidden="true" data-player-avatar>
                  <AvatarFallback>{avatarLetter(auth.name)}</AvatarFallback>
                </Avatar>
              </IconButton>
              {menu && (
                <div role="menu">
                  <Action
                    variant="quiet"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(false);
                      void service.logout().then(() => navigate('/'));
                    }}
                  >
                    <Icon>logout</Icon>Logga ut
                  </Action>
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
function Recap() {
  const { recap } = useServices();
  useStore(recap);
  return recap.active ? (
    <StoryView
      recap={recap.active}
      saving={recap.saving}
      error={recap.error}
      onDismiss={() => void recap.dismiss()}
    />
  ) : null;
}
export function App({ client }: { client: ReturnType<typeof createSupabaseClient> }) {
  const navigate = useNavigate(),
    location = useLocation();
  const [services] = useState(() =>
    createServices(client, {
      navigateByUrl: async (url, options) => {
        navigate(url, { replace: options?.replaceUrl });
      },
    }),
  );
  const [auth, setAuth] = useState({
    ready: false,
    member: false,
    admin: false,
    name: null as string | null,
  });
  useEffect(() => {
    services.recap.routeChanged(location.pathname);
    services.auth.start();
    services.recap.start();
    const subscription = combineLatest([
      services.auth.isReady$(),
      services.auth.isLoggedIn$(),
      services.auth.isUserAdmin$(),
      services.auth.getDisplayName$(),
    ]).subscribe(([ready, member, admin, name]) => {
      setAuth({ ready, member, admin, name });
      if (ready && !member) services.dialog.closeAll();
    });
    return () => {
      subscription.unsubscribe();
      services.dialog.closeAll();
      services.recap.dispose();
      services.api.dispose();
      services.auth.dispose();
    };
  }, [services]);
  useEffect(() => {
    services.recap.routeChanged(location.pathname);
  }, [services, location.pathname]);
  return (
    <ServicesContext.Provider value={services}>
      <AuthContext.Provider value={auth}>
        <div className="app-shell theme-stryktipset-light">
          <Header />
          <Suspense fallback={<Spinner />}>
            <Routes>
              <Route
                path="/"
                element={
                  <Protected>
                    <CouponView />
                  </Protected>
                }
              />
              <Route
                path="/matches"
                element={
                  <Protected>
                    <CouponView />
                  </Protected>
                }
              />
              <Route
                path="/tabell"
                element={
                  <Protected>
                    <main className="panels">
                      <section className="panel">
                        <TableView />
                      </section>
                      <section className="panel">
                        <RoundsView />
                      </section>
                    </main>
                  </Protected>
                }
              />
              <Route
                path="/ligakampen"
                element={
                  <Protected>
                    <LeagueBattlePage />
                  </Protected>
                }
              />
              <Route
                path="/data"
                element={
                  <Protected>
                    <DataView />
                  </Protected>
                }
              />
              <Route
                path="/admin"
                element={
                  <Protected admin>
                    <Admin />
                  </Protected>
                }
              />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/join" element={<Join />} />
              <Route path="/join/:token" element={<Join />} />
              <Route
                path="/kronikor/:id"
                element={
                  <Protected>
                    <ArticleDetail />
                  </Protected>
                }
              />
              {Preview && <Route path="/dev/kupong" element={<Preview />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <Dialogs />
          <Recap />
        </div>
      </AuthContext.Provider>
    </ServicesContext.Provider>
  );
}
