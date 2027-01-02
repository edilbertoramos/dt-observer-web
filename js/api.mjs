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
    throw Object.assign(new Error(error.message), { code: error.code });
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

/** A API devolve no máximo este tanto de linhas por pedido. */
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
/** O máximo que a função do banco aceita devolver. */
const SEQUENCES_LIMIT = 20_000;

/** Sequências gravadas pelo plugin, das mais recentes para as antigas, buscadas em páginas. */
export async function loadSequences() {
  const all = [];
  for (let page = 0; page * PAGE_SIZE < SEQUENCES_LIMIT; page += 1) {
    const { data, error } = await supabase
      .rpc('observer_sequences_list', { p_limit: SEQUENCES_LIMIT })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    all.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return all;
}
/** Código do Postgres/PostgREST para "essa função não existe". */
const MISSING_FUNCTION = ['PGRST202', '42883'];

/**
 * Sequências do cadastro DT 23 que tiveram o início reduzido. Enquanto a função
 * não existir no banco, devolve lista vazia: a página só não marca.
 */
export async function loadReduced() {
  try {
    return (await call('observer_reduced_list')) ?? [];
  } catch (error) {
    if (!MISSING_FUNCTION.includes(error?.code)) throw error;
    return [];
  }
}

/**
 * Histórico: os avisos gravados no banco (a partir de 5 resultados). Enquanto a
 * função nova não existir no banco, usa a antiga, que só tem os casos completos.
 */
export async function loadMatchHistory() {
  try {
    return await call('observer_alert_history');
  } catch (error) {
    if (!MISSING_FUNCTION.includes(error?.code)) throw error;
    return call('observer_match_history');
  }
}

/**
 * Cadastro do app (tabela sequences) de um tipo, sem as rejeitadas. A API
 * devolve no máximo PAGE_SIZE linhas por vez, então busca em páginas.
 */
export async function loadRegistered(seqType) {
  const all = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data, error } = await supabase
      .from('sequences')
      .select('prefix, result, seq_type, created_at')
      .eq('seq_type', seqType)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    all.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return all;
}

/**
 * Exclui do cadastro do app a sequência que bateu naquele caso do Histórico
 * (fica como rejeitada). Devolve quantas linhas do cadastro foram excluídas.
 */
export const excludeSequence = (item) => call('observer_sequence_exclude', {
  p_prefix: item.prefix,
  p_result: item.expected,
  p_seq_type: item.seq_type,
  p_is_inverse: item.is_inverse === true,
});
