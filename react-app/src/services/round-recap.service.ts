import type { SupabaseClient } from '@supabase/supabase-js';
import { combineLatest, firstValueFrom } from 'rxjs';
import type { Round } from '../../../src/app/interfaces/round';
import { buildRoundRecap, type RoundRecap } from '../../../src/app/utils/round-recap';
import { Model } from '../core/model';
import type { ApiService } from './api.service';
import type { AuthService } from './auth.service';

export class RoundRecapService extends Model {
  active: RoundRecap | null = null;
  saving = false;
  error = '';
  private identity: string | null = null;
  private generation = 0;
  private presentation = 0;
  private checking = false;
  private checked: string | null = null;
  private opening = false;
  private path = '/';
  constructor(
    private client: SupabaseClient,
    private api: ApiService,
    private auth: AuthService,
  ) {
    super();
  }
  start() {
    const subscription = combineLatest([
      this.auth.isReady$(),
      this.auth.isLoggedIn$(),
      this.auth.getUserId$(),
    ]).subscribe(([ready, logged, uid]) => {
      const key =
        ready && logged && this.auth.identity ? `${uid}:${this.auth.identity.player_id}` : null;
      if (key !== this.identity) {
        this.identity = key;
        this.generation++;
        this.checking = false;
        this.checked = null;
        this.active = null;
        this.saving = false;
        this.error = '';
        this.changed();
      }
      if (key && !this.checked && this.allowedRoute()) void this.check();
    });
    const foreground = () => {
      if (document.visibilityState === 'visible') void this.check();
    };
    window.addEventListener('focus', foreground);
    document.addEventListener('visibilitychange', foreground);
    this.lifetime.onDestroy(() => {
      this.generation++;
      subscription.unsubscribe();
      window.removeEventListener('focus', foreground);
      document.removeEventListener('visibilitychange', foreground);
    });
  }
  routeChanged(path: string) {
    this.path = path;
    if (this.identity && !this.checked && this.allowedRoute()) void this.check();
  }
  private allowedRoute() {
    return !/^\/(join|admin\/login|dev\/kupong)([/?#]|$)/.test(this.path);
  }
  async check() {
    if (!this.identity || !this.allowedRoute() || this.active || this.checking || this.opening)
      return;
    const generation = this.generation,
      presentation = this.presentation;
    this.checking = true;
    this.checked = this.identity;
    try {
      const { data, error } = await this.client.rpc('round_recap_pending');
      if (error) throw error;
      if (
        generation !== this.generation ||
        presentation !== this.presentation ||
        !this.allowedRoute() ||
        !data
      )
        return;
      const payload = data as { round_id: number; rounds: Round[] };
      this.active = buildRoundRecap(payload.rounds, payload.round_id);
      this.changed();
    } catch {
      /* Retry on foreground; never acknowledge a failed read. */
    } finally {
      if (generation === this.generation) this.checking = false;
    }
  }
  async reopen(roundId: number) {
    if (this.opening || this.active || !this.auth.isLoggedInSnapshot()) return;
    const generation = this.generation;
    this.opening = true;
    this.presentation++;
    try {
      const { data, error } = await this.client
        .from('rounds')
        .select('season_id')
        .eq('id', roundId)
        .single();
      if (error || !data) throw new Error('Kunde inte hämta omgångens recap. Försök igen.');
      const rounds = await firstValueFrom(this.api.getRounds(Number(data.season_id)));
      if (generation !== this.generation || !this.auth.isLoggedInSnapshot()) return;
      this.error = '';
      this.active = buildRoundRecap(rounds, roundId);
      this.changed();
    } finally {
      this.opening = false;
    }
  }
  async dismiss() {
    const recap = this.active;
    if (!recap || this.saving) return;
    const generation = this.generation;
    this.saving = true;
    this.error = '';
    this.changed();
    try {
      const { error } = await this.client.rpc('round_recap_acknowledge', {
        p_round_id: recap.round.id,
      });
      if (error) throw error;
      if (generation === this.generation) this.active = null;
    } catch {
      if (generation === this.generation)
        this.error = 'Kunde inte spara att du sett omgången. Försök stänga igen.';
    } finally {
      if (generation === this.generation) {
        this.saving = false;
        this.changed();
      }
    }
  }
}
