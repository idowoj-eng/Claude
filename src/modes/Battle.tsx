import { useEffect, useRef, useState } from 'react';
import { nextProblem } from '../engine/session';
import { fastLimit, frontierIndex } from '../engine/adaptive';
import { SKILLS } from '../curriculum/skills';
import { Monster } from '../monsters/Monster';
import { SPECIES, SPECIES_BY_ID, stageFor } from '../monsters/species';
import { hatchEgg, useCurrent, useStore, type Profile } from '../state/store';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { ProblemView } from '../ui/ProblemView';
import { SpeakButton } from '../ui/SpeakButton';
import { useQuestion } from '../ui/useQuestion';
import { TopBar } from '../ui/TopBar';
import { Lesson } from '../lessons/Lesson';
import { Arena } from '../battle/Arena';
import { BOSS_HP, ENEMY_HP, HEARTS, answerPower, enemyChargeSeconds } from '../battle/physics';

const AIM_SAY = 'מושכים את המפלצת אחורה, ומשחררים!';

function pickEnemy(p: Profile) {
  const mine = p.monsters[p.active]?.species;
  const options = SPECIES.filter((s) => s.id !== mine);
  return options[Math.floor(Math.random() * options.length)].id;
}

/**
 * Real-time battle: a right answer charges his monster, he pulls it back and lets go to hit the enemy.
 * Meanwhile the enemy charges attacks; hitting it first stuns it. Three hearts; losing them all is a
 * friendly "try again" and nothing is lost.
 */
export function Battle({ onExit, onReplay }: { onExit: () => void; onReplay: () => void }) {
  const profile = useCurrent()!;
  const answer = useStore((s) => s.answer);
  const addCoins = useStore((s) => s.addCoins);
  const updateProfile = useStore((s) => s.updateProfile);
  const markLessonSeen = useStore((s) => s.markLessonSeen);

  const [boss] = useState(profile.bossPending);
  // A new topic starts with its lesson (boss battles first finish off the old topic).
  const [lessonFor, setLessonFor] = useState<string | null>(() => {
    const id = SKILLS[frontierIndex(profile.progress)]?.id;
    return !profile.bossPending && id && !profile.lessonsSeen.includes(id) ? id : null;
  });
  const [enemy] = useState(() => pickEnemy(profile));
  const maxHp = boss ? BOSS_HP : ENEMY_HP;
  const [hp, setHp] = useState(maxHp);
  const hpRef = useRef(maxHp);
  const [hearts, setHearts] = useState(HEARTS);
  const heartsRef = useRef(HEARTS);
  const [power, setPower] = useState(0);
  const [streak, setStreak] = useState(0);
  const [earned, setEarned] = useState(0);
  const [newTopic, setNewTopic] = useState<string | null>(null);
  const [reward, setReward] = useState<{ species: string; isNew: boolean } | null>(null);
  const [result, setResult] = useState<'fight' | 'won' | 'lost'>('fight');
  const [tutorial, setTutorial] = useState(!profile.battleTutorialSeen);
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
  const enemyStage = (boss ? 3 : grade >= 5 ? 3 : grade >= 3 ? 2 : 1) as 1 | 2 | 3;

  const arm = (p: number) => {
    setPower(p);
    play('charge');
    if (tutorial) speak(AIM_SAY);
  };

  const win = () => {
    setResult('won');
    play('win');
    if (boss) {
      const p = latest();
      const res = hatchEgg(p);
      updateProfile(profile.id, () => ({ ...res.profile, bossPending: false, bossesBeaten: p.bossesBeaten + 1 }));
      setReward({ species: res.species, isNew: res.isNew });
    }
  };

  const submit = (value = q.input) => {
    if (q.feedback === 'right' || q.feedback === 'reveal' || power > 0 || result !== 'fight') return;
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
      play('correct');
      const fast = tryNo === 0 && seconds <= fastLimit(q.problem.skillId, q.problem.level);
      later(() => arm(answerPower(true, fast, tryNo === 0 ? s : 1)), 250);
    } else {
      setStreak(0);
      play('wrong');
      q.setTries(tryNo + 1);
      setShowHint(true);
      if (tryNo + 1 >= 2) {
        q.setFeedback('reveal');
        later(() => arm(answerPower(false, false, 0)), 1600); // a weak hop, so he's never stuck
      } else {
        q.setFeedback('wrong');
        later(() => { q.setInput(''); q.setFeedback('none'); }, 700);
      }
    }
  };

  const onLaunch = () => {
    setPower(0);
    setShowHint(false);
    q.load(pick());
    if (tutorial) {
      setTutorial(false);
      updateProfile(profile.id, (p) => ({ ...p, battleTutorialSeen: true }));
    }
  };

  const onHit = (dmg: number) => {
    hpRef.current = Math.max(0, hpRef.current - dmg);
    setHp(hpRef.current);
    if (hpRef.current <= 0) later(win, 500);
  };

  const onPlayerHit = () => {
    heartsRef.current = Math.max(0, heartsRef.current - 1);
    setHearts(heartsRef.current);
    setStreak(0);
    if (heartsRef.current <= 0) {
      setResult('lost');
      speak('כמעט! בואו ננסה שוב');
    }
  };

  if (lessonFor) {
    return (
      <Lesson skillId={lessonFor} onExit={onExit}
        onDone={() => { markLessonSeen(lessonFor); setLessonFor(null); q.load(nextProblem(progress(), undefined, { lessonsSeen: [...latest().lessonsSeen, lessonFor] })); }} />
    );
  }

  if (result === 'won') {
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

  if (result === 'lost') {
    return (
      <div className="screen result">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <div className="bandaged">
            <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={170} mood="hurt" className="bob" />
            <span className="bandage">🩹</span>
          </div>
          <div className="instruction"><SpeakButton text="כמעט! בואו ננסה שוב" big /><span className="again">שוב! 💪</span></div>
          {earned > 0 && <div className="earned">+{earned} 🪙</div>}
        </div>
        <div className="row">
          <button className="btn big primary" onClick={onExit} aria-label="בית">🏠</button>
          <button className="btn big go" onClick={onReplay} aria-label="שוב">⚔️</button>
        </div>
      </div>
    );
  }

  const armed = power > 0;
  return (
    <div className="screen battle battle2">
      <TopBar onBack={onExit}>
        {streak >= 3 && <div className="combo-badge static">🔥×{streak}</div>}
      </TopBar>
      <div className="arena-wrap">
        <Arena
          player={{ species: mine.species, stage: stageFor(mine.level) as 1 | 2 | 3 }}
          enemy={{ species: enemy, stage: enemyStage, boss }}
          power={power}
          enemyAttacks
          chargeSeconds={enemyChargeSeconds(q.problem.skillId, q.problem.level, boss)}
          tutorial={tutorial}
          hp={hp} maxHp={maxHp} hearts={hearts} maxHearts={HEARTS}
          onLaunch={onLaunch} onHit={onHit} onPlayerHit={onPlayerHit}
        />
        {newTopic && <div className="banner">🎉 {newTopic} 🎉</div>}
      </div>
      <div className={`problem-area ${armed ? 'dim' : ''}`}>
        {armed && <div className="aim-prompt"><SpeakButton text={AIM_SAY} /><span>🎯 משכו ושחררו!</span></div>}
        <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={showHint} />
      </div>
    </div>
  );
}
