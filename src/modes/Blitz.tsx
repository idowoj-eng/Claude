import { useEffect, useRef, useState } from 'react';
import { nextProblem } from '../engine/session';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { ProblemView } from '../ui/ProblemView';
import { useQuestion } from '../ui/useQuestion';
import { TopBar } from '../ui/TopBar';
import { Monster } from '../monsters/Monster';

const SECONDS = 60;

/** Answer as many as possible in 60 seconds. */
export function Blitz({ onExit, onReplay }: { onExit: () => void; onReplay: () => void }) {
  const profile = useCurrent()!;
  const answer = useStore((s) => s.answer);
  const addCoins = useStore((s) => s.addCoins);
  const updateProfile = useStore((s) => s.updateProfile);
  const latest = () => useStore.getState().profiles.find((p) => p.id === profile.id)!;
  // New topics wait for their lesson (in battle), so blitz uses topics he has been taught.
  const pick = () => nextProblem(latest().progress, undefined, { stretch: false, lessonsSeen: latest().lessonsSeen });
  const q = useQuestion(pick);
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState(SECONDS);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [record, setRecord] = useState(false);
  const scoreRef = useRef(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!started || over) return;
    if (left <= 0) {
      setOver(true);
      play('win');
      const best = useStore.getState().profiles.find((p) => p.id === profile.id)!.bestBlitz;
      if (scoreRef.current > best) {
        setRecord(true);
        updateProfile(profile.id, (p) => ({ ...p, bestBlitz: scoreRef.current }));
      }
      addCoins(scoreRef.current);
      return;
    }
    const t = window.setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [started, left, over, addCoins, updateProfile, profile.id]);

  const submit = (value = q.input) => {
    if (over || q.feedback !== 'none') return;
    const { ok, seconds } = q.check(value);
    answer(q.problem, ok, seconds);
    if (ok) {
      play('correct');
      scoreRef.current += 1;
      setScore(scoreRef.current);
      q.setFeedback('right');
      timers.current.push(window.setTimeout(() => q.load(pick()), 300));
    } else {
      play('wrong');
      q.setFeedback('reveal');
      timers.current.push(window.setTimeout(() => q.load(pick()), 1200));
    }
  };

  if (!started) {
    return (
      <div className="screen blitz">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <div className="big-emoji">⏱️</div>
          <div className="best">🏆 {profile.bestBlitz}</div>
          <button className="btn huge go" onClick={() => { setStarted(true); q.load(pick()); }} aria-label="התחל">▶</button>
        </div>
      </div>
    );
  }

  if (over) {
    return (
      <div className="screen blitz">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <Monster species={profile.avatar} stage={2} size={160} className="dance" />
          <div className="score-big">{score}</div>
          {record && <div className="banner static">🏆 שיא חדש! 🏆</div>}
          <div className="earned">+{score} 🪙</div>
          <div className="row">
            <button className="btn big primary" onClick={onExit} aria-label="בית">🏠</button>
            <button className="btn big go" onClick={onReplay} aria-label="שוב">🔁</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen blitz">
      <TopBar onBack={onExit}>
        <div className={`timer ${left <= 10 ? 'low' : ''}`}>⏱️ {left}</div>
        <div className="score">⭐ {score}</div>
      </TopBar>
      <div className="timebar"><div style={{ width: `${(left / SECONDS) * 100}%` }} /></div>
      <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={false} />
    </div>
  );
}
