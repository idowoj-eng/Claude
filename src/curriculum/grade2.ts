import { int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY } from './helpers';

export const grade2: Skill[] = [
  {
    id: 'add2d', grade: 2, name: 'חיבור דו-ספרתי', icon: '➕', maxLevel: 4, fastSec: 10,
    gen: (lv, rng) => {
      let a: number, b: number;
      if (lv <= 2) { const o = int(rng, 0, 7); a = int(rng, 1, 6) * 10 + o; b = (lv === 2 ? int(rng, 1, 3) * 10 : 0) + int(rng, 1, 9 - o); }
      else if (lv === 3) { const o = int(rng, 1, 9); a = int(rng, 1, 6) * 10 + o; b = int(rng, 10 - o, 9); }
      else { a = int(rng, 15, 59); b = int(rng, 15, 99 - a); }
      return { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int', hint: { kind: 'tens', tens: Math.floor(a / 10), ones: a % 10 } };
    },
  },
  {
    id: 'sub2d', grade: 2, name: 'חיסור דו-ספרתי', icon: '➖', maxLevel: 4, fastSec: 10,
    gen: (lv, rng) => {
      let a: number, b: number;
      const t = int(rng, 2, 9);
      if (lv <= 2) { const o = int(rng, 1, 9); a = t * 10 + o; b = (lv === 2 ? int(rng, 1, t - 1) * 10 : 0) + int(rng, 1, o); }
      else if (lv === 3) { const o = int(rng, 0, 8); a = t * 10 + o; b = int(rng, o + 1, 9); }
      else { a = int(rng, 40, 99); b = int(rng, 11, a - 5); }
      return { text: `${a} − ${b} = ?`, say: SAY.sub, answer: String(a - b), kind: 'int', hint: { kind: 'tens', tens: Math.floor(a / 10), ones: a % 10 } };
    },
  },
  {
    id: 'missing', grade: 2, name: 'המספר החסר', icon: '❓', maxLevel: 3, fastSec: 10,
    gen: (lv, rng) => {
      const max = [20, 50, 100][lv - 1];
      const total = int(rng, 10, max);
      const a = int(rng, 1, total - 1);
      return rng() < 0.5
        ? { text: `? + ${a} = ${total}`, say: SAY.missing, answer: String(total - a), kind: 'int' }
        : { text: `${total} − ? = ${a}`, say: SAY.missing, answer: String(total - a), kind: 'int' };
    },
  },
  {
    id: 'mulIntro', grade: 2, name: 'קבוצות שוות (הכפלה)', icon: '🍇', maxLevel: 3, fastSec: 8,
    gen: (lv, rng) => {
      const g = int(rng, 2, lv === 1 ? 4 : 5), e = int(rng, 2, lv === 1 ? 5 : 6);
      if (lv === 1) return { text: `${Array(g).fill(e).join(' + ')} = ?`, say: SAY.add, answer: String(g * e), kind: 'int', visual: { kind: 'groups', groups: g, each: e } };
      if (lv === 2) return { text: `${g} × ${e} = ?`, say: SAY.solve, answer: String(g * e), kind: 'int', visual: { kind: 'groups', groups: g, each: e } };
      return { text: `${g} × ${e} = ?`, say: SAY.solve, answer: String(g * e), kind: 'int', hint: { kind: 'groups', groups: g, each: e } };
    },
  },
  {
    id: 'times2510', grade: 2, name: 'לוח הכפל 2, 5, 10', icon: '✖️', maxLevel: 3, fastSec: 6,
    gen: (lv, rng) => {
      const t = lv === 1 ? pick(rng, [2, 10]) : pick(rng, [2, 5, 10]);
      const k = int(rng, lv === 3 ? 1 : 1, 10);
      if (lv === 3 && rng() < 0.4) return { text: `? × ${t} = ${t * k}`, say: SAY.missing, answer: String(k), kind: 'int' };
      return rng() < 0.5
        ? { text: `${t} × ${k} = ?`, say: SAY.solve, answer: String(t * k), kind: 'int', hint: { kind: 'groups', groups: k, each: t } }
        : { text: `${k} × ${t} = ?`, say: SAY.solve, answer: String(t * k), kind: 'int', hint: { kind: 'groups', groups: k, each: t } };
    },
  },
  {
    id: 'doubles', grade: 2, name: 'כפול וחצי', icon: '👯', maxLevel: 3, fastSec: 6,
    gen: (lv, rng) => {
      const max = [10, 25, 50][lv - 1];
      const a = int(rng, 1, max);
      return rng() < 0.5
        ? { text: `${a} + ${a} = ?`, say: SAY.double, answer: String(2 * a), kind: 'int' }
        : { text: `½ × ${2 * a} = ?`, say: SAY.half, answer: String(a), kind: 'int' };
    },
  },
  {
    id: 'add3d', grade: 2, name: 'חיבור וחיסור עד 1000', icon: '🏰', maxLevel: 4, fastSec: 14,
    gen: (lv, rng) => {
      if (lv === 1) { const a = int(rng, 1, 8) * 100, b = int(rng, 1, 9 - a / 100) * 100; return { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int' }; }
      if (lv === 2) { const a = int(rng, 100, 899), b = int(rng, 1, 9) * 10; return { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int' }; }
      const a = int(rng, 120, 899), b = int(rng, 15, 999 - a);
      return lv === 3 || rng() < 0.4
        ? { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int' }
        : { text: `${a + b} − ${b} = ?`, say: SAY.sub, answer: String(a), kind: 'int' };
    },
  },
];
