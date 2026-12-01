import { Card } from '@svenskaspel/ui/react/card';
import { Input } from '@svenskaspel/ui/react/input';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { firstValueFrom } from 'rxjs';
import type { LivePlayer } from '../../../src/app/interfaces/live';
import { avatarColor } from '../../../src/app/utils/avatar-color';
import { Action } from '../components/ui';
import { useServices } from '../core/context';
export function Admin() {
  const { auth, live, api } = useServices();
  const [players, setPlayers] = useState<LivePlayer[]>([]),
    [order, setOrder] = useState<number[]>([]),
    [saved, setSaved] = useState<number[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [inviteUrl, setInviteUrl] = useState('');
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    void run(async () => {
      const [ps, rotation] = await Promise.all([live.players(), live.rotation()]);
      if (!active) return;
      setPlayers(ps);
      const ids = rotation.map((r) => r.player_id);
      setOrder(ids);
      setSaved(ids);
    });
    return () => {
      active = false;
    };
  }, [live]);
  const changed = order.some((id, i) => id !== saved[i]),
    name = (id: number) => players.find((p) => p.id === id)?.name ?? '';
  function move(index: number, direction: number) {
    const next = index + direction;
    if (busy || next < 0 || next >= order.length) return;
    const result = [...order];
    [result[index], result[next]] = [result[next], result[index]];
    setOrder(result);
    setMessage('');
    setError('');
  }
  async function removePlayer(player: LivePlayer) {
    if (!auth.isUserAdminSnapshot() || busy) return;
    if (
      !window.confirm(
        `Ta bort spelaren "${player.name}"? Spelarens resultat kan också tas bort. Åtgärden går inte att ångra.`,
      )
    )
      return;
    await run(async () => {
      try {
        await firstValueFrom(api.deletePlayer(player.id));
      } catch (error) {
        if ((error as { code?: string }).code === '23503') {
          throw new Error('Spelaren används fortfarande av ligan och kan inte tas bort.');
        }
        throw error;
      }
      setPlayers(await live.players());
      setMessage(`${player.name} har tagits bort`);
    });
  }
  return (
    <main className="admin-page">
      <h1>Administrera ligan</h1>
      {!auth.isUserAdminSnapshot() ? (
        <p>Endast ligans admin kan ändra inställningarna.</p>
      ) : (
        <>
          {error && <p role="alert">{error}</p>}
          <p aria-live="polite">{message}</p>
          <Card hasPadding={false}>
            <h2>Kupongen</h2>
            <Action
              disabled={busy}
              onClick={() =>
                run(async () => {
                  setMessage(await live.sync());
                })
              }
            >
              Hämta kupong och resultat
            </Action>{' '}
            <Link to="/">Visa kupongen</Link>
          </Card>
          <Card hasPadding={false}>
            <h2>Personliga inbjudningar</h2>
            <p>
              En länk kan användas en gång och gäller i sju dagar. Aktivering på en ny enhet
              ersätter spelarens tidigare enhet.
            </p>
            {players
              .filter((player) => saved.includes(player.id))
              .map((player) => (
                <Action
                  key={player.id}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setInviteUrl('');
                      setInviteUrl(await live.invite(player.id));
                    })
                  }
                >
                  {player.name} · skapa inbjudan
                </Action>
              ))}
            {inviteUrl && (
              <>
                <label>
                  Personlig länk{' '}
                  <Input
                    readOnly
                    value={inviteUrl}
                    onClick={(event) => event.currentTarget.select()}
                  />
                </label>
                <Action
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(inviteUrl);
                      setMessage('Länken kopierad');
                    })
                  }
                >
                  Kopiera länken
                </Action>
              </>
            )}
          </Card>
          <Card
            hasPadding={false}
            className="player-management"
            aria-labelledby="player-management-title"
          >
            <h2 id="player-management-title">Spelare</h2>
            <ul>
              {players.map((player) => (
                <li key={player.id}>
                  <strong>{player.name}</strong>
                  <Action
                    disabled={busy}
                    variant="destructive"
                    className="remove-player"
                    aria-label={`Ta bort spelare ${player.name}`}
                    onClick={() => void removePlayer(player)}
                  >
                    Ta bort
                  </Action>
                </li>
              ))}
            </ul>
          </Card>
          <Card hasPadding={false}>
            <h2>Ordning för fyraläggaren</h2>
            <ol className="rotation" aria-label="Spelarordning">
              {order.map((id, i) => (
                <li key={id} style={{ borderLeftColor: avatarColor(name(id)) }}>
                  <span aria-hidden="true">{i + 1}</span>
                  <strong>{name(id)}</strong>
                  <div>
                    <Action
                      disabled={busy || i === 0}
                      aria-label={'Flytta upp ' + name(id)}
                      title="Flytta upp"
                      onClick={() => move(i, -1)}
                    >
                      ↑
                    </Action>
                    <Action
                      disabled={busy || i === order.length - 1}
                      aria-label={'Flytta ned ' + name(id)}
                      title="Flytta ned"
                      onClick={() => move(i, 1)}
                    >
                      ↓
                    </Action>
                  </div>
                </li>
              ))}
            </ol>
            <p>
              Snurran fortsätter efter senaste fyraläggaren. Ändringar gäller kommande kuponger.
            </p>
            <Action
              disabled={busy || !changed}
              onClick={() =>
                run(async () => {
                  await live.setRotation(order);
                  setSaved([...order]);
                  setMessage('Ordningen sparad');
                })
              }
            >
              Spara ordningen
            </Action>
            {changed && (
              <Action
                disabled={busy}
                onClick={() => {
                  setOrder([...saved]);
                  setError('');
                  setMessage('');
                }}
              >
                Återställ
              </Action>
            )}
            <span className="rotation-status" role="status">
              {changed ? 'Osparade ändringar' : ''}
            </span>
          </Card>
        </>
      )}
    </main>
  );
}
