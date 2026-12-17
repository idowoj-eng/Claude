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
export function predictPath(start: Body, v: Vec, dots = 14, bumpers: Body[] = []): Vec[] {
  let b: Body = { ...start, vx: v.x, vy: v.y };
  const out: Vec[] = [];
  let afterBounce = -1;
  for (let i = 1; i <= 90 && out.length < dots; i++) {
    const r = step(b, 1 / 60);
    b = r.body;
    let hitBumper = false;
    for (const k of bumpers) {
      const c = bumperCollide(b, k);
      if (c) { b = c; hitBumper = true; }
    }
    if ((r.bounced || hitBumper) && afterBounce < 0) afterBounce = 0;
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
export function damage(power: number, speed: number, bounced: boolean, mult = 1): number {
  if (speed < 120) return 0;
  const raw = (1 + (speed / MAX_SPEED) * 2.5) * power * (bounced ? 1.5 : 1) * mult;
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

// ---------- Battle 2.0: bumpers, weak spot, bubbles, super moves, monster stats ----------

export const BUMPER_R = 34;
/** A bumper kicks the monster back a little faster than it came. */
export const BUMPER_BOOST = 1.15;

/**
 * A body hitting a fixed round bumper: it is pushed out and its velocity is mirrored
 * along the line between them, sped up by `boost` (but never past MAX_SPEED). Null if they don't touch.
 */
export function bumperCollide(a: Body, k: Body, boost = BUMPER_BOOST): Body | null {
  const dx = a.x - k.x, dy = a.y - k.y;
  const d = len(dx, dy);
  if (d >= a.r + k.r || d === 0) return null;
  const nx = dx / d, ny = dy / d;
  const rel = a.vx * nx + a.vy * ny;
  let vx = a.vx, vy = a.vy;
  if (rel < 0) {
    vx = (a.vx - 2 * rel * nx) * boost;
    vy = (a.vy - 2 * rel * ny) * boost;
    const sp = len(vx, vy);
    if (sp > MAX_SPEED) { vx *= MAX_SPEED / sp; vy *= MAX_SPEED / sp; }
  }
  return { ...a, x: k.x + nx * (a.r + k.r), y: k.y + ny * (a.r + k.r), vx, vy };
}

/** Do two circles touch? (Used for the answer bubbles.) */
export const touching = (a: Body, b: Body) => len(a.x - b.x, a.y - b.y) < a.r + b.r;

/**
 * Bumper layout for one battle: `n` bumpers in the middle of the arena, away from his
 * monster's home, from the walls and from each other. `rand` returns 0..1.
 */
export function layoutBumpers(n: number, rand: () => number): Body[] {
  const out: Body[] = [];
  for (let tries = 0; out.length < n && tries < 400; tries++) {
    const b: Body = { x: 380 + rand() * 330, y: 80 + rand() * 280, vx: 0, vy: 0, r: BUMPER_R };
    if (len(b.x - PLAYER_HOME.x, b.y - PLAYER_HOME.y) < 200) continue;
    if (out.some((o) => len(o.x - b.x, o.y - b.y) < BUMPER_R * 4)) continue;
    out.push(b);
  }
  return out;
}

/**
 * The weak spot: is the hit point (where his monster touched the enemy) within 45° of the
 * spot's angle around the enemy? Angles in radians, 0 = pointing right.
 */
export function isCritical(enemy: Vec, hit: Vec, weakAngle: number): boolean {
  const a = Math.atan2(hit.y - enemy.y, hit.x - enemy.x);
  let d = Math.abs(a - weakAngle) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d <= Math.PI / 4;
}
export const CRIT_MULT = 1.5;

/** A new weak-spot angle, mostly on the side facing his monster (right), sometimes reachable only by a bank shot. */
export const randomWeakAngle = (rand: () => number) => (rand() * 2 - 1) * (Math.PI * 0.75);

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

/** Power of a shot before he has popped the right answer bubble. */
export const BUBBLE_POWER = 0.7;
/** Aiming at a bubble takes longer than typing, so "fast" gets more time. */
export const BUBBLE_TIME_FACTOR = 1.6;
