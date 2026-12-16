import { useEffect, useRef, useState } from 'react';
import { nextProblem } from '../engine/session';
import { frontierIndex } from '../engine/adaptive';
import { SKILLS } from '../curriculum/skills';
import { Monster } from '../monsters/Monster';
import { SPECIES, SPECIES_BY_ID, stageFor } from '../monsters/species';
import { hatchEgg, useCurrent, useStore, type Profile } from '../state/store';
import { play } from '../lib/sound';
import { ProblemView } from '../ui/ProblemView';
import { useQuestion } from '../ui/useQuestion';
import { TopBar } from '../ui/TopBar';
import { Lesson } from '../lessons/Lesson';

const HP = 8;
const BOSS_HP = 12;

function pickEnemy(p: Profile) {
  const mine = p.monsters[p.active]?.species;
  const options = SPECIES.filter((s) => s.id !== mine);
  return options[Math.floor(Math.random() * options.length)].id;
}

export function Battle({ onExit, onReplay }: { onExit: () => void; onReplay: () => void }) {
  const profile = useCurrent()!;
  const answer = useStore((s) => s.answer);
  const addCoins = useStore((s) => s.addCoins);
  const updateProfile = useStore((s) => s.updateProfile);

  const [boss] = useState(profile.bossPending);
  const markLessonSeen = useStore((s) => s.markLessonSeen);
  // A new topic starts with its lesson (boss battles first finish off the old topic).
  const [lessonFor, setLessonFor] = useState<string | null>(() => {
    const fi = frontierIndex(profile.progress);
    const id = SKILLS[fi]?.id;
    return !profile.bossPending && id && !profile.lessonsSeen.includes(id) ? id : null;
  });
  const [enemy] = useState(() => pickEnemy(profile));
  const maxHp = boss ? BOSS_HP : HP;
  const [hp, setHp] = useState(maxHp);
  const [streak, setStreak] = useState(0);
  const [earned, setEarned] = useState(0);
  const [anim, setAnim] = useState<'idle' | 'attack' | 'combo' | 'miss'>('idle');
  const [newTopic, setNewTopic] = useState<string | null>(null);
  const [reward, setReward] = useState<{ species: string; isNew: boolean } | null>(null);
  const [won, setWon] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const latest = () => useStore.getState().profiles.find((p) => p.id === profile.id)!;
  const progress = () => latest().progress;
  const pick = () => nextProblem(progress(), undefined, { lessonsSeen: latest().lessonsSeen });
  const q = useQuestion(pick);
  const [showHint, setShowHint] = useState(false);

  const mine = profile.monsters[profile.active] ?? profile.monsters[0];
  const grade = SKILLS[Math.min(frontierIndex(profile.progress), SKILLS.length - 1)].grade;
  const enemyStage = boss ? 3 : grade >= 5 ? 3 : grade >= 3 ? 2 : 1;

  const nextQ = () => { setShowHint(false); setAnim('idle'); q.load(pick()); };

  const win = () => {
    setWon(true);
    play('win');
    if (boss) {
      const p = useStore.getState().profiles.find((x) => x.id === profile.id)!;
      const res = hatchEgg(p);
      updateProfile(profile.id, () => ({ ...res.profile, bossPending: false, bossesBeaten: p.bossesBeaten + 1 }));
      setReward({ species: res.species, isNew: res.isNew });
    }
  };

  const submit = (value = q.input) => {
    if (q.feedback === 'right' || q.feedback === 'reveal' || won) return;
    const { ok, tryNo, seconds } = q.check(value);
    if (tryNo === 0) {
      const finished = answer(q.problem, ok, seconds);
      if (finished) {
        const idx = frontierIndex(progress());
        setNewTopic(SKILLS[Math.min(idx, SKILLS.length - 1)].icon);
        later(() => setNewTopic(null), 2500);
      }
    }
    if (ok) {
      const s = streak + 1;
      setStreak(s);
      const coins = tryNo === 0 ? (s >= 3 ? 2 : 1) : 1;
      addCoins(coins);
      setEarned((e) => e + coins);
      q.setFeedback('right');
      setAnim(s >= 3 ? 'combo' : 'attack');
      play(s >= 3 ? 'combo' : 'correct');
      later(() => play('hit'), 250);
      later(() => {
        const left = hp - 1;
        setHp(left);
        if (left <= 0) win(); else nextQ();
      }, 900);
    } else {
      setStreak(0);
      play('wrong');
      q.setTries(tryNo + 1);
      if (tryNo + 1 >= 2) {
        q.setFeedback('reveal');
        later(nextQ, 2200);
      } else {
        q.setFeedback('wrong');
        setShowHint(true);
        setAnim('miss');
        later(() => { q.setInput(''); q.setFeedback('none'); setAnim('idle'); }, 700);
      }
    }
  };

  if (lessonFor) {
    return (
      <Lesson skillId={lessonFor} onExit={onExit}
        onDone={() => { markLessonSeen(lessonFor); setLessonFor(null); q.load(nextProblem(progress(), undefined, { lessonsSeen: [...latest().lessonsSeen, lessonFor] })); }} />
    );
  }

  if (won) {
    return (
      <div className="screen result">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={reward ? 120 : 180} className="dance" />
          <div className="big-emoji">🏆</div>
          <div className="earned">+{earned} 🪙</div>
          {reward && (
            <div className="reward">
              <div className="egg-open">🥚✨</div>
              <Monster species={reward.species} size={120} className="pop" />
              <div className="reward-name">{reward.isNew ? `${SPECIES_BY_ID[reward.species].name} הצטרף!` : `${SPECIES_BY_ID[reward.species].name} עלה רמה!`}</div>
            </div>
          )}
        </div>
        <div className="row">
          <button className="btn big primary" onClick={onExit} aria-label="בית">🏠</button>
          <button className="btn big go" onClick={onReplay} aria-label="עוד קרב">⚔️</button>
        </div>
      </div>
    );
  }

  return (
    <div className="screen battle">
      <TopBar onBack={onExit} />
      <div className={`arena ${boss ? 'boss' : ''}`}>
        <div className={`fighter me ${anim === 'attack' ? 'lunge' : anim === 'combo' ? 'lunge combo' : anim === 'miss' ? 'wobble' : 'bob'}`}>
          <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={130} flip />
          {streak >= 3 && <div className="combo-badge">🔥×{streak}</div>}
        </div>
        <div className="vs">
          <div className="hpbar"><div style={{ width: `${(hp / maxHp) * 100}%` }} /></div>
        </div>
        <div className={`fighter enemy ${q.feedback === 'right' ? 'hit' : 'bob'}`}>
          <Monster species={enemy} stage={enemyStage} size={boss ? 160 : 130} boss={boss} mood={q.feedback === 'right' ? 'hurt' : 'happy'} />
          {q.feedback === 'right' && <div className="boom">💥</div>}
        </div>
        {newTopic && <div className="banner">🎉 {newTopic} 🎉</div>}
      </div>
      <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={showHint} />
    </div>
  );
}
