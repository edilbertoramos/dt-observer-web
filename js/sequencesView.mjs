// Sequências observadas já salvas: uma subaba por padrão, cada sequência
// desenhada como dois Big Roads: antes e padrão juntos = resultado.

import { REGISTERED_HOUSE, filterSequences, groupByPattern } from './logic.mjs';
import { el, formatDateTime, letters } from './dom.mjs';
import { createRoad } from './road.mjs';
import { coverageBox } from './coverageView.mjs';
import { COVERAGE_DIGITS } from './coverage.mjs';

/** Menor tamanho mostrado na aba: o mesmo em que a cobertura começa. As menores já estão dentro das maiores. */
const MIN_DIGITS = COVERAGE_DIGITS[0];

/** Cada parte ocupa só as colunas que usa. */
const PART = { minCols: 1, fit: true };

function sign(text) {
  return el('span', 'road-sign', text);
}

/** Padrão da subaba aberta; fica entre um desenho e outro. */
let selected = null;
/** Quantos cartões desenhar de cada vez: o cadastro do app tem milhares. */
const PAGE = 60;
let shown = PAGE;

function sequenceCard(item) {
  const before = item.before ?? '';
  const full = `${before}${item.pattern}`;
  const card = el('article', item.house === REGISTERED_HOUSE ? 'card registered' : 'card');
  const equation = el('div', 'road-equation');
  equation.append(
    createRoad(full, { ...PART, bracketFrom: before.length, bracketTo: full.length }),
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

/** Volta ao começo da lista (ao trocar de fonte ou de filtro). */
export function resetSequencePaging() {
  shown = PAGE;
}

/** Quantas vieram do plugin e quantas do cadastro do app (DT 23). */
function origins(items) {
  const registered = items.filter((item) => item.house === REGISTERED_HOUSE).length;
  return `${items.length - registered} do plugin · ${registered} do cadastro DT 23`;
}

export function renderSequences(tabsBox, box, countNode, allSequences, text) {
  const sequences = allSequences.filter((item) => (item.before ?? '').length >= MIN_DIGITS);
  const filtered = filterSequences(sequences, text);
  const total = filtered.length === sequences.length
    ? `${sequences.length} sequências`
    : `${filtered.length} de ${sequences.length} sequências`;
  countNode.textContent = `${total} · ${origins(filtered)}`;
  const groups = groupByPattern(filtered);
  const current = groups.find((group) => group.name === selected) ?? groups[0] ?? null;
  selected = current?.name ?? null;

  tabsBox.replaceChildren();
  for (const group of groups) {
    const button = el('button', group === current ? 'active' : '', `${group.name} · ${group.items.length}`);
    button.type = 'button';
    button.addEventListener('click', () => {
      selected = group.name;
      shown = PAGE;
      renderSequences(tabsBox, box, countNode, allSequences, text);
    });
    tabsBox.append(button);
  }
  const items = current ? current.items : [];
  const summary = el('p', 'muted origins', current ? `${current.name}: ${origins(items)}` : '');
  box.replaceChildren(summary, ...(current ? [coverageBox(sequences, current.name, groups.map((group) => group.name))] : []), ...items.slice(0, shown).map(sequenceCard));
  if (items.length > shown) {
    const more = el('button', 'more', `Mostrar mais (${shown} de ${items.length})`);
    more.type = 'button';
    more.addEventListener('click', () => {
      shown += PAGE;
      renderSequences(tabsBox, box, countNode, allSequences, text);
    });
    box.append(more);
  }
}
