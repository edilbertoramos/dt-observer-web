// Contas do Histórico: como o cadastro se saiu nos casos que bateram.
//
// Caso completo tem as 10 mãos. No incompleto (a mesa sumiu antes) cada conta
// usa o que já dá para saber: a mão que foi jogada vale, e o primeiro erro
// vale quando já apareceu nas mãos jogadas.

import { RESULT_LENGTH } from './logic.mjs';

const played = (row) => Math.min(RESULT_LENGTH, (row.actual ?? '').length);

/** O caso tem as 10 mãos. */
export const isComplete = (row) => played(row) >= RESULT_LENGTH;

/** Já se sabe onde veio o primeiro erro: caso completo, ou o erro saiu antes de a mesa sumir. */
export const hasKnownStreak = (row) => isComplete(row) || (row.streak ?? 0) < played(row);

const clamp = (value) => Math.max(0, Math.min(RESULT_LENGTH, value ?? 0));

/**
 * Resumo dos casos:
 * - `streaks`: onde veio o primeiro erro, entre os `streakTotal` casos em que isso já se sabe;
 * - `hitCounts`: acertos nas 10 mãos, só entre os `completeTotal` completos;
 * - `perHand`: em cada mão, quantos acertaram (`cases`) de quantos jogaram (`total`);
 * - `undecided`: incompletos que sumiram sem errar ainda (ficam fora de `streaks`).
 */
export function summarizeHistory(rows) {
  const known = rows.filter(hasKnownStreak);
  const complete = rows.filter(isComplete);
  const streaks = Array.from({ length: RESULT_LENGTH + 1 }, (_, streak) => ({ streak, cases: 0 }));
  for (const row of known) streaks[clamp(row.streak)].cases += 1;
  const hitCounts = Array.from({ length: RESULT_LENGTH + 1 }, (_, count) => ({ count, cases: 0 }));
  for (const row of complete) hitCounts[clamp(row.hits)].cases += 1;
  const perHand = Array.from({ length: RESULT_LENGTH }, (_, index) => {
    const withHand = rows.filter((row) => (row.actual ?? '')[index] !== undefined && (row.expected ?? '')[index] !== undefined);
    return { hand: index + 1, cases: withHand.filter((row) => row.expected[index] === row.actual[index]).length, total: withHand.length };
  });
  return {
    total: rows.length,
    completeTotal: complete.length,
    incomplete: rows.length - complete.length,
    streakTotal: known.length,
    undecided: rows.length - known.length,
    streaks,
    hitCounts,
    perHand,
    bestStreak: rows.reduce((best, row) => Math.max(best, row.streak ?? 0), 0),
  };
}
