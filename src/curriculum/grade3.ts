import { int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY } from './helpers';

export const grade3: Skill[] = [
  {
    id: 'timesAll', grade: 3, name: 'לוח הכפל המלא', icon: '✖️', maxLevel: 4, fastSec: 6,
    gen: (lv, rng) => {
      const tables = [[3, 4], [3, 4, 6], [6, 7, 8, 9], [3, 4, 6, 7, 8, 9]][lv - 1];
      const t = pick(rng, tables), k = int(rng, 2, 10);
      return rng() < 0.5
        ? { text: `${t} × ${k} = ?`, say: SAY.solve, answer: String(t * k), kind: 'int', hint: { kind: 'groups', groups: Math.min(t, k), each: Math.max(t, k) } }
        : { text: `${k} × ${t} = ?`, say: SAY.solve, answer: String(t * k), kind: 'int', hint: { kind: 'groups', groups: Math.min(t, k), each: Math.max(t, k) } };
    },
  },
  {
    id: 'divBasic', grade: 3, name: 'חילוק', icon: '➗', maxLevel: 3, fastSec: 8,
    gen: (lv, rng) => {
      const d = lv === 1 ? pick(rng, [2, 5, 10]) : int(rng, 2, lv === 2 ? 6 : 10);
      const q = int(rng, 1, 10);
      return { text: `${d * q} ÷ ${d} = ?`, say: SAY.solve, answer: String(q), kind: 'int', hint: { kind: 'groups', groups: q, each: d } };
    },
  },
  {
    id: 'missingFactor', grade: 3, name: 'הגורם החסר', icon: '❓', maxLevel: 3, fastSec: 8,
    gen: (lv, rng) => {
      const a = int(rng, 2, lv === 1 ? 5 : 10), b = int(rng, 2, 10);
      return lv < 3 || rng() < 0.5
        ? { text: `${a} × ? = ${a * b}`, say: SAY.missing, answer: String(b), kind: 'int' }
        : { text: `? ÷ ${a} = ${b}`, say: SAY.missing, answer: String(a * b), kind: 'int' };
    },
  },
  {
    id: 'mulTens', grade: 3, name: 'כפל בעשרות', icon: '💯', maxLevel: 3, fastSec: 8,
    gen: (lv, rng) => {
      const a = int(rng, 2, 9), b = int(rng, 2, 9);
      if (lv === 1) return { text: `${a * 10} × ${b} = ?`, say: SAY.solve, answer: String(a * b * 10), kind: 'int' };
      if (lv === 2) return { text: `${a} × ${b * 100} = ?`, say: SAY.solve, answer: String(a * b * 100), kind: 'int' };
      return { text: `${a * 10} × ${b * 10} = ?`, say: SAY.solve, answer: String(a * b * 100), kind: 'int' };
    },
  },
  {
    id: 'fracIdentify', grade: 3, name: 'מהו שבר', icon: '🍕', maxLevel: 3, fastSec: 8,
    gen: (lv, rng) => {
      const den = lv === 1 ? pick(rng, [2, 3, 4]) : int(rng, 2, lv === 2 ? 6 : 10);
      const num = int(rng, 1, den - 1);
      if (lv === 1) {
        const wrong = new Set([`${num}/${den}`]);
        while (wrong.size < 3) wrong.add(`${int(rng, 1, 5)}/${int(rng, 2, 6)}`);
        return { text: '?', say: SAY.fraction, answer: `${num}/${den}`, kind: 'choice', choices: [...wrong].sort(), visual: { kind: 'fraction', num, den } };
      }
      return { text: '?', say: SAY.fraction, answer: `${num}/${den}`, kind: 'fraction', visual: { kind: 'fraction', num, den } };
    },
  },
  {
    id: 'perimeter', grade: 3, name: 'היקף מלבן', icon: '📏', maxLevel: 3, fastSec: 15,
    gen: (lv, rng) => {
      const w = int(rng, 2, lv === 1 ? 6 : 12), h = int(rng, 2, lv === 1 ? 6 : 12);
      if (lv === 3) return { text: `P = ${2 * (w + h)},  a = ${w},  b = ?`, say: 'ההיקף ידוע. מה הצלע החסרה?', answer: String(h), kind: 'int', visual: { kind: 'rect', w, h: 0 } };
      return { text: 'P = ?', say: SAY.perimeter, answer: String(2 * (w + h)), kind: 'int', visual: { kind: 'rect', w, h } };
    },
  },
  {
    id: 'area', grade: 3, name: 'שטח מלבן', icon: '🟩', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      const w = int(rng, 2, lv === 1 ? 5 : 10), h = int(rng, 2, lv === 1 ? 5 : 10);
      if (lv === 3) return { text: `S = ${w * h},  a = ${w},  b = ?`, say: 'השטח ידוע. מה הצלע החסרה?', answer: String(h), kind: 'int', visual: { kind: 'rect', w, h: 0 } };
      return { text: 'S = ?', say: SAY.area, answer: String(w * h), kind: 'int', visual: { kind: 'rect', w, h, grid: lv === 1 } };
    },
  },
  {
    id: 'orderOps1', grade: 3, name: 'סדר פעולות', icon: '🧮', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      const a = int(rng, 1, 10), b = int(rng, 2, 9), c = int(rng, 2, 9);
      if (lv === 1) return { text: `${a} + ${b} × ${c} = ?`, say: 'קודם כפל, אחר כך חיבור', answer: String(a + b * c), kind: 'int' };
      if (lv === 2) {
        const big = b * c + int(rng, 0, 20);
        return { text: `${big} − ${b} × ${c} = ?`, say: 'קודם כפל, אחר כך חיסור', answer: String(big - b * c), kind: 'int' };
      }
      return { text: `(${a} + ${b}) × ${c} = ?`, say: 'קודם מה שבסוגריים', answer: String((a + b) * c), kind: 'int' };
    },
  },
];
