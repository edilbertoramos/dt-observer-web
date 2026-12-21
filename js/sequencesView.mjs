// Sequências observadas já salvas: uma subaba por padrão, cada sequência
// desenhada como dois Big Roads: antes e padrão juntos = resultado.

import { filterSequences, groupByPattern } from './logic.mjs';
import { el, formatDateTime, letters } from './dom.mjs';
import { createRoad } from './road.mjs';

/** Cada parte ocupa só as colunas que usa. */
const PART = { minCols: 1, fit: true };

function sign(text) {
  return el('span', 'road-sign', text);
}

/** Padrão da subaba aberta; fica entre um desenho e outro. */
let selected = null;

function sequenceCard(item) {
  const before = item.before ?? '';
  const full = `${before}${item.pattern}`;
  const card = el('article', 'card');
  const equation = el('div', 'road-equation');
  equation.append(
    createRoad(full, { ...PART, tintFrom: before.length }),
    sign('='),
    createRoad(item.result, { ...PART, filled: true }),
  );
  card.append(equation);
  const text = el('div', 'seq-text');
  text.append(letters(full, [{ from: before.length, to: full.length, className: 'in-pattern' }]), ' = ', letters(item.result));
  card.append(text);
  const times = item.sightings_count > 1 ? `vista ${item.sightings_count}× · ` : '';
  card.append(el('div', 'muted', `${times}${before.length} antes do padrão · ${[item.house, item.game].filter(Boolean).join(' · ')} · ${formatDateTime(item.last_seen_at)}`));
  return card;
}

export function renderSequences(tabsBox, box, countNode, sequences, text) {
  const filtered = filterSequences(sequences, text);
  countNode.textContent = filtered.length === sequences.length
    ? `${sequences.length} sequências`
    : `${filtered.length} de ${sequences.length} sequências`;
  const groups = groupByPattern(filtered);
  const current = groups.find((group) => group.name === selected) ?? groups[0] ?? null;
  selected = current?.name ?? null;

  tabsBox.replaceChildren();
  for (const group of groups) {
    const button = el('button', group === current ? 'active' : '', `${group.name} · ${group.items.length}`);
    button.type = 'button';
    button.addEventListener('click', () => {
      selected = group.name;
      renderSequences(tabsBox, box, countNode, sequences, text);
    });
    tabsBox.append(button);
  }
  box.replaceChildren(...(current ? current.items.map(sequenceCard) : []));
}
