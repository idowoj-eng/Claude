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
import { Arena } from '../battle/Arena';
import { answerPower } from '../battle/physics';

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
  const [power, setPower] = useState(0);
  const [solved, setSolved] = useState(0);
  const updateProfile = useStore((s) => s.updateProfile);
  const [tutorial, setTutorial] = useState(!profile.battleTutorialSeen);
  const [bubble, setBubble] = useState<string | null>(null);
  const q = useQuestion(() => makeProblem(skillId, 1));
  const [showHint, setShowHint] = useState(true);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const practiceNo = solved; // how many practice problems he has finished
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

  const arm = (p: number) => {
    setPower(p);
    play('charge');
    if (tutorial) speak('מושכים את המפלצת אחורה, ומשחררים!');
  };

  const onLaunch = () => {
    setPower(0);
    setSolved((n) => n + 1);
    q.load(makeProblem(skillId, 1));
    if (tutorial) {
      setTutorial(false);
      updateProfile(profile.id, (p) => ({ ...p, battleTutorialSeen: true }));
    }
  };

  // The training monster needs 3 hits, whatever the damage.
  const onHit = () => {
    setHp((h) => {
      const left = h - 1;
      if (left <= 0) later(() => { play('win'); setPhase('done'); }, 600);
      return Math.max(0, left);
    });
  };

  const submit = (value = q.input) => {
    if (q.feedback === 'right' || q.feedback === 'reveal' || power > 0) return;
    const { ok, tryNo, seconds } = q.check(value);
    if (tryNo === 0 && !replay) answer(q.problem, ok, seconds);
    if (ok) {
      play('correct');
      q.setFeedback('right');
      addCoins(1);
      later(() => arm(answerPower(true, false, 1)), 250);
    } else {
      play('wrong');
      q.setTries(tryNo + 1);
      setShowHint(true);
      setBubble(lesson.tip);
      speak(lesson.tip);
      if (tryNo + 1 >= 2) {
        q.setFeedback('reveal');
        // Show the answer, then a weak launch so he's never stuck.
        later(() => arm(answerPower(false, false, 0)), 1600);
      } else {
        q.setFeedback('wrong');
        later(() => { q.setInput(''); q.setFeedback('none'); }, 700);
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

  // practice: a training battle with the slingshot (the training monster never attacks)
  return (
    <div className="screen lesson battle battle2">
      <TopBar onBack={onExit}>
        <div className="lesson-topic small"><span className="topic-icon">{skill.icon}</span> {guided ? '🤝' : '💪'}</div>
      </TopBar>
      <div className="arena-wrap">
        <Arena
          player={{ species: mine.species, stage: stageFor(mine.level) as 1 | 2 | 3 }}
          enemy={{ species: 'rocky', stage: 1, sleepy: true }}
          power={power} enemyAttacks={false} chargeSeconds={30} tutorial={tutorial}
          hp={hp} maxHp={PRACTICE} onLaunch={onLaunch} onHit={onHit}
        />
        {bubble && <div className="speech tip floating"><SpeakButton text={bubble} /><span>{bubble}</span></div>}
      </div>
      <div className={`problem-area ${power > 0 ? 'dim' : ''}`}>
        {power > 0 && <div className="aim-prompt"><SpeakButton text="מושכים את המפלצת אחורה, ומשחררים!" /><span>🎯 משכו ושחררו!</span></div>}
        <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={showHint} />
      </div>
    </div>
  );
}
