import { useState } from 'react';
import { EGG_PRICE, MAX_MONSTER_LEVEL, hatchEgg, upgradePrice, useCurrent, useStore } from '../state/store';
import { Monster } from '../monsters/Monster';
import { SPECIES_BY_ID, stageFor } from '../monsters/species';
import { play } from '../lib/sound';
import { TopBar } from '../ui/TopBar';

/** Spend coins: hatch eggs for new monsters, or power up the active monster (it evolves at levels 4 and 8). */
export function Shop({ onExit }: { onExit: () => void }) {
  const p = useCurrent()!;
  const updateProfile = useStore((s) => s.updateProfile);
  const [hatched, setHatched] = useState<{ species: string; isNew: boolean } | null>(null);
  const [cracking, setCracking] = useState(false);
  const [evolved, setEvolved] = useState(false);
  const mine = p.monsters[p.active] ?? p.monsters[0];
  const price = upgradePrice(mine.level);
  const maxed = mine.level >= MAX_MONSTER_LEVEL;

  const buyEgg = () => {
    if (p.coins < EGG_PRICE || cracking) return;
    setCracking(true);
    setHatched(null);
    play('hatch');
    setTimeout(() => {
      const cur = useStore.getState().profiles.find((x) => x.id === p.id)!;
      const res = hatchEgg({ ...cur, coins: cur.coins - EGG_PRICE });
      updateProfile(p.id, () => res.profile);
      setHatched({ species: res.species, isNew: res.isNew });
      setCracking(false);
      play('win');
    }, 1200);
  };

  const upgrade = () => {
    if (p.coins < price || maxed) return;
    const before = stageFor(mine.level);
    updateProfile(p.id, (x) => ({
      ...x, coins: x.coins - price,
      monsters: x.monsters.map((m, i) => (i === x.active ? { ...m, level: m.level + 1 } : m)),
    }));
    const isEvolve = stageFor(mine.level + 1) > before;
    setEvolved(isEvolve);
    play(isEvolve ? 'win' : 'coin');
    if (isEvolve) setTimeout(() => setEvolved(false), 2000);
  };

  return (
    <div className="screen shop">
      <TopBar onBack={onExit} />
      <div className="shop-grid">
        <div className="card">
          <div className={`egg ${cracking ? 'cracking' : ''}`}>{hatched ? <Monster species={hatched.species} size={140} className="pop" /> : '🥚'}</div>
          {hatched && <div className="reward-name">{SPECIES_BY_ID[hatched.species].name}{hatched.isNew ? ' ✨' : ' ⬆️'}</div>}
          <button className="btn big go" disabled={p.coins < EGG_PRICE || cracking} onClick={buyEgg}>🥚 {EGG_PRICE} 🪙</button>
        </div>
        <div className="card">
          <div className={evolved ? 'evolve' : ''}>
            <Monster species={mine.species} stage={stageFor(mine.level) as 1 | 2 | 3} size={140} />
          </div>
          <div className="level-stars">{'⭐'.repeat(mine.level)}<span className="dim">{'⭐'.repeat(MAX_MONSTER_LEVEL - mine.level)}</span></div>
          <button className="btn big go" disabled={p.coins < price || maxed} onClick={upgrade}>{maxed ? '👑' : <>⬆️ {price} 🪙</>}</button>
        </div>
      </div>
    </div>
  );
}
