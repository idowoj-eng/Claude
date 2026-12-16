import { fastLimit } from '../engine/adaptive';

/** Arena size in logical units; the screen scales it to fit. */
export const ARENA = { w: 1000, h: 440 };
export const PLAYER_HOME = { x: 860, y: 300 };
export const PLAYER_R = 52;
export const ENEMY_R = 62;
export const BOSS_R = 78;
/** Friction: speed shrinks by e^(-FRICTION·t). */
export const FRICTION = 1.1;
export const MAX_SPEED = 2000;
/** Longest slingshot pull that still adds power. */
export const MAX_DRAG = 190;
/** Below this speed a flying monster stops and goes home. */
export const STOP_SPEED = 70;

export interface Vec { x: number; y: number }
export interface Body { x: number; y: number; vx: number; vy: number; r: number }

const len = (x: number, y: number) => Math.hypot(x, y);
export const speedOf = (b: Body) => len(b.vx, b.vy);

/**
 * Move a body for `dt` seconds: friction, then bounce off the arena walls.
 * `friction` 0 means no slowing down (used for the floating enemy).
 */
export function step(b: Body, dt: number, friction = FRICTION, box = { x0: 0, y0: 0, x1: ARENA.w, y1: ARENA.h }): { body: Body; bounced: boolean } {
  const f = Math.exp(-friction * dt);
  let { x, y, vx, vy } = b;
  vx *= f; vy *= f;
  x += vx * dt; y += vy * dt;
  let bounced = false;
  if (x - b.r < box.x0) { x = box.x0 + b.r; vx = Math.abs(vx); bounced = true; }
  if (x + b.r > box.x1) { x = box.x1 - b.r; vx = -Math.abs(vx); bounced = true; }
  if (y - b.r < box.y0) { y = box.y0 + b.r; vy = Math.abs(vy); bounced = true; }
  if (y + b.r > box.y1) { y = box.y1 - b.r; vy = -Math.abs(vy); bounced = true; }
  return { body: { ...b, x, y, vx, vy }, bounced };
}

/**
 * A moving body `a` hitting a heavy body `b` (the enemy). Returns null if they don't touch;
 * otherwise `a` bounces off, both are pushed apart, `b` is knocked back, and `speed` is
 * the impact speed along the line between them.
 */
export function collide(a: Body, b: Body): { a: Body; b: Body; speed: number } | null {
  const dx = a.x - b.x, dy = a.y - b.y;
  const d = len(dx, dy);
  if (d >= a.r + b.r || d === 0) return null;
  const nx = dx / d, ny = dy / d;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; // negative when approaching
  const speed = Math.max(0, -rel);
  const overlap = a.r + b.r - d;
  const na: Body = { ...a, x: a.x + nx * overlap, y: a.y + ny * overlap };
  if (rel < 0) {
    na.vx = a.vx - 1.7 * rel * nx; // bounce with a little energy loss
    na.vy = a.vy - 1.7 * rel * ny;
  }
  const nb: Body = { ...b, vx: b.vx - nx * speed * 0.35, vy: b.vy - ny * speed * 0.35 };
  return { a: na, b: nb, speed };
}

/**
 * Slingshot: the monster was pulled by `drag` (from home to finger). It flies the opposite way.
 * Longer pull = faster, up to MAX_DRAG. `power` (about 0.3–1.5, from the answer) scales the top speed.
 */
export function launchVelocity(drag: Vec, power: number): Vec {
  const l = len(drag.x, drag.y);
  if (l < 1) return { x: 0, y: 0 };
  const pull = Math.min(l, MAX_DRAG) / MAX_DRAG;
  const speed = Math.min(MAX_SPEED, pull * (700 + 900 * power));
  return { x: (-drag.x / l) * speed, y: (-drag.y / l) * speed };
}

/** Limit a pull to MAX_DRAG (where the monster is drawn while aiming). */
export function clampDrag(drag: Vec): Vec {
  const l = len(drag.x, drag.y);
  if (l <= MAX_DRAG) return drag;
  return { x: (drag.x / l) * MAX_DRAG, y: (drag.y / l) * MAX_DRAG };
}

/** Dotted aim line: where the monster will go, until shortly after its first wall bounce. */
export function predictPath(start: Body, v: Vec, dots = 14): Vec[] {
  let b: Body = { ...start, vx: v.x, vy: v.y };
  const out: Vec[] = [];
  let afterBounce = -1;
  for (let i = 1; i <= 90 && out.length < dots; i++) {
    const r = step(b, 1 / 60);
    b = r.body;
    if (r.bounced && afterBounce < 0) afterBounce = 0;
    if (afterBounce >= 0) afterBounce++;
    if (i % 4 === 0) out.push({ x: b.x, y: b.y });
    if (afterBounce > 18 || speedOf(b) < STOP_SPEED) break;
  }
  return out;
}

/**
 * Damage of a hit: 1 to about 6. Faster hits and stronger answers do more;
 * a hit after a wall bounce is a 1.5× trick shot.
 */
export function damage(power: number, speed: number, bounced: boolean): number {
  if (speed < 120) return 0;
  const raw = (1 + (speed / MAX_SPEED) * 2.5) * power * (bounced ? 1.5 : 1);
  return Math.max(1, Math.round(raw));
}

/** Answer power: right = 1, fast = 1.3, plus streak bonus; capped at 1.5. A revealed answer gives a weak 0.3. */
export function answerPower(correct: boolean, fast: boolean, streak: number): number {
  if (!correct) return 0.3;
  return Math.min(1.5, (fast ? 1.3 : 1) + Math.max(0, streak - 1) * 0.05);
}

/**
 * Seconds the enemy needs to charge an attack, so a child answering at a normal pace
 * (plus a few seconds to aim) can always hit it first. Bosses are 20% faster.
 */
export function enemyChargeSeconds(skillId: string, level: number, boss = false): number {
  const base = Math.min(40, Math.max(8, fastLimit(skillId, level) * 2.5 + 4));
  return base * (boss ? 0.8 : 1);
}

export const ENEMY_HP = 15;
export const BOSS_HP = 22;
export const HEARTS = 3;
