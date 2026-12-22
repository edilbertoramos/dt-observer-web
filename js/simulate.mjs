// Aviso de mentira, só para a página aberta no próprio computador: serve para
// ver e ouvir o aviso sem esperar uma mesa bater. Nada vai para o banco.

const BEFORE = 'DTDTTDTTTDDTDDDTTD';
const PATTERN = 'TTTDDDT';
/** Mãos mais antigas da mesa de mentira, que não entram na batida. */
const EARLIER = 'TTDDDDTDTTTDDTDTDDTTTTDD';
/** O que o "cadastro" diz que viria, e o que "saiu" na mesa de mentira. */
const REGISTERED_RESULT = 'TDDTDTTDDT';
const ACTUAL_RESULT = 'TDDTTTDDDT';
/** Segunda sequência do "cadastro", que bate com menos letras e discorda da primeira em algumas mãos. */
const SECOND_RESULT = 'TDDDTTDTDT';
const SECOND_DIGITS = 15;
/** Letras antes do padrão na mesa curta, menos que as do "cadastro". */
const SHORT_DIGITS = 15;
/** Começo do "cadastro" na batida parcial: diferente do que a mesa tem no mesmo lugar. */
const DIFFERENT_START = 'TDT';

/** Mãos que a simulação mostra; depois da última o aviso some, como no real. */
export const SIMULATION_HANDS = ACTUAL_RESULT.length;

/** Mesa de mentira com `hands` resultados já saídos depois do padrão; `double` faz bater com duas sequências; `short` faz a mesa ter menos letras que a sequência do cadastro; `partial` faz bater só as 15 letras antes do padrão, com a mesa e o cadastro diferentes antes disso. */
export function simulatedRow(hands, now = new Date(), { double = false, short = false, partial = false } = {}) {
  const stamp = now.toISOString();
  const results = ACTUAL_RESULT.slice(0, hands);
  // Mesa curta: só as últimas SHORT_DIGITS letras antes do padrão, e nada mais antigo.
  const before = short ? BEFORE.slice(-SHORT_DIGITS) : BEFORE;
  return {
    observer_id: 'simulacao',
    source_key: 'simulacao',
    table_position: 1,
    source_title: 'Simulação',
    name_text: 'Sala de teste',
    problem: '',
    server_now: stamp,
    updated_at: stamp,
    changed_at: stamp,
    images_at: null,
    sequence: `${short ? '' : EARLIER}${before}${PATTERN}${results}`,
    tracked: [{
      pattern: PATTERN,
      before: short ? '' : BEFORE,
      results,
      known: [],
      registered: [{
        result: REGISTERED_RESULT,
        seq_type: 'DT_23_10',
        status: 'pending',
        is_inverse: false,
        matched_length: (partial ? SHORT_DIGITS : before.length) + PATTERN.length,
        prefix_length: BEFORE.length + PATTERN.length,
        // Na parcial, as letras do cadastro antes das 15 iguais são outras.
        prefix: `${partial ? `${DIFFERENT_START}${BEFORE.slice(-SHORT_DIGITS)}` : BEFORE}${PATTERN}`,
        count: 1,
      }, ...(double ? [{
        result: SECOND_RESULT,
        seq_type: 'DT_23_10',
        status: 'approved',
        is_inverse: true,
        matched_length: SECOND_DIGITS + PATTERN.length,
        count: 2,
      }] : [])],
    }],
  };
}
