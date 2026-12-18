import { defaultRng, int, type Rng } from '../lib/rng';

/**
 * The power board: cells holding numbers that double when merged (2+2=4, 64+64=128 … no limit).
 * 0 = empty. It starts 3×3 and grows to 3×4 and 4×4 as he sets new records.
 */
export const BOARD_SIZE = 9;
export const BOARD_SIZES = [9, 12, 16] as const;
/** Only a safety net so a number always fits its tile; he will never get near it. */
export const MAX_TILE = 2 ** 20;
export const emptyBoard = (): number[] => Array(BOARD_SIZE).fill(0);
/** A new board starts with a pair of 2s, so the first visit can show how merging works. */
export const starterBoard = (): number[] => [2, 2, ...Array(BOARD_SIZE - 2).fill(0)];
export const boardCols = (len: number) => (len >= 16 ? 4 : 3);
/** Grow the board to `size` cells, keeping every tile where it is. */
export const growBoard = (board: number[], size: number) => (board.length >= size ? board : [...board, ...Array(size - board.length).fill(0)]);

/** Put a tile in the first empty cell; null when the board is full. */
export function addTile(board: number[], value: number): number[] | null {
  const i = board.indexOf(0);
  if (i === -1) return null;
  const b = [...board];
  b[i] = value;
  return b;
}

export const canMerge = (board: number[], i: number, j: number) =>
  i !== j && board[i] > 0 && board[i] === board[j] && board[i] < MAX_TILE;

/** Merge tile i into tile j (j becomes the double, i empties). Returns the board unchanged if they don't match. */
export function merge(board: number[], i: number, j: number): number[] {
  if (!canMerge(board, i, j)) return board;
  const b = [...board];
  b[j] = board[j] * 2;
  b[i] = 0;
  return b;
}

/** Power ⚡: the board's total. Merging never changes it, adding a tile always raises it. */
export const boardPower = (board: number[]) => board.reduce((a, b) => a + b, 0);

/**
 * Damage multiplier from the board. Merging bigger tiles is rewarded: a tile counts more than its face
 * value as it grows (2 → 1, 4 → 4, 8 → 12, 16 → 32, 32 → 80, 128 → 448 …), so merging is always worth it.
 */
export function boardScore(board: number[]): number {
  return board.reduce((a, v) => a + (v > 1 ? (v * Math.log2(v)) / 2 : 0), 0);
}
/** Always rises with a bigger board, but gently approaches ×2.5 and never passes it (battles stay fair). */
export const boardMult = (board: number[]) => { const sc = boardScore(board); return 1 + (1.5 * sc) / (sc + 200); };
export const bestOnBoard = (board: number[]) => Math.max(2, ...board);

// ---------- Record prizes ----------

export interface RecordPrize { grow?: number; chest: ChestKind; coins?: number; item?: string }
/** The prize for a new record number (only records of 128 and up give prizes). */
export function recordPrize(value: number): RecordPrize | null {
  if (value < 128) return null;
  switch (value) {
    case 128: return { grow: 12, chest: 'silver' };
    case 256: return { chest: 'gold' };
    case 512: return { grow: 16, chest: 'silver' };
    case 1024: return { chest: 'gold', item: 'numcrown' };
    default: return { chest: 'gold', coins: 100 };
  }
}

// ---------- Chests ----------

export type ChestKind = 'wood' | 'silver' | 'gold';
export const CHEST_ICON: Record<ChestKind, string> = { wood: '🟫', silver: '🟪', gold: '🟨' };

export interface ChestLoot { coins: number; tiles: number[]; egg: boolean }

export function rollChest(kind: ChestKind, rng: Rng = defaultRng): ChestLoot {
  switch (kind) {
    case 'wood': return { coins: int(rng, 6, 10), tiles: [rng() < 0.5 ? 2 : 4], egg: rng() < 0.15 };
    case 'silver': return { coins: int(rng, 15, 25), tiles: [4, 4, 8], egg: rng() < 0.4 };
    case 'gold': return { coins: int(rng, 30, 50), tiles: [8, 16], egg: true };
  }
}

/** The tile a battle drops (every 3rd right answer): bigger with a bigger combo. */
export const dropTile = (combo: number, fever: boolean) => (fever ? 8 : combo >= 3 ? 4 : 2);

/** Which chest a win earns. */
export function chestFor(opts: { boss: boolean; stars: number; winStreak: number }): ChestKind {
  if (opts.boss) return 'gold';
  if (opts.stars >= 3 || (opts.winStreak > 0 && opts.winStreak % 5 === 0)) return 'silver';
  return 'wood';
}

// ---------- Skins for his spinning top ----------

export interface Skin { id: string; stars: number; colors: string[] }
export const SKINS: Skin[] = [
  { id: 'classic', stars: 0, colors: ['#ffd23f', '#ff9f43'] },
  { id: 'fire', stars: 10, colors: ['#ff4d6d', '#ff9f43', '#ffd23f'] },
  { id: 'ice', stars: 20, colors: ['#5cc8ff', '#e3fbff', '#8fd3e8'] },
  { id: 'rainbow', stars: 35, colors: ['#ff4d6d', '#ffd23f', '#7be0a4', '#5cc8ff', '#a77bff'] },
  { id: 'galaxy', stars: 50, colors: ['#20163f', '#a77bff', '#5b4b9a', '#ff8fc7'] },
  { id: 'gold', stars: 75, colors: ['#fff3c4', '#ffd23f', '#b5803a'] },
];
export const SKIN_BY_ID: Record<string, Skin> = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export const totalStars = (stars: Record<string, number> | undefined) => Object.values(stars ?? {}).reduce((a, b) => a + b, 0);
export const unlockedSkins = (total: number) => SKINS.filter((s) => s.stars <= total);
