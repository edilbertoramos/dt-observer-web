// Últimos avisos que apareceram nesta página, guardados neste navegador, para
// dar para conferir depois o que fez o som tocar.

import { el } from './dom.mjs';
import { addToAlertLog, alertLogEntry, patternName } from './logic.mjs';

const STORAGE_KEY = 'dt-observer-alert-log';

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function entryLine(entry) {
  const line = el('p', 'log-line');
  const when = new Date(entry.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  line.append(el('strong', '', when), ` · ${[entry.room, entry.game, entry.tab].filter(Boolean).join(' · ')}`);
  line.append(el('span', 'muted', ` — ${patternName(entry.pattern)}, ${entry.digits} dígitos, ${entry.sources} · ${entry.sounded ? 'tocou' : 'sem som'}`));
  return line;
}

/** @param {HTMLElement} box */
export function renderAlertLog(box) {
  const log = load();
  box.replaceChildren();
  if (log.length === 0) box.append(el('p', 'muted', 'Nenhum aviso apareceu neste navegador ainda.'));
  log.forEach((entry) => box.append(entryLine(entry)));
}

/** Guarda os avisos que acabaram de aparecer e redesenha a lista. */
export function logAlerts(box, alerts, sounded) {
  if (alerts.length === 0) return;
  const at = new Date().toISOString();
  const log = addToAlertLog(load(), alerts.map((alert) => alertLogEntry(alert, at, sounded)));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
  renderAlertLog(box);
}
