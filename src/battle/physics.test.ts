import { describe, expect, it } from 'vitest';
import { ARENA, MAX_DRAG, MAX_SPEED, answerPower, clampDrag, collide, damage, enemyChargeSeconds, launchVelocity, predictPath, speedOf, step, type Body } from './physics';
import { SKILLS } from '../curriculum/skills';
import { SPECIES } from '../monsters/species';
import { BUMPER_R, PLAYER_HOME, PLAYER_R, SUPER_ICON, bumperCollide, isCritical, layoutBumpers, monsterStats, superForShape } from './physics';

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

describe('battle 2.0', () => {
  it('bumpers bounce the monster back faster, but never past the top speed', () => {
    const k = { x: 500, y: 200, vx: 0, vy: 0, r: BUMPER_R };
    const a = { x: 500 + BUMPER_R + PLAYER_R - 5, y: 200, vx: -800, vy: 0, r: PLAYER_R };
    const out = bumperCollide(a, k)!;
    expect(out.vx).toBeGreaterThan(800);
    expect(Math.hypot(out.x - k.x, out.y - k.y)).toBeCloseTo(BUMPER_R + PLAYER_R);
    const fast = bumperCollide({ ...a, vx: -MAX_SPEED }, k)!;
    expect(Math.hypot(fast.vx, fast.vy)).toBeLessThanOrEqual(MAX_SPEED + 1e-6);
    expect(bumperCollide({ ...a, x: 900 }, k)).toBeNull();
  });

  it('bumper layouts stay away from his monster and from each other', () => {
    for (let seed = 1; seed < 30; seed++) {
      let x = seed;
      const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647);
      const bs = layoutBumpers(3, rand);
      expect(bs.length).toBeGreaterThanOrEqual(2);
      bs.forEach((b, i) => {
        expect(Math.hypot(b.x - PLAYER_HOME.x, b.y - PLAYER_HOME.y)).toBeGreaterThanOrEqual(200);
        bs.slice(i + 1).forEach((o) => expect(Math.hypot(o.x - b.x, o.y - b.y)).toBeGreaterThanOrEqual(BUMPER_R * 4));
      });
    }
  });

  it('the aim path bends off a bumper', () => {
    const start = { x: 800, y: 200, vx: 0, vy: 0, r: PLAYER_R };
    const straight = predictPath(start, { x: -900, y: 0 });
    const bent = predictPath(start, { x: -900, y: 0 }, 14, [{ x: 600, y: 200, vx: 0, vy: 0, r: BUMPER_R }]);
    expect(Math.min(...straight.map((p) => p.x))).toBeLessThan(550);
    expect(Math.min(...bent.map((p) => p.x))).toBeGreaterThan(600 - BUMPER_R - PLAYER_R - 30);
  });

  it('a hit near the weak spot is critical', () => {
    const e = { x: 0, y: 0 };
    expect(isCritical(e, { x: 10, y: 0 }, 0)).toBe(true);
    expect(isCritical(e, { x: 10, y: 9 }, 0)).toBe(true);
    expect(isCritical(e, { x: -10, y: 0 }, 0)).toBe(false);
    expect(isCritical(e, { x: -10, y: -1 }, Math.PI)).toBe(true); // wraps around ±π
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
    // Enemies get tougher more slowly than he gets stronger.
    expect(l10.dmgMult / l10.enemyHpMult).toBeGreaterThan(1.15);
    expect(damage(1, 1000, false, l10.dmgMult)).toBeGreaterThan(damage(1, 1000, false));
  });
});
