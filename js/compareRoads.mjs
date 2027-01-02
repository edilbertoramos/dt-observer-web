// Gráfico inteiro da mesa e gráfico inteiro da sequência achada, um embaixo do
// outro e alinhados pela coluna em que o padrão começa. Em amarelo, o trecho
// que bateu; em verde, o padrão; as bolas cheias são os resultados.

import { alignRoads } from './logic.mjs';
import { el } from './dom.mjs';
import { createRoad } from './road.mjs';

/** Um gráfico com o seu título em cima. */
function titledRoad(name, title, road) {
  const box = el('div', 'compare-road');
  const heading = el('div', 'case-label wide');
  heading.append(el('strong', 'road-name', name), title);
  box.append(heading, road);
  return box;
}

/**
 * @param {object} compared
 * @param {string} compared.table tudo o que a mesa tem, com os resultados depois do padrão
 * @param {number} compared.from onde o trecho que bateu começa na mesa
 * @param {number} compared.to onde o padrão termina na mesa
 * @param {string} compared.prefix sequência achada até o fim do padrão, nas cores da mesa
 * @param {string} compared.result os resultados da sequência achada, nas cores da mesa
 * @param {number} compared.patternLength
 * @param {string} compared.label nome da sequência achada ("Cadastro", "Salva")
 * @param {boolean} compared.inverse
 * @param {string} [compared.note] texto a mais na linha da sequência achada (quando foi gravada)
 */
export function compareRoads({ table, from, to, prefix, result, patternLength, label, inverse, note = '' }) {
  const digits = to - from - patternLength;
  // Letras da sequência achada que a mesa não tem (mesa mais curta que ela).
  const extra = prefix.length - (to - from);
  const found = `${prefix}${result}`;
  const align = alignRoads(table, to - patternLength, found, prefix.length - patternLength);
  const shared = { fit: true, minCols: align.cols };
  const block = el('div', 'match-compare');
  block.append(
    titledRoad('Mesa', `: ${to - patternLength} letras antes do padrão · bateram ${digits}`,
      createRoad(table, { ...shared, shift: align.tableShift, tintFrom: from, tintTo: to, bracketFrom: to - patternLength, bracketTo: to, filledFrom: to })),
    titledRoad(label, `: ${prefix.length - patternLength} letras antes do padrão${extra > 0 ? ` · bateram ${digits}` : ''}, o padrão e ${result.length} resultados${inverse ? ' · inversa, desenhada com as cores da mesa' : ''}${note}`,
      createRoad(found, { ...shared, shift: align.foundShift, tintFrom: extra, tintTo: prefix.length, bracketFrom: prefix.length - patternLength, bracketTo: prefix.length, filledFrom: prefix.length })),
  );
  const legend = el('p', 'road-legend');
  legend.append(el('span', 'legend-match', 'amarelo'), ' = sequência que bateu · ', el('span', 'legend-pattern', 'verde'), ' = padrão · bola cheia = resultado');
  block.append(legend);
  return block;
}
