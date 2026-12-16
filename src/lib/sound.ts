// Sound effects made with the Web Audio API: no sound files to download.
let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundEnabled = (on: boolean) => { enabled = on; };

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.15) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(vol, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur);
}

const SOUNDS = {
  tap: () => tone(600, 0, 0.05, 'triangle', 0.08),
  correct: () => { tone(660, 0, 0.12, 'triangle'); tone(990, 0.1, 0.18, 'triangle'); },
  wrong: () => tone(220, 0, 0.25, 'sine', 0.12),
  hit: () => { tone(180, 0, 0.12, 'square', 0.08); tone(120, 0.05, 0.15, 'sawtooth', 0.06); },
  combo: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.15, 'triangle')),
  coin: () => { tone(988, 0, 0.08, 'square', 0.06); tone(1319, 0.07, 0.2, 'square', 0.06); },
  merge: () => [392, 523, 659].forEach((f, i) => tone(f, i * 0.05, 0.2, 'sine')),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.2, 'triangle')),
  hatch: () => [300, 400, 500, 700, 900].forEach((f, i) => tone(f, i * 0.08, 0.18, 'sine')),
};

export function play(name: keyof typeof SOUNDS) {
  if (!enabled) return;
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    SOUNDS[name]();
  } catch {
    /* audio not available */
  }
}
