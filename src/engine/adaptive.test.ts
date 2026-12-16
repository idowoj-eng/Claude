import { describe, expect, it } from 'vitest';
import { SKILLS, SKILL_BY_ID } from '../curriculum/skills';
import { frontierIndex, getState, newSkillState, recordAnswer, resetSkill, setCurrentTopic, type Progress } from './adaptive';
import { nextProblem } from './session';
import { makeRng } from '../lib/rng';

/** Simulate a child answering problems from nextProblem. */
function play(p: Progress, n: number, answer: (pr: { level: number; skillId: string }) => { ok: boolean; sec: number }, seed = 1) {
  const rng = makeRng(seed);
  for (let i = 0; i < n; i++) {
    const pr = nextProblem(p, rng);
    const { ok, sec } = answer(pr);
    p = { ...p, [pr.skillId]: recordAnswer(getState(p, pr.skillId), pr.skillId, pr.level, ok, sec) };
  }
  return p;
}

describe('adaptive engine', () => {
  it('a fast, accurate child finishes an easy topic within one short round', () => {
    const skill = SKILL_BY_ID['add10'];
    let s = newSkillState();
    let answers = 0;
    while (!s.mastered && answers < 50) {
      s = recordAnswer(s, 'add10', Math.round(s.level), true, 2);
      answers++;
    }
    expect(s.mastered).toBe(true);
    expect(answers).toBeLessThanOrEqual(skill.maxLevel - 1 + 3);
  });

  it('a slower but accurate child still masters, taking longer', () => {
    let s = newSkillState();
    let answers = 0;
    while (!s.mastered && answers < 100) {
      s = recordAnswer(s, 'add10', Math.round(s.level), true, 30);
      answers++;
    }
    expect(s.mastered).toBe(true);
    expect(answers).toBeGreaterThan(8);
    expect(answers).toBeLessThan(25);
  });

  it('mistakes lower the difficulty and reset streaks', () => {
    let s = { ...newSkillState(), level: 3, topStreak: 0 };
    s = recordAnswer(s, 'add10', 3, false, 5);
    expect(s.level).toBe(2);
    expect(s.topStreak).toBe(0);
    expect(s.mistakes).toBe(1);
  });

  it('never skips a topic: skills are mastered strictly in order', () => {
    let p: Progress = {};
    const order: string[] = [];
    const rng = makeRng(42);
    for (let i = 0; i < 2000; i++) {
      const before = frontierIndex(p);
      const pr = nextProblem(p, rng);
      p = { ...p, [pr.skillId]: recordAnswer(getState(p, pr.skillId), pr.skillId, pr.level, true, 1) };
      const after = frontierIndex(p);
      expect(after - before).toBeLessThanOrEqual(1);
      if (after > before) order.push(SKILLS[before].id);
    }
    expect(order).toEqual(SKILLS.slice(0, order.length).map((s) => s.id));
    expect(frontierIndex(p)).toBe(SKILLS.length); // a perfect child eventually finishes everything
  });

  it('a perfect, fast child gets through all 1st-grade topics in a few rounds', () => {
    const p = play({}, 120, () => ({ ok: true, sec: 1 }));
    const firstG2 = SKILLS.findIndex((s) => s.grade === 2);
    expect(frontierIndex(p)).toBeGreaterThanOrEqual(firstG2);
  });

  it('a child who keeps getting it wrong stays on the same topic', () => {
    const p = play({}, 60, () => ({ ok: false, sec: 5 }));
    expect(frontierIndex(p)).toBe(0);
    expect(getState(p, SKILLS[0].id).level).toBe(1);
  });

  it('parent can set the current topic and reset a topic', () => {
    let p = setCurrentTopic({}, 'timesAll');
    expect(SKILLS[frontierIndex(p)].id).toBe('timesAll');
    p = setCurrentTopic(p, 'add20');
    expect(SKILLS[frontierIndex(p)].id).toBe('add20');
    p = resetSkill(p, 'compare');
    expect(SKILLS[frontierIndex(p)].id).toBe('compare');
  });
});
