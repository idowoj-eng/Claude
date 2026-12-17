import type { Problem } from '../curriculum/types';
import { SKILL_BY_ID } from '../curriculum/skills';
import { mathToHebrew } from '../lib/speech';
import { Keypad } from './Keypad';
import { SpeakButton } from './SpeakButton';
import { Visual } from './Visual';

interface Props {
  problem: Problem;
  input: string;
  setInput: (v: string) => void;
  onSubmit: (value?: string) => void;
  feedback: 'none' | 'right' | 'wrong' | 'reveal';
  showHint: boolean;
  /** Big answer buttons (battles): shown instead of the keypad. A wrong one greys out; 'glow' marks the revealed answer. */
  choices?: { value: string; state: 'live' | 'wrong' | 'glow' }[];
}

/** Shows the expression with the "?" box, the picture, and the keypad or answer buttons. */
export function ProblemView({ problem, input, setInput, onSubmit, feedback, showHint, choices }: Props) {
  const parts = problem.text.split('?');
  const slotText = feedback === 'reveal' ? problem.answer : input || '\u00a0';
  const slot = (
    <span className={`slot ${feedback}`}>{slotText.replace(/-/g, '−')}</span>
  );
  const visual = showHint && problem.hint ? problem.hint : problem.visual;
  const grade = SKILL_BY_ID[problem.skillId]?.grade ?? 1;
  const busy = feedback === 'right' || feedback === 'reveal';

  return (
    <div className={`problem ${problem.kind === 'choice' || choices ? 'chosen' : 'typed'}`} data-answer={import.meta.env.DEV ? problem.answer : undefined} data-kind={import.meta.env.DEV ? problem.kind : undefined} data-skill={import.meta.env.DEV ? problem.skillId : undefined}>
      <div className="instruction">
        <SpeakButton text={`${problem.say} ${mathToHebrew(problem.text)}`} />
        <span>{problem.say}</span>
      </div>
      {visual && <div className={`visual-wrap ${showHint ? 'hint' : ''}`}><Visual v={visual} /></div>}
      <div className={`expr ${feedback === 'wrong' ? 'shake' : ''}`} dir="ltr">
        {parts.map((t, i) => (
          <span key={i}>{t}{i < parts.length - 1 && slot}</span>
        ))}
      </div>
      {choices ? (
        <div className="big-choices" dir="ltr">
          {choices.map((c) => (
            <button key={c.value} className={`big-choice ${c.state}`} disabled={c.state === 'wrong' || feedback === 'right'}
              data-value={c.value} onClick={() => { setInput(c.value); onSubmit(c.value); }}>
              {c.value.replace(/-/g, '−')}
            </button>
          ))}
        </div>
      ) : problem.kind === 'choice' ? (
        <div className="choices" dir="ltr">
          {problem.choices!.map((c) => (
            <button key={c} className="choice" disabled={busy} onClick={() => { setInput(c); onSubmit(c); }}>{c}</button>
          ))}
        </div>
      ) : (
        <Keypad
          value={input} onChange={setInput} onSubmit={() => onSubmit()} disabled={busy}
          allowFraction={problem.kind === 'fraction'}
          allowDecimal={problem.kind === 'decimal' || (grade >= 5 && problem.kind !== 'fraction')}
          allowMinus={grade >= 6}
        />
      )}
    </div>
  );
}
