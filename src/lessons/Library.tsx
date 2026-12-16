import { useState } from 'react';
import { SKILLS } from '../curriculum/skills';
import { frontierIndex } from '../engine/adaptive';
import { useCurrent, useStore } from '../state/store';
import { play } from '../lib/sound';
import { TopBar } from '../ui/TopBar';
import { Lesson } from './Lesson';

const GRADE = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

/** All lessons he has reached: the new one glows; finished ones can be watched again. */
export function Library({ onExit }: { onExit: () => void }) {
  const p = useCurrent()!;
  const markLessonSeen = useStore((s) => s.markLessonSeen);
  const [open, setOpen] = useState<string | null>(null);
  const fi = frontierIndex(p.progress);
  const reached = SKILLS.filter((s, i) => i <= fi || p.lessonsSeen.includes(s.id));

  if (open) {
    const isNew = !p.lessonsSeen.includes(open);
    return (
      <Lesson skillId={open} replay={!isNew} onExit={() => setOpen(null)}
        onDone={() => { if (isNew) markLessonSeen(open); setOpen(null); }} />
    );
  }

  return (
    <div className="screen library">
      <TopBar onBack={onExit}><span className="lesson-badge small">🎓</span></TopBar>
      {GRADE.map((g, gi) => {
        const items = reached.filter((s) => s.grade === gi + 1);
        if (!items.length) return null;
        return (
          <div key={g} className="library-grade">
            <div className="island-label">{g}</div>
            <div className="library-row">
              {items.map((s) => {
                const isNew = !p.lessonsSeen.includes(s.id);
                return (
                  <button key={s.id} className={`lesson-tile ${isNew ? 'new' : ''}`} onClick={() => { play('tap'); setOpen(s.id); }}>
                    <span className="topic-icon">{s.icon}</span>
                    <span className="tile-name">{s.name}</span>
                    {isNew && <span className="new-badge">✨</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
