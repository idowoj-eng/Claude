import { SKILLS, makeProblem } from '../curriculum/skills';
import type { Problem } from '../curriculum/types';
import { defaultRng, pick, type Rng } from '../lib/rng';
import { frontierIndex, getState, type Progress } from './adaptive';

export const ROUND_SIZE = 10;

/**
 * Pick the next problem: mostly the current topic, some review of finished topics,
 * and once in a while a slightly harder "stretch" problem.
 */
export function nextProblem(p: Progress, rng: Rng = defaultRng, opts: { stretch?: boolean; lessonsSeen?: string[] } = {}): Problem {
  const fi = frontierIndex(p);
  const mastered = SKILLS.slice(0, fi);
  if (fi >= SKILLS.length) {
    // Everything finished: mixed review of the harder half.
    const sk = pick(rng, SKILLS.slice(Math.floor(SKILLS.length / 2)));
    return makeProblem(sk.id, sk.maxLevel, rng);
  }
  const current = SKILLS[fi];
  const st = getState(p, current.id);
  const r = rng();
  // A new topic waits for its lesson: until then, review finished topics (mostly the latest).
  const waitingForLesson = opts.lessonsSeen !== undefined && !opts.lessonsSeen.includes(current.id);
  if (waitingForLesson && mastered.length > 0) {
    const sk = rng() < 0.6 ? mastered[mastered.length - 1] : pick(rng, mastered.slice(-6));
    return makeProblem(sk.id, sk.maxLevel, rng);
  }
  if (mastered.length > 0 && r < 0.2) {
    // Review, biased toward recent topics.
    const recent = mastered.slice(-6);
    const sk = rng() < 0.7 ? pick(rng, recent) : pick(rng, mastered);
    return makeProblem(sk.id, sk.maxLevel, rng);
  }
  if (opts.stretch !== false && r > 0.9) return makeProblem(current.id, st.level + 1, rng);
  return makeProblem(current.id, st.level, rng);
}
