import type { Rng } from '../lib/rng';

/** Pictures shown with a problem (mostly for young levels and hints). */
export type Visual =
  | { kind: 'dots'; groups: number[]; op?: '+' | '-' } // groups of monster dots; for '-', second group is crossed out
  | { kind: 'count'; n: number } // scattered objects to count
  | { kind: 'tens'; tens: number; ones: number } // tens rods + ones cubes
  | { kind: 'fraction'; num: number; den: number } // pie split into den parts, num coloured
  | { kind: 'rect'; w: number; h: number; grid?: boolean } // rectangle with side labels
  | { kind: 'triangle'; base: number; height: number }
  | { kind: 'groups'; groups: number; each: number } // equal groups (multiplication)
  | { kind: 'line'; min: number; max: number; hops?: [number, number][] } // number line with jumps
  | { kind: 'column'; rows: string[]; op: '+' | '−'; result?: string; carry?: string }; // column arithmetic

export type AnswerKind = 'int' | 'decimal' | 'fraction' | 'choice';

export interface Problem {
  skillId: string;
  level: number;
  /** Math expression, written left-to-right, e.g. "3 + 4 = ?" */
  text: string;
  /** Short Hebrew instruction (shown small, read aloud by the speaker button). */
  say: string;
  answer: string;
  kind: AnswerKind;
  choices?: string[];
  visual?: Visual;
  /** Picture shown after a wrong answer. */
  hint?: Visual;
}

export type Generator = (level: number, rng: Rng) => Omit<Problem, 'skillId' | 'level'>;

export interface Skill {
  id: string;
  grade: number; // 1..6
  name: string; // Hebrew, for the parent report
  icon: string; // short symbol for the path map
  maxLevel: number;
  /** Seconds below which a correct answer counts as "fast" (at level 1; scales up with level). */
  fastSec: number;
  gen: Generator;
}
