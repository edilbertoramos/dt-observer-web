// Desenho do Big Road a partir das letras lidas pelo plugin.

import { ROAD_ROWS, roadCells } from './logic.mjs';

const CELL = 14;
const MIN_COLS = 24;
const RADIUS = 4.6;
const STROKE = 2;
const COLOR_GRID = '#d5d5d5';
const COLOR_BACKGROUND = '#ffffff';
const COLOR_BANKER = '#c62828';
const COLOR_PLAYER = '#1e63d0';
/** Destaques: a sequência que bateu (amarelo) e o padrão (verde). */
const BAND_MATCH = '#fff3a8';
const BAND_PATTERN = '#d2f4dc';

/**
 * `fit` deixa o desenho do tamanho exato das colunas (para pôr vários lado a
 * lado); `tintFrom`/`tintTo` destacam em amarelo as colunas da sequência que bateu;
 * `bracketFrom`/`bracketTo` destacam em verde as colunas do padrão. Cada destaque
 * é uma faixa de cor na coluna inteira; `filled` enche as bolas, `filledFrom` só a partir dessa posição;
 * `shift` empurra o desenho tantas colunas para a direita, para alinhar dois gráficos.
 */
export function createRoad(sequence, { minCols = MIN_COLS, fit = false, tintFrom = Infinity, tintTo = Infinity, bracketFrom = Infinity, bracketTo = Infinity, filled = false, filledFrom = Infinity, shift = 0 } = {}) {
  const cells = roadCells(sequence).map((cell) => ({ ...cell, col: cell.col + shift }));
  const cols = Math.max(minCols, ...cells.map((cell) => cell.col + 1));
  const scale = window.devicePixelRatio || 1;
  const canvas = document.createElement('canvas');
  canvas.className = 'road';
  canvas.width = cols * CELL * scale;
  canvas.height = ROAD_ROWS * CELL * scale;
  canvas.style.aspectRatio = `${cols} / ${ROAD_ROWS}`;
  if (fit) {
    canvas.classList.add('fit');
    canvas.style.width = `${cols * CELL}px`;
  }
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.scale(scale, scale);
  context.fillStyle = COLOR_BACKGROUND;
  context.fillRect(0, 0, cols * CELL, ROAD_ROWS * CELL);
  const marks = [
    { band: BAND_MATCH, cells: cells.filter((_cell, index) => index >= tintFrom && index < Math.min(tintTo, bracketFrom)) },
    { band: BAND_PATTERN, cells: cells.filter((_cell, index) => index >= bracketFrom && index < bracketTo) },
  ].filter((mark) => mark.cells.length > 0).map(markColumns);
  for (const mark of marks) {
    context.fillStyle = mark.band;
    context.fillRect(mark.left, 0, mark.right - mark.left, ROAD_ROWS * CELL);
  }
  context.strokeStyle = COLOR_GRID;
  context.lineWidth = 1;
  for (let col = 0; col <= cols; col += 1) {
    context.beginPath(); context.moveTo(col * CELL, 0); context.lineTo(col * CELL, ROAD_ROWS * CELL); context.stroke();
  }
  for (let row = 0; row <= ROAD_ROWS; row += 1) {
    context.beginPath(); context.moveTo(0, row * CELL); context.lineTo(cols * CELL, row * CELL); context.stroke();
  }
  context.lineWidth = STROKE;
  cells.forEach((cell, index) => {
    const color = cell.letter === 'D' ? COLOR_BANKER : COLOR_PLAYER;
    context.strokeStyle = color;
    context.fillStyle = color;
    context.beginPath();
    context.arc((cell.col + 0.5) * CELL, (cell.row + 0.5) * CELL, RADIUS, 0, Math.PI * 2);
    context.stroke();
    if (filled || index >= filledFrom) context.fill();
  });
  return canvas;
}

/** Colunas que um destaque ocupa, em pixels. */
function markColumns(mark) {
  return {
    ...mark,
    left: Math.min(...mark.cells.map((cell) => cell.col)) * CELL,
    right: (Math.max(...mark.cells.map((cell) => cell.col)) + 1) * CELL,
  };
}
