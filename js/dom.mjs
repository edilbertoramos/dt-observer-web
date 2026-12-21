// Pequenos ajudantes de DOM. Todo texto entra por textContent, nunca por HTML.

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Letras D/T coloridas. `marks` pinta um trecho: { from, to, className }. */
export function letters(sequence, marks = []) {
  const node = el('span', 'letters');
  [...sequence].forEach((letter, index) => {
    const span = el('span', letter === 'D' ? 'D' : 'T', letter);
    for (const mark of marks) {
      if (index >= mark.from && index < mark.to) span.classList.add(mark.className);
    }
    node.appendChild(span);
  });
  return node;
}

/** Só aceita imagem embutida (data:image); qualquer outra origem é ignorada. */
export function dataImage(source, className, alt) {
  if (typeof source !== 'string' || !source.startsWith('data:image/')) return null;
  const image = el('img', className);
  image.src = source;
  image.alt = alt;
  return image;
}

const COPIED_MS = 1500;

/**
 * Cópia pelo jeito antigo (campo escondido + comando do navegador), para onde
 * a área de transferência direta é recusada, como em painéis embutidos.
 */
function copyBySelection(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  field.remove();
  return copied;
}

/** Botão que copia `text` para a área de transferência. */
export function copyButton(text, label = 'Copiar') {
  const button = el('button', 'copy', label);
  button.type = 'button';
  button.addEventListener('click', async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = copyBySelection(text);
    }
    button.textContent = copied ? 'Copiado' : 'Não copiou';
    setTimeout(() => { button.textContent = label; }, COPIED_MS);
  });
  return button;
}

export function formatClock(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('pt-BR');
}

export function formatDateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * Resultado registrado comparado com o que saiu: letra que bateu, letra que
 * errou, a próxima em destaque e as que ainda não chegaram apagadas.
 */
export function comparedLetters(expected, marks) {
  const node = el('span', 'letters');
  [...expected].forEach((letter, index) => {
    const span = el('span', letter === 'D' ? 'D' : 'T', letter);
    if (index < marks.length) span.classList.add(marks[index] ? 'hit' : 'miss');
    else span.classList.add(index === marks.length ? 'next' : 'later');
    node.appendChild(span);
  });
  return node;
}
