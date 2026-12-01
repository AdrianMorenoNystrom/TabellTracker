import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BehaviorSubject } from 'rxjs';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CouponModel } from '../src/models/CouponModel';
import { AuthService } from '../src/services/auth.service';
import { LiveService } from '../src/services/live.service';
import { DialogService, observe } from '../src/core/model';
import { sessionStorageKey, projectConfig } from '../src/services/supabase.client';
import type { LiveDraw, LiveEvent, LivePick } from '../../src/app/interfaces/live';
const event = (n: number, player: number | null = null): LiveEvent => ({
  event_number: n,
  match_id: String(100 + n),
  player_id: player,
  home_team: 'Home',
  away_team: 'Away',
  kickoff: null,
  league: null,
  cancelled: false,
  odds: [1.65, 4.2, 5.5],
  crowd: [0.68, 0.17, 0.15],
  odds_retrieved_at: null,
  crowd_retrieved_at: null,
});
const flush = async () => {
  for (let i = 0; i < 25; i++) await Promise.resolve();
};
const draw: LiveDraw = {
  draw_number: 4971,
  round_number: 1,
  four_player_id: 1,
  status: 'open',
  reg_open_time: null,
  reg_close_time: new Date(Date.now() + 86400000).toISOString(),
  retrieved_at: new Date().toISOString(),
  next_fetch_at: new Date(Date.now() + 3600000).toISOString(),
  last_error: null,
  round_id: null,
};
describe('Coupon write queue and lifetime', () => {
  let model: CouponModel, member: BehaviorSubject<boolean>;
  const service = {
    draws: vi.fn(),
    load: vi.fn(),
    subscribe: vi.fn(),
    save: vi.fn(),
    sync: vi.fn(),
    adminPicks: vi.fn(),
    correct: vi.fn(),
  };
  const unsubscribe = vi.fn();
  const router = { navigateByUrl: vi.fn(async () => {}) };
  beforeEach(async () => {
    vi.useFakeTimers();
    const target = new EventTarget();
    vi.stubGlobal('window', {
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
    });
    member = new BehaviorSubject(true);
    vi.clearAllMocks();
    service.draws.mockResolvedValue([structuredClone(draw)]);
    service.load.mockResolvedValue({
      events: Array.from({ length: 13 }, (_, i) => event(i + 1)),
      picks: [],
      results: [],
      players: [
        { id: 1, name: 'Ompen' },
        { id: 2, name: 'Sillen' },
        { id: 3, name: 'Adrian' },
        { id: 4, name: 'Danne' },
      ],
    });
    service.subscribe.mockImplementation((_change, status) => {
      status('SUBSCRIBED');
      return unsubscribe;
    });
    service.save.mockImplementation(
      async (
        _draw: number,
        e: LiveEvent,
        pick: string,
        revision: number,
        player: number,
      ): Promise<LivePick> => ({
        event_number: e.event_number,
        match_id: e.match_id,
        pick,
        revision: revision + 1,
        player_id: pick ? player : null,
      }),
    );
    const auth = {
      identity: { player_id: 1, name: 'Ompen', is_admin: false },
      isLoggedIn$: () => member.asObservable(),
      isLoggedInSnapshot: () => member.value,
      isUserAdminSnapshot: () => false,
      refresh: async () => {},
    } as unknown as AuthService;
    model = observe(
      new CouponModel(
        auth,
        service as unknown as LiveService,
        { reopen: async () => {} },
        router,
        new DialogService(),
      ),
    );
    model.start();
    await flush();
  });
  afterEach(() => {
    model.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it('claims, changes and releases a free match with sequential revisions and no render-triggered writes', async () => {
    const e = model.events[0];
    expect(service.save).not.toHaveBeenCalled();
    model.toggle(e, '1');
    model.toggle(e, 'X');
    await model.queue;
    expect(service.save.mock.calls.map((call) => [call[2], call[3]])).toEqual([
      ['1', 0],
      ['1X', 1],
    ]);
    expect(model.owner(e)).toBe(1);
    model.toggle(e, '');
    await model.queue;
    expect(model.owner(e)).toBeNull();
    expect(model.pick(e)).toBe('');
  });
  it('saves every sign even when the final single quota is full', async () => {
    for (let n = 1; n <= 2; n++)
      model.picks.set(n, {
        event_number: n,
        match_id: String(100 + n),
        pick: '1',
        revision: 1,
        player_id: 1,
      });
    model.toggle(model.events[2], '1');
    await model.queue;
    expect(service.save).toHaveBeenCalledTimes(1);
    expect(model.pick(model.events[2])).toBe('1');
    expect(model.owner(model.events[2])).toBe(1);
    expect(model.status(1).complete).toBe(false);
    model.toggle(model.events[2], 'X');
    await model.queue;
    expect(service.save.mock.calls.map((call) => [call[2], call[3]])).toEqual([
      ['1', 0], ['1X', 1],
    ]);
    model.toggle(model.events[2], '1');
    await model.queue;
    expect(model.pick(model.events[2])).toBe('X');
    model.toggle(model.events[2], 'X');
    await model.queue;
    expect(model.owner(model.events[2])).toBeNull();
    expect(service.save.mock.calls.map((call) => call[2])).toEqual(['1','1X','X','']);
  });
  it('does not edit another owner or accept more than two signs', async () => {
    const e = model.events[0];
    model.picks.set(1, {
      event_number: 1,
      match_id: e.match_id,
      pick: '1X',
      revision: 1,
      player_id: 2,
    });
    model.toggle(e, '2');
    await model.queue;
    expect(service.save).not.toHaveBeenCalled();
    expect(model.disabled(e, '1')).toBe(true);
  });
  it('counts pending partial picks against the match quota and keeps the two-half limit', async () => {
    for (const e of model.events.slice(0, 4)) model.toggle(e, '1');
    expect(model.disabled(model.events[4], '1')).toBe(true);
    await model.queue;
    expect(service.save).toHaveBeenCalledTimes(4);
    expect(model.rowState(1)).toBe('Påbörjad');
    model.toggle(model.events[0], 'X');
    model.toggle(model.events[1], 'X');
    expect(model.disabled(model.events[2], 'X')).toBe(true);
    await model.queue;
    expect(model.rowState(1)).toBe('Rad klar ✓');
    model.toggle(model.events[0], 'X');
    await model.queue;
    expect(model.rowState(1)).toBe('Påbörjad');
    expect(model.owner(model.events[0])).toBe(1);
  });
  it('retains newer write revisions when an old read finishes', async () => {
    let resolve!: (value: unknown) => void;
    service.load.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const loading = model.reload();
    await flush();
    const e = model.events[0];
    model.toggle(e, '1');
    await model.queue;
    resolve({
      events: model.events,
      picks: [{ event_number: 1, match_id: e.match_id, pick: 'X', revision: 0, player_id: 2 }],
      results: [],
      players: model.players,
    });
    await loading;
    expect(model.pick(e)).toBe('1');
    expect(model.picks.get(1)?.revision).toBe(1);
  });
  it('invalidates queued writes after a concurrent ownership conflict', async () => {
    let reject!: (error: Error) => void;
    service.save.mockImplementationOnce(() => new Promise((_, r) => (reject = r)));
    const e = model.events[0];
    model.toggle(e, '1');
    model.toggle(e, 'X');
    await flush();
    reject(new Error('Matchen ägs redan av en annan spelare'));
    await model.queue;
    expect(service.save).toHaveBeenCalledTimes(1);
    expect(model.error).toContain('Tipset sparades inte');
    expect(model.pending.size).toBe(0);
    expect(model.optimistic.size).toBe(0);
  });
  it('enforces deadline locally', async () => {
    model.draw!.reg_close_time = new Date(Date.now() - 1).toISOString();
    model.now = Date.now();
    model.toggle(model.events[0], '1');
    expect(service.save).not.toHaveBeenCalled();
    expect(model.locked).toBe(true);
  });
  it('freezes overview data and closes it when membership disappears', () => {
    model.picks.set(1, { event_number: 1, match_id: '101', pick: '1X', revision: 1, player_id: 2 });
    model.openOverview();
    const data = model.dialog.entries[0].data as { rows: { home: string; pick: string }[] };
    model.picks.get(1)!.pick = '2';
    model.events[0].home_team = 'Changed';
    expect(data.rows[0]).toMatchObject({ home: 'Home', pick: '1X' });
    member.next(false);
    expect(model.dialog.entries).toHaveLength(0);
    expect(model.events).toHaveLength(0);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/join');
  });
  it('removes subscriptions, timers and listeners on disposal', () => {
    model.dispose();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
describe('Auth contract', () => {
  const client = {
    auth: {
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
      signInAnonymously: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
    },
    rpc: vi.fn(),
  };
  beforeEach(() => {
    vi.resetAllMocks();
    client.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    client.auth.signInAnonymously.mockResolvedValue({ error: null });
    client.auth.signInWithPassword.mockResolvedValue({ error: null });
    client.auth.signOut.mockResolvedValue({ error: null });
    client.rpc.mockResolvedValue({ data: null, error: null });
  });
  const auth = () => new AuthService(client as unknown as SupabaseClient);
  it('does not create identities on ordinary visits', async () => {
    const model = auth();
    await model.refresh();
    expect(model.isLoggedInSnapshot()).toBe(false);
    expect(client.auth.signInAnonymously).not.toHaveBeenCalled();
  });
  it('restores an existing member without replacement auth', async () => {
    client.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'existing-user' } } },
      error: null,
    });
    client.rpc.mockResolvedValue({
      data: { player_id: 2, name: 'Sillen', is_admin: false },
      error: null,
    });
    const model = auth();
    await model.refresh();
    expect(model.identity?.player_id).toBe(2);
    expect(model.getUserIdSnapshot()).toBe('existing-user');
    expect(client.auth.signInAnonymously).not.toHaveBeenCalled();
  });
  it('only creates an anonymous session when explicitly redeeming an invite', async () => {
    const model = auth();
    client.rpc.mockResolvedValue({
      data: { player_id: 3, name: 'Adrian', is_admin: false },
      error: null,
    });
    client.auth.signInAnonymously.mockImplementation(async () => {
      client.auth.getSession.mockResolvedValue({
        data: { session: { user: { id: 'invite-user' } } },
        error: null,
      });
      return { error: null };
    });
    await model.redeem('personal-token');
    expect(client.rpc).toHaveBeenCalledWith('live_redeem_invite', { p_token: 'personal-token' });
    expect(client.auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });
  it('rejects password users who lack league admin rights', async () => {
    client.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'member' } } },
      error: null,
    });
    client.rpc.mockResolvedValue({
      data: { player_id: 3, name: 'Adrian', is_admin: false },
      error: null,
    });
    await expect(auth().loginAdmin('user@example.invalid', 'password')).rejects.toThrow(
      'saknar adminbehörighet',
    );
    expect(client.auth.signOut).toHaveBeenCalledTimes(1);
  });
  it('revokes stale frontend permissions when an identity is replaced', async () => {
    client.auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'old' } } },
      error: null,
    });
    client.rpc.mockResolvedValue({
      data: { player_id: 1, name: 'Ompen', is_admin: true },
      error: null,
    });
    const model = auth();
    await model.refresh();
    client.rpc.mockResolvedValue({ data: null, error: null });
    await model.refresh();
    expect(model.isUserAdminSnapshot()).toBe(false);
    expect(model.isLoggedInSnapshot()).toBe(false);
  });
  it('uses the exact original project-specific key and requires paired overrides', () => {
    expect(sessionStorageKey('https://tzhfrbqfekqpklcmpmhu.supabase.co')).toBe(
      'sb-stryktipstabellen-tzhfrbqfekqpklcmpmhu.supabase.co-auth',
    );
    expect(projectConfig(true).url).toBe('https://tzhfrbqfekqpklcmpmhu.supabase.co');
    expect(projectConfig(false).url).toBe('https://ywamyalehanpsnvskgfl.supabase.co');
    expect(() => projectConfig(false, 'https://example.invalid')).toThrow();
  });
});
