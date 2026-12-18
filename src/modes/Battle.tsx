import { useEffect, useRef, useState } from 'react';
import { nextProblem } from '../engine/session';
import { fastLimit, frontierIndex } from '../engine/adaptive';
import { SKILLS, SKILL_BY_ID, makeProblem } from '../curriculum/skills';
import { bubbleChoices } from '../curriculum/answer';
import type { Problem } from '../curriculum/types';
import { Monster } from '../monsters/Monster';
import { SPECIES_BY_ID, stageFor } from '../monsters/species';
import { useCurrent, useStore, type Profile } from '../state/store';
import { boardMult, dropTile, emptyBoard, SKIN_BY_ID, totalStars, unlockedSkins, type ChestKind, type Skin } from '../meta/board';
import { Chest } from '../meta/Chest';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { playMusic, setFeverMusic, stopMusic } from '../lib/music';
import { ProblemView } from '../ui/ProblemView';
import { SpeakButton } from '../ui/SpeakButton';
import { useQuestion } from '../ui/useQuestion';
import { TopBar } from '../ui/TopBar';
import { Lesson } from '../lessons/Lesson';
import { SpinArena, type SpinArenaHandle } from '../battle/SpinArena';
import {
  BOSS_HP, ENEMY_HP, FEVER_AT, SUPER_PER_ANSWER, SUPER_PER_HIT,
  answerPower, comboMult, enemyChargeSeconds, monsterStats, starsFor, superForShape, type Grade,
} from '../battle/physics';
import { WORLDS, worldForGrade, worldForSkill, type World } from '../worlds/worlds';

const TAP_SAY = 'הקישו על המסך!';
const SUPER_SAY = 'הקישו על הכפתור הזוהר!';
/** Every 3rd problem is typed on the keypad, so he still works answers out. */
const KEYPAD_EVERY = 3;
/** Every 3rd right answer drops a "2" tile for the power board. */
const TILE_EVERY = 3;
/** World bosses are tougher than topic bosses. */
const WORLD_BOSS_HP = 1.4;
/** One crash takes at most this share of the enemy's HP: at least 3 right answers per battle. */
const MAX_HIT_SHARE = 0.34;

type Choice = { value: string; state: 'live' | 'wrong' | 'glow' };

function pickEnemy(p: Profile, world: World) {
  const mine = p.monsters[p.active]?.species;
  const options = world.enemies.filter((s) => s !== mine);
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * The battle: answer with the big buttons (or the keypad), then tap to send his spinning top
 * crashing into the enemy. A tap while the ring is green is a Perfect. Right answers in a row
 * build a combo and FEVER; the enemy charges attacks of its own. Bosses get an entrance and a
 * furious second half. Losing all hearts is a friendly "try again"; nothing is lost.
 */
/** The combo and the super bar carry over to the next battle in the same session, so short
 *  battles still build up to FEVER and supers. Keyed by profile so kids don't share them. */
const carry = new Map<string, { combo: number; superBar: number }>();

export function Battle({ onExit, onReplay, reviewSkill }: { onExit: () => void; onReplay: () => void; reviewSkill?: string }) {
  const profile = useCurrent()!;
  const answer = useStore((s) => s.answer);
  const addCoins = useStore((s) => s.addCoins);
  const updateProfile = useStore((s) => s.updateProfile);
  const markLessonSeen = useStore((s) => s.markLessonSeen);
  const setSettings = useStore((s) => s.setSettings);
  const musicOn = useStore((s) => s.settings.music !== false);
  const addTile = useStore((s) => s.addTile);
  const recordWin = useStore((s) => s.recordWin);
  const recordLoss = useStore((s) => s.recordLoss);

  // A review battle (a finished topic picked on the map) has no boss and no lesson.
  const [boss] = useState(!reviewSkill && profile.bossPending);
  const [worldBoss] = useState(boss ? profile.worldBossPending : undefined);
  const [lessonFor, setLessonFor] = useState<string | null>(() => {
    if (reviewSkill) return null;
    const id = SKILLS[frontierIndex(profile.progress)]?.id;
    return !profile.bossPending && id && !profile.lessonsSeen.includes(id) ? id : null;
  });
  const mine = profile.monsters[profile.active] ?? profile.monsters[0];
  const startFi = useRef(frontierIndex(profile.progress)).current;
  /** The topic this battle's stars go to: the review topic, the topic a boss closes, or the current one. */
  const [starSkill] = useState(() => reviewSkill ?? SKILLS[Math.max(0, Math.min(boss ? startFi - 1 : startFi, SKILLS.length - 1))].id);
  const grade = SKILLS[Math.min(startFi, SKILLS.length - 1)].grade;
  const [world] = useState(() => (reviewSkill ? worldForSkill(reviewSkill) : worldBoss ? worldForGrade(worldBoss) : worldForGrade(grade)));
  const [skin] = useState<Skin | undefined>(() => SKIN_BY_ID[profile.activeSkin ?? 'classic']);
  const [skinsBefore] = useState(() => unlockedSkins(totalStars(profile.stars)).length);
  const [newSkin, setNewSkin] = useState<Skin | null>(null);
  const [chest, setChest] = useState<ChestKind | null>(null);
  const [reveal, setReveal] = useState<World | null>(null);
  const [tileToast, setTileToast] = useState(0);
  const rightCount = useRef(0);
  const [enemy] = useState(() => pickEnemy(profile, world));
  const [stats] = useState(() => monsterStats(mine.level));
  const superKind = superForShape(SPECIES_BY_ID[mine.species]?.shape ?? 'round');
  const maxHp = Math.round((boss ? BOSS_HP : ENEMY_HP) * stats.enemyHpMult * (worldBoss ? WORLD_BOSS_HP : 1));
  const enemyStage = (boss ? 3 : grade >= 5 ? 3 : grade >= 3 ? 2 : 1) as 1 | 2 | 3;

  const [hp, setHp] = useState(maxHp);
  const hpRef = useRef(maxHp);
  const [hearts, setHearts] = useState(stats.hearts);
  const heartsRef = useRef(stats.hearts);
  const heartsLost = useRef(0);
  const perfects = useRef(0);
  const [power, setPower] = useState(0);
  const [combo, setCombo] = useState(() => carry.get(profile.id)?.combo ?? 0);
  const [superBar, setSuperBar] = useState(() => carry.get(profile.id)?.superBar ?? 0);
  useEffect(() => { carry.set(profile.id, { combo, superBar }); }, [profile.id, combo, superBar]);
  const [superTutorial, setSuperTutorial] = useState(!profile.superTutorialSeen);
  const [tutorial, setTutorial] = useState(!profile.battleTutorialSeen);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const problemCount = useRef(0);
  const [earned, setEarned] = useState(0);
  const [newTopic, setNewTopic] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [furious, setFurious] = useState(false);
  const [knockout, setKnockout] = useState(false);
  const [stars, setStars] = useState<1 | 2 | 3>(1);
  const [result, setResult] = useState<'fight' | 'won' | 'lost'>('fight');
  const [showHint, setShowHint] = useState(false);
  const arena = useRef<SpinArenaHandle>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const showBanner = (text: string, ms = 1400) => { setBanner(text); later(() => setBanner(null), ms); };

  const latest = () => useStore.getState().profiles.find((p) => p.id === profile.id)!;
  const progress = () => latest().progress;
  const pick = () => (reviewSkill
    ? makeProblem(reviewSkill, Math.max(1, SKILL_BY_ID[reviewSkill].maxLevel - Math.floor(Math.random() * 2)))
    : nextProblem(progress(), undefined, { lessonsSeen: latest().lessonsSeen }));
  const [bMult] = useState(() => boardMult(profile.board ?? emptyBoard()));
  const q = useQuestion(pick);

  // Music: the world's theme (boss theme for bosses), faster in FEVER.
  const fever = combo >= FEVER_AT && result === 'fight';
  useEffect(() => {
    if (lessonFor) return;
    playMusic(boss ? 'boss' : world.id);
    return () => stopMusic();
  }, [lessonFor, boss, world.id]);
  useEffect(() => setFeverMusic(fever), [fever]);

  /** Show a problem: big answer buttons, or every 3rd one (and fractions, decimals, big numbers) on the keypad. */
  const present = (p: Problem, first = false) => {
    if (!first) q.load(p);
    setShowHint(false);
    problemCount.current += 1;
    const opts = problemCount.current % KEYPAD_EVERY === 0 ? null : bubbleChoices(p);
    setChoices(opts ? opts.map((value) => ({ value, state: 'live' as const })) : null);
  };
  const presented = useRef(false);
  useEffect(() => {
    if (!presented.current && !lessonFor) { presented.current = true; present(q.problem, true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonFor]);

  const addSuper = (pts: number) => setSuperBar((b) => Math.min(100, b + pts * stats.superMult));

  const arm = (p: number) => {
    setPower(p);
    play('charge');
    if (tutorial) speak(TAP_SAY);
  };

  const sameValue = (a: string, b: string) => a === b || (a.trim() !== '' && Number(a) === Number(b));

  const submit = (value = q.input) => {
    if (result !== 'fight' || power > 0 || q.feedback === 'right') return;
    // After the answer was revealed, tapping the glowing button gives a weak crash.
    if (q.feedback === 'reveal') {
      if (choices && sameValue(value, q.problem.answer)) { q.setFeedback('right'); arm(answerPower(false, false, 0)); }
      return;
    }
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
      const c = combo + 1;
      setCombo(c);
      if (c === FEVER_AT) { play('fever'); showBanner('🔥 טירוף! 🔥', 1600); }
      const coins = tryNo === 0 ? (c >= 3 ? 2 : 1) : 1;
      addCoins(coins);
      setEarned((e) => e + coins);
      q.setFeedback('right');
      play('correct');
      addSuper(SUPER_PER_ANSWER);
      rightCount.current += 1;
      if (rightCount.current % TILE_EVERY === 0) {
        const v = dropTile(c, c >= FEVER_AT);
        if (!addTile(v)) { addCoins(2); setEarned((e) => e + 2); }
        play('tileDrop');
        setTileToast(v);
        later(() => setTileToast(0), 1200);
      }
      const fast = tryNo === 0 && seconds <= fastLimit(q.problem.skillId, q.problem.level);
      arm(answerPower(true, fast, tryNo === 0 ? c : 1));
      return;
    }
    setCombo(0);
    play('wrong');
    q.setTries(tryNo + 1);
    setShowHint(true);
    if (choices) setChoices((cs) => cs && cs.map((x) => (x.value === value ? { ...x, state: 'wrong' } : x)));
    if (tryNo + 1 >= 2) {
      q.setFeedback('reveal');
      if (choices) setChoices((cs) => cs && cs.map((x) => (sameValue(x.value, q.problem.answer) ? { ...x, state: 'glow' } : x)));
      else later(() => { q.setFeedback('right'); arm(answerPower(false, false, 0)); }, 1600); // keypad: a weak crash, so he's never stuck
    } else {
      q.setFeedback('wrong');
      later(() => { if (!choices) q.setInput(''); q.setFeedback((f) => (f === 'wrong' ? 'none' : f)); }, 700);
    }
  };

  const onDash = (g: Grade) => {
    setPower(0);
    if (g === 'perfect') perfects.current += 1;
    if (tutorial) {
      setTutorial(false);
      updateProfile(profile.id, (p) => ({ ...p, battleTutorialSeen: true }));
    }
    later(() => { if (hpRef.current > 0) present(pick()); }, 350);
  };

  const onHit = (dmg: number, _g: Grade, fromSuper: boolean) => {
    if (!fromSuper) addSuper(SUPER_PER_HIT);
    // A super can bring the enemy down to 1 HP, but the knockout always comes from a right answer.
    hpRef.current = Math.max(fromSuper ? Math.min(1, hpRef.current) : 0, hpRef.current - dmg);
    // A boss always shows its furious second half: the first half can't be skipped in one hit.
    if (boss && !furious) hpRef.current = Math.max(Math.floor(maxHp / 2), hpRef.current);
    setHp(hpRef.current);
    if (boss && !furious && hpRef.current > 0 && hpRef.current <= maxHp / 2) {
      setFurious(true);
      play('thud');
      showBanner('😡 !זועם', 1500);
    }
    if (hpRef.current <= 0) setKnockout(true);
  };

  const win = () => {
    const st = starsFor(heartsLost.current, perfects.current);
    setStars(st);
    setResult('won');
    play('win');
    setChest(recordWin(starSkill, st, boss));
    const after = unlockedSkins(totalStars(latest().stars));
    if (after.length > skinsBefore) setNewSkin(after[after.length - 1]);
    if (boss) {
      updateProfile(profile.id, (p) => ({
        ...p, bossPending: false, bossesBeaten: p.bossesBeaten + 1,
        ...(worldBoss ? { worldBossPending: undefined, worldsBeaten: Math.max(p.worldsBeaten ?? 0, worldBoss) } : {}),
      }));
    }
  };

  const onPlayerHit = () => {
    heartsRef.current = Math.max(0, heartsRef.current - 1);
    heartsLost.current += 1;
    setHearts(heartsRef.current);
    setCombo(0);
    setSuperBar(0);
    if (heartsRef.current <= 0) {
      setResult('lost');
      recordLoss();
      speak('כמעט! בואו ננסה שוב');
    }
  };

  const onSuperUsed = () => {
    setSuperBar(0);
    if (superTutorial) {
      setSuperTutorial(false);
      updateProfile(profile.id, (p) => ({ ...p, superTutorialSeen: true }));
    }
  };
  const superFull = superBar >= 100;
  useEffect(() => { if (superFull && superTutorial) speak(SUPER_SAY); }, [superFull, superTutorial]);

  if (lessonFor) {
    return (
      <Lesson skillId={lessonFor} onExit={onExit}
        onDone={() => { markLessonSeen(lessonFor); setLessonFor(null); presented.current = true; present(nextProblem(progress(), undefined, { lessonsSeen: [...latest().lessonsSeen, lessonFor] })); }} />
    );
  }

  const stage = stageFor(mine.level) as 1 | 2 | 3;
  if (result === 'won') {
    return (
      <div className="screen result">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <Monster species={mine.species} stage={stage} size={170} className="dance" wear={mine.wear} />
          <div className="stars-row">{[1, 2, 3].map((n) => <span key={n} className={`star ${n <= stars ? 'on' : ''}`} style={{ animationDelay: `${0.25 + n * 0.3}s` }}>⭐</span>)}</div>
          <div className="earned">+{earned} 🪙</div>
          {newSkin && !chest && !reveal && (
            <div className="new-skin">
              <span className="skin-swatch spin" style={{ background: `conic-gradient(${newSkin.colors.join(', ')}, ${newSkin.colors[0]})` }} />
              <span>!סביבון חדש</span>
            </div>
          )}
        </div>
        <div className="row">
          <button className="btn big primary" onClick={onExit} aria-label="בית">🏠</button>
          <button className="btn big go" onClick={onReplay} aria-label="עוד קרב">⚔️</button>
        </div>
        {chest && (
          <Chest kind={chest} onDone={() => {
            setChest(null);
            const next = worldBoss ? WORLDS[worldBoss] : undefined; // WORLDS[g] is grade g+1
            if (next) { setReveal(next); play('worldReveal'); speak(`עולם חדש: ${next.name}!`); }
          }} />
        )}
        {reveal && (
          <div className="world-reveal" style={{ background: `radial-gradient(circle, ${reveal.sky[1]}, ${reveal.sky[0]})` }} onClick={() => setReveal(null)}>
            <div className="reveal-emoji">{reveal.emoji}</div>
            <div className="reveal-name">!עולם חדש<br />{reveal.name}</div>
            <button className="btn huge go" onClick={() => setReveal(null)} aria-label="המשך">✔</button>
          </div>
        )}
      </div>
    );
  }

  if (result === 'lost') {
    return (
      <div className="screen result">
        <TopBar onBack={onExit} />
        <div className="celebrate">
          <div className="bandaged">
            <Monster species={mine.species} stage={stage} size={170} mood="hurt" className="bob" wear={mine.wear} />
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

  const waitingTap = power > 0;
  return (
    <div className={`screen battle battle3 ${fever ? 'fever' : ''}`}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('button')) arena.current?.tap(); }}>
      <TopBar onBack={onExit}>
        {bMult > 1.01 && <div className="power-badge">⚡×{bMult.toFixed(1)}</div>}
        {combo >= 2 && <div key={combo} className={`combo-badge static ${fever ? 'fever' : ''}`}>🔥×{combo}</div>}
        <button className="btn icon mute" onClick={() => setSettings({ music: !musicOn })} aria-label="מוזיקה">{musicOn ? '🎵' : '🔇'}</button>
      </TopBar>
      <div className="arena-wrap">
        <SpinArena
          ref={arena}
          player={{ species: mine.species, stage, skin: skin?.colors, wear: mine.wear }}
          enemy={{ species: enemy, stage: enemyStage, boss, name: SPECIES_BY_ID[enemy]?.name }}
          world={world}
          armed={power}
          onDash={onDash}
          onHit={onHit}
          enemyAttacks
          chargeSeconds={enemyChargeSeconds(q.problem.skillId, q.problem.level, boss, furious)}
          hp={hp} maxHp={maxHp} hearts={hearts} maxHearts={stats.hearts}
          onPlayerHit={onPlayerHit}
          dmgMult={stats.dmgMult * comboMult(combo) * bMult}
          maxHit={Math.ceil(maxHp * MAX_HIT_SHARE)}
          fever={fever}
          furious={furious}
          superKind={superKind}
          superFill={superBar / 100}
          onSuperUsed={onSuperUsed}
          tutorial={tutorial}
          superTutorial={superTutorial}
          knockout={knockout}
          onKnockoutDone={win}
          bossIntro={boss}
          paused={result !== 'fight'}
        />
        {newTopic && <div className="banner">🎉 {newTopic} 🎉</div>}
        {banner && <div className="banner big">{banner}</div>}
        {tileToast > 0 && <div className="tile-toast"><span className={`tile t${tileToast}`}>{tileToast}</span> ⚙️</div>}
      </div>
      <div className={`problem-area ${waitingTap ? 'dim' : ''}`}>
        <ProblemView problem={q.problem} input={q.input} setInput={q.setInput} onSubmit={submit} feedback={q.feedback} showHint={showHint}
          choices={choices ?? undefined} />
      </div>
    </div>
  );
}
