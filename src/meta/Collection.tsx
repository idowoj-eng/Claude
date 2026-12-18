import { useCurrent, useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { SPECIES, stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { TopBar } from '../ui/TopBar';
import { SKINS, totalStars } from './board';

/** All monsters: the ones he owns (tap to choose his fighter) and dark shapes of the ones still to find. */
export function Collection({ onExit }: { onExit: () => void }) {
  const p = useCurrent()!;
  const updateProfile = useStore((s) => s.updateProfile);
  const stars = totalStars(p.stars);
  return (
    <div className="screen collection">
      <TopBar onBack={onExit}><span className="count" dir="ltr">{p.monsters.length} / {SPECIES.length}</span></TopBar>
      <div className="skins-row" aria-label="סביבונים">
        {SKINS.map((sk) => {
          const open = sk.stars <= stars;
          const active = (p.activeSkin ?? 'classic') === sk.id;
          return (
            <button key={sk.id} className={`skin-card ${open ? '' : 'locked'} ${active ? 'active' : ''}`} data-skin={sk.id} disabled={!open}
              onClick={() => { play('tap'); updateProfile(p.id, (x) => ({ ...x, activeSkin: sk.id })); }}>
              <span className="skin-swatch spin" style={{ background: `conic-gradient(${sk.colors.join(', ')}, ${sk.colors[0]})` }} />
              <span className="skin-need">{open ? (active ? '✔' : '') : `🔒 ${sk.stars}⭐`}</span>
            </button>
          );
        })}
      </div>
      <div className="collection-grid">
        {SPECIES.map((sp) => {
          const idx = p.monsters.findIndex((m) => m.species === sp.id);
          if (idx === -1) return <div key={sp.id} className="slot-card locked"><div className="silhouette"><Monster species={sp.id} size={90} /></div></div>;
          const m = p.monsters[idx];
          return (
            <button key={sp.id} className={`slot-card ${idx === p.active ? 'active' : ''}`}
              onClick={() => { play('tap'); updateProfile(p.id, (x) => ({ ...x, active: idx })); }}>
              <Monster species={sp.id} stage={stageFor(m.level) as 1 | 2 | 3} size={90} wear={m.wear} />
              <div className="mon-name">{sp.name}</div>
              <div className="mon-level">⭐{m.level}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
