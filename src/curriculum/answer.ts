import type { Problem } from './types';

/** Turn typed text into a number; supports "3/4", "-2", "0.5", "1.5" and unicode minus. */
export function parseValue(raw: string): number | null {
  const s = raw.trim().replace(/−/g, '-').replace(/,/g, '.');
  if (!s) return null;
  if (s.includes('/')) {
    const [a, b] = s.split('/');
    const num = Number(a), den = Number(b);
    if (!a || !b || !Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    return num / den;
  }
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
}

/**
 * Is the answer right? Choices must match exactly. Numbers compare by value, so
 * 2/4 is accepted for 1/2 and 0.50 for 0.5 (a fraction answer may also be a whole number, like 4/4 = 1).
 */
export function isCorrect(problem: Problem, given: string): boolean {
  if (problem.kind === 'choice') return given === problem.answer;
  const want = parseValue(problem.answer);
  const got = parseValue(given);
  if (want === null || got === null) return false;
  return Math.abs(want - got) < 1e-6;
}
