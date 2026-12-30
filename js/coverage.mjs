// Cobertura: de todas as combinações possíveis com N letras antes do padrão,
// quantas já existem nas sequências salvas (plugin + cadastro do app).

import { REGISTERED_HOUSE, invert, patternName } from './logic.mjs';

/** Tamanhos mostrados: letras antes do padrão. */
export const COVERAGE_DIGITS = [19, 20, 21, 22, 23, 24, 25];

/** Letras logo antes do padrão que são sempre as mesmas (a entrada). */
const LEAD_IN = 3;
/** No 3-3-1 e no 3-1-3-1 a entrada é só a letra contrária ao começo do padrão; no 2-3-1-1-1 são duas. */
const LEAD_IN_BY_PATTERN = { '3-3-1': 1, '3-1-3-1': 1, '2-3-1-1-1': 2 };

/** Só mesas de bacará entram; as outras só valem para o próprio jogo. */
const COVERAGE_GAME = 'baccarat';

/**
 * Combinações que precisam existir com `digits` letras antes do padrão.
 * Livres: tudo menos a entrada fixa, e a 1ª letra é sempre diferente da 2ª
 * (uma escolha a menos). A inversa não soma: a mesma sequência cobre as duas.
 */
export function possibleCount(name, digits) {
  return 2 ** Math.max(0, digits - requiredLead(name).length - 1);
}

/**
 * Entrada de um padrão que começa por D: letras alternadas terminando em T
 * (`T` no 3-3-1 e no 3-1-3-1, `TDT` nos outros).
 */
export function requiredLead(name) {
  const length = LEAD_IN_BY_PATTERN[name] ?? LEAD_IN;
  return Array.from({ length }, (_, index) => ((length - 1 - index) % 2 === 0 ? 'T' : 'D')).join('');
}

/**
 * Cobertura de um padrão, por tamanho. `exact` conta as sequências com
 * exatamente aquele tamanho; `reach` soma as maiores cortadas para ele, quando
 * o corte começa com duas letras diferentes. Repetida e inversa contam uma vez.
 * Sequência sem a entrada certa antes do padrão não entra: vai em `invalid`.
 */
export function patternCoverage(sequences, name) {
  const sets = COVERAGE_DIGITS.map(() => ({ exact: new Set(), reach: new Set() }));
  const lead = requiredLead(name);
  let invalid = 0;
  for (const item of sequences) {
    const pattern = item.pattern ?? '';
    if (patternName(pattern) !== name) continue;
    if (item.house !== REGISTERED_HOUSE && item.game !== COVERAGE_GAME) continue;
    const before = item.before ?? '';
    const direct = pattern.startsWith('D') ? before : invert(before);
    if (!direct.endsWith(lead)) {
      invalid += 1;
      continue;
    }
    COVERAGE_DIGITS.forEach((digits, index) => {
      if (direct.length < digits) return;
      const cut = direct.slice(direct.length - digits);
      if (cut[0] === cut[1]) return;
      sets[index].reach.add(cut);
      if (direct.length === digits) sets[index].exact.add(cut);
    });
  }
  const rows = COVERAGE_DIGITS.map((digits, index) => {
    const possible = possibleCount(name, digits);
    const reach = sets[index].reach.size;
    return { digits, exact: sets[index].exact.size, reach, possible, missing: possible - reach, share: reach / possible };
  });
  return { rows, invalid };
}

/**
 * Todos os padrões de `names` juntos, tamanho por tamanho. Não soma um tamanho
 * com outro: quem tem todas as do maior tamanho já tem as menores dentro delas.
 */
export function overallCoverage(sequences, names) {
  const perPattern = names.map((name) => patternCoverage(sequences, name).rows);
  return COVERAGE_DIGITS.map((digits, index) => {
    const sum = (key) => perPattern.reduce((total, rows) => total + rows[index][key], 0);
    const reach = sum('reach');
    const possible = sum('possible');
    return { digits, exact: sum('exact'), reach, possible, missing: possible - reach, share: possible > 0 ? reach / possible : 0 };
  });
}
