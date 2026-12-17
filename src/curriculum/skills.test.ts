import { describe, expect, it } from 'vitest';
import { SKILLS, makeProblem } from './skills';
import { isCorrect, parseValue } from './answer';
import { makeRng } from '../lib/rng';

/** Evaluate an expression like "3 + 4 × 2" or "(−3) − 5" safely, for checking generators. */
function evaluate(expr: string): number {
  const js = expr.replace(/(\d+)\/(\d+)/g, '($1/$2)')
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/½/g, '0.5')
    .replace(/(\d+)²/g, '($1**2)').replace(/(\d+)³/g, '($1**3)').replace(/\^/g, '**')
    .replace(/(\d+)%/g, '($1/100)');
  if (!/^[\d\s+\-*/().]+$/.test(js)) throw new Error('unsafe ' + js);
  return Function(`return (${js})`)() as number;
}

describe('every skill generator', () => {
  for (const skill of SKILLS) {
    it(`${skill.id}: valid problems at every level`, () => {
      const rng = makeRng(skill.id.length * 7919);
      for (let lv = 1; lv <= skill.maxLevel; lv++) {
        for (let i = 0; i < 300; i++) {
          const p = makeProblem(skill.id, lv, rng);
          expect(p.level).toBe(lv);
          expect(p.say.length).toBeGreaterThan(0);
          expect(p.answer).not.toBe('');
          if (p.kind === 'choice') {
            expect(p.choices).toContain(p.answer);
            expect(new Set(p.choices).size).toBe(p.choices!.length);
            continue;
          }
          const v = parseValue(p.answer);
          expect(v, `${p.text} -> ${p.answer}`).not.toBeNull();
          expect(Number.isFinite(v)).toBe(true);
          // Before grade 6 (negative numbers), answers are never negative.
          if (skill.grade < 6) expect(v!, p.text).toBeGreaterThanOrEqual(0);
          if (p.kind === 'int') expect(Number.isInteger(v), p.text).toBe(true);
          expect(isCorrect(p, p.answer)).toBe(true);
          // Where the problem is "<expression> = ?", the answer must equal the expression.
          const m = p.text.match(/^(.*) = \?$/);
          if (m && !/[a-zA-Z]/.test(m[1]) && !m[1].includes('?')) {
            expect(Math.abs(evaluate(m[1]) - v!), p.text).toBeLessThan(1e-6);
          }
          // "x" equations: substitute the answer and check both sides.
          if (p.text.includes('x') && skill.id.startsWith('eq')) {
            const [lhs, rhs] = p.text.split(' = ');
            const sub = (s: string) => evaluate(s.replace(/(\d)x/g, `$1*(${v})`).replace(/x/g, `(${v})`));
            expect(Math.abs(sub(lhs) - sub(rhs)), p.text).toBeLessThan(1e-6);
          }
        }
      }
    });
  }
});

describe('answer checking', () => {
  const frac = { skillId: 'x', level: 1, text: '', say: 's', answer: '1/2', kind: 'fraction' as const };
  it('accepts equivalent fractions and decimals', () => {
    expect(isCorrect(frac, '2/4')).toBe(true);
    expect(isCorrect(frac, '0.5')).toBe(true);
    expect(isCorrect(frac, '1/3')).toBe(false);
    expect(isCorrect(frac, '1/')).toBe(false);
  });
  it('handles negatives with either minus sign', () => {
    const p = { ...frac, answer: '-3', kind: 'int' as const };
    expect(isCorrect(p, '−3')).toBe(true);
    expect(isCorrect(p, '3')).toBe(false);
  });
});

describe('answer bubbles', () => {
  it('give the right answer plus distinct wrong ones, or null when they cannot be bubbles', async () => {
    const { bubbleChoices } = await import('./answer');
    let seen = 0;
    for (const skill of SKILLS) {
      for (let level = 1; level <= skill.maxLevel; level++) {
        for (let n = 0; n < 5; n++) {
          const p = { ...skill.gen(level, makeRng(level * 100 + n)), skillId: skill.id, level };
          const c = bubbleChoices(p);
          if (!c) { expect(['fraction', 'decimal', 'int', 'choice']).toContain(p.kind); continue; }
          seen++;
          expect(c.length).toBeGreaterThanOrEqual(2);
          expect(c.length).toBeLessThanOrEqual(4);
          expect(new Set(c).size).toBe(c.length);
          expect(c.filter((x) => isCorrect(p, x)).length).toBe(1);
        }
      }
    }
    expect(seen).toBeGreaterThan(200);
  });
});
