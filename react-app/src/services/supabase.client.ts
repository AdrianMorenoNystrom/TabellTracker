import { createClient } from '@supabase/supabase-js';
import { environment as development } from '../../../src/environments/environment';
import { environment as production } from '../../../src/environments/environment.prod';
// Select the same project as Angular. Overrides must be supplied as a pair.
export function projectConfig(productionBuild: boolean, url?: string, key?: string) {
  if (Boolean(url) !== Boolean(key))
    throw new Error('Ange både VITE_SUPABASE_URL och VITE_SUPABASE_ANON_KEY.');
  const environment = productionBuild ? production : development;
  return { url: url || environment.supabaseUrl, key: key || environment.supabaseAnonKey };
}
export function sessionStorageKey(url: string) {
  return `sb-stryktipstabellen-${new URL(url).hostname}-auth`;
}
export function createSupabaseClient(config: { url: string; key: string }, storage?: Storage) {
  return createClient(config.url, config.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: sessionStorageKey(config.url),
      storage: storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined),
    },
  });
}
