import { audioCtx } from './sound';
import type { ThemeId } from '../worlds/worlds';

/*
 * Background music made on the fly with the Web Audio API: a tiny step sequencer
 * (bass, chord stabs, a little lead arpeggio and drums). No music files to download.
 * One theme per world plus a boss theme. It gets quieter while the voice reads, and faster in FEVER.
 */

interface Theme {
  bpm: number;
  root: number; // MIDI note of the key
  minor: boolean;
  /** Chord per bar (scale degree 0–6), 4 bars. */
  chords: number[];
  /** 16 steps: scale degree for the bass, or -1 for rest. */
  bass: number[];
  /** 16 steps: index into the chord's notes (0–2, 3 = octave) for the lead, or -1. */
  lead: number[];
  kick: string; // 16 chars, x = hit
  snare: string;
  hat: string;
}

const T = (s: string) => s;
const THEMES: Record<ThemeId, Theme> = {
  forest: { bpm: 112, root: 60, minor: false, chords: [0, 3, 4, 0], bass: [0, -1, 0, -1, 4, -1, 4, -1, 0, -1, 0, -1, 4, -1, 2, -1], lead: [0, -1, 1, 2, -1, 1, 3, -1, 2, -1, 1, -1, 0, -1, 1, -1], kick: T('x---x---x---x---'), snare: T('----x-------x---'), hat: T('--x---x---x---x-') },
  beach: { bpm: 104, root: 62, minor: false, chords: [0, 4, 5, 3], bass: [0, -1, -1, 0, -1, -1, 4, -1, 0, -1, -1, 0, -1, 4, -1, -1], lead: [2, -1, 1, -1, 0, -1, 1, 2, -1, 3, -1, 2, 1, -1, -1, -1], kick: T('x-----x-x-------'), snare: T('----x-------x---'), hat: T('x-x-x-x-x-x-x-x-') },
  ice: { bpm: 96, root: 64, minor: true, chords: [0, 5, 3, 4], bass: [0, -1, -1, -1, 0, -1, -1, -1, 4, -1, -1, -1, 3, -1, -1, -1], lead: [0, 1, 2, 3, 2, 1, 0, -1, 1, 2, 3, -1, 2, -1, 1, -1], kick: T('x-------x-------'), snare: T('--------x-------'), hat: T('--x---x---x---x-') },
  volcano: { bpm: 128, root: 57, minor: true, chords: [0, 0, 5, 4], bass: [0, 0, -1, 0, 0, -1, 0, 0, 5, 5, -1, 5, 4, -1, 4, 4], lead: [0, -1, 2, -1, 3, -1, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1], kick: T('x---x---x---x---'), snare: T('----x-------x--x'), hat: T('xxxxxxxxxxxxxxxx') },
  sky: { bpm: 108, root: 65, minor: false, chords: [0, 5, 3, 4], bass: [0, -1, 4, -1, 0, -1, 4, -1, 5, -1, 2, -1, 4, -1, 1, -1], lead: [3, -1, 2, -1, 1, -1, 2, -1, 3, -1, -1, 2, 1, -1, 0, -1], kick: T('x---x---x---x---'), snare: T('----x-------x---'), hat: T('--x---x---x---xx') },
  space: { bpm: 118, root: 55, minor: true, chords: [0, 6, 5, 6], bass: [0, -1, 0, 0, -1, 0, -1, 0, 6, -1, 6, 6, -1, 5, -1, 5], lead: [0, 2, 3, 2, 0, 2, 3, 2, 1, 2, 3, 2, 1, 2, 3, 2], kick: T('x--x--x-x--x--x-'), snare: T('----x-------x---'), hat: T('-x-x-x-x-x-x-x-x') },
  boss: { bpm: 140, root: 52, minor: true, chords: [0, 0, 1, 0], bass: [0, 0, 0, -1, 0, 0, 1, -1, 0, 0, 0, -1, 6, -1, 5, -1], lead: [0, -1, 0, 3, -1, 2, -1, 1, 0, -1, 0, 3, -1, 2, 1, -1], kick: T('x-x-x-x-x-x-x-x-'), snare: T('----x-------x---'), hat: T('xxxxxxxxxxxxxxxx') },
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

let enabled = true;
let theme: Theme | null = null;
let timer: number | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let stepNo = 0;
let nextTime = 0;
let fever = false;
let ducked = false;
const VOLUME = 0.07;

function note(t: Theme, degree: number, octave = 0) {
  const scale = t.minor ? MINOR : MAJOR;
  const d = ((degree % 7) + 7) % 7;
  return t.root + scale[d] + 12 * (octave + Math.floor(degree / 7));
}

function osc(ctx: AudioContext, f: number, at: number, dur: number, type: OscillatorType, vol: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.02);
}

function drum(ctx: AudioContext, at: number, kind: 'kick' | 'snare' | 'hat') {
  if (kind === 'kick') {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(140, at);
    o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
    g.gain.setValueAtTime(0.9, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    o.connect(g).connect(master!);
    o.start(at); o.stop(at + 0.2);
    return;
  }
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7000 : 1800;
  const g = ctx.createGain();
  const dur = kind === 'hat' ? 0.05 : 0.15;
  g.gain.setValueAtTime(kind === 'hat' ? 0.25 : 0.5, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(at); src.stop(at + dur + 0.02);
}

function scheduleStep(ctx: AudioContext, t: Theme, s: number, at: number, stepDur: number) {
  const i = s % 16;
  const bar = Math.floor(s / 16) % t.chords.length;
  const chord = t.chords[bar];
  if (t.bass[i] >= 0) osc(ctx, freq(note(t, chord + t.bass[i], -2)), at, stepDur * 1.8, 'triangle', 0.5);
  if (i % 8 === 0) [0, 2, 4].forEach((k) => osc(ctx, freq(note(t, chord + k, 0)), at, stepDur * 3, 'sine', 0.12));
  if (t.lead[i] >= 0) {
    const k = [0, 2, 4, 7][t.lead[i]];
    osc(ctx, freq(note(t, chord + k, 1)), at, stepDur * 0.9, 'square', 0.07);
  }
  if (t.kick[i] === 'x') drum(ctx, at, 'kick');
  if (t.snare[i] === 'x') drum(ctx, at, 'snare');
  if (t.hat[i] === 'x' || (fever && i % 2 === 1)) drum(ctx, at, 'hat');
}

function tick() {
  const ctx = audioCtx();
  if (!ctx || !theme || !master) return;
  const bpm = theme.bpm * (fever ? 1.15 : 1);
  const stepDur = 60 / bpm / 4;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.15) {
    scheduleStep(ctx, theme, stepNo, nextTime, stepDur);
    stepNo++;
    nextTime += stepDur;
  }
}

function applyVolume() {
  const ctx = audioCtx();
  if (!ctx || !master) return;
  const v = enabled ? VOLUME * (ducked ? 0.35 : 1) : 0;
  master.gain.setTargetAtTime(v, ctx.currentTime, 0.08);
}

/** Start a world's theme (or switch to another one). */
export function playMusic(id: ThemeId) {
  const ctx = audioCtx();
  if (!ctx) return;
  if (!master) { master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); }
  const next = THEMES[id];
  if (theme === next && timer !== null) return;
  theme = next;
  stepNo = 0;
  nextTime = ctx.currentTime + 0.1;
  if (timer === null) timer = window.setInterval(tick, 40);
  applyVolume();
}

export function stopMusic() {
  if (timer !== null) { clearInterval(timer); timer = null; }
  theme = null;
  fever = false;
  applyVolume();
}

export function setMusicEnabled(on: boolean) { enabled = on; applyVolume(); }
export const musicEnabled = () => enabled;
export function setFeverMusic(on: boolean) { fever = on; }
/** Quieter while the voice is reading. */
export function duckMusic(on: boolean) { ducked = on; applyVolume(); }
