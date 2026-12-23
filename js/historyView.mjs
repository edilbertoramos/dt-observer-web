// Aba Histórico: como o cadastro do app se saiu nas sequências já observadas.

import { RESULT_LENGTH, compareResult, patternName, summarizeHistory } from './logic.mjs';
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

/** Barras: cada linha é quantas vezes aquilo aconteceu, do total de vezes. */
function barChart(items, total) {
  const chart = el('div', 'chart');
  for (const item of items) {
    const row = el('div', 'chart-row');
    const track = el('div', 'chart-track');
    const bar = el('div', 'chart-bar');
    bar.style.width = `${total === 0 ? 0 : (item.cases / total) * PERCENT}%`;
    track.append(bar);
    row.append(
      el('span', 'chart-label', item.label),
      track,
      el('span', `chart-value${item.cases === 0 ? ' zero' : ''}`, `${times(item.cases)} · ${percent(item.cases, total)}`),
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

const isComplete = (item) => (item.actual ?? '').length >= RESULT_LENGTH;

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
  row.append(el('span', 'muted', ` · ${item.seq_type}${item.is_inverse ? ' · inversa' : ''} · ${formatDateTime(item.observed_at)}`));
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
  // As contas usam só os casos com as 10 mãos; os incompletos ficam na lista.
  const complete = rows.filter(isComplete);
  const incomplete = rows.length - complete.length;
  const summary = summarizeHistory(complete);
  const total = summary.total;
  const firstHand = summary.perHand[0].cases;
  const tiles = el('div', 'tiles');
  tiles.append(
    tile('Bateu com o cadastro', times(total)),
    tile('Acertou a 1ª mão', `${times(firstHand)} de ${total}`),
    tile('Maior sequência de acertos', summary.bestStreak === 1 ? '1 mão' : `${summary.bestStreak} mãos`),
  );
  box.append(
    tiles,
    el('h3', '', 'Até onde acertou sem errar'),
    el('p', 'muted', `Das ${times(total)} que bateu, onde veio o primeiro erro.`),
    barChart(summary.streaks.map((item) => ({ label: streakLabel(item.streak), cases: item.cases })), total),
    el('h3', '', 'Quantas das 10 mãos acertou'),
    el('p', 'muted', 'Contando todas as 10 mãos, mesmo depois de errar.'),
    barChart(summary.hitCounts.map((item) => ({ label: `${item.count} de ${RESULT_LENGTH}`, cases: item.cases })), total),
    el('h3', '', 'Acerto em cada mão'),
    el('p', 'muted', 'Em quantas vezes o cadastro acertou a 1ª mão, a 2ª, a 3ª…'),
    barChart(summary.perHand.map((item) => ({ label: `${item.hand}ª mão`, cases: item.cases })), total),
    el('h3', '', 'Registro de cada caso'),
    el('p', 'muted', incomplete > 0 ? `${times(incomplete)} a mesa sumiu antes da 10ª mão: aparecem aqui como mesa incompleta e não entram nas contas acima.` : 'Clique em um caso para ver os gráficos e as 10 mãos.'),
    ...rows.map((item) => logRow(item, onExclude, reduced)),
  );
}
