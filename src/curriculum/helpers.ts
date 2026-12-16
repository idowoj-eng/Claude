import { int, shuffle, type Rng } from '../lib/rng';

export const SAY = {
  count: 'כמה מפלצות יש?',
  compare: 'איזה סימן מתאים?',
  add: 'כמה זה ביחד?',
  sub: 'כמה נשאר?',
  missing: 'איזה מספר חסר?',
  next: 'מה המספר הבא?',
  solve: 'כמה זה?',
  fraction: 'איזה חלק צבוע?',
  perimeter: 'מה ההיקף?',
  area: 'מה השטח?',
  x: 'מה הערך של x?',
  double: 'כמה זה פי שניים?',
  half: 'כמה זה חצי?',
} as const;

/** Display a number with a real minus sign and parentheses when negative inside an expression. */
export const n = (v: number) => (v < 0 ? `(−${Math.abs(v)})` : String(v));
export const neg = (v: number) => (v < 0 ? `−${Math.abs(v)}` : String(v));

/** Multiple-choice answers around the right one (whole numbers). */
export function numberChoices(rng: Rng, answer: number, spread = 3, count = 4): string[] {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < count && guard++ < 100) {
    const c = answer + int(rng, -spread, spread);
    if (c >= 0) set.add(c);
  }
  return shuffle(rng, [...set]).map(String);
}

/** Two numbers whose sum is at most `max`, each at least `min`. */
export function sumPair(rng: Rng, min: number, max: number): [number, number] {
  const a = int(rng, min, max - min);
  const b = int(rng, min, max - a);
  return [a, b];
}

/** Round to fix floating point noise, e.g. 0.1+0.2. */
export const fix = (v: number, digits = 4) => Number(v.toFixed(digits));
