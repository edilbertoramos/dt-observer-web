// Painel das leituras atuais e avisos de sala que bateu com sequência já salva.

import { compareRoads } from './compareRoads.mjs';
import { alertResults, buildAlerts, compareResult, GAME_ALL, inGameTab, isStale, knownDigits, matchRange, nextLetters, patternName, roomLabel, tableKey, trackingFirst } from './logic.mjs';
import { comparedLetters, copyButton, dataImage, el, formatClock, formatDateTime, letters } from './dom.mjs';
import { reducedInfo, reducedLabel } from './reduced.mjs';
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

function knownLine(row, actual, tracked) {
  const line = comparedStart(row, actual, knownDigits(row, tracked));
  const times = row.sightings_count > 1 ? ` · vista ${row.sightings_count}×` : '';
  const where = [row.house, row.game].filter(Boolean).join(' · ');
  line.append(` · plugin ${row.is_inverse ? '· inversa ' : ''}${times}${where ? ` · ${where}` : ''} · ${formatDateTime(row.last_seen_at)}`);
  return line;
}

function registeredLine(row, actual, pattern, reduced) {
  const line = comparedStart(row, actual, row.matched_length - pattern.length);
  const times = row.count > 1 ? ` · ${row.count} cadastros` : '';
  const longer = (row.prefix_length ?? 0) > row.matched_length ? ` · cadastro tem ${row.prefix_length - pattern.length} antes do padrão` : '';
  line.append(` · ${row.seq_type}${times}${row.is_inverse ? ' · inversa' : ''}${longer}`);
  const info = reducedInfo(reduced, row.prefix, row.result, row.is_inverse === true);
  if (info) line.append(' ', el('span', 'badge reduced', reducedLabel(info)));
  return line;
}

/** Gráfico da mesa e da sequência achada, alinhados pelo padrão. */
function compareBlock(alert, row, digits, label) {
  const tracked = alert.tracked;
  const range = matchRange(alert.row.sequence, tracked, digits);
  // A sequência achada inteira: quando ela é maior que a mesa, vem do banco com as letras que não bateram.
  const matched = range.sequence.slice(range.from, range.to);
  return compareRoads({
    table: range.sequence,
    from: range.from,
    to: range.to,
    prefix: typeof row.prefix === 'string' && row.prefix.endsWith(matched) ? row.prefix : matched,
    result: row.result,
    patternLength: (tracked.pattern ?? '').length,
    label,
    inverse: row.is_inverse === true,
  });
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
    ...alert.known.map((row) => knownDigits(row, alert.tracked)),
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
  if (tracked.upto) line.append(el('span', 'badge incomplete', 'continuou depois do embaralhamento'));
  return line;
}

function alertCard(alert, image, reduced) {
  const card = el('article', 'card alert');
  card.append(roomHeader(alert.row, image), trackedLine(alert.tracked));
  const print = dataImage(image?.panel_image, 'panel-image', 'Print da mesa');
  card.append(print ?? createRoad(alert.row.sequence));
  const actual = alert.tracked.results ?? '';
  card.append(digitsBlock(alert), nextBlock(alert, actual));
  const known = matchBlock('Do plugin (já observada), com estes resultados:', alert.known, (row, results) => knownLine(row, results, alert.tracked), actual,
    (row) => compareBlock(alert, row, knownDigits(row, alert.tracked), 'Plugin'));
  const registered = matchBlock('Do cadastro do app (DT 23):', alert.registered, (row, results) => registeredLine(row, results, alert.tracked.pattern ?? '', reduced), actual,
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
  // Mesas com padrão ativo (acompanhando os 10 resultados) vão para o topo; o resto mantém a ordem.
  const shownRows = trackingFirst(inGameTab(rows, game));
  alertsBox.replaceChildren();
  if (shownAlerts.length === 0) alertsBox.append(el('p', 'muted', 'Nenhuma sala bateu com sequência já salva agora.'));
  shownAlerts.forEach((alert) => alertsBox.append(alertCard(alert, images.get(tableKey(alert.row)), options.reduced)));

  tablesBox.replaceChildren();
  if (shownRows.length === 0) {
    tablesBox.append(el('p', 'muted', rows.length === 0 ? 'O plugin não está enviando leituras agora.' : 'Nenhuma mesa deste jogo em leitura agora.'));
  }
  shownRows.forEach((row) => tablesBox.append(tableCard(row, images.get(tableKey(row)))));
  return alerts;
}
