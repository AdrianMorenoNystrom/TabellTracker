import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { LiveService } from '../services/live.service';
import { RoundRecapService } from '../services/round-recap.service';
import { DialogService, type RouterPort } from './model';
export function createServices(client: SupabaseClient, router: RouterPort) {
  const auth = new AuthService(client),
    api = new ApiService(client),
    live = new LiveService(client),
    dialog = new DialogService();
  const recap = new RoundRecapService(client, api, auth);
  return { client, auth, api, live, dialog, recap, router };
}
export type Services = ReturnType<typeof createServices>;
export const ServicesContext = createContext<Services | null>(null);
export function useServices() {
  const context = useContext(ServicesContext);
  if (!context) throw new Error('Services unavailable');
  return context;
}
