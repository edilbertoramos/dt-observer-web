// Aba Histórico: como o cadastro do app se saiu nas sequências já observadas.

import { PLUGIN_SEQ_TYPE, RESULT_LENGTH, compareResult, patternName } from './logic.mjs';
import { summarizeHistory } from './historyStats.mjs';
import { comparedLetters, el, formatDateTime } from './dom.mjs';
import { reducedInfo, reducedLabel } from './reduced.mjs';
import { caseDetail } from './historyDetailView.mjs';

const PERCENT = 100;

function times(count) {
  return count === 1 ? '1 vez' : `${count} vezes`;
}

function percent(part, total) {
  return total === 0 ? '0%' : `${Math.round((part / total) * PERCENT)}%`;
}

/** Barras: cada linha é quantas vezes aquilo aconteceu, do total de vezes (`item.total`, quando cada linha tem o seu). */
function barChart(items, total) {
  const chart = el('div', 'chart');
  for (const item of items) {
    const row = el('div', 'chart-row');
    const track = el('div', 'chart-track');
    const bar = el('div', 'chart-bar');
    const of = item.total ?? total;
    bar.style.width = `${of === 0 ? 0 : (item.cases / of) * PERCENT}%`;
    track.append(bar);
    row.append(
      el('span', 'chart-label', item.label),
      track,
      el('span', `chart-value${item.cases === 0 ? ' zero' : ''}`, item.total === undefined ? `${times(item.cases)} · ${percent(item.cases, of)}` : `${item.cases} de ${of} · ${percent(item.cases, of)}`),
    );
    chart.append(row);
  }
  return chart;
}

/** O que é, em letra pequena, e o número grande embaixo. */
function tile(caption, value) {
  const node = el('div', 'tile');
  node.append(el('div', 'tile-caption', caption), el('div', 'tile-value', value));
  return node;
}

function streakLabel(streak) {
  if (streak === 0) return 'Errou já a 1ª mão';
  if (streak === RESULT_LENGTH) return 'Acertou as 10';
  return `Acertou ${streak} e errou a ${streak + 1}ª`;
}


function logSummary(item, reduced) {
  const row = el('summary', 'seq-row');
  const compared = compareResult(item.expected, item.actual);
  // Em destaque: quantas letras iguais antes do padrão.
  row.append(el('span', 'badge', patternName(item.pattern)), el('span', 'digits', `${item.digits} dígitos`), ' ', comparedLetters(item.expected, compared.marks));
  const played = (item.actual ?? '').length;
  row.append(el('span', 'score', ` ${item.streak} seguidos · acertou ${item.hits} de ${played}`));
  const info = reducedInfo(reduced, item.prefix, item.expected, item.is_inverse === true);
  if (info) row.append(' ', el('span', 'badge reduced', reducedLabel(info)));
  if (played < RESULT_LENGTH) row.append(el('span', 'badge incomplete', `mesa incompleta · sumiu com ${played} de ${RESULT_LENGTH}`));
  row.append(el('span', 'muted', ` · ${item.seq_type === PLUGIN_SEQ_TYPE ? 'registro do plugin' : item.seq_type}${item.is_inverse ? ' · inversa' : ''} · ${formatDateTime(item.observed_at)}`));
  return row;
}

function logRow(item, onExclude, reduced) {
  const row = el('details', 'case');
  row.append(logSummary(item, reduced));
  // O detalhe só é montado quando o caso é aberto: a lista pode ter milhares.
  row.addEventListener('toggle', () => {
    if (row.open && row.childElementCount === 1) row.append(caseDetail(item, onExclude));
  });
  return row;
}

export function renderHistory(box, rows, { onExclude, reduced } = {}) {
  box.replaceChildren();
  if (rows.length === 0) {
    box.append(el('p', 'muted', 'Nenhum caso com esse filtro.'));
    return;
  }
  const summary = summarizeHistory(rows);
  const firstHand = summary.perHand[0];
  const tiles = el('div', 'tiles');
  tiles.append(
    tile('Bateu com o cadastro', times(summary.total)),
    tile('Acertou a 1ª mão', `${times(firstHand.cases)} de ${firstHand.total}`),
    tile('Maior sequência de acertos', summary.bestStreak === 1 ? '1 mão' : `${summary.bestStreak} mãos`),
  );
  const split = summary.incomplete === 0
    ? 'Todos os casos têm as 10 mãos.'
    : `${summary.completeTotal} com as 10 mãos · ${summary.incomplete} com a mesa incompleta (sumiu antes da 10ª). Os incompletos entram onde já dá para saber: nas mãos que foram jogadas e no primeiro erro, quando ele já saiu.`;
  const undecided = summary.undecided > 0 ? ` Ficam de fora ${times(summary.undecided)} em que a mesa sumiu sem ter errado ainda.` : '';
  box.append(
    tiles,
    el('p', 'muted history-split', split),
    el('h3', '', 'Até onde acertou sem errar'),
    el('p', 'muted', `Casos em que já se sabe onde veio o primeiro erro: ${summary.streakTotal}.${undecided}`),
    barChart(summary.streaks.map((item) => ({ label: streakLabel(item.streak), cases: item.cases })), summary.streakTotal),
    el('h3', '', 'Quantas das 10 mãos acertou'),
    el('p', 'muted', `Só os casos com as 10 mãos (${summary.completeTotal}), contando todas, mesmo depois de errar.`),
    barChart(summary.hitCounts.map((item) => ({ label: `${item.count} de ${RESULT_LENGTH}`, cases: item.cases })), summary.completeTotal),
    el('h3', '', 'Acerto em cada mão'),
    el('p', 'muted', 'Em cada mão, quantos acertaram de quantos chegaram a jogar aquela mão.'),
    barChart(summary.perHand.map((item) => ({ label: `${item.hand}ª mão`, cases: item.cases, total: item.total })), 0),
    el('h3', '', 'Registro de cada caso'),
    el('p', 'muted', 'Clique em um caso para ver os gráficos e as 10 mãos.'),
    ...rows.map((item) => logRow(item, onExclude, reduced)),
  );
}
