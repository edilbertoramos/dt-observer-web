// Faixa com o total de sequências salvas, repetida no Ao vivo e em Sequências.

const NUMBER = new Intl.NumberFormat('pt-BR');

function stat(value, label, extra = '') {
  const box = document.createElement('div');
  box.className = `stat ${extra}`.trim();
  const number = document.createElement('strong');
  number.textContent = value === null ? '…' : NUMBER.format(value);
  const text = document.createElement('span');
  text.textContent = label;
  box.append(number, text);
  return box;
}

/**
 * Desenha a faixa em todos os lugares marcados com `.totals`.
 * @param {{ total: number, plugin: number, registered: number | null } | null} totals
 *   `null` enquanto carrega; `registered` nulo enquanto o cadastro do app não chegou.
 */
export function renderTotals(totals) {
  for (const box of document.querySelectorAll('.totals')) {
    const pending = totals === null || totals.registered === null;
    box.replaceChildren(
      stat(pending ? null : totals.total, 'sequências salvas', 'main'),
      stat(totals === null ? null : totals.plugin, 'do plugin', 'plugin'),
      stat(pending ? null : totals.registered, 'do cadastro DT 23', 'registered'),
    );
  }
}
