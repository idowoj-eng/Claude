import { int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY, n, neg } from './helpers';

export const grade6: Skill[] = [
  {
    id: 'negAdd', grade: 6, name: 'מספרים שליליים: חיבור וחיסור', icon: '🌡️', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      if (lv === 1) { const a = int(rng, 1, 9), b = int(rng, a + 1, 15); return { text: `${a} − ${b} = ?`, say: SAY.solve, answer: String(a - b), kind: 'int' }; }
      const a = int(rng, -15, 15), b = int(rng, -15, 15);
      return lv === 2 || rng() < 0.5
        ? { text: `${neg(a)} + ${n(b)} = ?`, say: SAY.solve, answer: String(a + b), kind: 'int' }
        : { text: `${neg(a)} − ${n(b)} = ?`, say: SAY.solve, answer: String(a - b), kind: 'int' };
    },
  },
  {
    id: 'negMul', grade: 6, name: 'מספרים שליליים: כפל וחילוק', icon: '❄️', maxLevel: 2, fastSec: 12,
    gen: (lv, rng) => {
      const a = int(rng, 1, 10) * pick(rng, [1, -1]), b = int(rng, 1, 10) * pick(rng, [1, -1]);
      return lv === 1 || rng() < 0.5
        ? { text: `${neg(a)} × ${n(b)} = ?`, say: SAY.solve, answer: String(a * b), kind: 'int' }
        : { text: `${neg(a * b)} ÷ ${n(b)} = ?`, say: SAY.solve, answer: String(a), kind: 'int' };
    },
  },
  {
    id: 'powers', grade: 6, name: 'חזקות', icon: '⚡', maxLevel: 3, fastSec: 10,
    gen: (lv, rng) => {
      if (lv === 1) { const a = int(rng, 1, 12); return { text: `${a}² = ?`, say: SAY.solve, answer: String(a * a), kind: 'int' }; }
      if (lv === 2) { const a = int(rng, 1, 5); return { text: `${a}³ = ?`, say: SAY.solve, answer: String(a ** 3), kind: 'int' }; }
      const e = int(rng, 2, 8); return { text: `2^${e} = ?`, say: SAY.solve, answer: String(2 ** e), kind: 'int' };
    },
  },
  {
    id: 'ratio', grade: 6, name: 'יחס ופרופורציה', icon: '⚗️', maxLevel: 3, fastSec: 15,
    gen: (lv, rng) => {
      const a = int(rng, 1, 6), b = int(rng, 2, 9), k = int(rng, 2, lv === 1 ? 4 : 9);
      if (lv === 3) { const m = int(rng, 2, 9); return { text: `${a * k} : ${b * k} = ${a * m} : ?`, say: SAY.missing, answer: String(b * m), kind: 'int' }; }
      return rng() < 0.5
        ? { text: `${a} : ${b} = ${a * k} : ?`, say: SAY.missing, answer: String(b * k), kind: 'int' }
        : { text: `${a} : ${b} = ? : ${b * k}`, say: SAY.missing, answer: String(a * k), kind: 'int' };
    },
  },
  {
    id: 'eq1', grade: 6, name: 'משוואות בצעד אחד', icon: '🔍', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      const x = int(rng, lv === 3 ? -10 : 1, 20), a = int(rng, 2, 12);
      if (lv === 1) return { text: `x + ${a} = ${x + a}`, say: SAY.x, answer: String(x), kind: 'int' };
      if (lv === 2) return { text: `${a}x = ${a * x}`, say: SAY.x, answer: String(x), kind: 'int' };
      return pick(rng, [
        { text: `x − ${a} = ${neg(x - a)}`, say: SAY.x, answer: String(x), kind: 'int' as const },
        { text: `x ÷ ${a} = ${neg(x)}`, say: SAY.x, answer: String(x * a), kind: 'int' as const },
      ]);
    },
  },
  {
    id: 'eq2', grade: 6, name: 'משוואות בשני צעדים', icon: '🕵️', maxLevel: 3, fastSec: 20,
    gen: (lv, rng) => {
      const x = int(rng, lv === 3 ? -9 : 1, 12), a = int(rng, 2, 9), b = int(rng, 1, 20);
      if (lv === 1) return { text: `${a}x + ${b} = ${a * x + b}`, say: SAY.x, answer: String(x), kind: 'int' };
      if (lv === 2) return { text: `${a}x − ${b} = ${neg(a * x - b)}`, say: SAY.x, answer: String(x), kind: 'int' };
      const c = int(rng, 1, a - 1);
      return { text: `${a}x + ${b} = ${c}x + ${neg((a - c) * x + b)}`, say: SAY.x, answer: String(x), kind: 'int' };
    },
  },
  {
    id: 'triArea', grade: 6, name: 'שטח משולש', icon: '🔺', maxLevel: 2, fastSec: 15,
    gen: (lv, rng) => {
      const base = int(rng, 2, 12) * (lv === 1 ? 2 : 1), h = int(rng, 2, 12);
      const area = (base * h) / 2;
      return { text: 'S = ?', say: SAY.area, answer: String(area), kind: Number.isInteger(area) ? 'int' : 'decimal', visual: { kind: 'triangle', base, height: h } };
    },
  },
];
