import { SKILLS } from '../curriculum/skills';
import { frontierIndex } from '../engine/adaptive';
import { useCurrent, useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { SpeakButton } from '../ui/SpeakButton';

export type Screen = 'map' | 'board' | 'battle' | 'merge' | 'blitz' | 'shop' | 'collection' | 'lessons';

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
        <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={150} className="bob" wear={mine.wear} />
        {p.bossPending && <div className="boss-alert" onClick={() => go('map')}>👑 ⚔️</div>}
      </div>

      <div className="modes">
        {btn('map', '⚔️', 'קרב', 'main')}
        {btn('merge', '🧩', 'מיזוג')}
        {btn('blitz', '⏱️', 'מהירות')}
        {btn('shop', '🥚', 'חנות')}
        {btn('collection', '📖', 'אוסף')}
        {btn('lessons', '🎓', 'שיעורים', newLesson ? 'glow' : '')}
      </div>

      <div className="journey-now">
        <span className="topic-icon">{current.icon}</span>
        <span className="stars-total">⭐ {Object.values(p.stars ?? {}).reduce((a, b) => a + b, 0)}</span>
        <SpeakButton text={`עכשיו לומדים: ${current.name}`} />
      </div>

      <button className="btn icon parent-btn" onClick={onParent} aria-label="אזור הורים">⚙️</button>
    </div>
  );
}
