import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { TableData } from '../src/core/model';
import { SnapshotModel } from '../src/models/SnapshotModel';
import { LiveService } from '../src/services/live.service';
import type { LiveEvent } from '../../src/app/interfaces/live';
describe('Retained contracts', () => {
  it('preserves correction RPC names, arguments and revisions', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const service = new LiveService({ rpc } as unknown as SupabaseClient);
    const event = { event_number: 2, match_id: 'provider-match' } as LiveEvent;
    await service.adminPicks(44, 3, [
      { event_number: 2, match_id: 'provider-match', pick: '1X', revision: 7 },
    ]);
    await service.correct(44, event, 'X', 'Kontrollerad källa');
    expect(rpc.mock.calls).toEqual([
      [
        'live_admin_picks',
        {
          p_draw_number: 44,
          p_player_id: 3,
          p_picks: [{ event_number: 2, match_id: 'provider-match', pick: '1X', revision: 7 }],
        },
      ],
      [
        'live_correct_result',
        {
          p_draw_number: 44,
          p_event_number: 2,
          p_match_id: 'provider-match',
          p_outcome: 'X',
          p_reason: 'Kontrollerad källa',
        },
      ],
    ]);
  });
  it('keeps rotation and invite RPC contracts on the current origin', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 'one-time-token', error: null });
    const service = new LiveService({ rpc } as unknown as SupabaseClient);
    vi.stubGlobal('location', { origin: 'https://fixture.invalid' });
    try {
      await service.setRotation([2, 1, 3, 4]);
      expect(await service.invite(3)).toBe('https://fixture.invalid/join/one-time-token');
      expect(rpc.mock.calls).toEqual([
        ['live_configure_rotation', { p_players: [2, 1, 3, 4] }],
        ['live_create_invite', { p_player_id: 3 }],
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('retains the unused snapshot component ownership and selected-sign presentation', () => {
    const model = new SnapshotModel({
      matches: [],
      myPicks: { 1: '1X' },
      myUserId: 'mine',
      picksByMatch: { 2: [{ userId: 'other', name: 'Sillen', pick: 'X2' }] },
    });
    expect(model.isMine(1, '1')).toBe(true);
    expect(model.isMine(1, '2')).toBe(false);
    expect(model.isLockedMatch(1)).toBe(false);
    expect(model.isLockedMatch(2)).toBe(true);
    expect(model.isTakenByOther(2, 'X')).toBe(true);
    expect(model.isTakenByOther(2, '1')).toBe(false);
    expect(model.otherBg(2, 'X')).toBe('rgba(217, 119, 6, 0.5)');
  });
  it('sorts the desktop view without changing the existing mobile list order', () => {
    const data = [
      { name: 'Sillen', score: 11 },
      { name: 'Adrian', score: 9 },
      { name: 'Ompen', score: 9 },
    ];
    const table = new TableData(data);
    table.orderBy = 'name';
    expect(table.visible().map((p) => p.name)).toEqual(['Adrian', 'Ompen', 'Sillen']);
    expect(table.data).toEqual(data);
    table.sortDescending = true;
    expect(table.visible().map((p) => p.name)).toEqual(['Sillen', 'Ompen', 'Adrian']);
    table.orderBy = null;
    expect(table.visible()).toEqual(data);
  });
});
