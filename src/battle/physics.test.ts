import { describe, expect, it } from 'vitest';
import { ARENA, MAX_DRAG, MAX_SPEED, answerPower, clampDrag, collide, damage, enemyChargeSeconds, launchVelocity, predictPath, speedOf, step, type Body } from './physics';
import { SKILLS } from '../curriculum/skills';

const body = (x: number, y: number, vx = 0, vy = 0, r = 50): Body => ({ x, y, vx, vy, r });

describe('battle physics', () => {
  it('bounces off walls, stays inside the arena and slows down', () => {
    let b = body(500, 200, 1800, -1200);
    let bounces = 0;
    for (let i = 0; i < 600; i++) {
      const r = step(b, 1 / 60);
      b = r.body;
      if (r.bounced) bounces++;
      expect(b.x - b.r).toBeGreaterThanOrEqual(0);
      expect(b.x + b.r).toBeLessThanOrEqual(ARENA.w);
      expect(b.y - b.r).toBeGreaterThanOrEqual(0);
      expect(b.y + b.r).toBeLessThanOrEqual(ARENA.h);
      expect(speedOf(b)).toBeLessThanOrEqual(MAX_SPEED + 200);
    }
    expect(bounces).toBeGreaterThan(0);
    expect(speedOf(b)).toBeLessThan(10);
  });

  it('detects hits and misses, and bounces the attacker back', () => {
    const enemy = body(300, 200, 0, 0, 60);
    expect(collide(body(500, 200, -900, 0), enemy)).toBeNull();
    const hit = collide(body(395, 200, -900, 0), enemy)!;
    expect(hit).not.toBeNull();
    expect(hit.speed).toBeCloseTo(900);
    expect(hit.a.vx).toBeGreaterThan(0); // bounced back to the right
    expect(hit.b.vx).toBeLessThan(0); // enemy knocked to the left
  });

  it('slingshot flies opposite to the pull, and a longer pull or more power is faster but capped', () => {
    const v = launchVelocity({ x: 100, y: 0 }, 1);
    expect(v.x).toBeLessThan(0);
    const short = Math.abs(launchVelocity({ x: 50, y: 0 }, 1).x);
    const long = Math.abs(launchVelocity({ x: 150, y: 0 }, 1).x);
    expect(long).toBeGreaterThan(short);
    expect(Math.abs(launchVelocity({ x: 150, y: 0 }, 1.5).x)).toBeGreaterThan(long);
    const huge = launchVelocity({ x: 5000, y: 0 }, 5);
    expect(Math.hypot(huge.x, huge.y)).toBeLessThanOrEqual(MAX_SPEED);
    expect(Math.hypot(clampDrag({ x: 400, y: 300 }).x, clampDrag({ x: 400, y: 300 }).y)).toBeCloseTo(MAX_DRAG);
  });

  it('the aim line follows the real flight', () => {
    const start = body(860, 300, 0, 0, 52);
    const v = launchVelocity({ x: 120, y: 40 }, 1);
    const path = predictPath(start, v);
    expect(path.length).toBeGreaterThan(5);
    let b: Body = { ...start, vx: v.x, vy: v.y };
    for (let i = 0; i < 4; i++) b = step(b, 1 / 60).body;
    expect(Math.hypot(b.x - path[0].x, b.y - path[0].y)).toBeLessThan(1e-6);
  });

  it('damage grows with speed, power and trick shots', () => {
    expect(damage(1, 50, false)).toBe(0);
    expect(damage(0.3, 300, false)).toBe(1);
    expect(damage(1, 1500, false)).toBeGreaterThan(damage(1, 400, false));
    expect(damage(1, 1500, true)).toBeGreaterThan(damage(1, 1500, false));
    expect(damage(1.5, MAX_SPEED, true)).toBeLessThanOrEqual(8);
  });

  it('answer power rewards speed and streaks, with a weak hop for revealed answers', () => {
    expect(answerPower(false, false, 0)).toBe(0.3);
    expect(answerPower(true, false, 1)).toBe(1);
    expect(answerPower(true, true, 1)).toBe(1.3);
    expect(answerPower(true, true, 20)).toBe(1.5);
  });

  it('enemy charge time stays fair for every topic and level', () => {
    for (const s of SKILLS) {
      for (let lv = 1; lv <= s.maxLevel; lv++) {
        const t = enemyChargeSeconds(s.id, lv);
        expect(t).toBeGreaterThanOrEqual(8);
        expect(t).toBeLessThanOrEqual(40);
        expect(enemyChargeSeconds(s.id, lv, true)).toBeLessThan(t);
      }
    }
  });
});
