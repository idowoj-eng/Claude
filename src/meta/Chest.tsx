import { useEffect, useRef, useState } from 'react';
import { hatchEgg, useCurrent, useStore } from '../state/store';
import { SPECIES_BY_ID } from '../monsters/species';
import { Monster } from '../monsters/Monster';
import { play } from '../lib/sound';
import { speak } from '../lib/speech';
import { burst, flash } from '../battle/fx';
import { rollChest, type ChestKind, type ChestLoot } from './board';

const LOOK: Record<ChestKind, { lid: string; body: string; glow: string }> = {
  wood: { lid: '#c47a3a', body: '#8a4f22', glow: '#ffd23f' },
  silver: { lid: '#c9b8ff', body: '#7457c9', glow: '#e3d8ff' },
  gold: { lid: '#ffe17a', body: '#d19a1f', glow: '#fff3c4' },
};

/**
 * A chest to open: tap it (3 shakes), it bursts, and the loot flies out and is added:
 * coins, number tiles for the power board (2 coins each if the board is full) and, in gold chests, an egg.
 */
export function Chest({ kind, onDone, onOpen, title }: { kind: ChestKind; onDone: () => void; onOpen?: () => void; title?: string }) {
  const p = useCurrent()!;
  const addCoins = useStore((s) => s.addCoins);
  const addTile = useStore((s) => s.addTile);
  const updateProfile = useStore((s) => s.updateProfile);
  const [taps, setTaps] = useState(0);
  const [loot, setLoot] = useState<(ChestLoot & { hatched?: { species: string; isNew: boolean }; extraCoins: number }) | null>(null);
  const fxHost = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  const [shownCoins, setShownCoins] = useState(0);
  const [eggOpen, setEggOpen] = useState(false);

  // After opening: the coins count up, then the egg cracks.
  useEffect(() => {
    if (!loot) return;
    const total = loot.coins + loot.extraCoins;
    const steps = Math.min(total, 20);
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      setShownCoins(Math.round((total * n) / steps));
      if (n % 2 === 0) play('coin');
      if (n >= steps) window.clearInterval(t);
    }, 55);
    const e = loot.hatched ? window.setTimeout(() => { setEggOpen(true); play('hatch'); }, 1400) : 0;
    return () => { window.clearInterval(t); window.clearTimeout(e); };
  }, [loot]);

  useEffect(() => { speak('הקישו על התיבה!'); }, []);

  const open = () => {
    if (done.current) return;
    done.current = true;
    onOpen?.();
    const l = rollChest(kind);
    let extraCoins = 0;
    for (const t of l.tiles) if (!addTile(t)) extraCoins += 2;
    addCoins(l.coins + extraCoins);
    let hatched: { species: string; isNew: boolean } | undefined;
    if (l.egg) {
      const cur = useStore.getState().profiles.find((x) => x.id === p.id)!;
      const res = hatchEgg(cur);
      updateProfile(p.id, () => res.profile);
      hatched = { species: res.species, isNew: res.isNew };
    }
    setLoot({ ...l, hatched, extraCoins });
    play('chestOpen');
    const host = fxHost.current;
    if (host) {
      const r = host.getBoundingClientRect();
      flash(host, LOOK[kind].glow);
      burst(host, r.width / 2, r.height * 0.45, { count: 34, spread: 260, size: 16, colors: ['#ffd23f', LOOK[kind].lid, '#fff', '#ff8fc7'] });
      burst(host, r.width / 2, r.height * 0.45, { count: 10, emoji: ['🪙', '✨', '⭐'], spread: 240 });
    }
  };

  const tap = () => {
    if (loot) return;
    const n = taps + 1;
    setTaps(n);
    if (n < 3) {
      play('chestShake');
      box.current?.classList.remove('shake'); void box.current?.offsetWidth; box.current?.classList.add('shake');
    } else open();
  };

  const look = LOOK[kind];
  return (
    <div className="chest-overlay" data-kind={kind}>
      <div className="fx-host" ref={fxHost} />
      {title && <div className="chest-title">{title}</div>}
      {!loot ? (
        <button ref={box} className={`chest-box ${kind}`} onClick={tap} aria-label="תיבה"
          style={{ ['--lid' as string]: look.lid, ['--body' as string]: look.body, ['--glow' as string]: look.glow }}>
          <span className="chest-lid" /><span className="chest-body"><span className="chest-lock">🔒</span></span>
          <span className="chest-taps">{[0, 1, 2].map((i) => <i key={i} className={i < taps ? 'on' : ''} />)}</span>
        </button>
      ) : (
        <div className="chest-loot">
          <div dir="ltr" className="loot-item coins-loot" data-coins={loot.coins + loot.extraCoins} style={{ animationDelay: '0.1s' }}>+{shownCoins} 🪙</div>
          {loot.tiles.map((t, i) => (
            <div key={i} className={`loot-item tile t${t}`} style={{ animationDelay: `${0.25 + i * 0.15}s` }}>{t}</div>
          ))}
          {loot.hatched && (
            <div className="loot-item egg-loot" style={{ animationDelay: '0.6s' }}>
              {!eggOpen ? <div className="loot-egg">🥚</div> : (
                <>
                  <Monster species={loot.hatched.species} size={110} className="pop" />
                  <div className="reward-name">{SPECIES_BY_ID[loot.hatched.species].name} {loot.hatched.isNew ? 'הצטרף!' : 'עלה רמה!'}</div>
                </>
              )}
            </div>
          )}
          <button className="btn big go chest-done" onClick={() => { play('tap'); onDone(); }} aria-label="המשך">✔</button>
        </div>
      )}
    </div>
  );
}
