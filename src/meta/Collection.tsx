import { useCurrent, useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { SPECIES, stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { TopBar } from '../ui/TopBar';

/** All monsters: the ones he owns (tap to choose his fighter) and dark shapes of the ones still to find. */
export function Collection({ onExit }: { onExit: () => void }) {
  const p = useCurrent()!;
  const updateProfile = useStore((s) => s.updateProfile);
  return (
    <div className="screen collection">
      <TopBar onBack={onExit}><span className="count">{p.monsters.length} / {SPECIES.length}</span></TopBar>
      <div className="collection-grid">
        {SPECIES.map((sp) => {
          const idx = p.monsters.findIndex((m) => m.species === sp.id);
          if (idx === -1) return <div key={sp.id} className="slot-card locked"><div className="silhouette"><Monster species={sp.id} size={90} /></div></div>;
          const m = p.monsters[idx];
          return (
            <button key={sp.id} className={`slot-card ${idx === p.active ? 'active' : ''}`}
              onClick={() => { play('tap'); updateProfile(p.id, (x) => ({ ...x, active: idx })); }}>
              <Monster species={sp.id} stage={stageFor(m.level) as 1 | 2 | 3} size={90} />
              <div className="mon-name">{sp.name}</div>
              <div className="mon-level">⭐{m.level}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
