/**
 * Sound effects, synthesized on the fly. No audio files. The context is only
 * created after the first click, as browsers require.
 */
let ac = null;
let muted = false;
let music = null;

function ctx() {
  if (muted) return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function tone(freq, dur, { type = 'square', vol = 0.045, at = 0, to = 0 } = {}) {
  const a = ctx();
  if (!a) return;
  const t0 = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

const seq = (notes, step, opts) => notes.forEach((f, i) => f && tone(f, step * 1.4, { ...opts, at: i * step }));

export const sfx = {
  click: () => tone(660, 0.05, { vol: 0.03 }),
  nope: () => tone(160, 0.12, { type: 'sawtooth', vol: 0.03 }),
  tick: () => tone(1200, 0.02, { vol: 0.012 }),
  hire: () => seq([392, 523, 659], 0.07),
  buy: () => seq([988, 1319], 0.06, { vol: 0.04 }),
  mail: () => seq([880, 1175], 0.07, { type: 'triangle', vol: 0.05 }),
  event: () => seq([659, 523, 659], 0.11, { type: 'triangle', vol: 0.06 }),
  accept: () => seq([523, 659, 784, 1047, 1319], 0.08, { vol: 0.05 }),
  funded: () => seq([784, 988, 1175, 1568, 1175, 1568], 0.07, { vol: 0.05 }),
  reject: () => {
    tone(330, 0.5, { type: 'sawtooth', vol: 0.04, to: 110 });
    tone(247, 0.6, { type: 'sawtooth', vol: 0.03, to: 82, at: 0.12 });
  },
  quit: () => seq([392, 330, 262], 0.12, { type: 'triangle', vol: 0.05 }),
  win: () => seq([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.1, { vol: 0.055 }),
  lose: () => seq([392, 370, 349, 330, 294, 262, 196], 0.16, { type: 'sawtooth', vol: 0.04 }),
};

/** A quiet, slightly anxious loop: the sound of a building's ventilation thinking. */
const TUNE = [220, 0, 262, 330, 0, 294, 262, 0, 196, 0, 247, 294, 0, 262, 247, 0];

export function setMusic(on) {
  if (music) {
    clearInterval(music);
    music = null;
  }
  if (!on) return;
  let i = 0;
  music = setInterval(() => {
    if (muted || document.hidden) return;
    const f = TUNE[i % TUNE.length];
    if (f) tone(f, 0.5, { type: 'triangle', vol: 0.022 });
    if (i % 8 === 0) tone(f ? f / 2 : 110, 1.6, { type: 'sine', vol: 0.03 });
    i += 1;
  }, 340);
}

export function setMuted(m) {
  muted = !!m;
}

export const isMuted = () => muted;
