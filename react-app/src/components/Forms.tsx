import { Input } from '@svenskaspel/ui/react/input';
import { Textarea } from '@svenskaspel/ui/react/textarea';
import { useEffect, useState, type FormEvent } from 'react';
import { firstValueFrom } from 'rxjs';
import type { PlayerScoreInput, Round } from '../../../src/app/interfaces/round';
import { useServices } from '../core/context';
import type { DialogRef } from '../core/model';
import { Action } from './ui';
export function AddPlayer({ ref: dialog }: { ref: DialogRef }) {
  const { api } = useServices();
  const [name, setName] = useState(''),
    [busy, setBusy] = useState(false);
  async function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await firstValueFrom(api.addPlayer({ name: name.trim(), score: 0 }));
      setName('');
    } catch (error) {
      console.error('Failed to add player', error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>Players</h2>
      <form className="form-row" onSubmit={add}>
        <label>
          Player name
          <Input
            required
            placeholder="Enter name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Action variant="primary" type="submit" disabled={!name || busy}>
          Add
        </Action>
      </form>
      <footer className="dialog-actions">
        <Action onClick={() => dialog.close({ updated: true })}>Close</Action>
      </footer>
    </>
  );
}
function weekNumber(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  return Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}
export function AddRound({ ref: dialog }: { ref: DialogRef }) {
  const { api } = useServices();
  const [roundNumber, setRound] = useState(1),
    [week, setWeek] = useState(() => weekNumber(new Date())),
    [players, setPlayers] = useState<PlayerScoreInput[]>([]),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      const next = await firstValueFrom(api.getNextRound());
      const ps = await firstValueFrom(api.getPlayers());
      if (!active) return;
      setRound(next.round_number);
      setPlayers(
        ps.length
          ? ps.map((p) => ({
              name: p.name,
              score: 0,
              matchesPicked: p.name === next.four_player_name ? 4 : 3,
            }))
          : [{ name: '', score: 0, matchesPicked: 3 }],
      );
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [api]);
  const update = (i: number, value: Partial<PlayerScoreInput>) =>
    setPlayers((rows) => rows.map((p, j) => (j === i ? { ...p, ...value } : p)));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || roundNumber < 1 || week < 1) return;
    const payload = {
      roundNumber: Number(roundNumber),
      week: Number(week),
      players: players
        .filter((p) => p.name.trim())
        .map((p) => ({
          ...p,
          score: Number(p.score || 0),
          matchesPicked: Number(p.matchesPicked ?? 3),
        })),
    };
    setBusy(true);
    try {
      const response = await firstValueFrom(api.addRound(payload));
      const round: Round = {
        id: response.id,
        roundNumber,
        week,
        totalScore: response.totalScore,
        players: payload.players.map((p) => ({
          ...p,
          id: 0,
          total_matches: p.matchesPicked ?? 3,
          avg_score_per_round: p.score,
        })),
      };
      dialog.close({ round });
    } catch (error) {
      console.error('Failed to save round', error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>Lägg till omgång</h2>
      <form onSubmit={submit}>
        <div className="form-row">
          <label>
            Omgång
            <Input
              type="number"
              min="1"
              required
              value={roundNumber}
              onChange={(event) => setRound(Number(event.target.value))}
            />
          </label>
          <label>
            Vecka
            <Input
              type="number"
              min="1"
              required
              value={week}
              onChange={(event) => setWeek(Number(event.target.value))}
            />
          </label>
        </div>
        <div className="form-row">
          <h3>Spelare</h3>
          <Action
            onClick={() => setPlayers([...players, { name: '', score: 0, matchesPicked: 3 }])}
          >
            Add row
          </Action>
        </div>
        {players.map((p, i) => (
          <div className="player-form-row" key={i}>
            <label>
              Namn
              <Input value={p.name} onChange={(event) => update(i, { name: event.target.value })} />
            </label>
            <label>
              Antal rätt
              <Input
                type="number"
                value={p.score}
                onChange={(event) => update(i, { score: Number(event.target.value) })}
              />
            </label>
            <Action
              onClick={() =>
                setPlayers(players.map((p, j) => ({ ...p, matchesPicked: j === i ? 4 : 3 })))
              }
            >
              {p.matchesPicked === 4 ? '4 matcher' : '3 matcher'}
            </Action>
            <Action
              aria-label="Ta bort spelare"
              onClick={() => setPlayers(players.filter((_, j) => j !== i))}
            >
              ×
            </Action>
          </div>
        ))}
        <footer className="dialog-actions">
          <Action onClick={() => dialog.close()}>Stäng</Action>
          <Action variant="primary" type="submit" disabled={roundNumber < 1 || week < 1 || busy}>
            Spara
          </Action>
        </footer>
      </form>
    </>
  );
}
export function AddArticle({ ref: dialog }: { ref: DialogRef }) {
  const { api } = useServices();
  const [title, setTitle] = useState(''),
    [content, setContent] = useState(''),
    [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!title || content.length < 10 || busy) return;
    setBusy(true);
    try {
      const id = await firstValueFrom(api.addArticle({ title, content }));
      dialog.close({ created: true, id });
    } catch (error) {
      console.error('Failed to save article', error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>Ny krönika</h2>
      <form onSubmit={save}>
        <label>
          Titel
          <Input
            maxLength={120}
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <small>{title.length}/120</small>
        </label>
        <label>
          Text
          <Textarea
            rows={10}
            minLength={10}
            required
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
        </label>
        <footer className="dialog-actions">
          <Action disabled={busy} onClick={() => dialog.close()}>
            Avbryt
          </Action>
          <Action variant="primary" type="submit" disabled={!title || content.length < 10 || busy}>
            Spara
          </Action>
        </footer>
      </form>
    </>
  );
}
