import { gcd, int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY, fix } from './helpers';

const lcm = (a: number, b: number) => (a * b) / gcd(a, b);

export const grade5: Skill[] = [
  {
    id: 'decAddSub', grade: 5, name: 'חיבור וחיסור עשרוניים', icon: '🔹', maxLevel: 3, fastSec: 15,
    gen: (lv, rng) => {
      const dp = lv === 1 ? 1 : 2, scale = 10 ** dp;
      const a = int(rng, scale, lv === 3 ? 50 * scale : 10 * scale) / scale;
      const b = int(rng, 1, Math.round(a * scale)) / scale;
      return rng() < 0.5
        ? { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(fix(a + b)), kind: 'decimal' }
        : { text: `${a} − ${b} = ?`, say: SAY.sub, answer: String(fix(a - b)), kind: 'decimal' };
    },
  },
  {
    id: 'decMul', grade: 5, name: 'כפל וחילוק עשרוניים', icon: '✳️', maxLevel: 3, fastSec: 15,
    gen: (lv, rng) => {
      if (lv === 1) { const a = int(rng, 1, 99) / 10, p = pick(rng, [10, 100]); return rng() < 0.5 ? { text: `${a} × ${p} = ?`, say: SAY.solve, answer: String(fix(a * p)), kind: 'decimal' } : { text: `${fix(a * 10)} ÷ ${p} = ?`, say: SAY.solve, answer: String(fix((a * 10) / p)), kind: 'decimal' }; }
      if (lv === 2) { const a = int(rng, 1, 9) / 10, b = int(rng, 2, 9); return { text: `${a} × ${b} = ?`, say: SAY.solve, answer: String(fix(a * b)), kind: 'decimal' }; }
      const a = int(rng, 11, 99) / 10, b = int(rng, 1, 9) / 10;
      return { text: `${a} × ${b} = ?`, say: SAY.solve, answer: String(fix(a * b)), kind: 'decimal' };
    },
  },
  {
    id: 'fracAddDiff', grade: 5, name: 'חיבור שברים (מכנה שונה)', icon: '🍰', maxLevel: 3, fastSec: 25,
    gen: (lv, rng) => {
      const d1 = int(rng, 2, lv === 1 ? 4 : 8);
      const d2 = lv === 1 ? d1 * 2 : int(rng, 2, 8);
      const a = int(rng, 1, d1 - 1), b = int(rng, 1, d2 - 1);
      const L = lcm(d1, d2), sum = a * (L / d1) + b * (L / d2), diff = a * (L / d1) - b * (L / d2);
      if (lv === 3 && diff > 0) return { text: `${a}/${d1} − ${b}/${d2} = ?`, say: SAY.sub, answer: `${diff}/${L}`, kind: 'fraction' };
      return { text: `${a}/${d1} + ${b}/${d2} = ?`, say: SAY.add, answer: `${sum}/${L}`, kind: 'fraction' };
    },
  },
  {
    id: 'fracMul', grade: 5, name: 'כפל שברים', icon: '🥧', maxLevel: 3, fastSec: 20,
    gen: (lv, rng) => {
      const d1 = int(rng, 2, 9), d2 = int(rng, 2, 9);
      const a = int(rng, 1, d1 - 1), b = int(rng, 1, d2 - 1);
      if (lv === 1) { const w = int(rng, 2, 5); return { text: `${a}/${d1} × ${w} = ?`, say: SAY.solve, answer: `${a * w}/${d1}`, kind: 'fraction' }; }
      if (lv === 2) return { text: `${a}/${d1} × ${b}/${d2} = ?`, say: SAY.solve, answer: `${a * b}/${d1 * d2}`, kind: 'fraction' };
      return { text: `${a}/${d1} ÷ ${b}/${d2} = ?`, say: SAY.solve, answer: `${a * d2}/${d1 * b}`, kind: 'fraction' };
    },
  },
  {
    id: 'percent', grade: 5, name: 'אחוזים', icon: '％', maxLevel: 3, fastSec: 15,
    gen: (lv, rng) => {
      const p = lv === 1 ? pick(rng, [50, 10, 100]) : lv === 2 ? pick(rng, [25, 20, 75, 5]) : pick(rng, [15, 30, 40, 60, 12, 35]);
      const base = lv === 1 ? int(rng, 1, 20) * 10 : int(rng, 1, 10) * 20;
      const ans = fix((p * base) / 100);
      return { text: `${p}% × ${base} = ?`, say: 'כמה אחוזים מהמספר?', answer: String(ans), kind: Number.isInteger(ans) ? 'int' : 'decimal' };
    },
  },
  {
    id: 'orderOps2', grade: 5, name: 'סדר פעולות מתקדם', icon: '🧮', maxLevel: 3, fastSec: 20,
    gen: (lv, rng) => {
      const a = int(rng, 2, 9), b = int(rng, 2, 9), c = int(rng, 2, 9), d = int(rng, 1, 9);
      if (lv === 1) return { text: `${a} × ${b} + ${c} × ${d} = ?`, say: 'קודם כפל, אחר כך חיבור', answer: String(a * b + c * d), kind: 'int' };
      if (lv === 2) return { text: `${a * c} ÷ ${a} + ${b} × ${d} = ?`, say: SAY.solve, answer: String(c + b * d), kind: 'int' };
      return { text: `${a} × (${b} + ${c}) − ${d} = ?`, say: 'קודם מה שבסוגריים', answer: String(a * (b + c) - d), kind: 'int' };
    },
  },
];
