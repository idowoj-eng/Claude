import { SKILLS } from '../curriculum/skills';
import { frontierIndex, getState } from '../engine/adaptive';
import { useCurrent, useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { SpeakButton } from '../ui/SpeakButton';

export type Screen = 'battle' | 'merge' | 'blitz' | 'shop' | 'collection' | 'lessons';

const GRADE_LABEL = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

/** Main menu: big picture buttons and a map of his journey through the grades. */
export function Home({ go, onParent }: { go: (s: Screen) => void; onParent: () => void }) {
  const p = useCurrent()!;
  const select = useStore((s) => s.selectProfile);
  const mine = p.monsters[p.active] ?? p.monsters[0];
  const fi = frontierIndex(p.progress);
  const current = SKILLS[Math.min(fi, SKILLS.length - 1)];
  const newLesson = fi < SKILLS.length && !p.lessonsSeen.includes(current.id);

  const btn = (s: Screen, icon: string, label: string, cls = '') => (
    <button className={`mode-btn ${cls}`} onClick={() => { play('tap'); go(s); }}>
      <span className="mode-icon">{icon}</span>
      <span className="mode-label">{label}</span>
    </button>
  );

  return (
    <div className="screen home">
      <div className="topbar">
        <button className="btn icon" onClick={() => select(undefined)} aria-label="החלפת שחקן">👥</button>
        <div className="topbar-mid"><span className="pname">{p.name}</span></div>
        <div className="who"><span className="coins">🪙 {p.coins}</span></div>
      </div>

      <div className="hero">
        <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={150} className="bob" />
        {p.bossPending && <div className="boss-alert" onClick={() => go('battle')}>👑 ⚔️</div>}
      </div>

      <div className="modes">
        {btn('battle', '⚔️', 'קרב', 'main')}
        {btn('merge', '🧩', 'מיזוג')}
        {btn('blitz', '⏱️', 'מהירות')}
        {btn('shop', '🥚', 'חנות')}
        {btn('collection', '📖', 'אוסף')}
        {btn('lessons', '🎓', 'שיעורים', newLesson ? 'glow' : '')}
      </div>

      <div className="journey">
        {GRADE_LABEL.map((g, gi) => {
          const skills = SKILLS.filter((s) => s.grade === gi + 1);
          const done = skills.filter((s) => getState(p.progress, s.id).mastered).length;
          const here = current.grade === gi + 1 && fi < SKILLS.length;
          return (
            <div key={g} className={`island ${here ? 'here' : ''} ${done === skills.length ? 'done' : ''}`}>
              <div className="island-label">{g}</div>
              <div className="island-dots">
                {skills.map((s) => {
                  const st = getState(p.progress, s.id);
                  return <span key={s.id} className={st.mastered ? 'on' : s.id === current.id ? 'now' : ''} />;
                })}
              </div>
              {here && <div className="you-are-here">{current.icon}</div>}
            </div>
          );
        })}
        <SpeakButton text={`עכשיו לומדים: ${current.name}`} />
      </div>

      <button className="btn icon parent-btn" onClick={onParent} aria-label="אזור הורים">⚙️</button>
    </div>
  );
}
