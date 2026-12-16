import { describe, expect, it } from 'vitest';
import { LESSONS } from './lessons';
import { SKILLS } from './skills';
import { parseValue } from './answer';
import { nextProblem } from '../engine/session';
import { setCurrentTopic } from '../engine/adaptive';
import { makeRng } from '../lib/rng';

function evaluate(expr: string): number {
  const js = expr.replace(/(\d+)\/(\d+)/g, '($1/$2)')
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/½/g, '0.5')
    .replace(/(\d+)²/g, '($1**2)').replace(/(\d+)³/g, '($1**3)').replace(/(\d+)%/g, '($1/100)');
  if (!/^[\d\s+\-*/().]+$/.test(js)) throw new Error('unsafe ' + js);
  return Function(`return (${js})`)() as number;
}

describe('lessons', () => {
  it('every topic has a lesson, and every lesson belongs to a topic', () => {
    expect(Object.keys(LESSONS).sort()).toEqual(SKILLS.map((s) => s.id).sort());
  });

  for (const skill of SKILLS) {
    it(`${skill.id}: steps are complete and worked examples are correct`, () => {
      const lesson = LESSONS[skill.id];
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(lesson.steps.length).toBeLessThanOrEqual(4); // short enough for a young child
      expect(lesson.tip.length).toBeGreaterThan(0);
      for (const st of lesson.steps) {
        expect(st.say.length).toBeGreaterThan(10);
        if (!st.expr || st.answer === undefined) continue;
        // "<expression> = ?"
        const m = st.expr.match(/^(.*) = \?$/);
        if (m && !/[a-zA-Z]/.test(m[1]) && !m[1].includes('?') && !m[1].includes(',')) {
          expect(Math.abs(evaluate(m[1]) - parseValue(st.answer)!), st.expr).toBeLessThan(1e-9);
        }
        // "x = <expression> = ?"
        const mx = st.expr.match(/^x = (.*) = \?$/);
        if (mx) expect(evaluate(mx[1]), st.expr).toBe(Number(st.answer));
        // comparisons: "5 ? 3"
        const mc = st.expr.match(/^(\d+) \? (\d+)$/);
        if (mc) {
          const [a, b] = [Number(mc[1]), Number(mc[2])];
          expect(st.answer, st.expr).toBe(a > b ? '>' : a < b ? '<' : '=');
        }
        // missing number: "a + ? = b", "a × ? = b"
        const mm = st.expr.match(/^(\d+) ([+×]) \? = (\d+)$/);
        if (mm) {
          const [a, op, b] = [Number(mm[1]), mm[2], Number(mm[3])];
          expect(op === '+' ? a + Number(st.answer) : a * Number(st.answer), st.expr).toBe(b);
        }
      }
    });
  }
});

describe('new topics wait for their lesson', () => {
  it('gives only review problems until the current topic lesson is seen', () => {
    const p = setCurrentTopic({}, 'mulIntro');
    const seen = SKILLS.slice(0, SKILLS.findIndex((s) => s.id === 'mulIntro')).map((s) => s.id);
    const rng = makeRng(3);
    for (let i = 0; i < 200; i++) expect(nextProblem(p, rng, { lessonsSeen: seen }).skillId).not.toBe('mulIntro');
    const after = Array.from({ length: 50 }, () => nextProblem(p, rng, { lessonsSeen: [...seen, 'mulIntro'] }).skillId);
    expect(after.filter((id) => id === 'mulIntro').length).toBeGreaterThan(25);
  });
});
