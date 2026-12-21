// Acesso ao Supabase: login com a mesma conta do app e as consultas do painel.
// A URL e a chave pública vêm de config.js, gerado a partir do .env do app.

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/** Código do Postgres para "sem permissão": a conta não é de moderador. */
const FORBIDDEN_CODE = '42501';

export class ForbiddenError extends Error {}

async function call(name, params) {
  const { data, error } = await supabase.rpc(name, params);
  if (error) {
    if (error.code === FORBIDDEN_CODE) throw new ForbiddenError(error.message);
    throw new Error(error.message);
  }
  return data ?? [];
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function currentEmail() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.email ?? null;
}

/** Avisa quando a sessão começa ou termina. Devolve a função que cancela. */
export function onSessionChange(listener) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => listener(session?.user?.email ?? null));
  return () => data.subscription.unsubscribe();
}

export const loadLiveTables = () => call('observer_live_list');
export const loadLiveImages = (since) => call('observer_live_images', { p_since: since });
export const loadSequences = () => call('observer_sequences_list');
export const loadMatchHistory = () => call('observer_match_history');
