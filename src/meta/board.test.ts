import { describe, expect, it } from 'vitest';
import { addTile, boardMult, boardPower, canMerge, chestFor, emptyBoard, merge, rollChest, SKINS, totalStars, unlockedSkins } from './board';
import { makeRng } from '../lib/rng';

describe('power board', () => {
  it('merges only matching numbers into their double', () => {
    const b = [2, 2, 4, 0, 0, 0, 0, 0, 0];
    expect(canMerge(b, 0, 1)).toBe(true);
    expect(canMerge(b, 0, 2)).toBe(false);
    expect(canMerge(b, 0, 0)).toBe(false);
    expect(canMerge(b, 3, 4)).toBe(false); // empty cells
    expect(merge(b, 0, 1)).toEqual([0, 4, 4, 0, 0, 0, 0, 0, 0]);
    expect(merge(b, 0, 2)).toBe(b);
  });
  it('stops at 64', () => {
    expect(canMerge([64, 64, 0, 0, 0, 0, 0, 0, 0], 0, 1)).toBe(false);
  });
  it('adding raises power; merging keeps the total but raises the multiplier', () => {
    let b = emptyBoard();
    let last = boardPower(b);
    for (let i = 0; i < 9; i++) {
      b = addTile(b, 2)!;
      expect(boardPower(b)).toBeGreaterThan(last);
      last = boardPower(b);
    }
    expect(addTile(b, 2)).toBeNull();
    const merged = merge(b, 0, 1);
    expect(boardPower(merged)).toBe(boardPower(b));
    expect(boardMult(merged)).toBeGreaterThan(boardMult(b));
  });
  it('the multiplier starts at 1 and is capped at 2.5', () => {
    expect(boardMult(emptyBoard())).toBe(1);
    expect(boardMult(Array(9).fill(64))).toBe(2.5);
  });
});

describe('chests', () => {
  it('gives the right loot per kind', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 50; i++) {
      const w = rollChest('wood', rng);
      expect(w.coins).toBeGreaterThanOrEqual(3); expect(w.coins).toBeLessThanOrEqual(6); expect(w.egg).toBe(false);
      const s = rollChest('silver', rng);
      expect(s.coins).toBeGreaterThanOrEqual(8); expect(s.tiles).toEqual([2, 2, 4]);
      const g = rollChest('gold', rng);
      expect(g.egg).toBe(true); expect(g.coins).toBeGreaterThanOrEqual(15); expect(g.coins).toBeLessThanOrEqual(25);
    }
  });
  it('picks the chest from the win', () => {
    expect(chestFor({ boss: true, stars: 1, winStreak: 1 })).toBe('gold');
    expect(chestFor({ boss: false, stars: 3, winStreak: 1 })).toBe('silver');
    expect(chestFor({ boss: false, stars: 1, winStreak: 5 })).toBe('silver');
    expect(chestFor({ boss: false, stars: 2, winStreak: 4 })).toBe('wood');
  });
});

describe('skins', () => {
  it('unlock by total stars, cheapest first', () => {
    expect(totalStars({ a: 3, b: 2 })).toBe(5);
    expect(unlockedSkins(0).map((s) => s.id)).toEqual(['classic']);
    expect(unlockedSkins(10).map((s) => s.id)).toEqual(['classic', 'fire']);
    expect(unlockedSkins(1000)).toHaveLength(SKINS.length);
    for (let i = 1; i < SKINS.length; i++) expect(SKINS[i].stars).toBeGreaterThan(SKINS[i - 1].stars);
  });
});
