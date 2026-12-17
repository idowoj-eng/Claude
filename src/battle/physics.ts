import { fastLimit } from '../engine/adaptive';

/*
 * The spin arena. Bodies move on a round floor (radius FLOOR_R, centre 0,0, in "floor units").
 * The screen shows the floor tilted: x stays, y is squashed by TILT, so it looks 2.5D.
 */
export const VIEW = { w: 1000, h: 520 };
export const FLOOR_R = 400;
export const TILT = 0.42;
export const FLOOR_CENTER = { x: 500, y: 300 };
export const PLAYER_R = 58;
export const ENEMY_R = 64;
export const BOSS_R = 82;
export const MAX_SPEED = 2200;
export const DASH_SPEED = 1500;
export const ENEMY_DASH_SPEED = 900;

export interface Vec { x: number; y: number }
export interface Body { x: number; y: number; vx: number; vy: number; r: number }

const len = (x: number, y: number) => Math.hypot(x, y);
export const speedOf = (b: Body) => len(b.vx, b.vy);

/** Floor point → screen point, plus a depth scale (things nearer the front look a little bigger). */
export function project(p: Vec): { x: number; y: number; depth: number } {
  return { x: FLOOR_CENTER.x + p.x, y: FLOOR_CENTER.y + p.y * TILT, depth: 1 + (p.y / FLOOR_R) * 0.14 };
}

/**
 * Move a body for `dt` seconds with friction, and keep it inside the round floor (it bounces off the rim).
 * With `free`, it may leave the floor (the knockout flight).
 */
export function step(b: Body, dt: number, friction = 1.6, free = false): { body: Body; bounced: boolean } {
  const f = Math.exp(-friction * dt);
  let vx = b.vx * f, vy = b.vy * f;
  let x = b.x + vx * dt, y = b.y + vy * dt;
  let bounced = false;
  const d = len(x, y), max = FLOOR_R - b.r;
  if (!free && d > max) {
    const nx = x / d, ny = y / d;
    x = nx * max; y = ny * max;
    const out = vx * nx + vy * ny;
    if (out > 0) { vx -= 1.8 * out * nx; vy -= 1.8 * out * ny; bounced = true; }
  }
  return { body: { ...b, x, y, vx, vy }, bounced };
}

/** Gently steer a body towards a moving target point (the idle circling). */
export function steer(b: Body, target: Vec, dt: number, strength = 3): Body {
  return { ...b, vx: b.vx + (target.x - b.x) * strength * dt, vy: b.vy + (target.y - b.y) * strength * dt };
}

/**
 * A moving body `a` crashing into body `b`. Null if they don't touch; otherwise `a` bounces back,
 * `b` is knocked away, and `speed` is the impact speed.
 */
export function collide(a: Body, b: Body): { a: Body; b: Body; speed: number } | null {
  const dx = a.x - b.x, dy = a.y - b.y;
  const d = len(dx, dy);
  if (d >= a.r + b.r || d === 0) return null;
  const nx = dx / d, ny = dy / d;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  const speed = Math.max(0, -rel);
  const overlap = a.r + b.r - d;
  const na: Body = { ...a, x: a.x + nx * overlap, y: a.y + ny * overlap };
  if (rel < 0) { na.vx = a.vx - 1.6 * rel * nx; na.vy = a.vy - 1.6 * rel * ny; }
  const nb: Body = { ...b, vx: b.vx - nx * speed * 0.6, vy: b.vy - ny * speed * 0.6 };
  return { a: na, b: nb, speed };
}

/** Velocity for a dash from `from` straight at `to`. No aiming: dashes always go at the target. */
export function dashVelocity(from: Vec, to: Vec, speed = DASH_SPEED): Vec {
  const dx = to.x - from.x, dy = to.y - from.y, d = len(dx, dy) || 1;
  const s = Math.min(MAX_SPEED, speed);
  return { x: (dx / d) * s, y: (dy / d) * s };
}

/*
 * The timing tap. After a right answer a ring shrinks around the enemy for TIMING.secs.
 * Tapping while it is in the green window (progress PERFECT_FROM..PERFECT_TO) is a Perfect.
 */
export const TIMING = { secs: 1.3, perfectFrom: 0.55, perfectTo: 0.85 };
export type Grade = 'perfect' | 'good';
export const timingGrade = (progress: number): Grade =>
  progress >= TIMING.perfectFrom && progress <= TIMING.perfectTo ? 'perfect' : 'good';
/** Ring size as a multiple of the enemy's radius: from 2.8× down to 0.9×. Green zone ≈ 1.1–1.6×. */
export const ringScale = (progress: number) => 2.8 - 1.9 * Math.min(1, Math.max(0, progress));
export const PERFECT_MULT = 2;

/** Damage of a crash: about 2–6 for a normal answer. */
export function damage(power: number, mult = 1): number {
  return Math.max(1, Math.round(3 * power * mult));
}

/** Answer power: right = 1, fast = 1.3, plus streak bonus; capped at 1.5. A revealed answer gives a weak 0.3. */
export function answerPower(correct: boolean, fast: boolean, streak: number): number {
  if (!correct) return 0.3;
  return Math.min(1.5, (fast ? 1.3 : 1) + Math.max(0, streak - 1) * 0.05);
}

/** Combo: right answers in a row. Each adds 10% (up to +40%); at FEVER_AT the arena goes into FEVER (×1.5 more). */
export const FEVER_AT = 5;
export const FEVER_MULT = 1.5;
export function comboMult(combo: number): number {
  const base = 1 + 0.1 * Math.min(4, Math.max(0, combo - 1));
  return combo >= FEVER_AT ? base * FEVER_MULT : base;
}

/** Stars for a won battle: 1 for the win, 2 with no hearts lost, 3 if also at least one Perfect. */
export function starsFor(heartsLost: number, perfects: number): 1 | 2 | 3 {
  if (heartsLost > 0) return 1;
  return perfects > 0 ? 3 : 2;
}

/**
 * Seconds the enemy needs to charge an attack, so a child answering at a normal pace
 * (plus the tap) can always hit it first. Bosses are 20% faster, and furious bosses 35% faster.
 */
export function enemyChargeSeconds(skillId: string, level: number, boss = false, furious = false): number {
  const base = Math.min(40, Math.max(8, fastLimit(skillId, level) * 2.5 + 4));
  return base * (furious ? 0.65 : boss ? 0.8 : 1);
}

export const ENEMY_HP = 18;
export const BOSS_HP = 28;

export type SuperKind = 'split' | 'fire' | 'freeze' | 'lightning';
/** Each body shape has its own super move, so every species has one. */
export function superForShape(shape: string): SuperKind {
  switch (shape) {
    case 'round': case 'ghost': return 'split';
    case 'spiky': case 'drop': return 'fire';
    case 'square': return 'freeze';
    default: return 'lightning';
  }
}
export const SUPER_ICON: Record<SuperKind, string> = { split: '👥', fire: '🔥', freeze: '❄️', lightning: '⚡' };

/** Super bar points: per right answer and per hit (before the level bonus). Full = 100. */
export const SUPER_PER_ANSWER = 25;
export const SUPER_PER_HIT = 10;

/** What his monster's level is worth in battle. Hearts go up at the evolution levels (4 and 8). */
export function monsterStats(level: number): { dmgMult: number; hearts: number; superMult: number; enemyHpMult: number } {
  const l = Math.max(1, Math.min(10, level));
  return {
    dmgMult: 1 + 0.08 * (l - 1),
    hearts: l >= 8 ? 5 : l >= 4 ? 4 : 3,
    superMult: 1 + 0.05 * l,
    enemyHpMult: 1 + 0.05 * (l - 1),
  };
}
