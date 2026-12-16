import { int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY, numberChoices, sumPair } from './helpers';

export const grade1: Skill[] = [
  {
    id: 'count', grade: 1, name: 'ספירה עד 20', icon: '🔢', maxLevel: 4, fastSec: 6,
    gen: (lv, rng) => {
      const max = [5, 10, 15, 20][lv - 1];
      const k = int(rng, Math.max(1, max - 6), max);
      return { text: '?', say: SAY.count, answer: String(k), kind: 'choice', choices: numberChoices(rng, k, 2), visual: { kind: 'count', n: k } };
    },
  },
  {
    id: 'compare', grade: 1, name: 'גדול, קטן, שווה', icon: '⚖️', maxLevel: 4, fastSec: 5,
    gen: (lv, rng) => {
      const max = [10, 20, 100, 1000][lv - 1];
      const a = int(rng, 0, max);
      const b = rng() < 0.2 ? a : int(rng, 0, max);
      const answer = a > b ? '>' : a < b ? '<' : '=';
      return {
        text: `${a} ? ${b}`, say: SAY.compare, answer, kind: 'choice', choices: ['<', '=', '>'],
        visual: lv === 1 ? { kind: 'dots', groups: [a, b] } : undefined,
      };
    },
  },
  {
    id: 'add10', grade: 1, name: 'חיבור עד 10', icon: '➕', maxLevel: 4, fastSec: 5,
    gen: (lv, rng) => {
      const [a, b] = sumPair(rng, lv === 1 ? 1 : 0, lv <= 2 ? 6 : 10);
      return {
        text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int',
        visual: lv <= 2 ? { kind: 'dots', groups: [a, b], op: '+' } : undefined,
        hint: { kind: 'dots', groups: [a, b], op: '+' },
      };
    },
  },
  {
    id: 'sub10', grade: 1, name: 'חיסור עד 10', icon: '➖', maxLevel: 4, fastSec: 5,
    gen: (lv, rng) => {
      const a = int(rng, lv <= 2 ? 2 : 3, lv <= 2 ? 6 : 10);
      const b = int(rng, 1, a);
      return {
        text: `${a} − ${b} = ?`, say: SAY.sub, answer: String(a - b), kind: 'int',
        visual: lv <= 2 ? { kind: 'dots', groups: [a, b], op: '-' } : undefined,
        hint: { kind: 'dots', groups: [a, b], op: '-' },
      };
    },
  },
  {
    id: 'bonds10', grade: 1, name: 'משלימים ל-10', icon: '🔟', maxLevel: 3, fastSec: 5,
    gen: (lv, rng) => {
      const total = lv === 1 ? 10 : lv === 2 ? int(rng, 5, 10) : int(rng, 10, 20);
      const a = int(rng, 0, total);
      return {
        text: `${a} + ? = ${total}`, say: SAY.missing, answer: String(total - a), kind: 'int',
        hint: { kind: 'dots', groups: [a, total - a], op: '+' },
      };
    },
  },
  {
    id: 'add20', grade: 1, name: 'חיבור עד 20', icon: '➕', maxLevel: 4, fastSec: 6,
    gen: (lv, rng) => {
      // level 1: 10 + small, level 2: no crossing ten, 3-4: crossing ten
      let a: number, b: number;
      if (lv === 1) { a = 10; b = int(rng, 1, 9); if (rng() < 0.5) [a, b] = [b, a]; }
      else if (lv === 2) { a = int(rng, 11, 17); b = int(rng, 1, 9 - (a % 10)); }
      else { a = int(rng, 5, 9); b = int(rng, 11 - a, 9); if (lv === 4 && rng() < 0.5) [a, b] = [b, a]; }
      return { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int', hint: { kind: 'dots', groups: [a, b], op: '+' } };
    },
  },
  {
    id: 'sub20', grade: 1, name: 'חיסור עד 20', icon: '➖', maxLevel: 4, fastSec: 6,
    gen: (lv, rng) => {
      let a: number, b: number;
      if (lv === 1) { a = int(rng, 11, 19); b = a - 10; }
      else if (lv === 2) { a = int(rng, 12, 19); b = int(rng, 1, a % 10); }
      else { a = int(rng, 11, 18); b = int(rng, (a % 10) + 1, 9); }
      return { text: `${a} − ${b} = ?`, say: SAY.sub, answer: String(a - b), kind: 'int', hint: { kind: 'dots', groups: [a, b], op: '-' } };
    },
  },
  {
    id: 'tens', grade: 1, name: 'עשרות ויחידות', icon: '🧱', maxLevel: 3, fastSec: 6,
    gen: (lv, rng) => {
      const t = int(rng, 1, 9), o = int(rng, 0, 9);
      if (lv === 1) return { text: `${t * 10} + ${o} = ?`, say: SAY.add, answer: String(t * 10 + o), kind: 'int', visual: { kind: 'tens', tens: t, ones: o } };
      if (lv === 2) return { text: `${t * 10 + o} = ${t * 10} + ?`, say: SAY.missing, answer: String(o), kind: 'int', hint: { kind: 'tens', tens: t, ones: o } };
      return { text: `${t * 10 + o} = ? + ${o}`, say: SAY.missing, answer: String(t * 10), kind: 'int', hint: { kind: 'tens', tens: t, ones: o } };
    },
  },
  {
    id: 'addTens', grade: 1, name: 'חיבור וחיסור עשרות', icon: '💯', maxLevel: 4, fastSec: 6,
    gen: (lv, rng) => {
      if (lv <= 2) {
        const a = int(rng, 1, 8) * 10, b = int(rng, 1, (100 - a) / 10) * 10;
        return lv === 1
          ? { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int' }
          : { text: `${a + b} − ${b} = ?`, say: SAY.sub, answer: String(a), kind: 'int' };
      }
      const a = int(rng, 11, 79), b = int(rng, 1, Math.floor((99 - a) / 10)) * 10;
      return lv === 3
        ? { text: `${a} + ${b} = ?`, say: SAY.add, answer: String(a + b), kind: 'int' }
        : { text: `${a + b} − ${b} = ?`, say: SAY.sub, answer: String(a), kind: 'int' };
    },
  },
  {
    id: 'seq', grade: 1, name: 'סדרות וקפיצות', icon: '🐸', maxLevel: 4, fastSec: 8,
    gen: (lv, rng) => {
      const step = lv === 1 ? 1 : lv === 2 ? pick(rng, [2, 10]) : lv === 3 ? pick(rng, [2, 5, 10]) : pick(rng, [3, 4, 5, -2, -10]);
      const start = step < 0 ? int(rng, 30, 60) : int(rng, 0, 20);
      const seq = [0, 1, 2, 3].map((i) => start + i * step);
      return { text: `${seq.slice(0, 3).join(', ')}, ?`, say: SAY.next, answer: String(seq[3]), kind: 'int' };
    },
  },
];
