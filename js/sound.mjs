// Som do aviso: três toques à escolha (bipe, sirene de polícia, ambulância) e
// a duração (5 ou 10 segundos). Tudo gerado na hora, sem arquivo de áudio.

const VOLUME = 0.6;
const FADE_SECONDS = 0.03;

/** Bipe: três notas subindo, repetidas. */
const BEEP_NOTES_HZ = [880, 1175, 1568];
const BEEP_NOTE_SECONDS = 0.28;
const BEEP_GAP_SECONDS = 0.08;
const BEEP_TRIO_SECONDS = BEEP_NOTES_HZ.length * (BEEP_NOTE_SECONDS + BEEP_GAP_SECONDS) + BEEP_GAP_SECONDS;

/** Sirene de polícia: o tom sobe e desce sem parar. */
const POLICE_LOW_HZ = 650;
const POLICE_HIGH_HZ = 1450;
const POLICE_SWEEP_SECONDS = 0.55;

/** Ambulância: dois tons alternados, agudo e grave. */
const AMBULANCE_HIGH_HZ = 960;
const AMBULANCE_LOW_HZ = 720;
const AMBULANCE_TONE_SECONDS = 0.5;

export const SOUND_KINDS = [
  { id: 'beep', label: 'Bipe' },
  { id: 'police', label: 'Sirene de polícia' },
  { id: 'ambulance', label: 'Ambulância' },
];
export const SOUND_SECONDS = [5, 10];
export const DEFAULT_SOUND = { kind: 'beep', seconds: 5 };

/**
 * Notas de cada toque: quando começa, quanto dura e o tom no começo e no fim
 * (iguais numa nota parada; diferentes quando o tom desliza).
 * @returns {{ at: number, seconds: number, from: number, to: number }[]}
 */
export function soundNotes(kind, seconds) {
  if (kind === 'police') {
    const sweeps = Math.round(seconds / POLICE_SWEEP_SECONDS);
    return Array.from({ length: sweeps }, (_, index) => ({
      at: index * POLICE_SWEEP_SECONDS,
      seconds: POLICE_SWEEP_SECONDS,
      from: index % 2 === 0 ? POLICE_LOW_HZ : POLICE_HIGH_HZ,
      to: index % 2 === 0 ? POLICE_HIGH_HZ : POLICE_LOW_HZ,
    }));
  }
  if (kind === 'ambulance') {
    const tones = Math.round(seconds / AMBULANCE_TONE_SECONDS);
    return Array.from({ length: tones }, (_, index) => {
      const hz = index % 2 === 0 ? AMBULANCE_HIGH_HZ : AMBULANCE_LOW_HZ;
      return { at: index * AMBULANCE_TONE_SECONDS, seconds: AMBULANCE_TONE_SECONDS, from: hz, to: hz };
    });
  }
  const repeats = Math.round(seconds / BEEP_TRIO_SECONDS);
  return Array.from({ length: repeats }, (_, repeat) => BEEP_NOTES_HZ.map((hz, index) => ({
    at: repeat * BEEP_TRIO_SECONDS + index * (BEEP_NOTE_SECONDS + BEEP_GAP_SECONDS),
    seconds: BEEP_NOTE_SECONDS,
    from: hz,
    to: hz,
  }))).flat();
}

let audio = null;
/** Notas do toque em andamento, para um novo aviso não tocar por cima. */
let playing = [];

function context() {
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

/**
 * O navegador (no celular principalmente) só deixa a página tocar som depois
 * de um toque ou clique. No primeiro, o som fica liberado para os avisos.
 */
export function unlockSound() {
  try { context(); } catch { /* sem som, o aviso continua na tela */ }
}

/** Toca o aviso; um toque em andamento é interrompido. */
export function playAlert({ kind, seconds }) {
  try {
    const ctx = context();
    playing.forEach((oscillator) => { try { oscillator.stop(); } catch { /* já parou */ } });
    const now = ctx.currentTime;
    playing = soundNotes(kind, seconds).map((note) => {
      const start = now + note.at;
      const end = start + note.seconds;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(note.from, start);
      if (note.to !== note.from) oscillator.frequency.linearRampToValueAtTime(note.to, end);
      gain.gain.setValueAtTime(VOLUME, start);
      gain.gain.setValueAtTime(VOLUME, end - FADE_SECONDS);
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(end);
      return oscillator;
    });
  } catch { /* sem som, o aviso continua na tela */ }
}
