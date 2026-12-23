// Sequências do cadastro DT 23 que tiveram o início reduzido (migration 025):
// começavam com 2 ou mais na mesma coluna e perderam letras do começo.

import { invert } from './logic.mjs';

const key = (prefix, result) => `${prefix}|${result}`;

/**
 * Índice para consulta. Cada sequência entra pelo prefixo de hoje e pelo de
 * antes da redução, porque aviso antigo guarda o prefixo como era.
 */
export function reducedIndex(rows) {
  const index = new Map();
  for (const row of rows ?? []) {
    const info = { removed: row.original.length - row.prefix.length };
    index.set(key(row.prefix, row.result), info);
    index.set(key(row.original, row.result), info);
  }
  return index;
}

/**
 * A sequência do cadastro que bateu foi reduzida? `prefix` e `result` vêm como
 * aparecem na mesa; na inversa o cadastro tem as letras trocadas.
 * Devolve `{ removed }` (letras tiradas do começo) ou `null`.
 */
export function reducedInfo(index, prefix, result, isInverse) {
  if (!index || !prefix || !result) return null;
  const flip = (letters) => (isInverse ? invert(letters) : letters);
  return index.get(key(flip(prefix), flip(result))) ?? null;
}

/** Texto do selo. */
export function reducedLabel(info) {
  return `reduzida · tirou ${info.removed} do começo`;
}
