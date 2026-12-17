import { describe, expect, it } from 'vitest';
import {
  DASH_SPEED, FEVER_AT, FEVER_MULT, FLOOR_R, MAX_SPEED, PLAYER_R, SUPER_ICON, TIMING,
  answerPower, collide, comboMult, damage, dashVelocity, enemyChargeSeconds, monsterStats, project,
  ringScale, speedOf, starsFor, steer, step, superForShape, timingGrade, type Body,
} from './physics';
import { SKILLS } from '../curriculum/skills';
import { SPECIES } from '../monsters/species';
import { WORLDS, worldForGrade, worldForSkill } from '../worlds/worlds';

const body = (x: number, y: number, vx = 0, vy = 0, r = 50): Body => ({ x, y, vx, vy, r });

describe('spin arena physics', () => {
  it('keeps tops on the round floor, bouncing off the rim', () => {
    let b = body(0, 0, 1800, -1200);
    let bounces = 0;
    for (let i = 0; i < 600; i++) {
      const r = step(b, 1 / 60);
      b = r.body;
      if (r.bounced) bounces++;
      expect(Math.hypot(b.x, b.y)).toBeLessThanOrEqual(FLOOR_R - b.r + 1e-6);
    }
    expect(bounces).toBeGreaterThan(0);
    expect(speedOf(b)).toBeLessThan(100);
  });

  it('lets the knocked-out enemy fly off the floor', () => {
    let b = body(300, 0, 1500, 0);
    for (let i = 0; i < 60; i++) b = step(b, 1 / 60, 0.2, true).body;
    expect(Math.hypot(b.x, b.y)).toBeGreaterThan(FLOOR_R);
  });

  it('steers an idle top towards its spot', () => {
    let b = body(0, 0);
    for (let i = 0; i < 240; i++) b = step(steer(b, { x: 200, y: 0 }, 1 / 60), 1 / 60, 2.6).body;
    expect(Math.hypot(b.x - 200, b.y)).toBeLessThan(30);
  });

  it('dashes go straight at the target, never past the top speed', () => {
    const v = dashVelocity({ x: 0, y: 0 }, { x: 300, y: 400 });
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(DASH_SPEED);
    expect(v.x / v.y).toBeCloseTo(300 / 400);
    const fast = dashVelocity({ x: 0, y: 0 }, { x: 1, y: 0 }, 99999);
    expect(Math.hypot(fast.x, fast.y)).toBeLessThanOrEqual(MAX_SPEED);
  });

  it('detects crashes and knocks the enemy away', () => {
    const me = body(0, 0, 1000, 0, PLAYER_R);
    const them = body(100, 0, 0, 0, 60);
    const c = collide(me, them)!;
    expect(c.speed).toBeCloseTo(1000);
    expect(c.b.vx).toBeGreaterThan(0);
    expect(c.a.vx).toBeLessThan(1000);
    expect(collide(body(0, 0), body(500, 0))).toBeNull();
  });

  it('projects the floor tilted: the front looks lower and a little bigger', () => {
    const back = project({ x: 0, y: -FLOOR_R }), front = project({ x: 0, y: FLOOR_R });
    expect(front.y).toBeGreaterThan(back.y);
    expect(front.depth).toBeGreaterThan(back.depth);
  });
});

describe('timing tap', () => {
  it('has a green window in the middle of the ring', () => {
    expect(timingGrade(0.1)).toBe('good');
    expect(timingGrade((TIMING.perfectFrom + TIMING.perfectTo) / 2)).toBe('perfect');
    expect(timingGrade(0.99)).toBe('good');
    // The ring is lined up with the enemy (about 1.1–1.8× its size) in the green window.
    expect(ringScale(TIMING.perfectFrom)).toBeLessThan(1.9);
    expect(ringScale(TIMING.perfectTo)).toBeGreaterThan(1);
    expect(ringScale(0)).toBeGreaterThan(ringScale(1));
  });
});

describe('scoring', () => {
  it('damage grows with power and multipliers, always at least 1', () => {
    expect(damage(0.3)).toBeGreaterThanOrEqual(1);
    expect(damage(1.5, 2)).toBeGreaterThan(damage(1));
  });

  it('answer power rewards fast answers and streaks, capped', () => {
    expect(answerPower(false, false, 0)).toBe(0.3);
    expect(answerPower(true, false, 1)).toBe(1);
    expect(answerPower(true, true, 1)).toBeCloseTo(1.3);
    expect(answerPower(true, true, 50)).toBe(1.5);
  });

  it('combo builds up and FEVER multiplies it', () => {
    expect(comboMult(0)).toBe(1);
    expect(comboMult(1)).toBe(1);
    expect(comboMult(3)).toBeCloseTo(1.2);
    expect(comboMult(FEVER_AT)).toBeCloseTo(1.4 * FEVER_MULT);
    expect(comboMult(20)).toBeCloseTo(1.4 * FEVER_MULT);
  });

  it('stars: 1 for a win, 2 with no hearts lost, 3 with a Perfect too', () => {
    expect(starsFor(1, 5)).toBe(1);
    expect(starsFor(0, 0)).toBe(2);
    expect(starsFor(0, 1)).toBe(3);
  });

  it('enemy charge times stay in a fair range for every skill', () => {
    for (const s of SKILLS) for (let l = 1; l <= s.maxLevel; l++) {
      const t = enemyChargeSeconds(s.id, l);
      expect(t).toBeGreaterThanOrEqual(8);
      expect(t).toBeLessThanOrEqual(40);
      expect(enemyChargeSeconds(s.id, l, true, true)).toBeLessThan(enemyChargeSeconds(s.id, l, true));
    }
  });

  it('every species has a super move', () => {
    for (const sp of SPECIES) expect(SUPER_ICON[superForShape(sp.shape)]).toBeTruthy();
  });

  it('monster levels add real power', () => {
    const l1 = monsterStats(1), l4 = monsterStats(4), l8 = monsterStats(8), l10 = monsterStats(10);
    expect(l1).toMatchObject({ dmgMult: 1, hearts: 3 });
    expect(l4.hearts).toBe(4);
    expect(l8.hearts).toBe(5);
    expect(l10.dmgMult).toBeCloseTo(1.72);
    expect(l10.dmgMult / l10.enemyHpMult).toBeGreaterThan(1.15);
  });
});

describe('worlds', () => {
  it('one world per grade, every skill has one, in grade order', () => {
    expect(WORLDS.map((w) => w.grade)).toEqual([1, 2, 3, 4, 5, 6]);
    for (const s of SKILLS) expect(worldForSkill(s.id).grade).toBe(s.grade);
    expect(worldForGrade(0).grade).toBe(1);
    expect(worldForGrade(9).grade).toBe(6);
    const ids = new Set(SPECIES.map((s) => s.id));
    for (const w of WORLDS) for (const e of w.enemies) expect(ids.has(e)).toBe(true);
  });
});
