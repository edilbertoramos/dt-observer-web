// Detalhe de um caso do Histórico, aberto ao clicar: o que a mesa tinha, o
// trecho que bateu com o cadastro e a comparação mão a mão.

import { RESULT_LENGTH, historyDetail } from './logic.mjs';
import { el, letters } from './dom.mjs';

/** Linha "rótulo: conteúdo" do detalhe. */
function line(label, ...content) {
  const node = el('div', 'case-line');
  node.append(el('span', 'case-label', label), ...content);
  return node;
}

/** Letras alinhadas à direita com as da mesa: o que não bateu fica em branco. */
function aligned(padding, text, marks) {
  const node = letters(text, marks);
  node.prepend(el('span', 'pad', ' '.repeat(padding)));
  return node;
}

/** Tabela mão a mão: o que o cadastro dizia, o que saiu e se acertou. */
function handsTable(hands) {
  const table = el('table', 'hands');
  const rows = [
    ['Mão', (hand) => el('th', '', String(hand.hand))],
    ['Cadastro', (hand) => el('td', `letter ${hand.expected}`, hand.expected)],
    ['Mesa', (hand) => el('td', `letter ${hand.actual}`, hand.actual)],
    ['Acertou', (hand) => el('td', hand.hit ? 'ok' : 'no', hand.hit ? '✓' : '✗')],
  ];
  for (const [label, cell] of rows) {
    const row = el('tr');
    row.append(el('th', 'side', label), ...hands.map(cell));
    table.append(row);
  }
  return table;
}

/**
 * Mesa e cadastro uma embaixo da outra, alinhadas pelo fim: as letras iguais
 * antes do padrão ficam marcadas e o padrão sublinhado. Vazio sem a sequência.
 * @param {string} otherLabel nome da segunda linha ("Cadastro", "Salva"…)
 */
export function sequenceComparison(item, otherLabel = 'Cadastro') {
  const detail = historyDetail(item);
  if (detail === null) return [];
  const total = detail.matchedBefore.length + detail.pattern.length;
  const from = detail.unmatched.length;
  const tableLetters = letters(`${detail.unmatched}${detail.matchedBefore}${detail.pattern}`, [
    { from: 0, to: from, className: 'later' },
    { from, to: from + detail.matchedBefore.length, className: 'same' },
    { from: from + detail.matchedBefore.length, to: from + total, className: 'in-pattern' },
  ]);
  const prefixMarks = [
    { from: 0, to: detail.matchedBefore.length, className: 'same' },
    { from: detail.matchedBefore.length, to: total, className: 'in-pattern' },
  ];
  return [
    line('Mesa', tableLetters),
    line(item.is_inverse ? 'Mesma parte' : otherLabel, aligned(from, `${detail.matchedBefore}${detail.pattern}`, prefixMarks)),
    ...(item.is_inverse ? [line(`${otherLabel} (inversa)`, aligned(from, detail.registeredPrefix, prefixMarks))] : []),
  ];
}

export function caseDetail(item) {
  const box = el('div', 'case-detail');
  const detail = historyDetail(item);
  if (detail === null) {
    box.append(el('p', 'muted', 'O banco ainda não manda a sequência da mesa para este detalhe.'));
    return box;
  }
  const total = detail.matchedBefore.length + detail.pattern.length;
  const where = [item.house, item.game].filter(Boolean).join(' · ');
  box.append(
    el('p', 'muted', `${where ? `${where} · ` : ''}bateram ${detail.matchedBefore.length} dígitos antes do padrão (${total} letras com o padrão)${item.is_inverse ? ' · pela inversa: no cadastro as letras estão trocadas' : ''}.`),
    el('div', 'case-title', 'Sequência'),
    ...sequenceComparison(item),
    el('div', 'case-title', `Resultado: as ${RESULT_LENGTH} mãos depois do padrão`),
    handsTable(detail.hands),
    el('p', 'muted', `${item.streak} seguidos desde a 1ª mão · acertou ${item.hits} de ${RESULT_LENGTH}${item.is_inverse ? ` · no cadastro o resultado está como ${detail.registeredResult}` : ''}.`),
  );
  return box;
}
