// Painel das leituras atuais e avisos de sala que bateu com sequência já salva.

import { GAME_ALL, alignRoads, matchRange, alertResults, buildAlerts, compareResult, inGameTab, isStale, nextLetters, patternName, roomLabel, tableKey } from './logic.mjs';
import { comparedLetters, copyButton, dataImage, el, formatClock, formatDateTime, letters } from './dom.mjs';
import { createRoad } from './road.mjs';

/** "= resultado" comparado com o que já saiu, e o placar de acertos. */
function comparedStart(row, actual, digits) {
  const line = el('div', 'match-line');
  const compared = compareResult(row.result, actual);
  // Em destaque: quantas letras iguais antes do padrão.
  line.append(el('span', 'digits', `${digits} dígitos`), ' = ', comparedLetters(row.result, compared.marks));
  if (compared.played > 0) {
    line.append(el('span', 'score', ` ${compared.streak} seguidos · acertou ${compared.hits} de ${compared.played}`));
  }
  return line;
}

function knownLine(row, actual, before) {
  const line = comparedStart(row, actual, before.length);
  const times = row.sightings_count > 1 ? ` · vista ${row.sightings_count}×` : '';
  const where = [row.house, row.game].filter(Boolean).join(' · ');
  line.append(` ${row.is_inverse ? '· inversa ' : ''}${times}${where ? ` · ${where}` : ''} · ${formatDateTime(row.last_seen_at)}`);
  return line;
}

function registeredLine(row, actual, pattern) {
  const line = comparedStart(row, actual, row.matched_length - pattern.length);
  const times = row.count > 1 ? ` · ${row.count} cadastros` : '';
  line.append(` · ${row.seq_type}${times}${row.is_inverse ? ' · inversa' : ''}`);
  return line;
}

/** Um gráfico com o seu título em cima. */
function titledRoad(title, road) {
  const box = el('div', 'compare-road');
  box.append(el('div', 'case-label wide', title), road);
  return box;
}

/**
 * Gráfico inteiro da mesa e gráfico inteiro da sequência achada, um embaixo do
 * outro: em amarelo, o trecho que bateu; as bolas cheias são os resultados
 * depois do padrão.
 */
function compareBlock(alert, row, digits, label) {
  const tracked = alert.tracked;
  const range = matchRange(alert.row.sequence, tracked, digits);
  const total = range.to - range.from;
  const found = `${range.sequence.slice(range.from, range.to)}${row.result}`;
  // Alinha os dois pelo começo do padrão: a mesma coluna nos dois gráficos.
  const patternLength = (tracked.pattern ?? '').length;
  const align = alignRoads(range.sequence, range.to - patternLength, found, total - patternLength);
  const block = el('div', 'match-compare');
  block.append(
    titledRoad(`Mesa: ${range.to - patternLength} letras antes do padrão · bateram ${digits}`,
      createRoad(range.sequence, { fit: true, minCols: align.cols, shift: align.tableShift, tintFrom: range.from, tintTo: range.to, filledFrom: range.resultsFrom })),
    titledRoad(`${label}: ${digits} letras antes do padrão, o padrão e ${row.result.length} resultados${row.is_inverse ? ' · inversa, desenhada com as cores da mesa' : ''}`,
      createRoad(found, { fit: true, minCols: align.cols, shift: align.foundShift, tintFrom: 0, tintTo: total, filledFrom: total })),
  );
  return block;
}

function matchBlock(title, rows, lineFor, actual, compareFor) {
  if (rows.length === 0) return null;
  const block = el('div', 'match');
  block.append(el('div', 'match-title', title), ...rows.flatMap((row) => [lineFor(row, actual), compareFor(row)]));
  return block;
}

const LETTER_NAMES = { D: 'D (vermelho)', T: 'T (azul)' };

/** Em destaque: com quantos dígitos antes do padrão a sequência foi achada (12, 18…). */
function digitsBlock(alert) {
  const pattern = alert.tracked.pattern ?? '';
  const found = new Set([
    ...alert.known.map(() => (alert.tracked.before ?? '').length),
    ...alert.registered.map((row) => row.matched_length - pattern.length),
  ]);
  const block = el('div', 'digits-box');
  block.append(el('span', 'next-label', 'Achou com'));
  [...found].sort((a, b) => b - a).forEach((digits) => block.append(el('span', 'digits big', String(digits))));
  block.append(el('span', 'next-label', 'dígitos antes do padrão'));
  return block;
}

/** O que os registros apontam para a próxima mão. */
function nextBlock(alert, actual) {
  const next = nextLetters(alertResults(alert).map((item) => item.result), actual);
  const block = el('div', 'next-box');
  if (next.length === 0) {
    block.append(el('span', 'muted', 'Os 10 resultados já saíram.'));
    return block;
  }
  block.append(el('span', 'next-label', `Mão ${actual.length + 1} de 10, pelo registrado: `));
  // Na divergência, a letra da sequência de mais dígitos vem primeiro, como nas linhas abaixo.
  for (const { letter, count } of next) {
    block.append(el('span', `next-letter ${letter}`, `${LETTER_NAMES[letter]}${next.length > 1 ? ` ×${count}` : ''}`));
  }
  return block;
}

function roomHeader(row, image) {
  const header = el('div', 'room');
  const name = el('strong', 'room-name', roomLabel(row));
  header.append(name);
  if (row.name_text) header.append(copyButton(row.name_text));
  header.append(el('span', 'muted', [row.game, row.source_title, `mesa ${row.table_position}`].filter(Boolean).join(' · ')));
  const picture = dataImage(image?.name_image, 'name-image', 'Nome da sala na captura');
  if (picture) header.append(picture);
  return header;
}

function trackedLine(tracked) {
  const before = tracked.before ?? '';
  const pattern = tracked.pattern ?? '';
  const results = tracked.results ?? '';
  const line = el('div', 'tracked');
  line.append(el('span', 'badge', patternName(pattern)));
  line.append(letters(`${before}${pattern}`, [{ from: before.length, to: before.length + pattern.length, className: 'in-pattern' }]));
  line.append(el('span', 'muted', ` → ${results.length}/10 `));
  if (results) line.append(letters(results));
  return line;
}

function alertCard(alert, image) {
  const card = el('article', 'card alert');
  card.append(roomHeader(alert.row, image), trackedLine(alert.tracked));
  const print = dataImage(image?.panel_image, 'panel-image', 'Print da mesa');
  card.append(print ?? createRoad(alert.row.sequence));
  const actual = alert.tracked.results ?? '';
  card.append(digitsBlock(alert), nextBlock(alert, actual));
  const known = matchBlock('Já observada, com estes resultados:', alert.known, (row, results) => knownLine(row, results, alert.tracked.before ?? ''), actual,
    (row) => compareBlock(alert, row, (alert.tracked.before ?? '').length, 'Salva'));
  const registered = matchBlock('Está no cadastro do app:', alert.registered, (row, results) => registeredLine(row, results, alert.tracked.pattern ?? ''), actual,
    (row) => compareBlock(alert, row, (row.matched_length ?? 0) - (alert.tracked.pattern ?? '').length, 'Cadastro'));
  if (known) card.append(known);
  if (registered) card.append(registered);
  return card;
}

function tableCard(row, image) {
  const stale = isStale(row);
  const tracked = Array.isArray(row.tracked) ? row.tracked : [];
  const card = el('article', `card${stale ? ' stale' : ''}${tracked.length > 0 ? ' tracking' : ''}`);
  card.append(roomHeader(row, image));
  const status = stale ? `parada desde ${formatClock(row.updated_at)}` : `${row.sequence.length} mãos · mudou às ${formatClock(row.changed_at)}`;
  card.append(el('div', 'muted', status));
  if (row.problem) card.append(el('div', 'problem', row.problem));
  tracked.forEach((item) => card.append(trackedLine(item)));
  const print = tracked.length > 0 ? dataImage(image?.panel_image, 'panel-image', 'Print da mesa') : null;
  card.append(print ?? createRoad(row.sequence));
  return card;
}

/**
 * @param {HTMLElement} alertsBox
 * @param {HTMLElement} tablesBox
 * @returns os avisos de todos os jogos; `options.game` só escolhe o que aparece.
 */
export function renderLive(alertsBox, tablesBox, rows, images, options) {
  const alerts = buildAlerts(rows, options);
  const game = options.game ?? GAME_ALL;
  const shownAlerts = inGameTab(alerts, game, (alert) => alert.row);
  const shownRows = inGameTab(rows, game);
  alertsBox.replaceChildren();
  if (shownAlerts.length === 0) alertsBox.append(el('p', 'muted', 'Nenhuma sala bateu com sequência já salva agora.'));
  shownAlerts.forEach((alert) => alertsBox.append(alertCard(alert, images.get(tableKey(alert.row)))));

  tablesBox.replaceChildren();
  if (shownRows.length === 0) {
    tablesBox.append(el('p', 'muted', rows.length === 0 ? 'O plugin não está enviando leituras agora.' : 'Nenhuma mesa deste jogo em leitura agora.'));
  }
  shownRows.forEach((row) => tablesBox.append(tableCard(row, images.get(tableKey(row)))));
  return alerts;
}
