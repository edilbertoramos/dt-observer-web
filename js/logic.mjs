// Regras puras do painel web: sem DOM e sem rede, para poderem ser testadas.

/** Sem atualização do plugin por mais que isto, a mesa é mostrada como parada. */
export const STALE_AFTER_MS = 90_000;
/** Tipo do cadastro do app para a sequência pequena: fica fora dos avisos e do Histórico. */
export const SMALL_SEQ_TYPE = 'DT_19_10';
/** No Histórico: o caso bateu com um registro do plugin, não com o cadastro do app. */
export const PLUGIN_SEQ_TYPE = 'PLUGIN';
/** Jogos de painel escuro, lidos pelo plugin; não se misturam com o baccarat. */
export const DARK_GAMES = ['dragon tiger', 'bac bo'];
/** Abas de jogo do Ao vivo. Tudo o que não é de painel escuro conta como baccarat. */
export const GAME_ALL = 'todos';
export const GAME_BACCARAT = 'baccarat';
export const GAME_TABS = [
  { id: GAME_ALL, label: 'Todos' },
  { id: GAME_BACCARAT, label: 'Baccarat' },
  { id: 'bac bo', label: 'Bac Bo' },
  { id: 'dragon tiger', label: 'Dragon Tiger' },
];

/** Aba de jogo a que a mesa pertence. */
export function gameGroup(row) {
  return DARK_GAMES.includes(row.game) ? row.game : GAME_BACCARAT;
}

/** Mesas (ou avisos, com `pick` devolvendo a mesa) da aba de jogo escolhida. */
export function inGameTab(items, tab, pick = (item) => item) {
  return tab === GAME_ALL ? items : items.filter((item) => gameGroup(pick(item)) === tab);
}

/** Linhas do Big Road. */
export const ROAD_ROWS = 6;

const PATTERN_NAMES = {
  DDDTTTD: '3-3-1',
  DDDTDDDT: '3-1-3-1',
  DDTTDT: '2-2-1-1',
  DDDTDT: '3-1-1-1',
  DDTTDDTD: '2-2-2-1-1',
  DDTDT: '2-1-1-1',
  DDDTTDT: '3-2-1-1',
  DDDTTDDT: '3-2-2-1',
  DDTTTDTD: '2-3-1-1-1',
};

/** Nomes de todos os padrões acompanhados, na ordem da lista. */
export const KNOWN_PATTERNS = Object.values(PATTERN_NAMES);

/** Troca D por T e T por D. */
export function invert(sequence) {
  return [...sequence].map((letter) => (letter === 'D' ? 'T' : letter === 'T' ? 'D' : letter)).join('');
}

/** Nome do padrão (3-3-1…) a partir das letras, na direta ou na inversa. */
export function patternName(suffix) {
  return PATTERN_NAMES[suffix] ?? PATTERN_NAMES[invert(suffix)] ?? suffix;
}

/** Mesas com padrão ativo (acompanhando os 10 resultados) primeiro; cada grupo mantém a ordem. Parada não sobe. */
export function trackingFirst(rows) {
  const active = (row) => Array.isArray(row.tracked) && row.tracked.length > 0 && !isStale(row);
  return [...rows.filter(active), ...rows.filter((row) => !active(row))];
}

export function tableKey(row) {
  return `${row.observer_id}|${row.source_key}|${row.table_position}`;
}

/** Nome da sala lido pelo plugin; sem ele, a posição da mesa na aba. */
export function roomLabel(row) {
  return row.name_text ? row.name_text : `Mesa ${row.table_position}`;
}

/** A mesa está parada quando o plugin não a atualiza há mais de STALE_AFTER_MS. */
export function isStale(row) {
  const now = Date.parse(row.server_now);
  const updated = Date.parse(row.updated_at);
  if (Number.isNaN(now) || Number.isNaN(updated)) return true;
  return now - updated > STALE_AFTER_MS;
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

/**
 * Registro salvo há menos que isto, com os mesmos resultados da mesa, é a
 * própria mesa: ou ela acabou de completar os 10, ou a mesma sala está aberta
 * em outra aba e a outra leitura salvou alguns segundos antes.
 */
export const OWN_RECORD_WINDOW_MS = 5 * 60_000;

function isOwnRecord(item, tracked, row) {
  if (item.is_inverse) return false;
  if (!String(item.result ?? '').startsWith(tracked.results ?? '')) return false;
  const age = Date.parse(row.server_now) - Date.parse(item.last_seen_at);
  return !Number.isNaN(age) && age < OWN_RECORD_WINDOW_MS;
}

/**
 * Com quantas letras antes do padrão uma sequência salva pelo plugin bateu. O
 * banco manda `matched_length` (trecho igual, com o padrão); sem ele, vale o
 * prefixo inteiro, como era quando só batia a sequência igual.
 */
export function knownDigits(item, tracked) {
  return item?.matched_length == null
    ? (tracked.before ?? '').length
    : item.matched_length - (tracked.pattern ?? '').length;
}

/**
 * Avisos: um por padrão em acompanhamento que já existe nas sequências salvas
 * (`known`) ou no cadastro do app (`registered`). Mesas paradas não avisam.
 * `minDigits` é o mínimo de letras iguais antes do padrão para valer.
 */
export function buildAlerts(rows, { minDigits = 0 } = {}) {
  const alerts = [];
  for (const row of rows) {
    if (isStale(row)) continue;
    for (const tracked of list(row.tracked)) {
      const patternLength = (tracked.pattern ?? '').length;
      // Letras iguais antes do padrão: o trecho que bateu menos o padrão, nas salvas e no cadastro.
      const dark = DARK_GAMES.includes(row.game);
      // Bac Bo e Dragon Tiger só batem com sequências do próprio jogo; o cadastro do app é de baccarat.
      const sameGame = (item) => (dark ? item.game === row.game : !DARK_GAMES.includes(item.game));
      const known = list(tracked.known)
        .filter((item) => knownDigits(item, tracked) >= minDigits && sameGame(item) && !isOwnRecord(item, tracked, row))
        .sort((a, b) => knownDigits(b, tracked) - knownDigits(a, tracked));
      const registered = (dark ? [] : list(tracked.registered)).filter((item) =>
        item.seq_type !== SMALL_SEQ_TYPE && (item.matched_length == null || item.matched_length - patternLength >= minDigits))
        .sort((a, b) => (b.matched_length ?? 0) - (a.matched_length ?? 0));
      if (known.length === 0 && registered.length === 0) continue;
      alerts.push({
        key: `${tableKey(row)}|${tracked.before ?? ''}|${tracked.pattern ?? ''}`,
        row,
        tracked,
        known,
        registered,
        digits: Math.max(
          0,
          ...known.map((item) => knownDigits(item, tracked)),
          ...registered.map((item) => (item.matched_length ?? 0) - patternLength),
        ),
      });
    }
  }
  // Quem bateu com mais letras antes do padrão vem primeiro.
  alerts.sort((a, b) => b.digits - a.digits);
  return alerts;
}

/** Quantos avisos tocados ficam guardados no navegador. */
export const ALERT_LOG_MAX = 30;

/**
 * O que fica guardado de um aviso que apareceu: hora, sala e o que bateu.
 * @param {boolean} sounded se o som tocou (não toca ao abrir a página nem com o som desligado)
 */
export function alertLogEntry(alert, at, sounded) {
  const sources = [
    alert.known.length > 0 ? `${alert.known.length} do plugin` : '',
    alert.registered.length > 0 ? `${alert.registered.length} do cadastro DT 23` : '',
  ].filter(Boolean);
  return {
    at,
    room: roomLabel(alert.row),
    game: alert.row.game ?? '',
    tab: alert.row.source_title ?? '',
    pattern: alert.tracked.pattern ?? '',
    before: alert.tracked.before ?? '',
    digits: alert.digits,
    sources: sources.join(' · '),
    sounded,
  };
}

/** Lista com os avisos novos na frente, limitada a ALERT_LOG_MAX. */
export function addToAlertLog(log, entries) {
  return [...entries, ...log].slice(0, ALERT_LOG_MAX);
}

/** Chaves de avisos que não estavam em `seen`. */
export function newAlertKeys(alerts, seen) {
  return alerts.map((alert) => alert.key).filter((key) => !seen.has(key));
}

/**
 * Posição de cada letra no Big Road: cada sequência de letras iguais desce uma
 * coluna; quando encontra o fundo ou uma casa ocupada, segue para a direita.
 * @returns {{ col: number, row: number, letter: string }[]}
 */
export function roadCells(sequence, rows = ROAD_ROWS) {
  const taken = new Set();
  const cells = [];
  let startCol = -1;
  let col = 0;
  let row = 0;
  let previous = '';
  // Depois de virar para a direita, a sequência não volta a descer.
  let turned = false;
  for (const letter of sequence) {
    if (letter !== 'D' && letter !== 'T') continue;
    if (letter !== previous) {
      startCol += 1;
      col = startCol;
      row = 0;
      turned = false;
    } else if (!turned && row + 1 < rows && !taken.has(`${col},${row + 1}`)) {
      row += 1;
    } else {
      col += 1;
      turned = true;
    }
    taken.add(`${col},${row}`);
    cells.push({ col, row, letter });
    previous = letter;
  }
  return cells;
}

/** Filtra as sequências salvas pelo texto digitado (letras, casa ou jogo). */
export function filterSequences(sequences, text) {
  const query = text.trim().toUpperCase();
  if (!query) return sequences;
  return sequences.filter((item) => {
    const full = `${item.before}${item.pattern}`;
    return full.includes(query) || item.result.includes(query)
      || `${item.room ?? ''} ${item.house} ${item.game}`.toUpperCase().includes(query);
  });
}

/** Só as sequências completadas com mãos do gráfico novo, depois do embaralhamento (para conferência). */
export function carriedOnly(sequences, only) {
  return only ? sequences.filter((item) => item.carried_results > 0) : sequences;
}

/** Agrupa por padrão (direta e inversa juntas), do mais frequente ao menos. */
export function groupByPattern(sequences) {
  const groups = new Map();
  for (const item of sequences) {
    const name = patternName(item.pattern);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(item);
  }
  return [...groups.entries()]
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
}

/**
 * Compara um resultado registrado com o que já saiu na mesa.
 * `marks[i]` diz se a letra i bateu; `streak` são os acertos seguidos desde a
 * primeira mão; `next` é a letra registrada para a
 * próxima mão ('' quando os resultados acabaram).
 */
export function compareResult(expected, actual) {
  const marks = [...actual].slice(0, expected.length).map((letter, index) => letter === expected[index]);
  const firstMiss = marks.indexOf(false);
  return {
    marks,
    hits: marks.filter(Boolean).length,
    // Acertos seguidos desde a primeira mão depois do padrão.
    streak: firstMiss === -1 ? marks.length : firstMiss,
    played: marks.length,
    next: expected[marks.length] ?? '',
  };
}

/** Quantos registros apontam D e quantos apontam T para a próxima mão. */
export function nextVotes(expectedResults, actual) {
  const votes = { D: 0, T: 0 };
  for (const expected of expectedResults) {
    const { next } = compareResult(expected, actual);
    if (next === 'D' || next === 'T') votes[next] += 1;
  }
  return votes;
}

/**
 * Sequências que bateram no aviso, da que bateu com mais dígitos para a que bateu
 * com menos: a mesma ordem das linhas do aviso.
 * @returns {{ result: string, digits: number }[]}
 */
export function alertResults(alert) {
  const patternLength = (alert.tracked.pattern ?? '').length;
  return [
    ...alert.known.map((row) => ({ result: row.result, digits: knownDigits(row, alert.tracked) })),
    ...alert.registered.map((row) => ({ result: row.result, digits: (row.matched_length ?? 0) - patternLength })),
  ].sort((a, b) => b.digits - a.digits);
}

/**
 * Letras apontadas para a próxima mão, na ordem das sequências: primeiro a letra
 * da que bateu com mais dígitos.
 * @param {string[]} expectedResults já na ordem das linhas do aviso
 * @returns {{ letter: string, count: number }[]}
 */
export function nextLetters(expectedResults, actual) {
  const votes = nextVotes(expectedResults, actual);
  const order = [];
  for (const expected of expectedResults) {
    const { next } = compareResult(expected, actual);
    if ((next === 'D' || next === 'T') && !order.includes(next)) order.push(next);
  }
  return order.map((letter) => ({ letter, count: votes[letter] }));
}

/** Mãos acompanhadas depois de cada padrão. */
export const RESULT_LENGTH = 10;

/** Filtro do histórico: mínimo de letras antes do padrão e nome do padrão ('' = todos). */
export function filterHistory(rows, { minDigits = 0, pattern = '' } = {}) {
  return rows.filter((row) => row.digits >= minDigits
    && (pattern === '' || patternName(row.pattern) === pattern)
    && row.seq_type !== SMALL_SEQ_TYPE
    // O cadastro do app é de baccarat: Bac Bo e Dragon Tiger só entram pelos registros do plugin.
    && (row.seq_type === PLUGIN_SEQ_TYPE || !DARK_GAMES.includes(row.game)));
}

/**
 * Onde, no gráfico inteiro da mesa, está o trecho que bateu com a sequência
 * achada: as `digits` letras antes do padrão mais o padrão.
 * @param {string} tableSequence tudo o que a mesa tem, incluindo os resultados depois do padrão
 * @returns {{ sequence: string, from: number, to: number, resultsFrom: number }}
 */
export function matchRange(tableSequence, tracked, digits) {
  // Contagem que continuou depois do embaralhamento: vale o gráfico antigo, que o plugin manda em `upto`.
  const upto = tracked.upto || `${tracked.before ?? ''}${tracked.pattern ?? ''}`;
  const results = tracked.results ?? '';
  const end = (tableSequence ?? '').length - results.length;
  // Se a leitura da mesa não terminar no que está sendo acompanhado, usa só o trecho acompanhado.
  const whole = end >= upto.length && tableSequence.slice(end - upto.length, end) === upto;
  const sequence = whole ? tableSequence : `${upto}${results}`;
  const to = sequence.length - results.length;
  return { sequence, from: Math.max(0, to - digits - (tracked.pattern ?? '').length), to, resultsFrom: to };
}

/**
 * Quantas colunas empurrar cada gráfico para que a letra `tableIndex` da mesa e
 * a letra `foundIndex` da sequência achada fiquem na mesma coluna, e quantas
 * colunas os dois precisam ter para ficarem do mesmo tamanho.
 */
export function alignRoads(tableSequence, tableIndex, foundSequence, foundIndex) {
  const tableCells = roadCells(tableSequence);
  const foundCells = roadCells(foundSequence);
  const difference = (tableCells[tableIndex]?.col ?? 0) - (foundCells[foundIndex]?.col ?? 0);
  const tableShift = Math.max(0, -difference);
  const foundShift = Math.max(0, difference);
  const width = (cells, shift) => Math.max(0, ...cells.map((cell) => cell.col + 1)) + shift;
  return { tableShift, foundShift, cols: Math.max(width(tableCells, tableShift), width(foundCells, foundShift)) };
}

/**
 * Detalhe de um caso do histórico: o que a mesa tinha, o trecho que bateu com o
 * cadastro e a comparação mão a mão. Devolve null quando o banco não mandou a
 * sequência observada.
 */
export function historyDetail(item) {
  const sequence = item.sequence ?? '';
  const pattern = item.pattern ?? '';
  const matchedLength = item.digits + pattern.length;
  if (sequence.length < matchedLength || matchedLength <= 0) return null;
  const matched = sequence.slice(sequence.length - matchedLength);
  const flip = (letters) => (item.is_inverse ? invert(letters) : letters);
  return {
    // Letras da mesa antes do trecho que bateu.
    unmatched: sequence.slice(0, sequence.length - matchedLength),
    // Na mesa: as letras iguais antes do padrão, e o padrão.
    matchedBefore: matched.slice(0, item.digits),
    pattern,
    // No cadastro, como está escrito lá (na inversa, com as letras trocadas).
    registeredPrefix: flip(matched),
    registeredResult: flip(item.expected),
    hands: [...item.expected].map((expected, index) => ({
      hand: index + 1,
      expected,
      actual: item.actual[index] ?? '',
      // null: a mão não saiu (mesa incompleta).
      hit: item.actual[index] === undefined ? null : item.actual[index] === expected,
    })),
  };
}

/** Nomes dos padrões presentes no histórico, em ordem. */
export function historyPatterns(rows) {
  return [...new Set(rows.map((row) => patternName(row.pattern)))].sort();
}

/** Total de sequências salvas e de onde vieram: plugin ou cadastro do app (DT 23). */
export function sequenceTotals(sequences) {
  const registered = sequences.filter((item) => item.house === REGISTERED_HOUSE).length;
  return { total: sequences.length, plugin: sequences.length - registered, registered };
}

/** Como aparece a origem das sequências que vêm do cadastro do app. */
export const REGISTERED_HOUSE = 'cadastro do app';

/** Tipo do cadastro do app para a sequência grande. */
export const BIG_SEQ_TYPE = 'DT_23_10';

/** Padrões do cadastro do app; os de 8 letras primeiro, como o app faz. */
const REGISTERED_SUFFIXES = ['DDDTDDDT', 'TTTDTTTD', 'DDDTTTD', 'TTTDDDT'];

/**
 * Converte as linhas do cadastro do app (prefixo já com o padrão no fim) para
 * o formato das sequências observadas: antes, padrão e resultado. Linhas
 * iguais viram uma só, com a contagem. Prefixo sem padrão conhecido fica de fora.
 */
export function fromRegistered(rows) {
  const items = new Map();
  for (const row of rows) {
    const pattern = REGISTERED_SUFFIXES.find((suffix) => row.prefix.endsWith(suffix));
    if (!pattern) continue;
    const key = `${row.prefix}|${row.result}`;
    const item = items.get(key);
    if (item) {
      item.sightings_count += 1;
      if (row.created_at > item.last_seen_at) item.last_seen_at = row.created_at;
      continue;
    }
    items.set(key, {
      before: row.prefix.slice(0, row.prefix.length - pattern.length),
      pattern,
      result: row.result,
      house: REGISTERED_HOUSE,
      game: row.seq_type,
      sightings_count: 1,
      last_seen_at: row.created_at,
    });
  }
  return [...items.values()];
}
