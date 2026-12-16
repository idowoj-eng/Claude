import { gcd, int, pick } from '../lib/rng';
import type { Skill } from './types';
import { SAY, fix } from './helpers';

export const grade4: Skill[] = [
  {
    id: 'mul2x1', grade: 4, name: 'כפל במספר חד-ספרתי', icon: '✖️', maxLevel: 3, fastSec: 20,
    gen: (lv, rng) => {
      const a = lv === 1 ? int(rng, 11, 29) : lv === 2 ? int(rng, 21, 99) : int(rng, 101, 999);
      const b = int(rng, 2, 9);
      return { text: `${a} × ${b} = ?`, say: SAY.solve, answer: String(a * b), kind: 'int' };
    },
  },
  {
    id: 'divLong', grade: 4, name: 'חילוק ארוך', icon: '➗', maxLevel: 3, fastSec: 20,
    gen: (lv, rng) => {
      const d = int(rng, 2, 9);
      const q = lv === 1 ? int(rng, 11, 30) : lv === 2 ? int(rng, 11, 99) : int(rng, 100, 250);
      return { text: `${d * q} ÷ ${d} = ?`, say: SAY.solve, answer: String(q), kind: 'int' };
    },
  },
  {
    id: 'mul2x2', grade: 4, name: 'כפל דו-ספרתי', icon: '🏋️', maxLevel: 3, fastSec: 30,
    gen: (lv, rng) => {
      const a = int(rng, 11, lv === 1 ? 19 : 99);
      const b = lv === 1 ? int(rng, 11, 19) : lv === 2 ? int(rng, 1, 9) * 10 + 1 : int(rng, 12, 99);
      return { text: `${a} × ${b} = ?`, say: SAY.solve, answer: String(a * b), kind: 'int' };
    },
  },
  {
    id: 'fracEquiv', grade: 4, name: 'שברים שקולים', icon: '🟰', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      let den = int(rng, 2, 6), num = int(rng, 1, den - 1);
      const g = gcd(num, den); num /= g; den /= g;
      const k = int(rng, 2, lv === 1 ? 3 : 5);
      if (lv === 3) return { text: `${num * k}/${den * k} = ?`, say: 'צמצמו את השבר', answer: `${num}/${den}`, kind: 'fraction', hint: { kind: 'fraction', num, den } };
      return rng() < 0.5 || lv === 1
        ? { text: `${num}/${den} = ?/${den * k}`, say: SAY.missing, answer: String(num * k), kind: 'int', hint: { kind: 'fraction', num, den } }
        : { text: `${num}/${den} = ${num * k}/?`, say: SAY.missing, answer: String(den * k), kind: 'int', hint: { kind: 'fraction', num, den } };
    },
  },
  {
    id: 'fracAddSame', grade: 4, name: 'חיבור שברים (מכנה שווה)', icon: '🍕', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      const den = int(rng, 3, 12);
      const a = int(rng, 1, den - 1), b = int(rng, 1, lv === 1 ? den - a || 1 : den - 1);
      if (lv === 3 && a > b) return { text: `${a}/${den} − ${b}/${den} = ?`, say: SAY.sub, answer: `${a - b}/${den}`, kind: 'fraction' };
      return { text: `${a}/${den} + ${b}/${den} = ?`, say: SAY.add, answer: `${a + b}/${den}`, kind: 'fraction', hint: { kind: 'fraction', num: a + b > den ? den : a + b, den } };
    },
  },
  {
    id: 'fracOfNum', grade: 4, name: 'שבר מכמות', icon: '🍬', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      const den = lv === 1 ? pick(rng, [2, 4]) : int(rng, 2, 10);
      const num = lv === 1 ? 1 : int(rng, 1, den - 1);
      const whole = den * int(rng, 2, lv === 3 ? 12 : 6);
      return { text: `${num}/${den} × ${whole} = ?`, say: 'כמה זה החלק הזה מהכמות?', answer: String((whole / den) * num), kind: 'int' };
    },
  },
  {
    id: 'decIntro', grade: 4, name: 'מספרים עשרוניים', icon: '🔹', maxLevel: 3, fastSec: 12,
    gen: (lv, rng) => {
      if (lv === 1) { const t = int(rng, 1, 9); return { text: `${t}/10 = ?`, say: 'כתבו כמספר עשרוני', answer: String(t / 10), kind: 'decimal' }; }
      const a = int(rng, 1, 9) / 10 + (lv === 3 ? int(rng, 0, 9) : 0), b = int(rng, 1, 9) / 10;
      return { text: `${fix(a)} + ${b} = ?`, say: SAY.add, answer: String(fix(a + b)), kind: 'decimal' };
    },
  },
];
