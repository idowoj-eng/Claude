import { grade1 } from './grade1';
import { grade2 } from './grade2';
import { grade3 } from './grade3';
import { grade4 } from './grade4';
import { grade5 } from './grade5';
import { grade6 } from './grade6';
import type { Problem, Skill } from './types';
import { defaultRng, type Rng } from '../lib/rng';

/** Every skill in learning order. Each skill requires the one before it (no skipping). */
export const SKILLS: Skill[] = [...grade1, ...grade2, ...grade3, ...grade4, ...grade5, ...grade6];
export const SKILL_BY_ID: Record<string, Skill> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const skillIndex = (id: string) => SKILLS.findIndex((s) => s.id === id);

export function makeProblem(skillId: string, level: number, rng: Rng = defaultRng): Problem {
  const skill = SKILL_BY_ID[skillId];
  const lv = Math.max(1, Math.min(skill.maxLevel, Math.round(level)));
  return { skillId, level: lv, ...skill.gen(lv, rng) };
}
