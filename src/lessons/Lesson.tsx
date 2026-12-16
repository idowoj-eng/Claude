import { useEffect, useRef, useState } from 'react';
import { LESSONS } from '../curriculum/lessons';
import { SKILL_BY_ID, makeProblem } from '../curriculum/skills';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { ProblemView } from '../ui/ProblemView';
import { SpeakButton } from '../ui/SpeakButton';
import { TopBar } from '../ui/TopBar';
import { Visual } from '../ui/Visual';
import { useQuestion } from '../ui/useQuestion';

/** Practice problems after the explanation: the first ones with help, the last one alone. */
const PRACTICE = 3;
const GUIDED = 2;

/**
 * A lesson, played with the game's own pieces: his monster is the coach in the arena,
 * the explanation appears on the answer board, and practice is a training battle against
 * a sleepy training monster (3 hits). Answers in practice count toward the topic.
 */
export function Lesson({ skillId, onDone, onExit, replay }: { skillId: string; onDone: () => void; onExit: () => void; replay?: boolean }) {
  const profile = useCurrent()!;
  const answer = useStore((s) => s.answer);
  const addCoins = useStore((s) => s.addCoins);
  const lesson = LESSONS[skillId];
  const skill = SKILL_BY_ID[skillId];
  const mine = profile.monsters[profile.active] ?? profile.monsters[0];

  const [phase, setPhase] = useState<'intro' | 'show' | 'practice' | 'done'>('intro');
  const [step, setStep] = useState(0);
  const [hp, setHp] = useState(PRACTICE);
  const [anim, setAnim] = useState<'idle' | 'attack' | 'miss'>('idle');
  const [bubble, setBubble] = useState<string | null>(null);
  const q = useQuestion(() => makeProblem(skillId, 1));
  const [showHint, setShowHint] = useState(true);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const practiceNo = PRACTICE - hp; // 0-based index of the current practice problem
  const guided = practiceNo < GUIDED;

  // Read each explanation step aloud when it appears.
  useEffect(() => {
    if (phase === 'show') speak(lesson.steps[step].say);
    if (phase === 'intro') speak(`נושא חדש: ${skill.name}! בואו נלמד ביחד.`);
    if (phase === 'done') speak('כל הכבוד! למדת נושא חדש.');
  }, [phase, step, lesson, skill]);

  // Each practice problem: help is on for the guided ones.
  useEffect(() => {
    if (phase !== 'practice') return;
    setShowHint(guided);
    setBubble(guided ? lesson.tip : null);
    if (guided) speak(lesson.tip);
  }, [phase, practiceNo, guided, lesson.tip]);

  const startPractice = () => {
    play('tap');
    q.load(makeProblem(skillId, 1));
    setPhase('practice');
  };

  const submit = (value = q.input) => {
    if (q.feedback === 'right' || q.feedback === 'reveal') return;
    const { ok, tryNo, seconds } = q.check(value);
    if (tryNo === 0 && !replay) answer(q.problem, ok, seconds);
    if (ok) {
      play('correct');
      q.setFeedback('right');
      setAnim('attack');
      addCoins(1);
      later(() => play('hit'), 250);
      later(() => {
        const left = hp - 1;
        setHp(left);
        setAnim('idle');
        if (left <= 0) { play('win'); setPhase('done'); }
        else q.load(makeProblem(skillId, 1));
      }, 900);
    } else {
      play('wrong');
      q.setTries(tryNo + 1);
      setShowHint(true);
      setBubble(lesson.tip);
      speak(lesson.tip);
      if (tryNo + 1 >= 2) {
        q.setFeedback('reveal');
        // Show the answer, then try a fresh problem of the same kind (the training monster isn't hit).
        later(() => q.load(makeProblem(skillId, 1)), 2600);
      } else {
        q.setFeedback('wrong');
        setAnim('miss');
        later(() => { q.setInput(''); q.setFeedback('none'); setAnim('idle'); }, 700);
      }
    }
  };

  const coach = (size = 120, cls = 'bob') => <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={size} flip className={cls} />;

  if (phase === 'intro') {
    return (
      <div className="screen lesson">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <div className="lesson-badge">🎓</div>
          <div className="lesson-topic"><span className="topic-icon">{skill.icon}</span> {skill.name}</div>
          {coach(170, 'dance')}
          <div className="instruction"><SpeakButton text={`נושא חדש: ${skill.name}! בואו נלמד ביחד.`} big /><span>נושא חדש!</span></div>
          <button className="btn huge go" onClick={() => { play('tap'); setPhase('show'); }} aria-label="התחל">▶</button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="screen lesson">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          {coach(170, 'dance')}
          <div className="big-emoji">🎓✨</div>
          <div className="lesson-topic"><span className="topic-icon">{skill.icon}</span> {skill.name}</div>
          <div className="earned">+{PRACTICE} 🪙</div>
          <button className="btn huge go" onClick={onDone} aria-label="המשך">{replay ? '✔' : '⚔️'}</button>
        </div>
      </div>
    );
  }

  if (phase === 'show') {
    const st = lesson.steps[step];
    const last = step === lesson.steps.length - 1;
    const parts = st.expr?.split('?') ?? [];
    return (
      <div className="screen lesson">
        <TopBar onBack={onExit}>
          <div className="step-dots">{lesson.steps.map((_, i) => <span key={i} className={i <= step ? 'on' : ''} />)}<span className="practice-dot" /></div>
        </TopBar>
        <div className="arena lesson-arena">
          <div className="fighter me talking">{coach()}</div>
          <div className="speech">
            <SpeakButton text={st.say} />
            <span>{st.text ?? ''}</span>
          </div>
        </div>
        <div className="lesson-board" key={step}>
          {st.visual && <div className="visual-wrap"><Visual v={st.visual} /></div>}
          {st.expr && (
            <div className="expr reveal-in" dir="ltr">
              {parts.map((t, i) => (
                <span key={i}>{t}{i < parts.length - 1 && <span className={`slot ${st.answer ? 'right' : ''}`}>{(st.answer ?? '\u00a0').replace(/-/g, '−')}</span>}</span>
              ))}
            </div>
          )}
        </div>
        <div className="row lesson-nav">
          <button className="btn big" disabled={step === 0} onClick={() => { play('tap'); setStep(step - 1); }} aria-label="אחורה">▶</button>
          <button className="btn big go" onClick={() => (last ? startPractice() : (play('tap'), setStep(step + 1)))} aria-label="הבא">{last ? '🥊' : '◀'}</button>
        </div>
      </div>
    );
  }

  // practice: a training battle
  return (
    <div className="screen lesson battle">
      <TopBar onBack={onExit}>
        <div className="lesson-topic small"><span className="topic-icon">{skill.icon}</span> {guided ? '🤝' : '💪'}</div>
      </TopBar>
      <div className="arena">
        <div className={`fighter me ${anim === 'attack' ? 'lunge' : anim === 'miss' ? 'wobble' : 'bob'}`}>{coach(120, '')}</div>
        <div className="vs">
          <div className="hpbar"><div style={{ width: `${(hp / PRACTICE) * 100}%` }} /></div>
          {bubble && <div className="speech tip"><SpeakButton text={bubble} /><span>{bubble}</span></div>}
        </div>
        <div className={`fighter enemy ${q.feedback === 'right' ? 'hit' : 'bob'}`}>
          <Monster species="rocky" size={110} mood={q.feedback === 'right' ? 'hurt' : 'sleep'} />
          <div className="dummy-tag">🎯</div>
          {q.feedback === 'right' && <div className="boom">💥</div>}
        </div>
      </div>
      <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={showHint} />
    </div>
  );
}
