// Cobertura: de todas as combinações possíveis com N letras antes do padrão,
// quantas já existem nas sequências salvas (plugin + cadastro do app).

import { REGISTERED_HOUSE, invert, patternName } from './logic.mjs';

/** Tamanhos mostrados: letras antes do padrão. */
export const COVERAGE_DIGITS = [19, 20, 21, 22];

/** Letras logo antes do padrão que são sempre as mesmas (a entrada). */
const LEAD_IN = 3;
/** No 3-3-1 e no 3-1-3-1 a entrada é só a letra contrária ao começo do padrão. */
const LEAD_IN_BY_PATTERN = { '3-3-1': 1, '3-1-3-1': 1 };

/** Só mesas de bacará entram; as outras só valem para o próprio jogo. */
const COVERAGE_GAME = 'baccarat';

/**
 * Combinações que precisam existir com `digits` letras antes do padrão.
 * Livres: tudo menos a entrada fixa, e a 1ª letra é sempre diferente da 2ª
 * (uma escolha a menos). A inversa não soma: a mesma sequência cobre as duas.
 */
export function possibleCount(name, digits) {
  const lead = LEAD_IN_BY_PATTERN[name] ?? LEAD_IN;
  return 2 ** Math.max(0, digits - lead - 1);
}

/**
 * Cobertura de um padrão, por tamanho. `exact` conta as sequências com
 * exatamente aquele tamanho; `reach` soma as maiores cortadas para ele, quando
 * o corte começa com duas letras diferentes. Repetida e inversa contam uma vez.
 */
export function patternCoverage(sequences, name) {
  const sets = COVERAGE_DIGITS.map(() => ({ exact: new Set(), reach: new Set() }));
  for (const item of sequences) {
    const pattern = item.pattern ?? '';
    if (patternName(pattern) !== name) continue;
    if (item.house !== REGISTERED_HOUSE && item.game !== COVERAGE_GAME) continue;
    const before = item.before ?? '';
    const direct = pattern.startsWith('D') ? before : invert(before);
    COVERAGE_DIGITS.forEach((digits, index) => {
      if (direct.length < digits) return;
      const cut = direct.slice(direct.length - digits);
      if (cut[0] === cut[1]) return;
      sets[index].reach.add(cut);
      if (direct.length === digits) sets[index].exact.add(cut);
    });
  }
  return COVERAGE_DIGITS.map((digits, index) => {
    const possible = possibleCount(name, digits);
    const reach = sets[index].reach.size;
    return { digits, exact: sets[index].exact.size, reach, possible, missing: possible - reach, share: reach / possible };
  });
}
