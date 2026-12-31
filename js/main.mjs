// Liga as telas: login, painel ao vivo (com avisos) e sequências salvas.

import { ForbiddenError, currentEmail, excludeSequence, loadLiveImages, loadLiveTables, loadMatchHistory, loadReduced, loadRegistered, loadSequences, onSessionChange, signIn, signOut } from './api.mjs';
import { BIG_SEQ_TYPE, GAME_ALL, GAME_TABS, filterHistory, fromRegistered, historyPatterns, inGameTab, isStale, newAlertKeys, tableKey, carriedOnly, sequenceTotals } from './logic.mjs';
import { renderTotals } from './totalsView.mjs';
import { renderLive } from './liveView.mjs';
import { logAlerts, renderAlertLog } from './alertLog.mjs';
import { DEFAULT_SOUND, SOUND_KINDS, SOUND_SECONDS, playAlert, unlockSound } from './sound.mjs';
import { SIMULATION_HANDS, simulatedRow } from './simulate.mjs';
import { renderSequences, resetSequencePaging } from './sequencesView.mjs';
import { reducedIndex } from './reduced.mjs';
import { renderHistory } from './historyView.mjs';

const LIVE_POLL_MS = 5000;
/** Com alguma sala batendo, a página atualiza mais rápido para acompanhar as mãos. */
const LIVE_POLL_MATCH_MS = 1000;
const SEARCH_DEBOUNCE_MS = 250;
/** Som do aviso: três toques subindo de tom, bem audíveis. */
const BASE_TITLE = document.title;

const $ = (id) => document.getElementById(id);
const loginView = $('login');
const appView = $('app');
const loginError = $('login-error');
const liveStatus = $('live-status');
const soundToggle = $('sound');
/** Mínimo de letras iguais antes do padrão para o aviso; fica guardado no navegador. */
const liveMin = $('live-min');
const LIVE_MIN_KEY = 'dt-observer-live-min-v3';
if ([...liveMin.options].some((option) => option.value === localStorage.getItem(LIVE_MIN_KEY))) {
  liveMin.value = localStorage.getItem(LIVE_MIN_KEY);
}
renderAlertLog($('alert-log'));
const LIVE_GAME_KEY = 'dt-observer-live-game';
const savedGame = localStorage.getItem(LIVE_GAME_KEY);
let liveGame = GAME_TABS.some((tab) => tab.id === savedGame) ? savedGame : GAME_ALL;
liveMin.addEventListener('change', () => {
  localStorage.setItem(LIVE_MIN_KEY, liveMin.value);
  if (timer !== null) refreshLive();
});

/** O botão de simular só existe na página aberta no próprio computador. */
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const isLocalPage = LOCAL_HOSTS.includes(window.location.hostname);
/** Quando a simulação começou; null quando não há. Sai uma mão a cada SIMULATION_HAND_MS. */
let simulationStart = null;
/** A simulação em curso é a de duas sequências na mesma mesa. */
let simulationDouble = false;
/** A simulação em curso é a da mesa mais curta que a sequência do cadastro. */
let simulationShort = false;
/** A simulação em curso é a de só 15 letras iguais, com mesa e cadastro maiores. */
let simulationPartial = false;
const SIMULATION_HAND_MS = 5000;
const simulateButton = $('simulate');
simulateButton.hidden = !isLocalPage;
function startSimulation(double, short = false, partial = false) {
  simulationDouble = double;
  simulationShort = short;
  simulationPartial = partial;
  simulationStart = Date.now();
  seenAlerts = new Set([...seenAlerts].filter((key) => !key.includes('simulacao')));
  refreshLive();
}
simulateButton.addEventListener('click', () => startSimulation(false));
const simulateDoubleButton = $('simulate-double');
simulateDoubleButton.hidden = !isLocalPage;
simulateDoubleButton.addEventListener('click', () => startSimulation(true));
const simulateShortButton = $('simulate-short');
simulateShortButton.hidden = !isLocalPage;
simulateShortButton.addEventListener('click', () => startSimulation(false, true));
const simulatePartialButton = $('simulate-partial');
simulatePartialButton.hidden = !isLocalPage;
simulatePartialButton.addEventListener('click', () => startSimulation(false, false, true));

/** Imagens por mesa; só as que mudaram são buscadas de novo. */
const images = new Map();
let imagesSince = null;
let sequences = [];
let seenAlerts = new Set();
let firstLoad = true;
let timer = null;
/** Muda a cada parada, para uma leitura antiga em andamento não marcar a próxima. */
let pollRun = 0;
let hasLiveAlerts = false;
let drawnSignature = null;
let drawnAlerts = [];
document.addEventListener('pointerdown', unlockSound);
document.addEventListener('keydown', unlockSound);

/** Toque e duração escolhidos, guardados neste navegador. */
const SOUND_KEY = 'dt-observer-sound';
const soundKind = $('sound-kind');
const soundSeconds = $('sound-seconds');
soundKind.replaceChildren(...SOUND_KINDS.map((kind) => new Option(kind.label, kind.id)));
soundSeconds.replaceChildren(...SOUND_SECONDS.map((seconds) => new Option(`${seconds} s`, String(seconds))));
function savedSound() {
  try {
    const saved = JSON.parse(localStorage.getItem(SOUND_KEY) ?? 'null');
    const kind = SOUND_KINDS.some((item) => item.id === saved?.kind) ? saved.kind : DEFAULT_SOUND.kind;
    const seconds = SOUND_SECONDS.includes(saved?.seconds) ? saved.seconds : DEFAULT_SOUND.seconds;
    return { kind, seconds };
  } catch {
    return DEFAULT_SOUND;
  }
}
soundKind.value = savedSound().kind;
soundSeconds.value = String(savedSound().seconds);
const chosenSound = () => ({ kind: soundKind.value, seconds: Number(soundSeconds.value) });
for (const select of [soundKind, soundSeconds]) {
  select.addEventListener('change', () => localStorage.setItem(SOUND_KEY, JSON.stringify(chosenSound())));
}
$('sound-test').addEventListener('click', () => playAlert(chosenSound()));

function beep() {
  if (soundToggle.checked) playAlert(chosenSound());
}

/** Abas de jogo do Ao vivo, com quantas mesas e avisos cada uma tem agora. */
function drawGameTabs(rows, alerts) {
  $('live-games').replaceChildren(...GAME_TABS.map((tab) => {
    const tables = inGameTab(rows, tab.id).length;
    const matched = inGameTab(alerts, tab.id, (alert) => alert.row).length;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${tab.label} ${tables}${matched > 0 ? ` · ${matched} ${matched === 1 ? 'aviso' : 'avisos'}` : ''}`;
    button.classList.toggle('active', tab.id === liveGame);
    button.addEventListener('click', () => {
      liveGame = tab.id;
      localStorage.setItem(LIVE_GAME_KEY, tab.id);
      refreshLive();
    });
    return button;
  }));
}

async function refreshImages(rows) {
  const keys = new Set(rows.map(tableKey));
  for (const key of images.keys()) if (!keys.has(key)) images.delete(key);
  const needsAll = rows.some((row) => !images.has(tableKey(row)));
  const changed = rows.some((row) => imagesSince === null || row.images_at > imagesSince);
  if (!needsAll && !changed) return;
  const fresh = await loadLiveImages(needsAll ? null : imagesSince);
  for (const image of fresh) {
    images.set(tableKey(image), image);
    if (imagesSince === null || image.images_at > imagesSince) imagesSince = image.images_at;
  }
  for (const row of rows) if (!images.has(tableKey(row))) images.set(tableKey(row), {});
}

async function refreshLive() {
  try {
    const rows = await loadLiveTables();
    ensureReduced();
    await refreshImages(rows);
    if (simulationStart !== null) {
      const hands = Math.floor((Date.now() - simulationStart) / SIMULATION_HAND_MS);
      if (hands > SIMULATION_HANDS) simulationStart = null;
      else rows.unshift(simulatedRow(hands, new Date(), { double: simulationDouble, short: simulationShort, partial: simulationPartial }));
    }
    // Só redesenha quando algo mudou: redesenhar a cada segundo atrapalha os cliques.
    const signature = JSON.stringify([
      rows.map((row) => [{ ...row, server_now: null, updated_at: null }, isStale(row)]),
      imagesSince,
      liveMin.value,
      liveGame,
    ]);
    if (signature !== drawnSignature) {
      drawnAlerts = renderLive($('alerts'), $('tables'), rows, images, { minDigits: Number(liveMin.value), game: liveGame, reduced: reducedLookup });
      drawGameTabs(rows, drawnAlerts);
      drawnSignature = signature;
    }
    const alerts = drawnAlerts;
    hasLiveAlerts = alerts.length > 0;
    const fresh = newAlertKeys(alerts, seenAlerts);
    const sounds = !firstLoad && $('sound').checked;
    if (fresh.length > 0 && !firstLoad) beep();
    logAlerts($('alert-log'), alerts.filter((alert) => fresh.includes(alert.key)), sounds);
    seenAlerts = new Set(alerts.map((alert) => alert.key));
    firstLoad = false;
    document.title = alerts.length > 0 ? `(${alerts.length}) ${BASE_TITLE}` : BASE_TITLE;
    $('alert-count').textContent = alerts.length > 0 ? String(alerts.length) : '';
    liveStatus.textContent = `${rows.length} mesas · atualizado às ${new Date().toLocaleTimeString('pt-BR')}`;
    liveStatus.classList.remove('problem');
  } catch (error) {
    if (error instanceof ForbiddenError) {
      stopPolling();
      liveStatus.textContent = 'Esta conta não tem acesso: só moderadores e administradores.';
    } else {
      liveStatus.textContent = `Sem conexão com o banco: ${error instanceof Error ? error.message : String(error)}`;
    }
    liveStatus.classList.add('problem');
  }
}

function stopPolling() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  pollRun += 1;
}

/** Uma leitura e a marcação da próxima: 1 s com sala batendo, 5 s sem. */
async function pollLoop(run) {
  const startedAt = Date.now();
  await refreshLive();
  if (run !== pollRun) return;
  // O intervalo conta do começo da leitura, para o tempo da consulta não somar.
  const interval = hasLiveAlerts ? LIVE_POLL_MATCH_MS : LIVE_POLL_MS;
  timer = setTimeout(() => pollLoop(run), Math.max(0, interval - (Date.now() - startedAt)));
}

function startPolling() {
  stopPolling();
  firstLoad = true;
  drawnSignature = null;
  const run = pollRun;
  timer = setTimeout(() => pollLoop(run), 0);
}

function drawSequences() {
  renderSequences($('seq-tabs'), $('sequences'), $('seq-count'), carriedOnly(sequences, $('seq-carried').checked), $('seq-search').value);
}

/** O cadastro do app muda pouco e é grande: busca uma vez por sessão da página. */
let registeredCache = null;

/** Busca as sequências (plugin e, uma vez, o cadastro do app) e atualiza a faixa de totais. */
async function loadAllSequences() {
  const observed = await loadSequences();
  sequences = [...observed, ...(registeredCache ?? [])];
  renderTotals({ ...sequenceTotals(sequences), registered: registeredCache === null ? null : registeredCache.length });
  if (registeredCache !== null) return;
  registeredCache = fromRegistered(await loadRegistered(BIG_SEQ_TYPE));
  sequences = [...observed, ...registeredCache];
  renderTotals(sequenceTotals(sequences));
}

async function openSequences() {
  const count = $('seq-count');
  count.textContent = 'Carregando…';
  try {
    await loadAllSequences();
    resetSequencePaging();
    drawSequences();
  } catch (error) {
    count.textContent = error instanceof ForbiddenError
      ? 'Esta conta não tem acesso: só moderadores e administradores.'
      : `Não carregou: ${error instanceof Error ? error.message : String(error)}`;
  }
}

let historyRows = [];
/**
 * Sequências do cadastro que tiveram o início reduzido, para o selo "reduzida".
 * Guardada aqui porque muda pouco: busca uma vez por sessão da página.
 */
let reducedLookup = null;
let reducedLoading = false;

async function ensureReduced() {
  if (reducedLookup !== null || reducedLoading) return;
  reducedLoading = true;
  try {
    reducedLookup = reducedIndex(await loadReduced());
  } catch {
    // Sem a lista a página segue igual, só sem o selo.
    reducedLookup = new Map();
  }
  reducedLoading = false;
  drawnSignature = null;
  if (historyRows.length > 0) drawHistory();
}

function drawHistory() {
  const minDigits = Number.parseInt($('history-min').value, 10);
  renderHistory($('history'), filterHistory(historyRows, {
    minDigits: Number.isNaN(minDigits) ? 0 : minDigits,
    pattern: $('history-pattern').value,
  }), { onExclude: excludeFromHistory, reduced: reducedLookup });
}

/** Exclui do cadastro a sequência do caso e recarrega o Histórico sem ela. */
async function excludeFromHistory(item) {
  const removed = await excludeSequence(item);
  await openHistory();
  $('history-status').textContent = removed > 0
    ? 'Sequência excluída do cadastro.'
    : 'Essa sequência já não estava no cadastro.';
}

async function openHistory() {
  const status = $('history-status');
  status.textContent = 'Carregando…';
  try {
    historyRows = await loadMatchHistory();
    ensureReduced();
    const select = $('history-pattern');
    const chosen = select.value;
    select.replaceChildren(new Option('Todos os padrões', ''), ...historyPatterns(historyRows).map((name) => new Option(name, name)));
    select.value = [...select.options].some((option) => option.value === chosen) ? chosen : '';
    drawHistory();
    status.textContent = `Atualizado às ${new Date().toLocaleTimeString('pt-BR')}`;
  } catch (error) {
    status.textContent = error instanceof ForbiddenError
      ? 'Esta conta não tem acesso: só moderadores e administradores.'
      : `Não carregou: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function showTab(name) {
  for (const button of document.querySelectorAll('[data-tab]')) button.classList.toggle('active', button.dataset.tab === name);
  for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== name;
  if (name === 'sequences') openSequences();
  if (name === 'history') openHistory();
}

function showSession(email) {
  loginView.hidden = email !== null;
  appView.hidden = email === null;
  $('who').textContent = email ?? '';
  if (email === null) {
    stopPolling();
    images.clear();
    imagesSince = null;
    return;
  }
  showTab('live');
  startPolling();
  renderTotals(null);
  // O total do Ao vivo vem da mesma lista de Sequências; se falhar, a aba Sequências mostra o erro.
  loadAllSequences().catch(() => {});
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  loginError.textContent = '';
  const button = $('login-button');
  button.disabled = true;
  try {
    await signIn($('email').value.trim(), $('password').value);
    $('password').value = '';
  } catch (error) {
    loginError.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    button.disabled = false;
  }
});

$('logout').addEventListener('click', () => { signOut().catch(() => {}); });
for (const button of document.querySelectorAll('[data-tab]')) button.addEventListener('click', () => showTab(button.dataset.tab));

$('history-min').addEventListener('change', drawHistory);
$('history-pattern').addEventListener('change', drawHistory);

$('seq-carried').addEventListener('change', () => { resetSequencePaging(); drawSequences(); });

let searchTimer = null;
$('seq-search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { resetSequencePaging(); drawSequences(); }, SEARCH_DEBOUNCE_MS);
});

let shownEmail;
function onEmail(email) {
  if (email === shownEmail) return;
  shownEmail = email;
  showSession(email);
}
onSessionChange(onEmail);
currentEmail().then(onEmail);
