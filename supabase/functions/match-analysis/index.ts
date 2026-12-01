import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { handleAnalysis } from '../_shared/football/handler.mjs';
import { databaseStore } from '../_shared/football/store.mjs';
const url = Deno.env.get('SUPABASE_URL')!;
const cache = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
Deno.serve((request: Request) =>
  handleAnalysis(request, {
    createClient,
    url,
    anonKey: Deno.env.get('SUPABASE_ANON_KEY'),
    key: Deno.env.get('FOOTBALL_DATA_API_KEY'),
    store: databaseStore(cache),
    ttl: Number(Deno.env.get('FOOTBALL_CACHE_TTL_SECONDS')) || 21600,
  }),
);
