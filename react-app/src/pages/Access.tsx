import { Input } from '@svenskaspel/ui/react/input';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Action } from '../components/ui';
import { useServices } from '../core/context';
export function Join() {
  const { token: routeToken } = useParams();
  const [token, setToken] = useState(routeToken ?? null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const { auth } = useServices(),
    navigate = useNavigate();
  async function activate() {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    try {
      await auth.redeem(token);
      setToken(null);
      navigate('/', { replace: true });
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="access join">
      <h1>Välkommen till Stryktipstabellen</h1>
      <p>
        {token
          ? 'Din personliga inbjudan aktiverar den här webbläsaren.'
          : 'Be ligans admin om en personlig inbjudningslänk till den här enheten.'}
      </p>
      {token && !busy && (
        <Action variant="primary" onClick={activate}>
          Aktivera den här enheten
        </Action>
      )}
      {error && <p role="alert">{error}</p>}
      <p>
        Du behöver ingen e-post eller lösenord. Behåll webbläsarens sparade data för att fortsätta
        vara inloggad.
      </p>
      <Link to="/admin/login">Är du admin? Logga in här</Link>
    </main>
  );
}
export function AdminLogin() {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const { auth } = useServices(),
    navigate = useNavigate();
  async function login(event: FormEvent) {
    event.preventDefault();
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError('');
    try {
      await auth.loginAdmin(email, password);
      setPassword('');
      navigate('/admin');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="access login">
      <h1>Logga in som admin</h1>
      <p>
        Använd ditt adminkonto för att hämta kupongen och skapa inbjudningar. Samma konto fungerar
        på dina andra enheter.
      </p>
      <form onSubmit={login}>
        <label htmlFor="admin-email">E-post</label>
        <Input
          id="admin-email"
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor="admin-password">Lösenord</label>
        <Input
          id="admin-password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && <p role="alert">{error}</p>}
        <Action
          type="submit"
          variant="primary"
          disabled={busy || !email.trim() || !email.includes('@') || !password}
        >
          {busy ? 'Loggar in…' : 'Logga in'}
        </Action>
      </form>
      <p>Övriga spelare använder sin personliga inbjudningslänk.</p>
      <Link to="/join">Till spelaraktivering</Link>
    </main>
  );
}
