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

/**
 * Answer options for "shoot the answer" bubbles: the right answer plus 2–3 believable wrong ones
 * (off by one or two, off by ten, digits swapped). Null when the problem can't be bubbles:
 * fractions, decimals, or numbers with four or more digits. Shuffled.
 */
export function bubbleChoices(problem: Problem, rand: () => number = Math.random): string[] | null {
  if (problem.kind === 'choice') {
    const c = problem.choices ?? [];
    return c.length >= 2 && c.length <= 4 && c.every((x) => x.length <= 5) ? shuffle([...c], rand) : null;
  }
  if (problem.kind !== 'int') return null;
  const ans = Number(problem.answer);
  if (!Number.isInteger(ans) || Math.abs(ans) >= 1000) return null;
  const pool = new Set<number>();
  const add = (v: number) => { if (v !== ans && (ans < 0 || v >= 0)) pool.add(v); };
  [1, -1, 2, -2].forEach((d) => add(ans + d));
  if (Math.abs(ans) >= 10) { add(ans + 10); add(ans - 10); }
  const digits = String(Math.abs(ans));
  if (digits.length >= 2) add(Math.sign(ans || 1) * Number(digits.split('').reverse().join('')));
  const wrong = shuffle([...pool], rand).slice(0, ans <= 3 && ans >= 0 ? 2 : 3);
  return shuffle([ans, ...wrong].map(String), rand);
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
