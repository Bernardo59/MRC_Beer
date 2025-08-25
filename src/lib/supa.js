import { createClient } from '@supabase/supabase-js';
export const supa = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON);

// createSession()
await supa.from('sessions').upsert({ code: newCode, pitchers:0, beers:0, sodas:0, history: [] });

// joinSession()
const { data } = await supa.from('sessions').select('*').eq('code', code).single();
// setCounts(data.pitchers/...)

// soit via RPC SQL, soit via update avec valeurs calculées côté serveur
await supa.rpc('inc_counter', { p_code: code, p_item: 'beers', p_delta: 1, p_snapshot: {pitchers,beers,sodas} });

supa.channel(`sess-${code}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter:`code=eq.${code}` },
      payload => { const r = payload.new; setCounts({pitchers:r.pitchers, beers:r.beers, sodas:r.sodas}); setHistory(r.history); })
  .subscribe();
