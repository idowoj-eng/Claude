import { useCallback, useRef, useState } from 'react';
import type { Problem } from '../curriculum/types';
import { isCorrect } from '../curriculum/answer';

export type Feedback = 'none' | 'right' | 'wrong' | 'reveal';

/** Shared state for one question at a time: typed input, timing, tries and feedback. */
export function useQuestion(first: () => Problem) {
  const [problem, setProblem] = useState<Problem>(first);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<Feedback>('none');
  const [tries, setTries] = useState(0);
  const started = useRef(performance.now());

  const load = useCallback((p: Problem) => {
    setProblem(p);
    setInput('');
    setFeedback('none');
    setTries(0);
    started.current = performance.now();
  }, []);

  /** Check an answer. Returns whether it was right, the try number (0 = first) and seconds taken. */
  const check = useCallback((value: string) => {
    const ok = isCorrect(problem, value);
    const seconds = (performance.now() - started.current) / 1000;
    return { ok, tryNo: tries, seconds };
  }, [problem, tries]);

  return { problem, input, setInput, feedback, setFeedback, tries, setTries, load, check };
}
