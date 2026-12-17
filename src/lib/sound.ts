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
  charge: () => { tone(330, 0, 0.12, 'triangle', 0.1); tone(495, 0.08, 0.12, 'triangle', 0.1); tone(660, 0.16, 0.2, 'triangle', 0.12); },
  stretch: () => tone(240, 0, 0.08, 'sawtooth', 0.04),
  launch: () => { tone(400, 0, 0.08, 'triangle', 0.1); tone(800, 0.05, 0.15, 'sine', 0.08); },
  bounce: () => tone(520, 0, 0.06, 'square', 0.05),
  stun: () => [880, 660, 880].forEach((f, i) => tone(f, i * 0.07, 0.08, 'square', 0.05)),
  enemyShot: () => { tone(160, 0, 0.25, 'sawtooth', 0.07); tone(110, 0.1, 0.25, 'sawtooth', 0.06); },
  ouch: () => { tone(300, 0, 0.12, 'square', 0.08); tone(180, 0.1, 0.25, 'square', 0.08); },
  block: () => { tone(1200, 0, 0.06, 'square', 0.05); tone(900, 0.05, 0.1, 'triangle', 0.08); },
  pop: () => { tone(880, 0, 0.06, 'sine', 0.14); tone(1320, 0.05, 0.12, 'triangle', 0.12); tone(1760, 0.1, 0.12, 'triangle', 0.08); },
  boing: () => { tone(300, 0, 0.08, 'sine', 0.12); tone(600, 0.04, 0.12, 'sine', 0.1); },
  dodge: () => { tone(700, 0, 0.06, 'sine', 0.06); tone(400, 0.04, 0.1, 'sine', 0.05); },
  superReady: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, i * 0.05, 0.14, 'square', 0.05)),
  superBurst: () => { tone(200, 0, 0.3, 'sawtooth', 0.07); [600, 900, 1200].forEach((f, i) => tone(f, 0.05 + i * 0.05, 0.2, 'triangle', 0.1)); },
  freeze: () => [1568, 1319, 1175, 1047].forEach((f, i) => tone(f, i * 0.05, 0.2, 'sine', 0.08)),
  crit: () => { tone(150, 0, 0.18, 'square', 0.1); tone(90, 0.06, 0.25, 'sawtooth', 0.08); tone(1200, 0.1, 0.15, 'triangle', 0.08); },
  burn: () => tone(140, 0, 0.18, 'sawtooth', 0.06),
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
