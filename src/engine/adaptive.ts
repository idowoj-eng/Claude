import { SKILLS, SKILL_BY_ID } from '../curriculum/skills';

export interface SkillState {
  /** Current difficulty, 1..skill.maxLevel (fractional, rounded when making problems). */
  level: number;
  attempts: number;
  correct: number;
  /** Correct answers in a row at the skill's top level. */
  topStreak: number;
  /** Fast correct answers in a row at the top level. */
  fastTopStreak: number;
  mistakes: number;
  mastered: boolean;
  masteredBy?: 'play' | 'parent';
  /** Results of the last answers (1 = right, 0 = wrong), newest last, max 20. */
  recent: number[];
}

export type Progress = Record<string, SkillState>;

/** Mastery rule: 5 right in a row at the top level, or 3 fast ones in a row with no mistakes yet. */
export const MASTER_STREAK = 5;
export const FAST_MASTER_STREAK = 3;

export const newSkillState = (): SkillState => ({
  level: 1, attempts: 0, correct: 0, topStreak: 0, fastTopStreak: 0, mistakes: 0, mastered: false, recent: [],
});

export const getState = (p: Progress, id: string): SkillState => p[id] ?? newSkillState();

/** Seconds that count as "fast" for this skill at this level. Harder levels get more time. */
export const fastLimit = (skillId: string, level: number) => SKILL_BY_ID[skillId].fastSec * (1 + 0.25 * (level - 1));

/**
 * Update one skill after an answer.
 * - Fast and right: jump a whole level (an easy topic is over in one short round).
 * - Right but slow: creep up a third of a level.
 * - Wrong: drop a level and reset the streaks. Mastered skills stay mastered (it was a review slip).
 */
export function recordAnswer(state: SkillState, skillId: string, problemLevel: number, correct: boolean, seconds: number): SkillState {
  const skill = SKILL_BY_ID[skillId];
  const s: SkillState = { ...state, recent: [...state.recent, correct ? 1 : 0].slice(-20) };
  s.attempts++;
  const fast = correct && seconds <= fastLimit(skillId, problemLevel);
  const atTop = problemLevel >= skill.maxLevel;

  if (correct) {
    s.correct++;
    s.level = Math.min(skill.maxLevel, s.level + (fast ? 1 : 0.34));
    if (atTop) {
      s.topStreak++;
      s.fastTopStreak = fast ? s.fastTopStreak + 1 : 0;
    }
  } else {
    s.mistakes++;
    s.level = Math.max(1, s.level - 1);
    s.topStreak = 0;
    s.fastTopStreak = 0;
  }

  if (!s.mastered && (s.topStreak >= MASTER_STREAK || (s.fastTopStreak >= FAST_MASTER_STREAK && s.mistakes === 0))) {
    s.mastered = true;
    s.masteredBy = 'play';
  }
  return s;
}

/** Index of the first skill not yet mastered: the topic he is learning now. */
export function frontierIndex(p: Progress): number {
  const i = SKILLS.findIndex((sk) => !getState(p, sk.id).mastered);
  return i === -1 ? SKILLS.length : i;
}

export const isUnlocked = (p: Progress, id: string) => SKILLS.findIndex((s) => s.id === id) <= frontierIndex(p);

/** Parent: make `id` the current topic. Earlier topics count as done, it and later ones are open again. */
export function setCurrentTopic(p: Progress, id: string): Progress {
  const target = SKILLS.findIndex((s) => s.id === id);
  const out: Progress = { ...p };
  SKILLS.forEach((sk, i) => {
    const st = getState(p, sk.id);
    if (i < target && !st.mastered) out[sk.id] = { ...st, mastered: true, masteredBy: 'parent', level: sk.maxLevel };
    if (i >= target && st.mastered) out[sk.id] = { ...st, mastered: false, masteredBy: undefined, topStreak: 0, fastTopStreak: 0 };
  });
  return out;
}

/** Parent: practise a topic again from the start (keeps its history counts). */
export function resetSkill(p: Progress, id: string): Progress {
  const st = getState(p, id);
  // Later topics are not touched; the frontier simply moves back to this topic.
  return { ...p, [id]: { ...st, level: 1, mastered: false, masteredBy: undefined, topStreak: 0, fastTopStreak: 0, mistakes: 0 } };
}

export const accuracy = (s: SkillState) => (s.attempts ? s.correct / s.attempts : 0);
