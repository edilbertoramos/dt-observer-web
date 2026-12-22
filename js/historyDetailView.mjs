// Detalhe de um caso do Histórico, aberto ao clicar: o que a mesa tinha, o
// trecho que bateu com o cadastro e a comparação mão a mão.

import { RESULT_LENGTH, historyDetail } from './logic.mjs';
import { compareRoads } from './compareRoads.mjs';
import { el } from './dom.mjs';

/** Tabela mão a mão: o que o cadastro dizia, o que saiu e se acertou. */
function handsTable(hands) {
  const table = el('table', 'hands');
  const rows = [
    ['Mão', (hand) => el('th', '', String(hand.hand))],
    ['Cadastro', (hand) => el('td', `letter ${hand.expected}`, hand.expected)],
    ['Mesa', (hand) => el('td', `letter ${hand.actual}`, hand.actual || '–')],
    ['Acertou', (hand) => (hand.hit === null ? el('td', '', '') : el('td', hand.hit ? 'ok' : 'no', hand.hit ? '✓' : '✗'))],
  ];
  for (const [label, cell] of rows) {
    const row = el('tr');
    row.append(el('th', 'side', label), ...hands.map(cell));
    table.append(row);
  }
  return table;
}

/** Em destaque: com quantos dígitos antes do padrão bateu. */
function digitsLine(digits) {
  const box = el('div', 'digits-box');
  box.append(el('span', 'next-label', 'Bateu com'), el('span', 'digits big', String(digits)), el('span', 'next-label', 'dígitos antes do padrão'));
  return box;
}

export function caseDetail(item) {
  const box = el('div', 'case-detail');
  const detail = historyDetail(item);
  if (detail === null) {
    box.append(el('p', 'muted', 'O banco ainda não manda a sequência da mesa para este detalhe.'));
    return box;
  }
  const matched = `${detail.matchedBefore}${detail.pattern}`;
  const played = item.actual.length;
  const where = [item.room, item.house, item.game].filter(Boolean).join(' · ');
  box.append(
    digitsLine(detail.matchedBefore.length),
    el('p', 'muted', `${where ? `${where}` : ''}${item.is_inverse ? ` · pela inversa: no cadastro está como ${detail.registeredPrefix}` : ''}.`),
    compareRoads({
      table: `${item.sequence}${item.actual}`,
      from: detail.unmatched.length,
      to: item.sequence.length,
      // A sequência do cadastro inteira, quando o banco manda e ela é maior que o trecho igual.
      prefix: typeof item.prefix === 'string' && item.prefix.endsWith(matched) ? item.prefix : matched,
      result: item.expected,
      patternLength: detail.pattern.length,
      label: 'Cadastro',
      inverse: item.is_inverse === true,
    }),
    el('div', 'case-title', `Resultado: as ${RESULT_LENGTH} mãos depois do padrão`),
    handsTable(detail.hands),
    el('p', 'muted', `${played < RESULT_LENGTH ? `Mesa incompleta: sumiu com ${played} de ${RESULT_LENGTH} mãos. ` : ''}${item.streak} seguidos desde a 1ª mão · acertou ${item.hits} de ${played}${item.is_inverse ? ` · no cadastro o resultado está como ${detail.registeredResult}` : ''}.`),
  );
  return box;
}
