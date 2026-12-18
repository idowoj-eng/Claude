import { describe, expect, it } from 'vitest';
import { addTile, boardCols, boardMult, boardPower, canMerge, chestFor, dropTile, emptyBoard, growBoard, merge, recordPrize, rollChest, SKINS, totalStars, unlockedSkins } from './board';
import { canBuy, toggleWear } from './style';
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
  it('keeps doubling past 64', () => {
    expect(merge([64, 64, 0, 0, 0, 0, 0, 0, 0], 0, 1)[1]).toBe(128);
    expect(merge([1024, 1024, 0, 0, 0, 0, 0, 0, 0], 0, 1)[1]).toBe(2048);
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
  it('the multiplier starts at 1, always rises with bigger tiles, and stays below 2.5', () => {
    expect(boardMult(emptyBoard())).toBe(1);
    let last = 1;
    for (let v = 2; v <= 2 ** 16; v *= 2) {
      const m = boardMult([v, 0, 0, 0, 0, 0, 0, 0, 0]);
      expect(m).toBeGreaterThan(last);
      expect(m).toBeLessThan(2.5);
      last = m;
    }
    expect(boardMult(Array(16).fill(2 ** 19))).toBeLessThanOrEqual(2.5);
  });
  it('grows the board keeping the tiles, with the right columns', () => {
    const b = [2, 4, 8, 0, 0, 0, 0, 0, 16];
    const g = growBoard(b, 12);
    expect(g).toHaveLength(12);
    expect(g.slice(0, 9)).toEqual(b);
    expect(growBoard(g, 16)).toHaveLength(16);
    expect(growBoard(g, 9)).toBe(g);
    expect(boardCols(9)).toBe(3); expect(boardCols(12)).toBe(3); expect(boardCols(16)).toBe(4);
  });
  it('gives record prizes from 128 up', () => {
    expect(recordPrize(64)).toBeNull();
    expect(recordPrize(128)).toEqual({ grow: 12, chest: 'silver' });
    expect(recordPrize(256)?.chest).toBe('gold');
    expect(recordPrize(512)?.grow).toBe(16);
    expect(recordPrize(1024)?.item).toBe('numcrown');
    expect(recordPrize(4096)).toEqual({ chest: 'gold', coins: 100 });
  });
  it('drops bigger tiles with a bigger combo', () => {
    expect(dropTile(0, false)).toBe(2); expect(dropTile(3, false)).toBe(4); expect(dropTile(6, true)).toBe(8);
  });
});

describe('chests', () => {
  it('gives the right loot per kind', () => {
    const rng = makeRng(3);
    for (let i = 0; i < 50; i++) {
      const w = rollChest('wood', rng);
      expect(w.coins).toBeGreaterThanOrEqual(6); expect(w.coins).toBeLessThanOrEqual(10); expect([2, 4]).toContain(w.tiles[0]);
      const s = rollChest('silver', rng);
      expect(s.coins).toBeGreaterThanOrEqual(15); expect(s.coins).toBeLessThanOrEqual(25); expect(s.tiles).toEqual([4, 4, 8]);
      const g = rollChest('gold', rng);
      expect(g.egg).toBe(true); expect(g.coins).toBeGreaterThanOrEqual(30); expect(g.coins).toBeLessThanOrEqual(50);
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

describe('style items', () => {
  it('toggles in their slot and can only be bought once with enough coins', () => {
    let w = toggleWear(undefined, 'cap');
    expect(w).toEqual({ hat: 'cap' });
    w = toggleWear(w, 'crown');
    expect(w).toEqual({ hat: 'crown' });
    w = toggleWear(w, 'shades');
    expect(w).toEqual({ hat: 'crown', face: 'shades' });
    expect(toggleWear(w, 'crown')).toEqual({ face: 'shades' });
    expect(canBuy('cap', 30, [])).toBe(true);
    expect(canBuy('cap', 29, [])).toBe(false);
    expect(canBuy('cap', 100, ['cap'])).toBe(false);
    expect(canBuy('numcrown', 1000, [])).toBe(false);
  });
});
