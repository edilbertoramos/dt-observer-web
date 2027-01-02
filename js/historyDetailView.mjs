// Detalhe de um caso do Histórico, aberto ao clicar: o que a mesa tinha, o
// trecho que bateu com o cadastro e a comparação mão a mão.

import { PLUGIN_SEQ_TYPE, RESULT_LENGTH, historyDetail } from './logic.mjs';
import { compareRoads } from './compareRoads.mjs';
import { el, formatDateTime } from './dom.mjs';

/** Tabela mão a mão: o que o cadastro dizia, o que saiu e se acertou. */
function handsTable(hands, expectedLabel) {
  const table = el('table', 'hands');
  const rows = [
    ['Mão', (hand) => el('th', '', String(hand.hand))],
    [expectedLabel, (hand) => el('td', `letter ${hand.expected}`, hand.expected)],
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

/** Tempo para desfazer antes de a exclusão ir para o banco. */
const UNDO_SECONDS = 5;
const SECOND_MS = 1000;

/**
 * Botão para excluir do cadastro a sequência que bateu, depois da análise.
 * Pede confirmação e dá 5 segundos para desfazer: a exclusão só vai para o
 * banco quando esse tempo acaba. onExclude exclui e recarrega o Histórico.
 */
function excludeBlock(item, onExclude) {
  const box = el('div', 'exclude-box');
  const button = el('button', 'danger', 'Excluir sequência do cadastro');
  const undo = el('button', '', 'Desfazer');
  const status = el('span', 'muted', '');
  button.type = 'button';
  undo.type = 'button';
  undo.hidden = true;
  let timer = null;

  const reset = (message) => {
    clearInterval(timer);
    timer = null;
    undo.hidden = true;
    button.hidden = false;
    button.disabled = false;
    status.textContent = message;
  };
  const run = async () => {
    clearInterval(timer);
    timer = null;
    undo.hidden = true;
    status.textContent = 'Excluindo…';
    try {
      await onExclude(item);
    } catch (error) {
      reset(`Não excluiu: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  button.addEventListener('click', () => {
    const sure = window.confirm('Excluir esta sequência do cadastro do app?\n\nEla some da busca do app, não avisa mais no Ao vivo e os casos dela saem do Histórico.');
    if (!sure) return;
    let left = UNDO_SECONDS;
    button.hidden = true;
    undo.hidden = false;
    status.textContent = `Excluída. Dá para desfazer por ${left} s.`;
    timer = setInterval(() => {
      left -= 1;
      if (left <= 0) run();
      else status.textContent = `Excluída. Dá para desfazer por ${left} s.`;
    }, SECOND_MS);
  });
  undo.addEventListener('click', () => reset('Desfeito: a sequência continua no cadastro.'));
  box.append(button, undo, status);
  return box;
}

/** Quando a sequência que bateu foi gravada, para comparar com a hora do caso. */
function recordedNote(item, fromPlugin) {
  const when = item.registered_at ? formatDateTime(item.registered_at) : '';
  return when === '' ? '' : ` · ${fromPlugin ? 'gravada pelo plugin' : 'cadastrada'} em ${when}`;
}

export function caseDetail(item, onExclude) {
  const box = el('div', 'case-detail');
  const detail = historyDetail(item);
  if (detail === null) {
    box.append(el('p', 'muted', 'O banco ainda não manda a sequência da mesa para este detalhe.'));
    return box;
  }
  const matched = `${detail.matchedBefore}${detail.pattern}`;
  const played = item.actual.length;
  const where = [item.room, item.house, item.game].filter(Boolean).join(' · ');
  const fromPlugin = item.seq_type === PLUGIN_SEQ_TYPE;
  const source = fromPlugin ? 'registro do plugin' : 'cadastro';
  box.append(
    digitsLine(detail.matchedBefore.length),
    el('p', 'muted', `${where ? `${where}` : ''}${item.is_inverse ? ` · pela inversa: no ${source} está como ${detail.registeredPrefix}` : ''}.`),
    compareRoads({
      table: `${item.sequence}${item.actual}`,
      from: detail.unmatched.length,
      to: item.sequence.length,
      // A sequência do cadastro inteira, quando o banco manda e ela é maior que o trecho igual.
      prefix: typeof item.prefix === 'string' && item.prefix.endsWith(matched) ? item.prefix : matched,
      result: item.expected,
      patternLength: detail.pattern.length,
      label: fromPlugin ? 'Plugin' : 'Cadastro',
      inverse: item.is_inverse === true,
      note: recordedNote(item, fromPlugin),
    }),
    el('div', 'case-title', `Resultado: as ${RESULT_LENGTH} mãos depois do padrão`),
    handsTable(detail.hands, fromPlugin ? 'Plugin' : 'Cadastro'),
    el('p', 'muted', `${played < RESULT_LENGTH ? `Mesa incompleta: sumiu com ${played} de ${RESULT_LENGTH} mãos. ` : ''}${item.streak} seguidos desde a 1ª mão · acertou ${item.hits} de ${played}${item.is_inverse ? ` · no ${source} o resultado está como ${detail.registeredResult}` : ''}.`),
  );
  // Só com a sequência inteira do cadastro dá para dizer ao banco qual excluir.
  // Registro do plugin não é do cadastro: não tem o que excluir de lá.
  if (!fromPlugin && typeof onExclude === 'function' && typeof item.prefix === 'string' && item.prefix !== '') box.append(excludeBlock(item, onExclude));
  return box;
}
