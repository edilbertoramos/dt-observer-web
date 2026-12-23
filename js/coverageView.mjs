// Quadro de cobertura do padrão aberto na aba Sequências.

import { overallCoverage, patternCoverage } from './coverage.mjs';
import { el } from './dom.mjs';

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 3, maximumFractionDigits: 3 });

const COLUMNS = [
  ['Dígitos', (row) => String(row.digits)],
  ['Só desse tamanho', (row) => number.format(row.exact)],
  ['Alcance', (row) => number.format(row.reach)],
  ['Possíveis', (row) => number.format(row.possible)],
  ['Faltam', (row) => number.format(row.missing)],
  ['Cobertura', (row) => percent.format(row.share)],
];

function coverageTable(title, rows) {
  const table = el('table', 'coverage-table');
  const head = el('tr');
  head.append(...COLUMNS.map(([label]) => el('th', '', label)));
  table.append(head);
  for (const row of rows) {
    const line = el('tr');
    line.append(...COLUMNS.map(([label, value]) => el('td', label === 'Cobertura' ? 'share' : '', value(row))));
    table.append(line);
  }
  const scroll = el('div', 'coverage-scroll');
  scroll.append(el('div', 'coverage-title', title), table);
  return scroll;
}

/** Cobertura do padrão `name` e de todos os padrões juntos, das sequências carregadas. */
export function coverageBox(sequences, name, names = [name]) {
  const box = el('details', 'coverage');
  box.open = true;
  box.append(el('summary', '', 'Cobertura'));
  const { rows, invalid } = patternCoverage(sequences, name);
  const tables = el('div', 'coverage-tables');
  tables.append(coverageTable(`Padrão ${name}`, rows), coverageTable(`Geral dos ${names.length} padrões`, overallCoverage(sequences, names)));
  box.append(tables);
  if (invalid > 0) box.append(el('p', 'coverage-invalid', `Fora da regra dos dígitos fixos antes do padrão: ${number.format(invalid)} (não entram na conta).`));
  box.append(el('p', 'muted', 'Alcance: sequências com aquele tamanho mais as maiores cortadas para ele (só quando o corte começa com dois dígitos diferentes); repetida e inversa contam uma vez. Cada sequência é conferida: dígitos fixos antes do padrão e 1º diferente do 2º. Possíveis: o que precisa existir para cobrir tudo naquele tamanho; quem tem todas as de 22 já tem as menores. Só bacará e cadastro DT 23.'));
  return box;
}
